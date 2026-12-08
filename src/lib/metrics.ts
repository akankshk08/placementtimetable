// Pure functions that turn REAL recorded rows into stats. Nothing here guesses
// or estimates: a task counts only if its status is "completed", time counts only
// if it was logged on a completed timetable session or recorded by the focus timer.
import type {
  Category,
  DayStats,
  FocusSession,
  Profile,
  StudySession,
  SubjectStat,
  Task,
} from "../api/types";
import { timeToMinutes } from "./date";

export interface DayInput {
  day: string;
  tasks: Task[];
  sessions: StudySession[];
  focus: FocusSession[];
  categories: Category[];
  targetHours: number;
}

export function sessionDuration(s: Pick<StudySession, "start_time" | "end_time">): number {
  return Math.max(0, timeToMinutes(s.end_time) - timeToMinutes(s.start_time));
}

/** Minutes logged on a completed timetable session (user-confirmed actual time). */
export function sessionLoggedMinutes(s: StudySession): number {
  if (!s.completed_at) return 0;
  return s.actual_minutes ?? sessionDuration(s);
}

const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100));

/**
 * Score out of 100:
 *   tasks done %   × 50
 *   timetable kept × 30
 *   hours vs target × 20 (capped at 100%)
 * Weights shift to whatever was actually planned, so an empty timetable
 * doesn't count against you, but doing nothing scores 0.
 */
export function computeScore(parts: {
  tasksPlanned: number;
  completionPct: number;
  sessionsPlanned: number;
  adherencePct: number | null;
  studyMinutes: number;
  targetHours: number;
}): number {
  const items: [number, number][] = [];
  if (parts.tasksPlanned > 0) items.push([0.5, parts.completionPct / 100]);
  if (parts.sessionsPlanned > 0 && parts.adherencePct !== null)
    items.push([0.3, parts.adherencePct / 100]);
  const targetMin = Math.max(30, parts.targetHours * 60);
  items.push([0.2, Math.min(1, parts.studyMinutes / targetMin)]);
  const totalW = items.reduce((s, [w]) => s + w, 0);
  const v = items.reduce((s, [w, x]) => s + w * x, 0) / totalW;
  return Math.round(Math.max(0, Math.min(1, v)) * 100);
}

export function computeDayStats(input: DayInput): DayStats {
  const { day, categories, targetHours } = input;
  const tasks = input.tasks.filter((t) => t.day === day);
  const sessions = input.sessions.filter((s) => s.day === day);
  const focus = input.focus.filter((f) => f.day === day);
  const completedSessionIds = new Set(sessions.filter((s) => s.completed_at).map((s) => s.id));

  const tasksCompleted = tasks.filter((t) => t.status === "completed").length;
  const tasksInProgress = tasks.filter((t) => t.status === "in_progress").length;
  const sessionsCompleted = completedSessionIds.size;

  // Focus time linked to a completed timetable session is already inside that
  // session's logged minutes — count it once.
  const countedFocus = focus.filter(
    (f) => !(f.study_session_id && completedSessionIds.has(f.study_session_id)),
  );
  const focusMinutes = Math.round(focus.reduce((s, f) => s + f.actual_seconds, 0) / 60);
  const sessionMinutes = sessions.reduce((s, x) => s + sessionLoggedMinutes(x), 0);
  const unlinkedFocusMinutes = countedFocus.reduce((s, f) => s + f.actual_seconds, 0) / 60;
  const studyMinutes = Math.round(sessionMinutes + unlinkedFocusMinutes);

  // Subject-wise performance
  const subj = new Map<string, SubjectStat>();
  const keyOf = (id: string | null) => id ?? "none";
  const ensure = (id: string | null) => {
    const k = keyOf(id);
    if (!subj.has(k)) {
      const c = categories.find((x) => x.id === id);
      subj.set(k, {
        categoryId: id,
        name: c?.name ?? "Uncategorised",
        color: c?.color ?? "#a08a78",
        tasksPlanned: 0,
        tasksCompleted: 0,
        minutes: 0,
      });
    }
    return subj.get(k)!;
  };
  for (const t of tasks) {
    const s = ensure(t.category_id);
    s.tasksPlanned++;
    if (t.status === "completed") s.tasksCompleted++;
  }
  for (const x of sessions) {
    const m = sessionLoggedMinutes(x);
    if (m > 0) ensure(x.category_id).minutes += m;
  }
  for (const f of countedFocus) ensure(f.category_id).minutes += f.actual_seconds / 60;
  const subjects = [...subj.values()]
    .map((s) => ({ ...s, minutes: Math.round(s.minutes) }))
    .sort((a, b) => b.minutes - a.minutes || b.tasksPlanned - a.tasksPlanned);

  // Most productive single block of real study time
  const blocks = [
    ...sessions
      .filter((s) => s.completed_at)
      .map((s) => ({ title: s.title, minutes: sessionLoggedMinutes(s) })),
    ...countedFocus.map((f) => ({
      title: `Focus session (${f.kind === "deep" ? "deep work" : f.kind})`,
      minutes: Math.round(f.actual_seconds / 60),
    })),
  ].sort((a, b) => b.minutes - a.minutes);

  const adherencePct = sessions.length ? pct(sessionsCompleted, sessions.length) : null;
  const completionPct = pct(tasksCompleted, tasks.length);

  return {
    day,
    tasksPlanned: tasks.length,
    tasksCompleted,
    tasksInProgress,
    tasksIncomplete: tasks.length - tasksCompleted,
    completionPct,
    sessionsPlanned: sessions.length,
    sessionsCompleted,
    adherencePct,
    studyMinutes,
    focusMinutes,
    focusSessionsCompleted: focus.filter((f) => f.completed).length,
    subjects,
    mostProductive: blocks[0] && blocks[0].minutes > 0 ? blocks[0] : null,
    missedTasks: tasks
      .filter((t) => t.status !== "completed")
      .map((t) => ({ title: t.title, priority: t.priority })),
    carriedForward: tasks
      .filter((t) => t.status !== "completed" && t.carried_to)
      .map((t) => ({ title: t.title, to: t.carried_to! })),
    score: computeScore({
      tasksPlanned: tasks.length,
      completionPct,
      sessionsPlanned: sessions.length,
      adherencePct,
      studyMinutes,
      targetHours,
    }),
    hasActivity: tasks.length + sessions.length + focus.length > 0,
  };
}

export function statusFor(score: number): { label: string; tone: "good" | "warn" | "bad" } {
  if (score >= 85) return { label: "EXCELLENT. MISSION ON TRACK.", tone: "good" };
  if (score >= 70) return { label: "GOOD, BUT ROOM FOR IMPROVEMENT.", tone: "good" };
  if (score >= 50) return { label: "AVERAGE. PUSH HARDER TOMORROW.", tone: "warn" };
  return { label: "BELOW TARGET. TOMORROW IS YOUR COMEBACK.", tone: "bad" };
}

export function targetMet(score: number, profile: Pick<Profile, "target_score">): boolean {
  return score >= profile.target_score;
}

/**
 * Streaks over the challenge days. `met` maps each day to whether the daily
 * target was achieved. Today counts if already met; an unfinished today does
 * not break the streak (the day isn't over yet).
 */
export function computeStreaks(
  days: string[],
  met: Record<string, boolean>,
  todayDay: string,
): { current: number; best: number; wasted: number } {
  let best = 0;
  let run = 0;
  let wasted = 0;
  for (const d of days) {
    if (d > todayDay) break;
    if (met[d]) {
      run++;
      best = Math.max(best, run);
    } else if (d < todayDay) {
      wasted++;
      run = 0;
    }
  }
  return { current: run, best, wasted };
}

export const BADGES = [
  { id: "3", need: 3, name: "Ignition", desc: "3 consecutive productive days", icon: "flame" },
  { id: "7", need: 7, name: "Consistency", desc: "7-day consistency streak", icon: "bolt" },
  { id: "15", need: 15, name: "Unstoppable", desc: "15-day consistency streak", icon: "star" },
] as const;
