import { Link } from "react-router-dom";
import type { StudySession, Task } from "../../api/types";
import { FIRM_MESSAGES } from "../../lib/constants";
import { fmtDay, fmtTime, nowMinutes, timeToMinutes } from "../../lib/date";
import { PriorityTag } from "../../components/ui";
import { Icon } from "../../components/Icon";

/** NO EXCUSES MODE: firm, honest, never shaming. Incomplete work is always shown. */
export function NoExcuses({
  todayTasks, overdue, sessions, wasted, streak, now, dayN,
}: {
  todayTasks: Task[];
  overdue: Task[];
  sessions: StudySession[];
  wasted: number;
  streak: number;
  now: Date;
  dayN: number;
}) {
  const highOpen = todayTasks.filter((t) => t.priority === "high" && t.status !== "completed");
  const highOverdue = overdue.filter((t) => t.priority === "high");
  const missed = sessions.filter((s) => !s.completed_at && timeToMinutes(s.end_time) <= nowMinutes(now));
  const msg =
    missed.length > 0 || overdue.length > 0
      ? FIRM_MESSAGES[0]
      : highOpen.length > 0
        ? FIRM_MESSAGES[1]
        : FIRM_MESSAGES[2];
  const clean = highOpen.length + highOverdue.length + missed.length === 0;

  return (
    <section className="card no-excuses" aria-labelledby="ne-title">
      <div className="row between wrap">
        <h2 id="ne-title"><Icon name="shield" size={20} /> NO EXCUSES MODE</h2>
        <div className="ne-stats">
          <span className="chip chip-bad">Days missed target: <strong>{wasted}</strong></span>
          <span className="chip chip-brand">Streak: <strong>{streak}</strong></span>
        </div>
      </div>
      <p className="ne-message">"{clean ? (dayN >= 30 ? "Finish strong. This is the last push." : "Clean slate so far. Keep executing.") : msg}"</p>
      {!clean && (
        <div className="ne-grid">
          {(highOpen.length > 0 || highOverdue.length > 0) && (
            <div>
              <h3 className="small-title">Unfinished HIGH priority</h3>
              <ul className="ne-list">
                {[...highOverdue, ...highOpen].slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <PriorityTag p={t.priority} /> {t.title}
                    {overdue.includes(t) ? <span className="tiny muted"> · from {fmtDay(t.day)}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {missed.length > 0 && (
            <div>
              <h3 className="small-title">Missed sessions today</h3>
              <ul className="ne-list">
                {missed.map((s) => (
                  <li key={s.id}><Icon name="clock" size={14} /> {s.title} <span className="tiny muted">{fmtTime(s.start_time)}–{fmtTime(s.end_time)}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <div className="row gap wrap">
        <Link className="btn btn-primary btn-sm" to="/focus">Start a focus session now</Link>
        <Link className="btn btn-ghost btn-sm" to="/checklist">Open checklist</Link>
      </div>
    </section>
  );
}
