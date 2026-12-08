// All "days" are YYYY-MM-DD strings in the user's LOCAL timezone.

const pad = (n: number) => String(n).padStart(2, "0");

export function toDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(now: Date = new Date()): string {
  return toDay(now);
}

/** Parse YYYY-MM-DD as a local date at noon (avoids DST edge cases). */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 86_400_000);
}

export const CHALLENGE_DAYS = 30;

/** 1-based day number of the challenge (can be <1 before start or >30 after). */
export function dayNumber(start: string, day: string): number {
  return diffDays(day, start) + 1;
}

export function challengeDays(start: string): string[] {
  return Array.from({ length: CHALLENGE_DAYS }, (_, i) => addDays(start, i));
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function nowMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function fmtTime(t: string | null | undefined): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${pad(m)} ${ampm}`;
}

export function fmtDay(day: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return parseDay(day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...opts,
  });
}

export function fmtHours(minutes: number): string {
  const h = minutes / 60;
  return `${h % 1 === 0 ? h.toFixed(0) : h.toFixed(1)}h`;
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}
