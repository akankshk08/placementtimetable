import { addDays, fmtDay, today } from "../lib/date";

export function DayNav({ day, onChange }: { day: string; onChange: (d: string) => void }) {
  const t = today();
  return (
    <div className="day-nav" role="group" aria-label="Choose day">
      <button className="icon-btn" aria-label="Previous day" onClick={() => onChange(addDays(day, -1))}>‹</button>
      <input type="date" aria-label="Date" value={day} onChange={(e) => e.target.value && onChange(e.target.value)} />
      <button className="icon-btn" aria-label="Next day" onClick={() => onChange(addDays(day, 1))}>›</button>
      {day !== t && <button className="btn btn-ghost btn-sm" onClick={() => onChange(t)}>Today</button>}
      <span className="small muted hide-sm">{fmtDay(day, { year: "numeric" })}</span>
    </div>
  );
}
