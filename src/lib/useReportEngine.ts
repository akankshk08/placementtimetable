import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../api/backend";
import type { Mission } from "./mission";
import { dayNumber, fmtTime, nowMinutes, timeToMinutes } from "./date";
import { targetMet } from "./metrics";
import { notify } from "./notify";
import { useToast } from "../components/Toast";

const LATE_GRACE_MIN = 10;

/**
 * Generates daily reports from real records:
 *  - today, at the report hour (default 10 PM) while the app is open;
 *  - otherwise the next time the app is opened — those are marked "late"
 *    (generated after the deadline) so you always know which is which.
 */
export function useReportEngine(m: Mission) {
  const qc = useQueryClient();
  const toast = useToast();
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    const p = m.profile;
    if (m.loading || m.error || !p?.challenge_start || !m.days || !m.live) return;
    const reportMin = p.report_hour * 60;
    const nowMin = nowMinutes(m.now);
    const due = m.days.filter(
      (d) =>
        !m.reportByDay![d] &&
        !inFlight.current.has(d) &&
        (d < m.todayDay || (d === m.todayDay && nowMin >= reportMin)),
    );
    if (due.length === 0) return;
    due.forEach((d) => inFlight.current.add(d));

    (async () => {
      let made = 0;
      for (const d of due) {
        const stats = m.live![d];
        const late = d < m.todayDay || nowMin > reportMin + LATE_GRACE_MIN;
        try {
          await backend.insert("daily_reports", [
            {
              day: d,
              day_number: Math.max(1, dayNumber(p.challenge_start!, d)),
              late,
              stats,
              score: stats.score,
              target_met: targetMet(stats.score, p),
            },
          ]);
          made++;
        } catch {
          inFlight.current.delete(d); // retry on next tick (e.g. offline)
        }
      }
      if (made > 0) {
        await qc.invalidateQueries({ queryKey: ["daily_reports"] });
        const msg =
          made === 1 ? "Your daily performance report is ready." : `${made} daily reports were generated.`;
        toast.info(msg);
        notify("MISSION 30 — Report ready", msg);
      }
    })();
  }, [m.loading, m.error, m.profile, m.days, m.live, m.reportByDay, m.todayDay, m.now, qc, toast]);
}

/** Warns (toast + notification) once when a scheduled session ends without being completed. */
export function useMissedSessionWatch(m: Mission) {
  const toast = useToast();
  useEffect(() => {
    if (m.loading || !m.profile?.onboarded_at) return;
    const nowMin = nowMinutes(m.now);
    for (const s of m.sessions) {
      if (s.day !== m.todayDay || s.completed_at || timeToMinutes(s.end_time) > nowMin) continue;
      const key = `m30_warned_${s.id}`;
      if (sessionStorage.getItem(key)) continue;
      sessionStorage.setItem(key, "1");
      const msg = `You missed "${s.title}" (${fmtTime(s.start_time)}–${fmtTime(s.end_time)}). Mark it done if you studied, or reschedule it.`;
      toast.warn(msg);
      notify("Missed study session", msg);
    }
  }, [m.loading, m.profile, m.sessions, m.now, m.todayDay, toast]);
}
