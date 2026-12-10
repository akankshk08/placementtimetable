import { createClient, type PostgrestError } from "@supabase/supabase-js";
import type { AuthEvent, Backend, Query } from "./backend.types";
import { UserFacingError } from "./backend.types";

// Keep only "https://<project>.supabase.co": people often paste the longer
// "…/rest/v1/" address from the dashboard, which makes every login call 404.
function projectOrigin(raw: string | undefined): string | undefined {
  try {
    const u = new URL((raw ?? "").trim());
    return u.protocol === "https:" ? u.origin : undefined;
  } catch {
    return undefined;
  }
}
const url = projectOrigin(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const backendConfigured = Boolean(url && anonKey);

// Only the PUBLIC anon key is used in the browser. Row-level security in the
// database decides what each logged-in user may read or change.
const supabase = createClient(url || "https://not-configured.invalid", anonKey || "missing", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});

function friendly(err: PostgrestError | { message?: string; status?: number; code?: string } | null): never {
  const code = (err as PostgrestError | null)?.code ?? "";
  const msg = err?.message ?? "";
  if (import.meta.env.DEV) console.warn("[backend]", code, msg);
  if (code === "P0001" && msg.startsWith("Limit reached")) throw new UserFacingError(msg + ".");
  if ((code === "23514" && msg.includes("topics_section_check")) || (code === "PGRST204" && msg.includes("module")))
    throw new UserFacingError("This section needs a quick database update. Run the newest file in supabase/migrations in the Supabase SQL Editor, then try again.");
  if (code === "23514" || code === "22P02" || code === "22007" || code === "22008")
    throw new UserFacingError("Some values are not valid. Please check the form and try again.");
  if (code === "23505") throw new UserFacingError("That already exists. Try a different name.");
  if (code === "23503") throw new UserFacingError("A linked item no longer exists. Refresh and try again.");
  if (code === "PGRST301" || code === "42501" || /JWT/i.test(msg))
    throw new UserFacingError("Your session has expired. Please log in again.");
  if (/fetch|network/i.test(msg))
    throw new UserFacingError("Couldn't reach the server. Check your connection and try again.");
  throw new UserFacingError("Something went wrong on our side. Please try again.");
}

function authFriendly(err: { message: string; status?: number; code?: string }): never {
  const m = err.message.toLowerCase();
  if (err.status === 429 || m.includes("rate limit"))
    throw new UserFacingError("Too many attempts. Please wait a few minutes and try again.");
  if (m.includes("invalid login")) throw new UserFacingError("Wrong email or password.");
  if (m.includes("email not confirmed"))
    throw new UserFacingError("Please verify your email first — check your inbox for the link.");
  if (m.includes("already registered"))
    throw new UserFacingError("This email is already registered. Try logging in.");
  if (m.includes("password") && (m.includes("weak") || m.includes("at least") || m.includes("should")))
    throw new UserFacingError("Please choose a stronger password (at least 8 characters, mix letters and numbers).");
  if (m.includes("same") && m.includes("password"))
    throw new UserFacingError("New password must be different from the old one.");
  if (/fetch|network/.test(m)) throw new UserFacingError("Couldn't reach the server. Check your connection.");
  // Setup problems: say exactly what to fix (no secrets or internals are shown).
  if (/api key|apikey|secret/.test(m))
    throw new UserFacingError(
      "Setup problem: the Supabase key in Vercel is wrong. Use the PUBLIC (publishable / anon) key, then redeploy.",
    );
  if (/sending|smtp|send .*email|email .*send/.test(m))
    throw new UserFacingError(
      "Couldn't send the verification email right now. Wait a few minutes and try again (Supabase's free email has a small hourly limit).",
    );
  if (m.includes("database error"))
    throw new UserFacingError(
      "Setup problem: the database setup didn't finish. Re-run the SQL file in Supabase's SQL Editor.",
    );
  if (/signups? not allowed|signup.*disabled|email.*disabled|provider.*disabled/.test(m))
    throw new UserFacingError(
      "Sign-ups are turned off in Supabase. Turn on Authentication → Sign In / Providers → Allow new users to sign up, and enable Email.",
    );
  if (/invalid.*email|email.*invalid/.test(m))
    throw new UserFacingError("That email address was rejected. Check it and try again.");
  const ref = [err.status, err.code].filter(Boolean).join(" ");
  throw new UserFacingError(`Something went wrong. Please try again.${ref ? ` (error ${ref})` : ""}`);
}

const mapEvent = (e: string): AuthEvent =>
  (["SIGNED_IN", "SIGNED_OUT", "PASSWORD_RECOVERY", "USER_UPDATED"].includes(e) ? e : "OTHER") as AuthEvent;

function applyQuery<B>(builder: B, q: Query): B {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let b = builder as any;
  for (const [col, op, val] of q.filters ?? []) b = b[op](col, val);
  for (const o of q.order ?? []) b = b.order(o.col, { ascending: o.asc ?? true });
  b = b.limit(Math.min(q.limit ?? 1000, 2000));
  return b;
}

export const backend: Backend = {
  auth: {
    async getUser() {
      const { data } = await supabase.auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, email: u.email ?? "" } : null;
    },
    onChange(cb) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        const u = session?.user;
        // Defer: calling Supabase inside this callback can deadlock.
        setTimeout(() => cb(u ? { id: u.id, email: u.email ?? "" } : null, mapEvent(event)), 0);
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) authFriendly(error);
      return { needsConfirmation: !data.session };
    },
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) authFriendly(error);
    },
    async signOut() {
      await supabase.auth.signOut({ scope: "local" });
    },
    async signOutOthers() {
      await supabase.auth.signOut({ scope: "others" });
    },
    async resendVerification(email) {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) authFriendly(error);
    },
    async requestPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // Same response whether or not the email exists (no account enumeration),
      // but rate limits are still reported.
      if (error && (error.status === 429 || /rate/i.test(error.message))) authFriendly(error);
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) authFriendly(error);
    },
  },

  async select<T>(table: string, q: Query = {}) {
    const { data, error } = await applyQuery(supabase.from(table).select("*"), q);
    if (error) friendly(error);
    return (data ?? []) as T[];
  },
  async insert<T>(table: string, rows: Record<string, unknown>[]) {
    const { data, error } = await supabase.from(table).insert(rows).select("*");
    if (error) friendly(error);
    return (data ?? []) as T[];
  },
  async update<T>(table: string, id: string, patch: Record<string, unknown>) {
    const { data, error } = await supabase.from(table).update(patch).eq("id", id).select("*").maybeSingle();
    if (error) friendly(error);
    if (!data) throw new UserFacingError("We couldn't find that item. It may have been deleted.");
    return data as T;
  },
  async remove(table: string, id: string) {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) friendly(error);
  },
  async deleteMyAccount() {
    const { error } = await supabase.rpc("delete_my_account");
    if (error) friendly(error);
    await supabase.auth.signOut({ scope: "local" });
  },
};
