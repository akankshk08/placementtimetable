import { useCallback, useEffect, useRef, useState } from "react";

export type Mode = "focus" | "short" | "deep" | "long" | "custom";
export const MODES: Record<Mode, { label: string; minutes: number; isBreak: boolean }> = {
  focus: { label: "Focus 25", minutes: 25, isBreak: false },
  short: { label: "Short break 5", minutes: 5, isBreak: true },
  deep: { label: "Deep work 50", minutes: 50, isBreak: false },
  long: { label: "Long break 10", minutes: 10, isBreak: true },
  custom: { label: "Custom", minutes: 30, isBreak: false },
};

export interface TimerState {
  mode: Mode;
  plannedSec: number;
  running: boolean;
  runStartedAt: number | null; // ms, when the current running stretch began
  accumulated: number; // seconds counted before the current stretch
  firstStartedAt: number | null; // ms, when this session first started
  categoryId: string;
  taskId: string;
  sessionId: string;
}

const KEY = "m30_timer_v1";
const initial = (): TimerState => ({
  mode: "focus", plannedSec: 25 * 60, running: false, runStartedAt: null, accumulated: 0,
  firstStartedAt: null, categoryId: "", taskId: "", sessionId: "",
});

function load(): TimerState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && typeof s.plannedSec === "number" && s.mode in MODES) return { ...initial(), ...s };
  } catch { /* ignore corrupted state */ }
  return initial();
}

export function elapsedOf(s: TimerState, now = Date.now()): number {
  const live = s.running && s.runStartedAt ? (now - s.runStartedAt) / 1000 : 0;
  return Math.min(s.plannedSec, s.accumulated + live);
}

/** Timer that survives refreshes (state in localStorage) and only counts time while running. */
export function useTimer(onFinish: (s: TimerState) => void) {
  const [s, setS] = useState<TimerState>(load);
  const [, force] = useState(0);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(s)), [s]);
  useEffect(() => {
    if (!s.running) return;
    const tick = () => {
      if (elapsedOf(s) >= s.plannedSec) {
        clearInterval(t);
        finishRef.current(s);
      } else force((x) => x + 1);
    };
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [s]);

  const patch = useCallback((p: Partial<TimerState>) => setS((cur) => ({ ...cur, ...p })), []);
  const start = () => setS((c) => ({ ...c, running: true, runStartedAt: Date.now(), firstStartedAt: c.firstStartedAt ?? Date.now() }));
  const pause = () => setS((c) => ({ ...c, running: false, accumulated: elapsedOf(c), runStartedAt: null }));
  const reset = (p: Partial<TimerState> = {}) =>
    setS((c) => ({ ...c, running: false, runStartedAt: null, accumulated: 0, firstStartedAt: null, ...p }));

  return { s, elapsed: elapsedOf(s), patch, start, pause, reset };
}
