import { useState } from "react";
import { Link } from "react-router-dom";
import { backend } from "../../api/backend";
import { useCategories, useFocus, useSessions, useTable } from "../../api/hooks";
import type { StudySession } from "../../api/types";
import { DayNav } from "../../components/DayNav";
import { useToast } from "../../components/Toast";
import { CategoryTag, Empty, ErrorBox, PageHeader, PriorityTag, Spinner } from "../../components/ui";
import { addDays, fmtHours, fmtTime, nowMinutes, timeToMinutes, today } from "../../lib/date";
import { sessionDuration } from "../../lib/metrics";
import { useNow } from "../../lib/useNow";
import { CompleteForm, SessionForm } from "./SessionForm";
import { Icon } from "../../components/Icon";

type State = "completed" | "current" | "overdue" | "upcoming";

function stateOf(s: StudySession, day: string, todayDay: string, nowMin: number): State {
  if (s.completed_at) return "completed";
  if (day < todayDay) return "overdue";
  if (day > todayDay) return "upcoming";
  const a = timeToMinutes(s.start_time);
  const b = timeToMinutes(s.end_time);
  if (nowMin >= b) return "overdue";
  if (nowMin >= a) return "current";
  return "upcoming";
}
const LABEL: Record<State, string> = { completed: "✓ Completed", current: "● Now", overdue: "Missed", upcoming: "Upcoming" };

export function Timetable() {
  const now = useNow(30_000);
  const todayDay = today(now);
  const [day, setDay] = useState(todayDay);
  const cats = useCategories();
  const q = useSessions(day, day);
  const prev = useSessions(addDays(day, -1), addDays(day, -1));
  const focus = useFocus(day, day);
  const { create, update, remove } = useTable<StudySession>("study_sessions");
  const toast = useToast();
  const [editing, setEditing] = useState<StudySession | "new" | null>(null);
  const [completing, setCompleting] = useState<StudySession | null>(null);
  const [copying, setCopying] = useState(false);

  if (q.isLoading || cats.isLoading) return <Spinner />;
  if (q.error || cats.error) return <ErrorBox error={q.error ?? cats.error} retry={() => q.refetch()} />;

  const sessions = q.data ?? [];
  const categories = cats.data ?? [];
  const catOf = (id: string | null) => categories.find((c) => c.id === id);
  const nowMin = nowMinutes(now);
  const planned = sessions.reduce((a, s) => a + sessionDuration(s), 0);
  const doneCount = sessions.filter((s) => s.completed_at).length;
  const missedCount = sessions.filter((s) => stateOf(s, day, todayDay, nowMin) === "overdue").length;

  const save = (v: Record<string, unknown>) => {
    const opts = { onSuccess: () => { setEditing(null); toast.success("Session saved."); } };
    if (editing && editing !== "new") update.mutate({ id: editing.id, patch: v }, opts);
    else create.mutate([v], opts);
  };

  const copyPrevious = async () => {
    const src = prev.data ?? [];
    if (src.length === 0) return toast.info("Nothing scheduled on the previous day to copy.");
    setCopying(true);
    try {
      await backend.insert("study_sessions", src.map((s) => ({
        day, start_time: s.start_time, end_time: s.end_time, title: s.title,
        description: s.description, category_id: s.category_id, priority: s.priority,
      })));
      await q.refetch();
      toast.success(`Copied ${src.length} sessions. Now follow them.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't copy sessions.");
    } finally {
      setCopying(false);
    }
  };

  const linkedFocusMin = (s: StudySession) =>
    Math.round((focus.data ?? []).filter((f) => f.study_session_id === s.id).reduce((a, f) => a + f.actual_seconds, 0) / 60);

  return (
    <div className="stack-lg">
      <PageHeader title="My Timetable" subtitle={`${sessions.length} sessions · ${fmtHours(planned)} planned · ${doneCount} done${missedCount ? ` · ${missedCount} missed` : ""}`}>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>+ Add session</button>
      </PageHeader>
      <DayNav day={day} onChange={setDay} />

      {sessions.length === 0 ? (
        <div className="card">
          <Empty icon="calendar" title="No study sessions planned for this day">
            <p className="muted">Block out focused time for each subject. A plan you can see is a plan you'll follow.</p>
            <div className="row gap center-x wrap">
              <button className="btn btn-primary" onClick={() => setEditing("new")}>+ Add your first session</button>
              <button className="btn btn-ghost" onClick={copyPrevious} disabled={copying}>Copy previous day's timetable</button>
            </div>
          </Empty>
        </div>
      ) : (
        <ol className="timeline">
          {sessions.map((s) => {
            const st = stateOf(s, day, todayDay, nowMin);
            const c = catOf(s.category_id);
            return (
              <li key={s.id} className={`tl-item tl-${st}`}>
                <div className="tl-time">
                  <strong>{fmtTime(s.start_time)}</strong>
                  <span className="muted small">{fmtTime(s.end_time)}</span>
                </div>
                <div className="tl-dot" style={{ borderColor: c?.color ?? "#a08a78" }} aria-hidden />
                <div className="card tl-card" style={{ borderLeftColor: c?.color ?? "#a08a78" }}>
                  <div className="row between wrap gap-sm">
                    <h3 className={s.completed_at ? "done-text" : ""}>{s.title}</h3>
                    <span className={`badge badge-${st}`}>{LABEL[st]}</span>
                  </div>
                  <div className="row gap-sm wrap small">
                    {c && <CategoryTag name={c.name} color={c.color} />}
                    <PriorityTag p={s.priority} />
                    <span className="muted">{sessionDuration(s)} min</span>
                    {s.completed_at && s.actual_minutes !== null && <span className="c-good">Logged {s.actual_minutes} min</span>}
                  </div>
                  {s.description && <p className="small muted pre-wrap">{s.description}</p>}
                  {st === "overdue" && (
                    <p className="small c-bad">You planned this. You missed this. Mark it done if you studied, or move it to another time.</p>
                  )}
                  <div className="row gap-sm wrap">
                    {!s.completed_at ? (
                      <>
                        <button className="btn btn-good btn-sm" onClick={() => setCompleting(s)}>✓ Mark complete</button>
                        {st !== "overdue" && <Link className="btn btn-ghost btn-sm" to={`/focus?session=${s.id}`}><Icon name="timer" size={15} /> Focus</Link>}
                      </>
                    ) : (
                      <button className="btn btn-ghost btn-sm" onClick={() => update.mutate({ id: s.id, patch: { completed_at: null, actual_minutes: null } })}>Undo complete</button>
                    )}
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>Edit</button>
                    <button className="btn btn-ghost btn-sm c-bad" onClick={() => confirm(`Delete "${s.title}"?`) && remove.mutate(s.id)}>Delete</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {editing && (
        <SessionForm day={day} categories={categories} initial={editing === "new" ? undefined : editing} busy={create.isPending || update.isPending} onSave={save} onClose={() => setEditing(null)} />
      )}
      {completing && (
        <CompleteForm
          session={completing}
          suggested={linkedFocusMin(completing) || sessionDuration(completing)}
          busy={update.isPending}
          onClose={() => setCompleting(null)}
          onSave={(minutes) =>
            update.mutate(
              { id: completing.id, patch: { completed_at: new Date().toISOString(), actual_minutes: minutes } },
              { onSuccess: () => { setCompleting(null); toast.success("Session complete. That's how comebacks are built."); } },
            )
          }
        />
      )}
    </div>
  );
}
