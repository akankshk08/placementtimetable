import { Link } from "react-router-dom";
import { ErrorBox, PageHeader, ProgressBar, Spinner } from "../../components/ui";
import { FINAL_MESSAGE } from "../../lib/constants";
import { fmtDay, fmtHours } from "../../lib/date";
import { BADGES } from "../../lib/metrics";
import { useMission } from "../../lib/mission";
import { buildFinalReport, splitWeeks, summarizeWeek } from "../../lib/weekly";
import { Icon } from "../../components/Icon";

export function Challenge() {
  const m = useMission();
  if (m.loading) return <Spinner />;
  if (m.error || !m.profile || !m.days || !m.stats || !m.streak) return <ErrorBox error={m.error} retry={m.refetch} />;

  const dayN = m.dayN ?? 0;
  const best = m.streak.best;
  const metCount = Object.values(m.met ?? {}).filter(Boolean).length;
  const reachedEnd = dayN >= 30;
  const missionDone = dayN > 30 || (dayN === 30 && !!m.reportByDay?.[m.days[29]]);
  const weeks = splitWeeks(m.days).map((w, i) => summarizeWeek(i + 1, w, m.stats!, m.met ?? {}, m.todayDay));
  const final = reachedEnd ? buildFinalReport(weeks, best) : null;

  return (
    <div className="stack-lg">
      <PageHeader title="30-Day Challenge" subtitle={`${metCount} of 30 days on target · best streak ${best} days`} />

      <section className="badges" aria-label="Achievements">
        {BADGES.map((b) => {
          const got = best >= b.need;
          return (
            <div key={b.id} className={`card badge-card ${got ? "earned" : ""}`}>
              <Icon name={b.icon} size={34} className="badge-icon" />
              <strong>{b.name}</strong>
              <span className="tiny muted">{b.desc}</span>
              {got ? <span className="tiny c-good">Unlocked ✓</span> : <ProgressBar value={(Math.min(best, b.need) / b.need) * 100} label={`${b.name} progress`} />}
            </div>
          );
        })}
        <div className={`card badge-card ${missionDone ? "earned" : ""}`}>
          <Icon name="trophy" size={34} className="badge-icon" />
          <strong>Mission Complete</strong>
          <span className="tiny muted">Finish all 30 days</span>
          {missionDone ? <span className="tiny c-good">Unlocked ✓</span> : <ProgressBar value={(Math.min(30, Math.max(0, dayN - 1)) / 30) * 100} label="Mission completion" />}
        </div>
      </section>

      <section className="day-grid" aria-label="30 day cards">
        {m.days.map((d, i) => {
          const s = m.stats![d];
          const future = d > m.todayDay;
          const isToday = d === m.todayDay;
          const met = m.met?.[d];
          const cls = future ? "future" : isToday ? "today" : met ? "met" : "missed";
          const inner = (
            <>
              <div className="row between"><strong>Day {i + 1}</strong><span className="tiny muted">{fmtDay(d, { weekday: undefined })}</span></div>
              {future ? <span className="tiny muted">Locked</span> : (
                <>
                  <span className="day-score">{s?.score ?? 0}</span>
                  <span className="tiny">{s?.tasksCompleted ?? 0}/{s?.tasksPlanned ?? 0} tasks · {fmtHours(s?.studyMinutes ?? 0)}</span>
                  <span className={`tiny ${isToday ? "c-warn" : met ? "c-good" : "c-bad"}`}>{isToday ? "In progress" : met ? "✓ Target met" : "✕ Target missed"}</span>
                </>
              )}
            </>
          );
          return m.reportByDay?.[d] ? (
            <Link key={d} to={`/reports/${d}`} className={`card day-card ${cls}`} aria-label={`Day ${i + 1} report`}>{inner}</Link>
          ) : (
            <div key={d} className={`card day-card ${cls}`}>{inner}</div>
          );
        })}
      </section>

      {final && (
        <section className="card final stack">
          <p className="eyebrow">Final performance report</p>
          <h2 className="grad-text final-msg">"{FINAL_MESSAGE}"</h2>
          <div className="report-grid">
            <div className="metric"><span className="tiny muted">Total study time</span><strong>{final.totalHours}h</strong></div>
            <div className="metric"><span className="tiny muted">Tasks completed</span><strong>{final.totalTasks}<small className="muted">/{final.totalPlanned}</small></strong></div>
            <div className="metric"><span className="tiny muted">Days on target</span><strong>{final.targetDays}/30</strong></div>
            <div className="metric"><span className="tiny muted">Best streak</span><strong>{final.bestStreak} days</strong></div>
            <div className="metric"><span className="tiny muted">Avg score: week 1 → last week</span><strong>{final.firstWeek.avgScore} → {final.lastWeek.avgScore}</strong><span className={`tiny ${final.scoreChange >= 0 ? "c-good" : "c-bad"}`}>{final.scoreChange >= 0 ? "+" : ""}{final.scoreChange} pts</span></div>
            <div className="metric"><span className="tiny muted">Study hours/day change</span><strong>{final.hoursPerDayChange >= 0 ? "+" : ""}{final.hoursPerDayChange}h</strong></div>
          </div>
          <p className="muted small">
            {final.scoreChange > 0
              ? "You finished stronger than you started. That's the comeback. Keep this routine through your placement season."
              : "The numbers didn't climb this time — but you now know exactly where you slip. Use your weekly analysis to plan the next 30."}
          </p>
          <Link to="/settings" className="btn btn-ghost btn-sm">Start a new 30-day mission</Link>
        </section>
      )}
    </div>
  );
}
