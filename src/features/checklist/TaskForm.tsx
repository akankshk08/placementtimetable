import { useState, type FormEvent } from "react";
import type { Category, Priority, Task } from "../../api/types";
import { Field, Modal } from "../../components/ui";
import { PRIORITIES } from "../../lib/constants";
import { addDays, today } from "../../lib/date";
import { TaskInput, fieldErrors } from "../../lib/schemas";
import { guessCategory } from "../../lib/guessCategory";

export function TaskForm({ day, categories, initial, busy, onSave, onClose }: {
  day: string; categories: Category[]; initial?: Task; busy: boolean;
  onSave: (v: Record<string, unknown>) => void; onClose: () => void;
}) {
  const [f, setF] = useState({
    day: initial?.day ?? day,
    title: initial?.title ?? "",
    category_id: (initial ? initial.category_id : null) as string | null,
    priority: (initial?.priority ?? "medium") as Priority,
    est_minutes: String(initial?.est_minutes ?? 30),
    deadline: initial?.deadline?.slice(0, 5) ?? "",
    notes: initial?.notes ?? "",
  });
  // New tasks: follow the title's subject until the user picks one themselves.
  const [catTouched, setCatTouched] = useState(Boolean(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = TaskInput.safeParse({ ...f, deadline: f.deadline || null });
    if (!r.success) return setErrors(fieldErrors(r.error));
    onSave(r.data);
  };
  return (
    <Modal title={initial ? "Edit task" : "New task"} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Task" error={errors.title}>
          <input value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value, category_id: catTouched ? f.category_id : guessCategory(e.target.value, categories)?.id ?? null })} placeholder="e.g. Solve 5 sliding-window problems" />
        </Field>
        <div className="grid-2">
          <Field label="Subject / category">
            <select value={f.category_id ?? ""} onChange={(e) => { setCatTouched(true); setF({ ...f, category_id: e.target.value || null }); }}>
              <option value="">No subject</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Priority">
            <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>
              {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid-3">
          <Field label="Day" error={errors.day}>
            <input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
          </Field>
          <Field label="Estimated minutes" error={errors.est_minutes}>
            <input type="number" min={0} max={1440} value={f.est_minutes} onChange={(e) => setF({ ...f, est_minutes: e.target.value })} />
          </Field>
          <Field label="Deadline (time)" error={errors.deadline}>
            <input type="time" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
        </div>
        <Field label="Notes" error={errors.notes}>
          <textarea rows={3} maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
        <div className="row end gap">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function RescheduleForm({ task, busy, onSave, onClose }: {
  task: Task; busy: boolean; onSave: (day: string) => void; onClose: () => void;
}) {
  const t = today();
  const [day, setDay] = useState(task.day >= t ? addDays(task.day, 1) : t);
  return (
    <Modal title="Reschedule task" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (day) onSave(day); }}>
        <p>"{task.title}" stays on its original day as <strong>not completed</strong> (we don't hide misses). A fresh copy is added to the day you choose.</p>
        <Field label="Move to">
          <input type="date" value={day} min={t} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <div className="row end gap">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !day}>Reschedule</button>
        </div>
      </form>
    </Modal>
  );
}
