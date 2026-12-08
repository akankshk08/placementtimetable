import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../../api/backend";
import { useCategories, useFocus, useSessions, useTasks } from "../../api/hooks";
import { useToast } from "../../components/Toast";
import { ErrorBox, Field, PageHeader, Ring, Spinner } from "../../components/ui";
import { fmtClock, fmtHours, toDay, today } from "../../lib/date";
import { notify } from "../../lib/notify";
import { MODES, elapsedOf, useTimer, type Mode, type TimerState } from "./useTimer";
import { Icon } from "../../components/Icon";

export function FocusRoom() {
  const t = today();
  const [params] = useSearchParams();
  const cats = useCategories();
  const tasks = useTasks(t, t);
  const sessions = useSessions(t, t);
  const focus = useFocus(t, t);
  const qc = useQueryClient();
  const toast = useToast();
  const onFinish = useRef<(done: TimerState) => void>(() => {});
  const { s, elapsed, patch, start, pause, reset } = useTimer((done) => onFinish.current(done));
  const [custom, setCustom] = useState(String(MODES.custom.minutes));
  const [celebrate, setCelebrate] = useState(false);
  const saving = useRef(false);
  const isBreak = MODES[s.mode].isBreak;
  const remaining = s.plannedSec - elapsed;

  // Prefill from ?session=<id> (e.g. "Focus on this" from the timetable)
  useEffect(() => {
    const sid = params.get("session");
    const sess = sessions.data?.find((x) => x.id === sid);
    if (sess && !s.running && s.accumulated === 0) patch({ sessionId: sess.id, categoryId: sess.category_id ?? "" });
  }, [params, sessions.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const record = async (completed: boolean, st: TimerState = s) => {
    if (saving.current) return;
    const secs = Math.floor(elapsedOf(st));
    const startedAt = st.firstStartedAt ?? Date.now();
    if (MODES[st.mode].isBreak || secs < 60) {
      reset();
      if (!isBreak && !completed) toast.info("Less than a minute — not recorded.");
      return;
    }
    saving.current = true;
    try {
      await backend.insert("focus_sessions", [{
        day: toDay(new Date(startedAt)),
        kind: st.mode === "deep" ? "deep" : st.mode === "custom" ? "custom" : "focus",
        planned_minutes: Math.round(st.plannedSec / 60),
        actual_seconds: secs,
        started_at: new Date(startedAt).toISOString(),
        ended_at: new Date().toISOString(),
        completed,
        category_id: st.categoryId || null,
        task_id: st.taskId || null,
        study_session_id: st.sessionId || null,
      }]);
      await qc.invalidateQueries({ queryKey: ["focus_sessions"] });
      reset();
      if (completed) {
        setCelebrate(true);
        notify("Focus session complete!", "Great work. Take a short break.");
      } else toast.success(`Recorded ${Math.round(secs / 60)} minutes of focus.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the session. Try again.");
    } finally {
      saving.current = false;
    }
  };

  useEffect(() => {
    onFinish.current = (done) => {
      if (MODES[done.mode].isBreak) {
        reset();
        toast.info("Break over. Back to work!");
        notify("Break over", "Time for the next focus session.");
      } else record(true, done);
    };
  });

  useEffect(() => {
    const prev = document.title;
    if (s.running) document.title = `${fmtClock(remaining)} · ${isBreak ? "Break" : "Focus"} — MISSION 30`;
    return () => { document.title = prev; };
  }, [s.running, remaining, isBreak]);

  if (cats.isLoading || tasks.isLoading || sessions.isLoading) return <Spinner />;
  if (cats.error || tasks.error) return <ErrorBox error={cats.error ?? tasks.error} />;

  const setMode = (m: Mode) => {
    if (s.running || s.accumulated > 0) return toast.warn("Finish or reset the current session first.");
    const mins = m === "custom" ? Math.min(240, Math.max(1, Number(custom) || 30)) : MODES[m].minutes;
    reset({ mode: m, plannedSec: mins * 60 });
  };
  const cat = cats.data?.find((c) => c.id === s.categoryId);
  const task = tasks.data?.find((x) => x.id === s.taskId);
  const todays = focus.data ?? [];
  const todayDone = todays.filter((f) => f.completed).length;
  const todayMin = Math.round(todays.reduce((a, f) => a + f.actual_seconds, 0) / 60);
  const locked = s.running || s.accumulated > 0;

  return (
    <div className="stack-lg">
      <PageHeader title="Focus Room" subtitle={`${todayDone} sessions completed today · ${fmtHours(todayMin)} of recorded focus`} />
      <div className="grid-2-1">
        <section className={`card focus-card ${isBreak ? "is-break" : ""}`}>
          <div className="mode-tabs" role="tablist" aria-label="Timer mode">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <button key={m} role="tab" aria-selected={s.mode === m} className={s.mode === m ? "on" : ""} onClick={() => setMode(m)}>{MODES[m].label}</button>
            ))}
          </div>
          {s.mode === "custom" && !locked && (
            <div className="row gap center-x">
              <label className="small" htmlFor="custom-min">Minutes</label>
              <input id="custom-min" className="w-80" type="number" min={1} max={240} value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button className="btn btn-ghost btn-sm" onClick={() => setMode("custom")}>Set</button>
            </div>
          )}
          <div className="timer-wrap">
            <Ring value={(elapsed / s.plannedSec) * 100} size={260} stroke={14} label="Timer progress">
              <span className="timer" aria-live="off">{fmtClock(remaining)}</span>
              <span className="small muted">{isBreak ? "Break" : s.running ? "Focusing…" : s.accumulated > 0 ? "Paused" : "Ready"}</span>
            </Ring>
          </div>
          {!isBreak && (
            <div className="focus-now">
              <p><span className="muted small">Subject:</span> <strong>{cat?.name ?? "—"}</strong></p>
              <p><span className="muted small">Task:</span> <strong>{task?.title ?? "—"}</strong></p>
            </div>
          )}
          <div className="row gap center-x wrap">
            {!s.running ? (
              <button className="btn btn-primary btn-lg" onClick={start}>{s.accumulated > 0 ? "Resume" : "Start"}</button>
            ) : (
              <button className="btn btn-ghost btn-lg" onClick={pause}>Pause</button>
            )}
            {locked && !isBreak && <button className="btn btn-good" onClick={() => record(false)}>■ End & save {Math.floor(elapsed / 60)} min</button>}
            {locked && <button className="btn btn-ghost" onClick={() => confirm("Discard this session? The time will not be recorded.") && reset()}>Discard</button>}
          </div>
          <p className="tiny muted center">Only time while the timer is running is recorded. Paused time doesn't count.</p>
        </section>

        <section className="card stack">
          <h2 className="card-title">What are you working on?</h2>
          <Field label="Subject">
            <select value={s.categoryId} disabled={locked} onChange={(e) => patch({ categoryId: e.target.value })}>
              <option value="">Choose a subject</option>
              {cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Task (today)">
            <select value={s.taskId} disabled={locked} onChange={(e) => {
              const tk = tasks.data?.find((x) => x.id === e.target.value);
              patch({ taskId: e.target.value, categoryId: tk?.category_id ?? s.categoryId });
            }}>
              <option value="">No specific task</option>
              {tasks.data?.filter((x) => x.status !== "completed").map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </Field>
          <Field label="Timetable session (optional)" hint="Linked time is counted once, inside that session.">
            <select value={s.sessionId} disabled={locked} onChange={(e) => patch({ sessionId: e.target.value })}>
              <option value="">None</option>
              {sessions.data?.map((x) => <option key={x.id} value={x.id}>{x.start_time.slice(0, 5)} · {x.title}</option>)}
            </select>
          </Field>
          <h3 className="small-title">Today's focus log</h3>
          {todays.length === 0 ? <p className="muted small">No focus sessions yet today. Start one now.</p> : (
            <ul className="focus-log">
              {todays.slice().reverse().map((f) => (
                <li key={f.id}>
                  <span><Icon name={f.completed ? "check" : "clock"} size={14} /> {new Date(f.started_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
                  <span className="muted">{cats.data?.find((c) => c.id === f.category_id)?.name ?? "—"}</span>
                  <strong>{Math.round(f.actual_seconds / 60)} min</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {celebrate && (
        <div className="celebrate" role="dialog" aria-modal="true" aria-label="Session complete" onClick={() => setCelebrate(false)}>
          <div className="confetti" aria-hidden>{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</div>
          <div className="celebrate-card">
            <div className="celebrate-emoji"><Icon name="check" size={56} /></div>
            <h2>Session complete!</h2>
            <p>That's {Math.max(1, todayDone)} focus session{todayDone > 1 ? "s" : ""} today. One focused hour beats five distracted ones.</p>
            <div className="row gap center-x">
              <button className="btn btn-primary" onClick={(e) => { e.stopPropagation(); setCelebrate(false); reset({ mode: "short", plannedSec: 300 }); }}>Take a 5-min break</button>
              <button className="btn btn-ghost" onClick={() => setCelebrate(false)}>Keep going</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
