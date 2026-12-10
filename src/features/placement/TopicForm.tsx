import { useState, type FormEvent } from "react";
import type { Topic } from "../../api/types";
import { Field, Modal } from "../../components/ui";
import { TopicInput, fieldErrors } from "../../lib/schemas";

export function TopicForm({ topic, sectionName, modules, busy, onSave, onClose }: {
  topic?: Topic; sectionName: string; modules: string[]; busy: boolean; onSave: (v: Record<string, unknown>) => void; onClose: () => void;
}) {
  const [f, setF] = useState({ name: topic?.name ?? "", module: topic?.module ?? "", notes: topic?.notes ?? "", target_date: topic?.target_date ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = TopicInput.safeParse({ ...f, target_date: f.target_date || null });
    if (!r.success) return setErrors(fieldErrors(r.error));
    onSave(r.data);
  };
  return (
    <Modal title={topic ? "Edit topic" : `Add topic · ${sectionName}`} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Topic name" error={errors.name}>
          <input value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Module (optional)" hint="Groups the topic, e.g. HTML Fundamentals" error={errors.module}>
          <input value={f.module} maxLength={80} list="module-options" onChange={(e) => setF({ ...f, module: e.target.value })} />
        </Field>
        <datalist id="module-options">{modules.map((m) => <option key={m} value={m} />)}</datalist>
        <Field label="Target completion date" error={errors.target_date}>
          <input type="date" value={f.target_date} onChange={(e) => setF({ ...f, target_date: e.target.value })} />
        </Field>
        <Field label="Notes" error={errors.notes}>
          <textarea rows={4} maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Key formulas, problem links, weak spots…" />
        </Field>
        <div className="row end gap">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
