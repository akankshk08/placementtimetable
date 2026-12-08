import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../../api/backend";
import { useProfile } from "../../api/hooks";
import type { Profile } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { useToast } from "../../components/Toast";
import { ErrorBox, Field, PageHeader, Spinner } from "../../components/ui";
import { addDays, fmtDay, today } from "../../lib/date";
import { notificationsSupported, requestNotifications } from "../../lib/notify";
import { password as pwSchema } from "../../lib/schemas";
import { Categories } from "./Categories";

export function Settings() {
  const p = useProfile();
  if (p.isLoading) return <Spinner />;
  if (p.error || !p.data) return <ErrorBox error={p.error} retry={() => p.refetch()} />;
  return (
    <div className="stack-lg">
      <PageHeader title="Settings" />
      <div className="grid-2">
        <ProfileForm profile={p.data} />
        <div className="stack-lg">
          <section className="card stack">
            <h2 className="card-title">Study categories</h2>
            <p className="small muted">Rename, recolor, add or remove your subjects.</p>
            <Categories />
          </section>
          <Notifications />
        </div>
      </div>
      <Account />
    </div>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState({
    display_name: profile.display_name,
    challenge_start: profile.challenge_start ?? today(),
    target_hours: String(profile.target_hours),
    target_score: String(profile.target_score),
    report_hour: String(profile.report_hour),
    no_excuses: profile.no_excuses,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const hours = Number(f.target_hours);
    const score = Number(f.target_score);
    if (!(hours >= 0.5 && hours <= 16)) return setErr("Daily hours must be between 0.5 and 16.");
    if (!(Number.isInteger(score) && score >= 10 && score <= 100)) return setErr("Target score must be a whole number from 10 to 100.");
    if (f.challenge_start !== profile.challenge_start && !confirm("Changing Day 1 restarts the 30-day count. Your history is kept. Continue?")) return;
    setErr("");
    setBusy(true);
    try {
      await backend.update("profiles", profile.id, {
        display_name: f.display_name.trim().slice(0, 60),
        challenge_start: f.challenge_start,
        target_hours: hours,
        target_score: score,
        report_hour: Number(f.report_hour),
        no_excuses: f.no_excuses,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      await qc.invalidateQueries({ queryKey: ["profiles"] });
      toast.success("Settings saved.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't save settings.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card stack" onSubmit={submit}>
      <h2 className="card-title">Mission settings</h2>
      <Field label="Name"><input maxLength={60} value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></Field>
      <Field label="Day 1 of the mission" hint={`Day 30: ${fmtDay(addDays(f.challenge_start, 29), { year: "numeric" })}`}>
        <input type="date" required value={f.challenge_start} onChange={(e) => setF({ ...f, challenge_start: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Daily study target (hours)"><input type="number" step={0.5} min={0.5} max={16} value={f.target_hours} onChange={(e) => setF({ ...f, target_hours: e.target.value })} /></Field>
        <Field label="Daily target score (/100)" hint="A day counts as productive at or above this"><input type="number" min={10} max={100} value={f.target_score} onChange={(e) => setF({ ...f, target_score: e.target.value })} /></Field>
      </div>
      <Field label="Daily report time">
        <select value={f.report_hour} onChange={(e) => setF({ ...f, report_hour: e.target.value })}>
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${((h + 11) % 12) + 1}:00 ${h >= 12 ? "PM" : "AM"}`}</option>)}
        </select>
      </Field>
      <label className="check">
        <input type="checkbox" checked={f.no_excuses} onChange={(e) => setF({ ...f, no_excuses: e.target.checked })} />
        <span><strong>NO EXCUSES MODE</strong> — show unfinished high-priority work, missed sessions and wasted days on the dashboard.</span>
      </label>
      <p className="tiny muted">Times use your device's timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
      {err && <p className="form-error" role="alert">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
    </form>
  );
}

function Notifications() {
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : "unsupported");
  return (
    <section className="card stack">
      <h2 className="card-title">Notifications</h2>
      <p className="small muted">Get a browser notification when your daily report is ready and when you miss a scheduled session. Works while MISSION 30 is open in a tab.</p>
      {perm === "unsupported" ? <p className="small">This browser doesn't support notifications.</p>
        : perm === "granted" ? <p className="small c-good">✓ Notifications are on.</p>
        : perm === "denied" ? <p className="small c-bad">Notifications are blocked. Allow them in your browser's site settings.</p>
        : <button className="btn btn-ghost" onClick={async () => setPerm(await requestNotifications())}>Enable notifications</button>}
    </section>
  );
}

function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwErr, setPwErr] = useState("");
  const [del, setDel] = useState({ password: "", confirm: "" });
  const [delErr, setDelErr] = useState("");
  const [busy, setBusy] = useState("");

  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    const r = pwSchema.safeParse(pw.next);
    if (!r.success) return setPwErr(r.error.issues[0].message);
    setBusy("pw");
    setPwErr("");
    try {
      await backend.auth.signIn(user!.email, pw.current).catch(() => { throw new Error("Current password is incorrect."); });
      await backend.auth.updatePassword(r.data);
      await backend.auth.signOutOthers();
      setPw({ current: "", next: "" });
      toast.success("Password changed. Other devices were logged out.");
    } catch (e2) {
      setPwErr(e2 instanceof Error ? e2.message : "Couldn't change password.");
    } finally {
      setBusy("");
    }
  };

  const exportData = async () => {
    setBusy("export");
    try {
      const tables = ["profiles", "categories", "tasks", "study_sessions", "focus_sessions", "daily_reports", "topics"] as const;
      const out: Record<string, unknown> = { exported_at: new Date().toISOString(), email: user?.email };
      for (const t of tables) out[t] = await backend.select(t, { limit: 2000 });
      const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `mission30-export-${today()}.json` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy("");
    }
  };

  const deleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (del.confirm !== "DELETE") return setDelErr('Type DELETE (in capitals) to confirm.');
    setBusy("del");
    setDelErr("");
    try {
      await backend.auth.signIn(user!.email, del.password).catch(() => { throw new Error("Password is incorrect."); });
      await backend.deleteMyAccount();
      toast.success("Your account and all data were permanently deleted.");
    } catch (e2) {
      setDelErr(e2 instanceof Error ? e2.message : "Couldn't delete the account.");
      setBusy("");
    }
  };

  return (
    <div className="grid-3-cards">
      <form className="card stack" onSubmit={changePw}>
        <h2 className="card-title">Change password</h2>
        <Field label="Current password"><input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
        <Field label="New password" error={pwErr} hint="8+ characters with letters and a number"><input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
        <button className="btn btn-ghost" disabled={busy === "pw" || !pw.current || !pw.next}>Change password</button>
      </form>
      <section className="card stack">
        <h2 className="card-title">Your data</h2>
        <p className="small muted">Signed in as <strong>{user?.email}</strong>. Download everything you've recorded as a JSON file.</p>
        <button className="btn btn-ghost" onClick={exportData} disabled={busy === "export"}>{busy === "export" ? "Preparing…" : "⬇ Export my data"}</button>
        <button className="btn btn-ghost" onClick={() => backend.auth.signOut()}>Log out</button>
      </section>
      <form className="card stack danger" onSubmit={deleteAccount}>
        <h2 className="card-title c-bad">Delete account</h2>
        <p className="small">This permanently deletes your login and <strong>all</strong> tasks, timetables, reports and progress. It cannot be undone.</p>
        <Field label="Your password"><input type="password" autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} /></Field>
        <Field label='Type "DELETE" to confirm' error={delErr}><input value={del.confirm} onChange={(e) => setDel({ ...del, confirm: e.target.value })} /></Field>
        <button className="btn btn-danger" disabled={busy === "del" || !del.password}>{busy === "del" ? "Deleting…" : "Delete my account forever"}</button>
      </form>
    </div>
  );
}
