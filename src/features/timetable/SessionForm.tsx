import { useState, type FormEvent } from "react";
import type { Category, Priority, StudySession } from "../../api/types";
import { Field, Modal } from "../../components/ui";
import { PRIORITIES } from "../../lib/constants";
import { SessionInput, fieldErrors } from "../../lib/schemas";

export function SessionForm({
  day, categories, initial, busy, onSave, onClose,
}: {
  day: string;
  categories: Category[];
  initial?: StudySession;
  busy: boolean;
  onSave: (v: Record<string, unknown>) => void;
  onClose: () => void;
}) {
  const [f, setF] = useState({
    day: initial?.day ?? day,
    start_time: initial?.start_time.slice(0, 5) ?? "09:00",
    end_time: initial?.end_time.slice(0, 5) ?? "10:00",
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    category_id: (initial?.category_id ?? categories[0]?.id ?? null) as string | null,
    priority: (initial?.priority ?? "medium") as Priority,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = SessionInput.safeParse(f);
    if (!r.success) return setErrors(fieldErrors(r.error));
    onSave(r.data);
  };
  return (
    <Modal title={initial ? "Edit study session" : "Add study session"} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="What will you study?" error={errors.title}>
          <input value={f.title} maxLength={120} placeholder="e.g. Binary search — 6 problems" onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <div className="grid-3">
          <Field label="Date" error={errors.day}>
            <input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
          </Field>
          <Field label="Start" error={errors.start_time}>
            <input type="time" value={f.start_time} onChange={(e) => setF({ ...f, start_time: e.target.value })} />
          </Field>
          <Field label="End" error={errors.end_time}>
            <input type="time" value={f.end_time} onChange={(e) => setF({ ...f, end_time: e.target.value })} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Subject">
            <select value={f.category_id ?? ""} onChange={(e) => setF({ ...f, category_id: e.target.value || null })}>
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
        <Field label="Description (optional)" error={errors.description}>
          <textarea rows={3} maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div className="row end gap">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save session"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function CompleteForm({
  session, suggested, busy, onSave, onClose,
}: {
  session: StudySession;
  suggested: number;
  busy: boolean;
  onSave: (minutes: number) => void;
  onClose: () => void;
}) {
  const [min, setMin] = useState(String(suggested));
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(min);
    if (!Number.isInteger(n) || n < 0 || n > 1440) return setErr("Enter whole minutes between 0 and 1440.");
    onSave(n);
  };
  return (
    <Modal title="Mark session complete" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p>How many minutes did you <strong>actually</strong> study for "{session.title}"? Be honest — your report depends on it.</p>
        <Field label="Actual minutes studied" error={err}>
          <input type="number" min={0} max={1440} value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        <div className="row end gap">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-good" disabled={busy}>✓ Complete</button>
        </div>
      </form>
    </Modal>
  );
}
