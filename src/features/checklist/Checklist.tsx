import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../../api/backend";
import { useCategories, useLateCompletedTasks, useOverdueTasks, useTable, useTasks } from "../../api/hooks";
import type { Task } from "../../api/types";
import { DayNav } from "../../components/DayNav";
import { useToast } from "../../components/Toast";
import { Empty, ErrorBox, PageHeader, ProgressBar, Spinner } from "../../components/ui";
import { nowMinutes, timeToMinutes, today } from "../../lib/date";
import { useNow } from "../../lib/useNow";
import { QuickAdd } from "./QuickAdd";
import { RescheduleForm, TaskForm } from "./TaskForm";
import { TaskItem, type TaskActions } from "./TaskItem";

const PRIO_ORDER = { high: 0, medium: 1, low: 2 };
const byPriority = (a: Task, b: Task) => PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority];

export function Checklist() {
  const now = useNow(60_000);
  const todayDay = today(now);
  const [day, setDay] = useState(todayDay);
  const cats = useCategories();
  const q = useTasks(day, day);
  const overdue = useOverdueTasks(todayDay);
  const lateDoneQ = useLateCompletedTasks(todayDay);
  const { create, update, remove } = useTable<Task>("tasks");
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [moving, setMoving] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);

  if (q.isLoading || cats.isLoading) return <Spinner />;
  if (q.error || cats.error) return <ErrorBox error={q.error ?? cats.error} retry={() => q.refetch()} />;

  const categories = cats.data ?? [];
  const tasks = (q.data ?? []).slice().sort(byPriority);
  const completed = tasks.filter((t) => t.status === "completed");
  const inProgress = tasks.filter((t) => t.status === "in_progress");
  const notDone = tasks.filter((t) => t.status === "pending");
  const earlier = day === todayDay ? (overdue.data ?? []).slice().sort(byPriority) : [];
  // Earlier-day tasks finished today: shown under COMPLETED today, still counted on their own day.
  const lateDone = day === todayDay ? (lateDoneQ.data ?? []) : [];
  const pct = tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0;
  const catOf = (id: string | null) => categories.find((c) => c.id === id);
  const deadlinePassed = (t: Task) => t.day < todayDay || (t.day === todayDay && !!t.deadline && timeToMinutes(t.deadline) < nowMinutes(now));

  const actions: TaskActions = {
    toggle: (t) =>
      update.mutate({
        id: t.id,
        patch: t.status === "completed"
          ? { status: "pending", completed_at: null }
          : { status: "completed", completed_at: new Date().toISOString() },
      }, { onSuccess: () => t.status !== "completed" && toast.success("Done! Dashboard updated.") }),
    start: (t) => update.mutate({ id: t.id, patch: { status: "in_progress" } }),
    pause: (t) => update.mutate({ id: t.id, patch: { status: "pending" } }),
    edit: (t) => setEditing(t),
    reschedule: (t) => setMoving(t),
    remove: (t) => confirm(`Delete "${t.title}"? Deleting removes it from your reports' history.`) && remove.mutate(t.id),
  };

  const reschedule = async (t: Task, to: string) => {
    setBusy(true);
    try {
      await backend.insert("tasks", [{
        day: to, title: t.title, category_id: t.category_id, priority: t.priority,
        est_minutes: t.est_minutes, deadline: t.deadline, notes: t.notes, carried_from: t.id,
      }]);
      await backend.update("tasks", t.id, { carried_to: to, status: t.status === "in_progress" ? "pending" : t.status });
      await qc.invalidateQueries({ queryKey: ["tasks"] });
      setMoving(null);
      toast.success("Rescheduled. The original stays as not completed.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reschedule.");
    } finally {
      setBusy(false);
    }
  };

  const save = (v: Record<string, unknown>) => {
    const opts = { onSuccess: () => { setEditing(null); toast.success("Task saved."); } };
    if (editing && editing !== "new") update.mutate({ id: editing.id, patch: v }, opts);
    else create.mutate([v], opts);
  };

  const list = (items: Task[], showDay = false) => (
    <ul className="task-list">
      {items.map((t) => (
        <TaskItem key={t.id} t={t} cat={catOf(t.category_id) ?? undefined} actions={actions} showDay={showDay} overdueDeadline={deadlinePassed(t)} />
      ))}
    </ul>
  );

  return (
    <div className="stack-lg">
      <PageHeader title="Daily Checklist" subtitle={`${completed.length} of ${tasks.length} tasks done · ${pct}%`}>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>+ New task</button>
      </PageHeader>
      <DayNav day={day} onChange={setDay} />
      <ProgressBar value={pct} tone="good" label="Checklist completion" />
      <div className="card"><QuickAdd day={day} categories={categories} /></div>

      {tasks.length === 0 && earlier.length === 0 && lateDone.length === 0 ? (
        <div className="card">
          <Empty icon="note" title="No tasks for this day yet">
            <p className="muted">Add 3–5 tasks you can actually finish. Small and done beats big and planned.</p>
          </Empty>
        </div>
      ) : (
        <div className="lanes">
          <section className="card lane lane-bad" aria-labelledby="lane-nc">
            <h2 id="lane-nc"><span><span className="lane-dot dot-bad" aria-hidden /> NOT COMPLETED</span> <span className="count">{notDone.length + earlier.length}</span></h2>
            {notDone.length === 0 && earlier.length === 0 && <p className="muted small">Nothing left here.</p>}
            {list(notDone)}
            {earlier.length > 0 && (
              <>
                <h3 className="small-title c-bad">Unfinished from earlier days — finish or reschedule</h3>
                {list(earlier, true)}
              </>
            )}
          </section>
          <section className="card lane lane-warn" aria-labelledby="lane-ip">
            <h2 id="lane-ip"><span><span className="lane-dot dot-warn" aria-hidden /> IN PROGRESS</span> <span className="count">{inProgress.length}</span></h2>
            {inProgress.length === 0 ? <p className="muted small">Press "Start" on a task to work on it.</p> : list(inProgress)}
          </section>
          <section className="card lane lane-good" aria-labelledby="lane-c">
            <h2 id="lane-c"><span><span className="lane-dot dot-good" aria-hidden /> COMPLETED</span> <span className="count">{completed.length + lateDone.length}</span></h2>
            {completed.length === 0 && lateDone.length === 0 && <p className="muted small">Tick a task when it's truly done.</p>}
            {list(completed)}
            {lateDone.length > 0 && (
              <>
                <h3 className="small-title">Finished today from earlier days</h3>
                {list(lateDone, true)}
              </>
            )}
          </section>
        </div>
      )}

      {editing && (
        <TaskForm day={day} categories={categories} initial={editing === "new" ? undefined : editing} busy={create.isPending || update.isPending} onSave={save} onClose={() => setEditing(null)} />
      )}
      {moving && <RescheduleForm task={moving} busy={busy} onClose={() => setMoving(null)} onSave={(d) => reschedule(moving, d)} />}
    </div>
  );
}
