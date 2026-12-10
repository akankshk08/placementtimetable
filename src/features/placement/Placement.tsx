import { useState } from "react";
import { useTable, useTopics } from "../../api/hooks";
import type { Section, Topic } from "../../api/types";
import { Icon } from "../../components/Icon";
import { useToast } from "../../components/Toast";
import { ErrorBox, PageHeader, ProgressBar, Spinner } from "../../components/ui";
import { PLACEMENT_GROUPS, missingCurriculum, sectionById } from "../../lib/placement";
import { BlockCard, pctDone, type TopicActions } from "./BlockCard";
import { TopicForm } from "./TopicForm";

export function Placement() {
  const q = useTopics();
  const { create, update, remove } = useTable<Topic>("topics");
  const toast = useToast();
  const [editing, setEditing] = useState<{ section: Section; topic?: Topic } | null>(null);
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} retry={() => q.refetch()} />;
  const topics = q.data ?? [];
  const totalDone = topics.filter((x) => x.status === "completed").length;
  const nextOrder = (s: Section) => topics.filter((x) => x.section === s).length;

  const actions: TopicActions = {
    busy: create.isPending,
    add: (section) => setEditing({ section }),
    edit: (section, topic) => setEditing({ section, topic }),
    setStatus: (t, status) => update.mutate({ id: t.id, patch: { status } }),
    remove: (t) => confirm(`Delete topic "${t.name}"?`) && remove.mutate(t.id),
    addMissing: (section) => {
      const def = sectionById(section);
      const have = topics.filter((x) => x.section === section);
      // Plain suggestion lists are offered only while empty; curricula add just what's missing.
      if (!def.modules && have.length > 0) return;
      const rows = missingCurriculum(def, have);
      if (rows.length === 0) return;
      create.mutate(rows.map((r) => ({ ...r, section })), {
        onSuccess: () => toast.success(`${rows.length} ${def.name} topics added.`),
      });
    },
  };

  return (
    <div className="stack-lg">
      <PageHeader title="Placement Preparation" subtitle={`${totalDone}/${topics.length} topics completed overall`} />

      <nav className="placement-overview" aria-label="Placement sections">
        {PLACEMENT_GROUPS.map((g) => (
          <div key={g.id} className="overview-group">
            <p className="eyebrow">{g.name} <span className="muted">· {g.blurb}</span></p>
            <div className="section-summary">
              {g.blocks.map((b) => {
                const list = topics.filter((x) => b.sections.includes(x.section));
                const pct = pctDone(list);
                return (
                  <a key={b.id} href={`#blk-${b.id}`} className="card mini-sec">
                    <Icon name={b.icon} size={20} />
                    <strong>{b.name}</strong>
                    <span className="big">{pct}%</span>
                    <ProgressBar value={pct} tone="good" label={`${b.name} progress`} />
                    <span className="tiny muted">{list.length ? `${list.filter((x) => x.status === "completed").length}/${list.length} topics` : "Not set up yet"}</span>
                  </a>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {PLACEMENT_GROUPS.map((g) => (
        <section key={g.id} className="stack placement-group" aria-labelledby={`grp-${g.id}`}>
          <h2 id={`grp-${g.id}`} className="group-title">{g.name} <span className="muted">{g.blurb}</span></h2>
          {g.blocks.map((b) => <BlockCard key={b.id} block={b} topics={topics} actions={actions} />)}
        </section>
      ))}

      {editing && (
        <TopicForm
          topic={editing.topic}
          sectionName={sectionById(editing.section).name}
          modules={(sectionById(editing.section).modules ?? []).map((m) => m.title)}
          busy={create.isPending || update.isPending}
          onClose={() => setEditing(null)}
          onSave={(v) => {
            const opts = { onSuccess: () => { setEditing(null); toast.success("Topic saved."); } };
            if (editing.topic) update.mutate({ id: editing.topic.id, patch: v }, opts);
            else create.mutate([{ ...v, section: editing.section, sort_order: Math.min(999, nextOrder(editing.section)) }], opts);
          }}
        />
      )}
    </div>
  );
}
