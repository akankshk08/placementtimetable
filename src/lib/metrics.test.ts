import { describe, expect, it } from "vitest";
import type { FocusSession, StudySession, Task } from "../api/types";
import { computeDayStats, computeScore, computeStreaks, statusFor } from "./metrics";
import { addDays, challengeDays, dayNumber } from "./date";
import { compareWeeks, splitWeeks, suggestionsFor, summarizeWeek } from "./weekly";

const D = "2026-12-07";
let n = 0;
const task = (p: Partial<Task> = {}): Task => ({
  id: `t${++n}`, day: D, title: `Task ${n}`, category_id: "c1", priority: "medium", est_minutes: 30,
  deadline: null, status: "pending", notes: "", completed_at: null, carried_to: null, carried_from: null, ...p,
});
const done = (p: Partial<Task> = {}) => task({ status: "completed", completed_at: "2026-12-07T10:00:00Z", ...p });
const session = (p: Partial<StudySession> = {}): StudySession => ({
  id: `s${++n}`, day: D, start_time: "09:00:00", end_time: "10:30:00", title: "Arrays", description: "",
  category_id: "c1", priority: "high", completed_at: null, actual_minutes: null, ...p,
});
const focus = (p: Partial<FocusSession> = {}): FocusSession => ({
  id: `f${++n}`, day: D, kind: "focus", planned_minutes: 25, actual_seconds: 1500, started_at: "", ended_at: "",
  completed: true, category_id: "c2", task_id: null, study_session_id: null, ...p,
});
const cats = [
  { id: "c1", name: "DSA", color: "#338ced", sort_order: 0 },
  { id: "c2", name: "Aptitude", color: "#e76624", sort_order: 1 },
];

describe("computeDayStats", () => {
  it("uses only recorded activity", () => {
    const tasks = [done(), done(), task(), task({ status: "in_progress" }), task({ day: "2026-12-06" })];
    const s = computeDayStats({ day: D, tasks, sessions: [], focus: [], categories: cats, targetHours: 6 });
    expect(s.tasksPlanned).toBe(4);
    expect(s.tasksCompleted).toBe(2);
    expect(s.tasksIncomplete).toBe(2);
    expect(s.tasksInProgress).toBe(1);
    expect(s.completionPct).toBe(50);
    expect(s.studyMinutes).toBe(0); // no time recorded → zero, never estimated
    expect(s.missedTasks).toHaveLength(2);
  });

  it("counts study time from completed sessions and focus timer without double counting", () => {
    const s1 = session({ completed_at: "x", actual_minutes: 80 });
    const s2 = session({ start_time: "11:00:00", end_time: "12:00:00" }); // not completed
    const linked = focus({ study_session_id: s1.id, actual_seconds: 3000 }); // inside s1 → not added again
    const free = focus({ actual_seconds: 1500 });
    const st = computeDayStats({ day: D, tasks: [], sessions: [s1, s2], focus: [linked, free], categories: cats, targetHours: 6 });
    expect(st.studyMinutes).toBe(80 + 25);
    expect(st.focusMinutes).toBe(75);
    expect(st.adherencePct).toBe(50);
    expect(st.mostProductive).toEqual({ title: "Arrays", minutes: 80 });
    expect(st.subjects.find((x) => x.name === "Aptitude")?.minutes).toBe(25);
  });

  it("completed session without actual minutes uses its scheduled length", () => {
    const st = computeDayStats({ day: D, tasks: [], sessions: [session({ completed_at: "x" })], focus: [], categories: cats, targetHours: 6 });
    expect(st.studyMinutes).toBe(90);
  });

  it("lists carried-forward tasks", () => {
    const st = computeDayStats({ day: D, tasks: [task({ carried_to: "2026-12-08" })], sessions: [], focus: [], categories: cats, targetHours: 6 });
    expect(st.carriedForward).toEqual([{ title: expect.any(String), to: "2026-12-08" }]);
  });
});

describe("computeScore", () => {
  it("is 0 when nothing was done", () => {
    expect(computeScore({ tasksPlanned: 5, completionPct: 0, sessionsPlanned: 3, adherencePct: 0, studyMinutes: 0, targetHours: 6 })).toBe(0);
    expect(computeScore({ tasksPlanned: 0, completionPct: 0, sessionsPlanned: 0, adherencePct: null, studyMinutes: 0, targetHours: 6 })).toBe(0);
  });
  it("is 100 when everything was done", () => {
    expect(computeScore({ tasksPlanned: 5, completionPct: 100, sessionsPlanned: 3, adherencePct: 100, studyMinutes: 360, targetHours: 6 })).toBe(100);
  });
  it("weights tasks 50, timetable 30, hours 20", () => {
    expect(computeScore({ tasksPlanned: 10, completionPct: 70, sessionsPlanned: 4, adherencePct: 50, studyMinutes: 180, targetHours: 6 })).toBe(35 + 15 + 10);
  });
  it("never exceeds 100 with extra hours", () => {
    expect(computeScore({ tasksPlanned: 1, completionPct: 100, sessionsPlanned: 0, adherencePct: null, studyMinutes: 2000, targetHours: 6 })).toBe(100);
  });
  it("gives status bands", () => {
    expect(statusFor(70).label).toBe("GOOD, BUT ROOM FOR IMPROVEMENT.");
    expect(statusFor(20).tone).toBe("bad");
  });
});

describe("computeStreaks", () => {
  const start = "2026-12-01";
  const days = challengeDays(start);
  it("resets the streak on a missed day but keeps counting wasted days", () => {
    const met = { [days[0]]: true, [days[1]]: true, [days[2]]: false, [days[3]]: true, [days[4]]: true };
    const r = computeStreaks(days, met, days[5]);
    expect(r).toEqual({ current: 2, best: 2, wasted: 1 }); // only day 3 missed; today (day 6) still in progress
  });
  it("does not break the streak for today while the day is in progress", () => {
    const met = { [days[0]]: true, [days[1]]: true };
    expect(computeStreaks(days, met, days[2]).current).toBe(2);
    expect(computeStreaks(days, { ...met, [days[2]]: true }, days[2]).current).toBe(3);
  });
  it("day numbers", () => {
    expect(dayNumber(start, start)).toBe(1);
    expect(dayNumber(start, addDays(start, 29))).toBe(30);
    expect(days).toHaveLength(30);
  });
});

describe("weekly", () => {
  it("summarizes, compares and suggests from real stats", () => {
    const days = challengeDays("2026-12-01");
    const weeks = splitWeeks(days);
    expect(weeks.map((w) => w.length)).toEqual([7, 7, 7, 7, 2]);
    const stats = Object.fromEntries(
      days.slice(0, 14).map((d, i) => [d, computeDayStats({
        day: d, categories: cats, targetHours: 6, sessions: [], focus: [],
        tasks: i < 7 ? [task({ day: d }), done({ day: d })] : [done({ day: d }), done({ day: d })],
      })]),
    );
    const w1 = summarizeWeek(1, weeks[0], stats, {}, days[14]);
    const w2 = summarizeWeek(2, weeks[1], stats, {}, days[14]);
    expect(w1.completionPct).toBe(50);
    expect(w2.completionPct).toBe(100);
    expect(w1.complete).toBe(true);
    expect(compareWeeks(w2, w1)?.completion).toBe(50);
    const s = suggestionsFor(w1, 6, ["social_media", "social_media", "oversleeping"]);
    expect(s.attention.join(" ")).toMatch(/50%/);
    expect(s.suggestions.join(" ")).toMatch(/Social media/);
  });
});
