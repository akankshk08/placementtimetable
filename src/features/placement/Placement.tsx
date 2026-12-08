import { useState, type FormEvent } from "react";
import { useTable, useTopics } from "../../api/hooks";
import type { Section, Topic, TopicStatus } from "../../api/types";
import { useToast } from "../../components/Toast";
import { Empty, ErrorBox, Field, Modal, PageHeader, ProgressBar, Spinner } from "../../components/ui";
import { SECTIONS } from "../../lib/constants";
import { fmtDay, today } from "../../lib/date";
import { TopicInput, fieldErrors } from "../../lib/schemas";
import { Icon } from "../../components/Icon";

const STATUSES: { id: TopicStatus; label: string }[] = [
  { id: "not_started", label: "Not started" },
  { id: "in_progress", label: "In progress" },
  { id: "completed", label: "Completed" },
];

export function Placement() {
  const q = useTopics();
  const { create, update, remove } = useTable<Topic>("topics");
  const toast = useToast();
  const [editing, setEditing] = useState<{ section: Section; topic?: Topic } | null>(null);
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} retry={() => q.refetch()} />;
  const topics = q.data ?? [];
  const t = today();
  const totalDone = topics.filter((x) => x.status === "completed").length;

  return (
    <div className="stack-lg">
      <PageHeader title="Placement Preparation" subtitle={`${totalDone}/${topics.length} topics completed overall`} />
      <section className="section-summary">
        {SECTIONS.map((s) => {
          const list = topics.filter((x) => x.section === s.id);
          const done = list.filter((x) => x.status === "completed").length;
          const pct = list.length ? Math.round((done / list.length) * 100) : 0;
          return (
            <a key={s.id} href={`#sec-${s.id}`} className="card mini-sec">
              <Icon name={s.icon} size={22} />
              <strong>{s.name}</strong>
              <span className="big">{pct}%</span>
              <ProgressBar value={pct} tone="good" label={`${s.name} progress`} />
            </a>
          );
        })}
      </section>

      {SECTIONS.map((s) => {
        const list = topics.filter((x) => x.section === s.id);
        const done = list.filter((x) => x.status === "completed").length;
        const inProg = list.filter((x) => x.status === "in_progress").length;
        return (
          <section key={s.id} id={`sec-${s.id}`} className="card stack">
            <div className="row between wrap">
              <h2 className="card-title"><Icon name={s.icon} /> {s.name}</h2>
              <div className="row gap-sm small wrap">
                <span className="c-good">{done} completed</span>
                <span className="c-warn">{inProg} in progress</span>
                <span className="muted">{list.length - done - inProg} not started</span>
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ section: s.id })}>+ Add topic</button>
              </div>
            </div>
            <ProgressBar value={list.length ? (done / list.length) * 100 : 0} tone="good" label={`${s.name} completion`} />
            {list.length === 0 ? (
              <Empty icon={s.icon} title="No topics yet" />
            ) : (
              <ul className="topic-list">
                {list.map((tp) => {
                  const late = tp.target_date && tp.target_date < t && tp.status !== "completed";
                  return (
                    <li key={tp.id} className={`topic topic-${tp.status}`}>
                      <div className="topic-main">
                        <strong>{tp.name}</strong>
                        <div className="tiny row gap-sm wrap">
                          {tp.target_date && <span className={late ? "c-bad" : "muted"}><Icon name="target" size={13} /> {late ? "Overdue: " : "Target "}{fmtDay(tp.target_date)}</span>}
                          {tp.notes && <span className="muted truncate" title={tp.notes}><Icon name="note" size={13} /> {tp.notes}</span>}
                        </div>
                      </div>
                      <div className="seg" role="group" aria-label={`Status of ${tp.name}`}>
                        {STATUSES.map((st) => (
                          <button key={st.id} className={tp.status === st.id ? `on seg-${st.id}` : ""} aria-pressed={tp.status === st.id} onClick={() => tp.status !== st.id && update.mutate({ id: tp.id, patch: { status: st.id } })}>
                            {st.label}
                          </button>
                        ))}
                      </div>
                      <div className="row gap-sm">
                        <button className="btn btn-ghost btn-xs" onClick={() => setEditing({ section: s.id, topic: tp })}>Edit</button>
                        <button className="btn btn-ghost btn-xs c-bad" aria-label={`Delete ${tp.name}`} onClick={() => confirm(`Delete topic "${tp.name}"?`) && remove.mutate(tp.id)}>✕</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {editing && (
        <TopicForm
          topic={editing.topic}
          busy={create.isPending || update.isPending}
          onClose={() => setEditing(null)}
          onSave={(v) => {
            const opts = { onSuccess: () => { setEditing(null); toast.success("Topic saved."); } };
            if (editing.topic) update.mutate({ id: editing.topic.id, patch: v }, opts);
            else create.mutate([{ ...v, section: editing.section, sort_order: topics.filter((x) => x.section === editing.section).length }], opts);
          }}
        />
      )}
    </div>
  );
}

function TopicForm({ topic, busy, onSave, onClose }: { topic?: Topic; busy: boolean; onSave: (v: Record<string, unknown>) => void; onClose: () => void }) {
  const [f, setF] = useState({ name: topic?.name ?? "", notes: topic?.notes ?? "", target_date: topic?.target_date ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = TopicInput.safeParse({ ...f, target_date: f.target_date || null });
    if (!r.success) return setErrors(fieldErrors(r.error));
    onSave(r.data);
  };
  return (
    <Modal title={topic ? "Edit topic" : "Add topic"} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Topic name" error={errors.name}>
          <input value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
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
