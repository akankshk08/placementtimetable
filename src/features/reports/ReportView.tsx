import { useState } from "react";
import { useTable } from "../../api/hooks";
import type { DailyReport, DayStats, MissReason } from "../../api/types";
import { useToast } from "../../components/Toast";
import { CategoryTag, Field, ProgressBar } from "../../components/ui";
import { fmtDay, fmtHours } from "../../lib/date";
import { statusFor } from "../../lib/metrics";
import { MISS_REASON_LABELS } from "../../lib/weekly";
import { FIRM_MESSAGES } from "../../lib/constants";

export function StatsBlock({ s }: { s: DayStats }) {
  return (
    <>
      <div className="report-grid">
        <Metric label="Tasks planned" value={s.tasksPlanned} />
        <Metric label="Completed" value={s.tasksCompleted} tone="good" />
        <Metric label="Incomplete" value={s.tasksIncomplete} tone={s.tasksIncomplete ? "bad" : undefined} />
        <Metric label="Completion rate" value={`${s.completionPct}%`} />
        <Metric label="Study hours" value={fmtHours(s.studyMinutes)} />
        <Metric label="Timetable adherence" value={s.adherencePct === null ? "—" : `${s.adherencePct}%`} sub={s.sessionsPlanned ? `${s.sessionsCompleted}/${s.sessionsPlanned} sessions` : "No sessions planned"} />
      </div>
      <div className="grid-2">
        <div>
          <h3 className="small-title">Subject-wise performance</h3>
          {s.subjects.length === 0 ? <p className="muted small">No activity recorded.</p> : (
            <table className="data-table">
              <thead><tr><th>Subject</th><th>Tasks</th><th>Time</th></tr></thead>
              <tbody>
                {s.subjects.map((x) => (
                  <tr key={x.name}>
                    <td><CategoryTag name={x.name} color={x.color} /></td>
                    <td>{x.tasksCompleted}/{x.tasksPlanned}</td>
                    <td>{x.minutes} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h3 className="small-title">Most productive study session</h3>
          <p>{s.mostProductive ? <><strong>{s.mostProductive.title}</strong> — {s.mostProductive.minutes} min</> : <span className="muted">None recorded</span>}</p>
        </div>
        <div>
          <h3 className="small-title c-bad">Missed tasks ({s.missedTasks.length})</h3>
          {s.missedTasks.length === 0 ? <p className="c-good small">None. Every task completed. 🏆</p> : (
            <ul className="plain-list">{s.missedTasks.map((t, i) => <li key={i}>✕ {t.title} <span className="tiny muted">({t.priority})</span></li>)}</ul>
          )}
          <h3 className="small-title">Tasks carried forward ({s.carriedForward.length})</h3>
          {s.carriedForward.length === 0 ? <p className="muted small">None.</p> : (
            <ul className="plain-list">{s.carriedForward.map((t, i) => <li key={i}>↪ {t.title} <span className="tiny muted">→ {fmtDay(t.to)}</span></li>)}</ul>
          )}
        </div>
      </div>
    </>
  );
}

function Metric({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className={`metric ${tone ? `c-${tone}` : ""}`}>
      <span className="tiny muted">{label}</span>
      <strong>{value}</strong>
      {sub && <span className="tiny muted">{sub}</span>}
    </div>
  );
}

export function ReportView({ r, canRefresh, onRefresh, refreshing }: { r: DailyReport; canRefresh: boolean; onRefresh: () => void; refreshing: boolean }) {
  const st = statusFor(r.score);
  const { update } = useTable<DailyReport>("daily_reports");
  const toast = useToast();
  const [reasons, setReasons] = useState<MissReason[]>(r.miss_reasons);
  const [other, setOther] = useState(r.other_reason);
  const [notes, setNotes] = useState(r.notes);
  const [pdfBusy, setPdfBusy] = useState(false);
  const dirty = reasons.join() !== r.miss_reasons.join() || other !== r.other_reason || notes !== r.notes;

  const toggle = (x: MissReason) => setReasons(reasons.includes(x) ? reasons.filter((y) => y !== x) : [...reasons, x]);
  const pdf = async () => {
    setPdfBusy(true);
    try {
      const { downloadReportPdf } = await import("../../lib/pdf");
      await downloadReportPdf({ ...r, miss_reasons: reasons, other_reason: other, notes });
    } catch {
      toast.error("Couldn't create the PDF. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <article className="card report stack">
      <header className="report-head">
        <div>
          <p className="eyebrow">MISSION 30 – DAILY REPORT</p>
          <h2>Day {String(r.day_number).padStart(2, "0")}/30 · {fmtDay(r.day, { year: "numeric" })}</h2>
          <p className="tiny muted">
            Generated {new Date(r.generated_at).toLocaleString()}
            {r.late && <span className="badge badge-overdue ml">Generated after the deadline (app was not open at report time)</span>}
          </p>
        </div>
        <div className={`score score-${st.tone}`}>
          <strong>{r.score}</strong><span>/100</span>
        </div>
      </header>
      <p className={`status-line c-${st.tone}`}>Status: {st.label} {r.target_met ? "· Daily target met ✓" : "· Daily target missed"}</p>
      <ProgressBar value={r.score} tone={st.tone} label="Performance score" />
      <StatsBlock s={r.stats} />
      {!r.target_met && <p className="firm">"{FIRM_MESSAGES[0]}"</p>}

      <section className="stack" aria-labelledby={`why-${r.id}`}>
        <h3 id={`why-${r.id}`} className="card-title">WHY DID YOU MISS YOUR TASKS?</h3>
        <div className="chips">
          {(Object.keys(MISS_REASON_LABELS) as MissReason[]).map((x) => (
            <button key={x} type="button" className={`chip-toggle ${reasons.includes(x) ? "on" : ""}`} aria-pressed={reasons.includes(x)} onClick={() => toggle(x)}>
              {MISS_REASON_LABELS[x]}
            </button>
          ))}
        </div>
        {reasons.includes("other") && (
          <Field label="Other reason">
            <input maxLength={200} value={other} onChange={(e) => setOther(e.target.value)} />
          </Field>
        )}
        <Field label="Personal notes" hint="What will you do differently tomorrow?">
          <textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="row gap wrap">
          <button className="btn btn-primary" disabled={!dirty || update.isPending} onClick={() =>
            update.mutate({ id: r.id, patch: { miss_reasons: reasons, other_reason: reasons.includes("other") ? other.trim() : "", notes } },
              { onSuccess: () => toast.success("Reflection saved.") })}>
            {update.isPending ? "Saving…" : "Save reflection"}
          </button>
          <button className="btn btn-ghost" onClick={pdf} disabled={pdfBusy}>{pdfBusy ? "Preparing…" : "⬇ Download PDF"}</button>
          {canRefresh && (
            <button className="btn btn-ghost" onClick={onRefresh} disabled={refreshing} title="Update with anything you recorded after the report was generated (today only)">
              ↻ Refresh from today's records
            </button>
          )}
        </div>
      </section>
    </article>
  );
}
