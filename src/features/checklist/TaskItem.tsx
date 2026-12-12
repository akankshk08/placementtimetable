import type { Category, Task } from "../../api/types";
import { CategoryTag, PriorityTag } from "../../components/ui";
import { fmtDay, fmtTime } from "../../lib/date";
import { Icon } from "../../components/Icon";

export interface TaskActions {
  toggle(t: Task): void;
  start(t: Task): void;
  pause(t: Task): void;
  edit(t: Task): void;
  reschedule(t: Task): void;
  remove(t: Task): void;
}

export function TaskItem({ t, cat, actions, showDay, overdueDeadline }: {
  t: Task; cat?: Category; actions: TaskActions; showDay?: boolean; overdueDeadline?: boolean;
}) {
  const done = t.status === "completed";
  return (
    <li className={`task task-${t.status} ${t.carried_to ? "task-carried" : ""}`}>
      <label className="task-check">
        <input type="checkbox" checked={done} onChange={() => actions.toggle(t)} aria-label={`Mark "${t.title}" ${done ? "not completed" : "completed"}`} />
        <span className="checkmark" aria-hidden />
      </label>
      <div className="task-body">
        <p className={`task-title ${done ? "done-text" : ""}`}>{t.title}</p>
        <div className="row gap-sm wrap tiny">
          {cat && <CategoryTag name={cat.name} color={cat.color} />}
          <PriorityTag p={t.priority} />
          {t.est_minutes > 0 && <span className="muted"><Icon name="timer" size={13} /> {t.est_minutes} min</span>}
          {t.deadline && <span className={overdueDeadline && !done ? "c-bad" : "muted"}><Icon name="clock" size={13} /> by {fmtTime(t.deadline)}</span>}
          {showDay && <span className={done ? "muted" : "c-bad"}>From {fmtDay(t.day)}</span>}
          {t.carried_to && <span className="muted">↪ moved to {fmtDay(t.carried_to)}</span>}
          {t.carried_from && <span className="muted">↩ carried forward</span>}
        </div>
        {t.notes && <p className="tiny muted pre-wrap">{t.notes}</p>}
      </div>
      <div className="task-actions">
        {!done && t.status === "pending" && !t.carried_to && <button className="btn btn-ghost btn-xs" onClick={() => actions.start(t)}>Start</button>}
        {t.status === "in_progress" && <button className="btn btn-ghost btn-xs" onClick={() => actions.pause(t)}>Pause</button>}
        {!done && !t.carried_to && <button className="btn btn-ghost btn-xs" onClick={() => actions.reschedule(t)}>Reschedule</button>}
        <button className="btn btn-ghost btn-xs" onClick={() => actions.edit(t)}>Edit</button>
        <button className="btn btn-ghost btn-xs c-bad" aria-label={`Delete ${t.title}`} onClick={() => actions.remove(t)}>✕</button>
      </div>
    </li>
  );
}
