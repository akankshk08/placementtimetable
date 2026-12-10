import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../../api/backend";
import type { Category, Profile } from "../../api/types";
import { Field } from "../../components/ui";
import { DEFAULT_CATEGORIES } from "../../lib/constants";
import { SECTIONS } from "../../lib/placement";
import { addDays, fmtDay, today } from "../../lib/date";
import { guessCategory } from "../../lib/guessCategory";

export function Onboarding({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    display_name: profile.display_name,
    challenge_start: today(),
    target_hours: "6",
    report_hour: "22",
  });
  const [tasks, setTasks] = useState(["", "", ""]);
  const [cats, setCats] = useState<Category[]>([]);

  const saveBasics = async (e: FormEvent) => {
    e.preventDefault();
    const hours = Number(form.target_hours);
    if (!(hours >= 0.5 && hours <= 16)) return setError("Daily study target must be between 0.5 and 16 hours.");
    if (form.display_name.length > 60) return setError("Name must be at most 60 characters.");
    setBusy(true);
    setError("");
    try {
      // Seed defaults only once (safe to retry).
      let existing = await backend.select<Category>("categories", { limit: 100 });
      if (existing.length === 0)
        existing = await backend.insert<Category>(
          "categories",
          DEFAULT_CATEGORIES.map((c, i) => ({ ...c, sort_order: i })),
        );
      setCats(existing);
      const topics = await backend.select("topics", { limit: 1 });
      if (topics.length === 0)
        await backend.insert(
          "topics",
          SECTIONS.filter((s) => s.starter).flatMap((s) => s.topics.map((name, i) => ({ section: s.id, name, sort_order: i }))),
        );
      await backend.update("profiles", profile.id, {
        display_name: form.display_name.trim(),
        challenge_start: form.challenge_start,
        target_hours: hours,
        report_hour: Number(form.report_hour),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const finish = async (e?: FormEvent, skip = false) => {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const rows = (skip ? [] : tasks)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((title) => ({ day: today(), title: title.slice(0, 200), category_id: guessCategory(title, cats)?.id ?? null, priority: "high" }));
      if (rows.length) await backend.insert("tasks", rows);
      await backend.update("profiles", profile.id, { onboarded_at: new Date().toISOString() });
      await qc.invalidateQueries();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-glow" aria-hidden />
      <main className="auth-card onboarding">
        <p className="eyebrow">Step {step} of 2</p>
        {step === 1 ? (
          <form className="stack" onSubmit={saveBasics}>
            <h1>Mission briefing</h1>
            <p className="muted">Set up your 30-day comeback. You can change all of this later in Settings.</p>
            <Field label="What should we call you?">
              <input value={form.display_name} maxLength={60} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Your name" />
            </Field>
            <Field label="Day 1 of your mission" hint={`Day 30 will be ${fmtDay(addDays(form.challenge_start, 29), { year: "numeric" })}`}>
              <input type="date" value={form.challenge_start} required onChange={(e) => setForm({ ...form, challenge_start: e.target.value })} />
            </Field>
            <div className="grid-2">
              <Field label="Daily study target (hours)">
                <input type="number" min={0.5} max={16} step={0.5} value={form.target_hours} onChange={(e) => setForm({ ...form, target_hours: e.target.value })} />
              </Field>
              <Field label="Daily report time">
                <select value={form.report_hour} onChange={(e) => setForm({ ...form, report_hour: e.target.value })}>
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>{`${((h + 11) % 12) + 1}:00 ${h >= 12 ? "PM" : "AM"}`}</option>
                  ))}
                </select>
              </Field>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Setting up…" : "Continue"}</button>
          </form>
        ) : (
          <form className="stack" onSubmit={finish}>
            <h1>Your first 3 tasks</h1>
            <p className="muted">Don't over-plan. What are 3 things you will finish <strong>today</strong>?</p>
            {tasks.map((t, i) => (
              <Field key={i} label={`Task ${i + 1}`}>
                <input value={t} maxLength={200} placeholder={["Solve 3 array problems", "Revise DBMS normalization", "20 aptitude questions"][i]} onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? e.target.value : x)))} />
              </Field>
            ))}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Launching…" : "Launch Mission"}</button>
            <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => finish(undefined, true)}>
              Skip for now
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
