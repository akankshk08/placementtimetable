import type { Section, Topic, TopicStatus } from "../../api/types";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/ui";
import { fmtDay, today } from "../../lib/date";
import { missingCurriculum, sectionById, type Block } from "../../lib/placement";

const STATUSES: { id: TopicStatus; label: string }[] = [
  { id: "not_started", label: "Not started" },
  { id: "in_progress", label: "In progress" },
  { id: "completed", label: "Completed" },
];

export interface TopicActions {
  add(section: Section): void;
  addMissing(section: Section): void;
  edit(section: Section, t: Topic): void;
  setStatus(t: Topic, s: TopicStatus): void;
  remove(t: Topic): void;
  busy: boolean;
}

export const pctDone = (list: Topic[]) =>
  list.length ? Math.round((list.filter((x) => x.status === "completed").length / list.length) * 100) : 0;

/** One card: a single section, or several, each with its own sub-heading. */
export function BlockCard({ block, topics, actions }: { block: Block; topics: Topic[]; actions: TopicActions }) {
  const list = topics.filter((x) => block.sections.includes(x.section));
  const done = list.filter((x) => x.status === "completed").length;
  const inProg = list.filter((x) => x.status === "in_progress").length;
  const multi = block.sections.length > 1;
  return (
    <section id={`blk-${block.id}`} className="card stack block-card" aria-labelledby={`blk-${block.id}-title`}>
      <div className="row between wrap gap-sm">
        <h3 id={`blk-${block.id}-title`} className="card-title"><Icon name={block.icon} /> {block.name}</h3>
        <div className="row gap-sm small wrap">
          <span className="c-good">{done} completed</span>
          <span className="c-warn">{inProg} in progress</span>
          <span className="muted">{list.length - done - inProg} not started</span>
          {!multi && <button className="btn btn-ghost btn-sm" onClick={() => actions.add(block.sections[0])}>+ Add topic</button>}
        </div>
      </div>
      <ProgressBar value={pctDone(list)} tone="good" label={`${block.name} completion`} />
      {block.sections.map((sec) => (
        <SectionTopics key={sec} section={sec} topics={topics.filter((x) => x.section === sec)} showTitle={multi} actions={actions} />
      ))}
    </section>
  );
}

function SectionTopics({ section, topics, showTitle, actions }: { section: Section; topics: Topic[]; showTitle: boolean; actions: TopicActions }) {
  const def = sectionById(section);
  const done = topics.filter((x) => x.status === "completed").length;
  const missing = def.modules ? missingCurriculum(def, topics).length : 0;
  // Module order: the curriculum's order first, then any modules the user made up.
  const known = (def.modules ?? []).map((m) => m.title);
  const custom = [...new Set(topics.map((t) => t.module).filter((m) => m && !known.includes(m)))].sort();
  const modules = [...known, ...custom].map((title) => ({ title, list: topics.filter((t) => t.module === title) })).filter((m) => m.list.length);
  const loose = topics.filter((t) => !t.module);
  return (
    <div className="sub-section" data-section={section}>
      {showTitle && (
        <div className="row between wrap gap-sm sub-head">
          <h4><Icon name={def.icon} size={15} /> {def.name} <span className="muted tiny">{done}/{topics.length} done</span></h4>
          <button className="btn btn-ghost btn-sm" onClick={() => actions.add(section)}>+ Add topic</button>
        </div>
      )}
      {def.description && <p className="small muted section-desc">{def.description}</p>}
      {topics.length === 0 ? (
        <div className="empty-inline">
          <p className="small muted">
            {def.modules
              ? `No topics here yet. Add the full ${def.name} curriculum: ${def.modules.length} modules, ${def.topics.length} topics. You can edit or remove anything afterwards.`
              : `No topics here yet. Start with a suggested list for ${def.name}, then edit or remove anything.`}
          </p>
          <div className="row gap-sm wrap">
            <button className="btn btn-primary btn-sm" disabled={actions.busy} onClick={() => actions.addMissing(section)}>
              {def.modules ? `Add ${def.topics.length} curriculum topics` : `Add ${def.topics.length} suggested topics`}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => actions.add(section)}>Add my own</button>
          </div>
        </div>
      ) : (
        <>
          {missing > 0 && (
            <div className="row between wrap gap-sm missing-note">
              <span className="small muted">{missing} curriculum topics not in your list yet.</span>
              <button className="btn btn-ghost btn-sm" disabled={actions.busy} onClick={() => actions.addMissing(section)}>Add {missing} missing topics</button>
            </div>
          )}
          {loose.length > 0 && <TopicList topics={loose} section={section} actions={actions} />}
          {modules.map((m) => {
            const mDone = m.list.filter((t) => t.status === "completed").length;
            return (
              <details key={m.title} className="module">
                <summary>
                  <span className="module-title">{m.title}</span>
                  <span className="module-meta tiny muted">{mDone}/{m.list.length}</span>
                  <span className="module-bar"><ProgressBar value={pctDone(m.list)} tone="good" label={`${m.title} completion`} /></span>
                </summary>
                <TopicList topics={m.list} section={section} actions={actions} />
              </details>
            );
          })}
        </>
      )}
    </div>
  );
}

function TopicList({ topics, section, actions }: { topics: Topic[]; section: Section; actions: TopicActions }) {
  const t = today();
  return (
    <ul className="topic-list">
      {topics.map((tp) => {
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
                <button key={st.id} className={tp.status === st.id ? `on seg-${st.id}` : ""} aria-pressed={tp.status === st.id} onClick={() => tp.status !== st.id && actions.setStatus(tp, st.id)}>
                  {st.label}
                </button>
              ))}
            </div>
            <div className="row gap-sm">
              <button className="btn btn-ghost btn-xs" onClick={() => actions.edit(section, tp)}>Edit</button>
              <button className="btn btn-ghost btn-xs c-bad" aria-label={`Delete ${tp.name}`} onClick={() => actions.remove(tp)}>✕</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
