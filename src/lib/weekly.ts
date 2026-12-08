// Weekly analysis + the Day-30 final report, built only from per-day stats
// that themselves come from real records.
import type { DayStats, MissReason } from "../api/types";

export interface WeekSummary {
  index: number; // 1-based week number
  days: string[]; // challenge days in this week that have started
  complete: boolean; // all days of the week are in the past
  studyMinutes: number;
  tasksPlanned: number;
  tasksCompleted: number;
  completionPct: number;
  sessionsPlanned: number;
  sessionsCompleted: number;
  avgScore: number;
  targetDays: number;
  best: { day: string; score: number } | null;
  worst: { day: string; score: number } | null;
  subjects: { name: string; color: string; minutes: number; planned: number; done: number }[];
}

export const MISS_REASON_LABELS: Record<MissReason, string> = {
  procrastination: "Procrastination",
  social_media: "Social media distraction",
  oversleeping: "Oversleeping",
  too_difficult: "Task was too difficult",
  time_management: "Poor time management",
  unexpected_work: "Unexpected work",
  other: "Other",
};

const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100));

export function summarizeWeek(
  index: number,
  weekDays: string[],
  stats: Record<string, DayStats>,
  met: Record<string, boolean>,
  todayDay: string,
): WeekSummary {
  const days = weekDays.filter((d) => d <= todayDay);
  const list = days.map((d) => stats[d]).filter(Boolean);
  const sum = (f: (s: DayStats) => number) => list.reduce((a, s) => a + f(s), 0);
  const tasksPlanned = sum((s) => s.tasksPlanned);
  const tasksCompleted = sum((s) => s.tasksCompleted);
  const sessionsPlanned = sum((s) => s.sessionsPlanned);
  const sessionsCompleted = sum((s) => s.sessionsCompleted);
  // best/worst only among finished days (today is still in progress)
  const finished = list.filter((s) => s.day < todayDay);
  const sorted = [...finished].sort((a, b) => b.score - a.score || b.studyMinutes - a.studyMinutes);

  const subj = new Map<string, WeekSummary["subjects"][number]>();
  for (const s of list)
    for (const x of s.subjects) {
      const cur = subj.get(x.name) ?? { name: x.name, color: x.color, minutes: 0, planned: 0, done: 0 };
      cur.minutes += x.minutes;
      cur.planned += x.tasksPlanned;
      cur.done += x.tasksCompleted;
      subj.set(x.name, cur);
    }

  return {
    index,
    days,
    complete: weekDays.every((d) => d < todayDay),
    studyMinutes: sum((s) => s.studyMinutes),
    tasksPlanned,
    tasksCompleted,
    completionPct: pct(tasksCompleted, tasksPlanned),
    sessionsPlanned,
    sessionsCompleted,
    avgScore: finished.length ? Math.round(finished.reduce((a, s) => a + s.score, 0) / finished.length) : 0,
    targetDays: days.filter((d) => d < todayDay && met[d]).length,
    best: sorted[0] ? { day: sorted[0].day, score: sorted[0].score } : null,
    worst: sorted.length > 1 ? { day: sorted.at(-1)!.day, score: sorted.at(-1)!.score } : null,
    subjects: [...subj.values()].sort((a, b) => b.minutes - a.minutes),
  };
}

export function splitWeeks(days: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7));
  return out;
}

export interface Comparison {
  hours: number; // delta in hours
  completion: number; // delta in percentage points
  score: number; // delta in points
}

export function compareWeeks(cur: WeekSummary, prev: WeekSummary | undefined): Comparison | null {
  if (!prev || prev.days.length === 0) return null;
  // Compare per-day averages so a partial current week is fair.
  const perDay = (w: WeekSummary) => w.studyMinutes / 60 / Math.max(1, w.days.length);
  return {
    hours: Math.round((perDay(cur) - perDay(prev)) * 10) / 10,
    completion: cur.completionPct - prev.completionPct,
    score: cur.avgScore - prev.avgScore,
  };
}

/** Practical, rule-based suggestions derived from the actual week. */
export function suggestionsFor(
  w: WeekSummary,
  targetHours: number,
  reasons: MissReason[],
): { attention: string[]; suggestions: string[] } {
  const attention: string[] = [];
  const suggestions: string[] = [];
  const nDays = Math.max(1, w.days.length);
  const avgHours = w.studyMinutes / 60 / nDays;

  if (w.tasksPlanned === 0 && w.sessionsPlanned === 0 && w.studyMinutes === 0) {
    return {
      attention: ["No activity was recorded this week."],
      suggestions: [
        "Start small: add 3 tasks for tomorrow and one 25-minute focus session. Momentum beats perfect plans.",
      ],
    };
  }

  if (w.tasksPlanned > 0 && w.completionPct < 60) {
    const avgDone = Math.max(1, Math.round(w.tasksCompleted / nDays));
    attention.push(`Task completion was ${w.completionPct}% (${w.tasksCompleted}/${w.tasksPlanned}).`);
    suggestions.push(
      `You finish about ${avgDone} task${avgDone > 1 ? "s" : ""} a day. Plan ${avgDone + 1} focused tasks per day next week instead of a long list — finish, then add more.`,
    );
  }
  if (w.sessionsPlanned > 0) {
    const adherence = pct(w.sessionsCompleted, w.sessionsPlanned);
    if (adherence < 70) {
      attention.push(`Only ${adherence}% of timetable sessions were completed.`);
      suggestions.push(
        "Your timetable is too ambitious. Cut it to the sessions you actually kept, and put your hardest subject in your first session of the day.",
      );
    }
  }
  if (avgHours < targetHours) {
    attention.push(`Average study time ${avgHours.toFixed(1)}h/day vs your ${targetHours}h target.`);
    suggestions.push(
      `Add one 50-minute Deep Work block every day — that alone adds ~${Math.round((50 * 7) / 60)}h a week.`,
    );
  }
  const weakest = w.subjects.filter((s) => s.planned > 0 || s.minutes > 0).sort((a, b) => a.minutes - b.minutes)[0];
  if (weakest && w.subjects.length > 1 && weakest.minutes < 60) {
    attention.push(`${weakest.name} got only ${weakest.minutes} minutes.`);
    suggestions.push(`Schedule at least two dedicated ${weakest.name} sessions next week.`);
  }
  if (w.worst && w.best && w.best.score - w.worst.score >= 30) {
    suggestions.push(
      "Your best and worst days differ a lot. Copy your best day's timetable as the template for the rest of the week.",
    );
  }

  const counts = new Map<MissReason, number>();
  for (const r of reasons) counts.set(r, (counts.get(r) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const byReason: Partial<Record<MissReason, string>> = {
    procrastination: "Procrastination was your top reason. Use the 5-minute rule: start the Focus timer before you feel ready.",
    social_media: "Social media was your top distraction. Keep your phone in another room during focus sessions, or use an app blocker.",
    oversleeping: "Oversleeping cost you time. Fix a wake-up time and put your first session 30 minutes after it.",
    too_difficult: "Tasks felt too difficult. Break each hard task into 25-minute steps and review the concept first.",
    time_management: "Time management was the issue. Plan tomorrow's timetable every night before you close the report.",
    unexpected_work: "Unexpected work came up. Leave one empty buffer slot in your timetable each day.",
  };
  if (top && byReason[top]) suggestions.push(byReason[top]!);

  if (suggestions.length === 0)
    suggestions.push("Strong week. Raise your daily target by 30 minutes and keep the same routine.");
  return { attention, suggestions };
}

export interface FinalReport {
  totalHours: number;
  totalTasks: number;
  totalPlanned: number;
  targetDays: number;
  bestStreak: number;
  firstWeek: WeekSummary;
  lastWeek: WeekSummary;
  scoreChange: number;
  hoursPerDayChange: number;
}

export function buildFinalReport(weeks: WeekSummary[], bestStreak: number): FinalReport | null {
  const used = weeks.filter((w) => w.days.length > 0);
  if (used.length === 0) return null;
  const first = used[0];
  const last = used.at(-1)!;
  const perDay = (w: WeekSummary) => w.studyMinutes / 60 / Math.max(1, w.days.length);
  return {
    totalHours: Math.round((used.reduce((a, w) => a + w.studyMinutes, 0) / 60) * 10) / 10,
    totalTasks: used.reduce((a, w) => a + w.tasksCompleted, 0),
    totalPlanned: used.reduce((a, w) => a + w.tasksPlanned, 0),
    targetDays: used.reduce((a, w) => a + w.targetDays, 0),
    bestStreak,
    firstWeek: first,
    lastWeek: last,
    scoreChange: last.avgScore - first.avgScore,
    hoursPerDayChange: Math.round((perDay(last) - perDay(first)) * 10) / 10,
  };
}
