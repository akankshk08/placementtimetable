import { useState, type FormEvent } from "react";
import { useCategories, useTable } from "../../api/hooks";
import type { Category } from "../../api/types";
import { useToast } from "../../components/Toast";
import { ErrorBox, Spinner } from "../../components/ui";
import { DEFAULT_CATEGORIES } from "../../lib/constants";
import { CategoryInput } from "../../lib/schemas";

export function Categories() {
  const q = useCategories();
  const { create, update, remove } = useTable<Category>("categories");
  const toast = useToast();
  const [name, setName] = useState("");
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} />;
  const list = q.data ?? [];

  const add = (e: FormEvent) => {
    e.preventDefault();
    const color = DEFAULT_CATEGORIES[list.length % DEFAULT_CATEGORIES.length].color;
    const r = CategoryInput.safeParse({ name, color });
    if (!r.success) return toast.error(r.error.issues[0].message);
    create.mutate([{ ...r.data, sort_order: list.length }], { onSuccess: () => setName("") });
  };
  const rename = (c: Category, v: string) => {
    const r = CategoryInput.safeParse({ name: v, color: c.color });
    if (!r.success) return toast.error(r.error.issues[0].message);
    if (r.data.name !== c.name) update.mutate({ id: c.id, patch: { name: r.data.name } });
  };

  return (
    <div className="stack">
      <ul className="cat-list">
        {list.map((c) => (
          <li key={c.id}>
            <input type="color" aria-label={`Color for ${c.name}`} value={c.color} onChange={(e) => update.mutate({ id: c.id, patch: { color: e.target.value } })} />
            <input aria-label="Category name" defaultValue={c.name} maxLength={60} onBlur={(e) => rename(c, e.target.value)} />
            <button className="btn btn-ghost btn-xs c-bad" aria-label={`Delete ${c.name}`} onClick={() => confirm(`Delete "${c.name}"? Tasks and sessions keep existing but lose this subject.`) && remove.mutate(c.id)}>✕</button>
          </li>
        ))}
      </ul>
      <form className="row gap" onSubmit={add}>
        <input aria-label="New category" placeholder="New subject, e.g. System Design" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary" disabled={!name.trim() || create.isPending}>Add</button>
      </form>
    </div>
  );
}
