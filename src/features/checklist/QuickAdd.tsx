import { useMemo, useState, type FormEvent } from "react";
import { useTable } from "../../api/hooks";
import type { Category, Priority, Task } from "../../api/types";
import { useToast } from "../../components/Toast";
import { guessCategory } from "../../lib/guessCategory";

/** One-line "add a task" box — fast capture, details can be edited later. */
export function QuickAdd({ day, categories }: { day: string; categories: Category[] }) {
  const { create } = useTable<Task>("tasks");
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState("");
  const [prio, setPrio] = useState<Priority>("medium");
  // "" = Auto: the subject is guessed from the title, never silently the first category.
  const guess = useMemo(() => guessCategory(title, categories), [title, categories]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    create.mutate(
      [{ day, title: t.slice(0, 200), category_id: cat || guess?.id || null, priority: prio }],
      { onSuccess: () => { setTitle(""); setCat(""); toast.success("Task added. Now go do it."); } },
    );
  };
  return (
    <form className="quick-add" onSubmit={submit}>
      <label className="sr-only" htmlFor={`qa-${day}`}>New task</label>
      <input id={`qa-${day}`} value={title} maxLength={200} placeholder="Add a task… e.g. Solve 3 DP problems" onChange={(e) => setTitle(e.target.value)} />
      <select aria-label="Subject" value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">{title.trim() ? `Auto: ${guess?.name ?? "No subject"}` : "Auto subject"}</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select aria-label="Priority" value={prio} onChange={(e) => setPrio(e.target.value as Priority)}>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
      <button className="btn btn-primary" disabled={create.isPending || !title.trim()}>Add</button>
    </form>
  );
}
