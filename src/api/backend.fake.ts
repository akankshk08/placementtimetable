// IN-MEMORY FAKE BACKEND — used ONLY by `vite --mode e2e` for automated UI tests.
// It is never included in a production build (see vite.config.ts alias).
import type { AuthEvent, AuthUser, Backend, Filter, Query } from "./backend.types";
import { UserFacingError } from "./backend.types";
import type { TableName } from "./types";

export const backendConfigured = true;
export const FAKE_BACKEND_MARKER = "FAKE_BACKEND_E2E_ONLY";

type Row = Record<string, unknown> & { id: string; user_id?: string };
const KEY = "m30_fake_db";
interface Store {
  users: { id: string; email: string; password: string }[];
  session: string | null;
  tables: Record<string, Row[]>;
}
const load = (): Store =>
  JSON.parse(localStorage.getItem(KEY) ?? "null") ?? { users: [], session: null, tables: {} };
const save = (s: Store) => localStorage.setItem(KEY, JSON.stringify(s));
const listeners = new Set<(u: AuthUser | null, e: AuthEvent) => void>();
const emit = (u: AuthUser | null, e: AuthEvent) => listeners.forEach((l) => setTimeout(() => l(u, e), 0));

const DEFAULTS: Partial<Record<TableName, Record<string, unknown>>> = {
  categories: { color: "#338ced", sort_order: 0 },
  study_sessions: { description: "", priority: "medium", completed_at: null, actual_minutes: null, category_id: null },
  tasks: { priority: "medium", est_minutes: 30, deadline: null, status: "pending", notes: "", completed_at: null, carried_to: null, carried_from: null, category_id: null },
  focus_sessions: { completed: false, category_id: null, task_id: null, study_session_id: null },
  daily_reports: { late: false, miss_reasons: [], other_reason: "", notes: "" },
  topics: { module: "", status: "not_started", notes: "", target_date: null, sort_order: 0 },
};

function currentUser(s: Store): AuthUser | null {
  const u = s.users.find((x) => x.id === s.session);
  return u ? { id: u.id, email: u.email } : null;
}
function requireUser(s: Store): string {
  const u = currentUser(s);
  if (!u) throw new UserFacingError("Your session has expired. Please log in again.");
  return u.id;
}
function match(r: Row, [col, op, v]: Filter): boolean {
  const x = r[col] as string | number | boolean | null;
  switch (op) {
    case "eq": return x === v;
    case "neq": return x !== v;
    case "is": return x === v;
    case "gte": return x !== null && v !== null && x >= v;
    case "lte": return x !== null && v !== null && x <= v;
    case "gt": return x !== null && v !== null && x > v;
    case "lt": return x !== null && v !== null && x < v;
  }
}

export const backend: Backend = {
  auth: {
    async getUser() { return currentUser(load()); },
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signUp(email, password) {
      const s = load();
      if (s.users.some((u) => u.email === email)) throw new UserFacingError("This email is already registered. Try logging in.");
      const id = crypto.randomUUID();
      s.users.push({ id, email, password });
      s.tables.profiles = [...(s.tables.profiles ?? []), { id, display_name: "", challenge_start: null, target_score: 70, target_hours: 6, report_hour: 22, timezone: "UTC", no_excuses: true, onboarded_at: null }];
      s.session = id;
      save(s);
      emit({ id, email }, "SIGNED_IN");
      return { needsConfirmation: false };
    },
    async signIn(email, password) {
      const s = load();
      const u = s.users.find((x) => x.email === email && x.password === password);
      if (!u) throw new UserFacingError("Wrong email or password.");
      s.session = u.id; save(s); emit({ id: u.id, email }, "SIGNED_IN");
    },
    async signOut() { const s = load(); s.session = null; save(s); emit(null, "SIGNED_OUT"); },
    async signOutOthers() {},
    async resendVerification() {},
    async requestPasswordReset() {},
    async updatePassword(password) {
      const s = load(); const id = requireUser(s);
      s.users = s.users.map((u) => (u.id === id ? { ...u, password } : u)); save(s);
    },
  },
  async select<T>(table: TableName, q: Query = {}) {
    const s = load(); const uid = requireUser(s);
    let rows = (s.tables[table] ?? []).filter((r) => (table === "profiles" ? r.id === uid : r.user_id === uid));
    for (const f of q.filters ?? []) rows = rows.filter((r) => match(r, f));
    for (const o of [...(q.order ?? [])].reverse())
      rows = [...rows].sort((a, b) => (String(a[o.col]) < String(b[o.col]) ? -1 : String(a[o.col]) > String(b[o.col]) ? 1 : 0) * (o.asc === false ? -1 : 1));
    return rows.slice(0, q.limit ?? 1000) as T[];
  },
  async insert<T>(table: TableName, rows: Record<string, unknown>[]) {
    const s = load(); const uid = requireUser(s);
    const out = rows.map((r) => ({ ...DEFAULTS[table], ...r, id: crypto.randomUUID(), user_id: uid, created_at: new Date().toISOString(), generated_at: new Date().toISOString() }) as Row);
    s.tables[table] = [...(s.tables[table] ?? []), ...out]; save(s);
    return out as T[];
  },
  async update<T>(table: TableName, id: string, patch: Record<string, unknown>) {
    const s = load(); const uid = requireUser(s);
    const list = s.tables[table] ?? [];
    const i = list.findIndex((r) => r.id === id && (table === "profiles" ? r.id === uid : r.user_id === uid));
    if (i < 0) throw new UserFacingError("We couldn't find that item. It may have been deleted.");
    list[i] = { ...list[i], ...patch }; save(s);
    return list[i] as T;
  },
  async remove(table: TableName, id: string) {
    const s = load(); const uid = requireUser(s);
    s.tables[table] = (s.tables[table] ?? []).filter((r) => !(r.id === id && r.user_id === uid)); save(s);
  },
  async deleteMyAccount() {
    const s = load(); const uid = requireUser(s);
    s.users = s.users.filter((u) => u.id !== uid);
    for (const t of Object.keys(s.tables)) s.tables[t] = s.tables[t].filter((r) => r.user_id !== uid && r.id !== uid);
    s.session = null; save(s); emit(null, "SIGNED_OUT");
  },
};
