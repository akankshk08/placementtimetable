import { useMemo } from "react";
import { useCategories, useFocus, useProfile, useReports, useSessions, useTasks } from "../api/hooks";
import type { DailyReport, DayStats } from "../api/types";
import { CHALLENGE_DAYS, addDays, challengeDays, dayNumber, today as todayFn } from "./date";
import { computeDayStats, computeStreaks, targetMet } from "./metrics";
import { useNow } from "./useNow";

/**
 * Everything the dashboard-style pages need, computed from real records for the
 * 30 challenge days. Past days use their saved report (the frozen 10 PM
 * snapshot); today uses live data.
 */
export function useMission() {
  const now = useNow(60_000);
  const todayDay = todayFn(now);
  const profileQ = useProfile();
  const profile = profileQ.data ?? null;
  const start = profile?.challenge_start ?? todayDay;
  const end = addDays(start, CHALLENGE_DAYS - 1);
  const from = start < todayDay ? start : todayDay;
  const to = end > todayDay ? end : todayDay;

  const cats = useCategories();
  const tasks = useTasks(from, to);
  const sessions = useSessions(from, to);
  const focus = useFocus(from, to);
  const reports = useReports();

  const queries = [profileQ, cats, tasks, sessions, focus, reports];
  const loading = queries.some((q) => q.isLoading);
  const error = queries.find((q) => q.error)?.error ?? null;

  const computed = useMemo(() => {
    if (!profile) return null;
    const days = challengeDays(start);
    const reportByDay: Record<string, DailyReport> = {};
    for (const r of reports.data ?? []) reportByDay[r.day] = r;
    const live: Record<string, DayStats> = {};
    const stats: Record<string, DayStats> = {};
    const met: Record<string, boolean> = {};
    for (const d of days) {
      if (d > todayDay) continue;
      live[d] = computeDayStats({
        day: d,
        tasks: tasks.data ?? [],
        sessions: sessions.data ?? [],
        focus: focus.data ?? [],
        categories: cats.data ?? [],
        targetHours: Number(profile.target_hours),
      });
      const rep = reportByDay[d];
      // Past days: the saved report is the record. Today: live numbers.
      stats[d] = rep && d < todayDay ? rep.stats : live[d];
      met[d] = rep && d < todayDay ? rep.target_met : targetMet(stats[d].score, profile);
    }
    const streak = computeStreaks(days, met, todayDay);
    const n = dayNumber(start, todayDay);
    return { days, reportByDay, live, stats, met, streak, dayN: n };
  }, [profile, start, todayDay, tasks.data, sessions.data, focus.data, cats.data, reports.data]);

  return {
    loading,
    error,
    refetch: () => queries.forEach((q) => q.refetch()),
    now,
    todayDay,
    profile,
    categories: cats.data ?? [],
    tasks: tasks.data ?? [],
    sessions: sessions.data ?? [],
    focus: focus.data ?? [],
    reports: reports.data ?? [],
    start,
    end,
    ...computed,
  };
}

export type Mission = ReturnType<typeof useMission>;
