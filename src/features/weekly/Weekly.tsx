import { useState } from "react";
import { BarChart } from "../../components/BarChart";
import { Empty, ErrorBox, PageHeader, Spinner } from "../../components/ui";
import { fmtDay, fmtHours } from "../../lib/date";
import { useMission } from "../../lib/mission";
import { compareWeeks, splitWeeks, suggestionsFor, summarizeWeek } from "../../lib/weekly";
import { Icon } from "../../components/Icon";

function Delta({ v, unit }: { v: number; unit: string }) {
  if (v === 0) return <span className="muted">no change</span>;
  return <span className={v > 0 ? "c-good" : "c-bad"}>{v > 0 ? "▲ +" : "▼ "}{v}{unit}</span>;
}

export function Weekly() {
  const m = useMission();
  const [sel, setSel] = useState<number | null>(null);
  if (m.loading) return <Spinner />;
  if (m.error || !m.profile || !m.days || !m.stats) return <ErrorBox error={m.error} retry={m.refetch} />;

  const weeks = splitWeeks(m.days).map((w, i) => summarizeWeek(i + 1, w, m.stats!, m.met ?? {}, m.todayDay));
  const started = weeks.filter((w) => w.days.length > 0);
  if (started.length === 0)
    return (
      <div className="stack-lg">
        <PageHeader title="Weekly Analytics" />
        <div className="card"><Empty icon="trend" title="Your first week starts on Day 1">
          <p className="muted">Weekly analysis appears as soon as you start recording activity.</p>
        </Empty></div>
      </div>
    );
  const idx = sel ?? started.at(-1)!.index;
  const w = weeks[idx - 1];
  const prev = weeks[idx - 2];
  const cmp = compareWeeks(w, prev);
  const reasons = m.reports.filter((r) => w.days.includes(r.day)).flatMap((r) => r.miss_reasons);
  const { attention, suggestions } = suggestionsFor(w, Number(m.profile.target_hours), reasons);
  const maxSubj = Math.max(1, ...w.subjects.map((s) => s.minutes));
  const weekDays = splitWeeks(m.days)[idx - 1];

  return (
    <div className="stack-lg">
      <PageHeader title="Weekly Analytics" subtitle={w.complete ? `Week ${idx} report — complete` : `Week ${idx} — in progress (updates live)`} />
      <div className="tabs" role="tablist" aria-label="Week">
        {weeks.map((x) => (
          <button key={x.index} role="tab" aria-selected={x.index === idx} disabled={x.days.length === 0} className={x.index === idx ? "on" : ""} onClick={() => setSel(x.index)}>
            Week {x.index}{x.complete ? " ✓" : ""}
          </button>
        ))}
      </div>

      <section className="report-grid">
        <div className="card metric"><span className="tiny muted">Total study hours</span><strong>{fmtHours(w.studyMinutes)}</strong>{cmp && <span className="tiny">per day <Delta v={cmp.hours} unit="h" /></span>}</div>
        <div className="card metric"><span className="tiny muted">Tasks completed</span><strong>{w.tasksCompleted}<small className="muted">/{w.tasksPlanned}</small></strong></div>
        <div className="card metric"><span className="tiny muted">Completion</span><strong>{w.completionPct}%</strong>{cmp && <span className="tiny"><Delta v={cmp.completion} unit=" pts" /></span>}</div>
        <div className="card metric"><span className="tiny muted">Average score</span><strong>{w.avgScore}</strong>{cmp && <span className="tiny"><Delta v={cmp.score} unit=" pts" /></span>}</div>
        <div className="card metric"><span className="tiny muted">Most productive day</span><strong className="md">{w.best ? fmtDay(w.best.day) : "—"}</strong>{w.best && <span className="tiny muted">score {w.best.score}</span>}</div>
        <div className="card metric"><span className="tiny muted">Least productive day</span><strong className="md">{w.worst ? fmtDay(w.worst.day) : "—"}</strong>{w.worst && <span className="tiny muted">score {w.worst.score}</span>}</div>
      </section>
      {!cmp && idx === 1 && <p className="small muted">Comparison with the previous week starts from Week 2.</p>}

      <div className="grid-2">
        <section className="card">
          <BarChart
            title="Study hours per day"
            unit="h"
            max={Math.max(Number(m.profile.target_hours), ...weekDays.map((d) => (m.stats![d]?.studyMinutes ?? 0) / 60))}
            target={{ value: Number(m.profile.target_hours), label: `Target ${m.profile.target_hours}h` }}
            bars={weekDays.map((d) => {
              const s = m.stats![d];
              return {
                key: d,
                label: fmtDay(d, { weekday: "short", month: undefined, day: undefined }),
                value: s ? Math.round((s.studyMinutes / 60) * 10) / 10 : 0,
                muted: !s || d === m.todayDay,
                details: s ? [`Score ${s.score}`, `${s.tasksCompleted}/${s.tasksPlanned} tasks`] : ["Not started yet"],
              };
            })}
          />
        </section>
        <section className="card stack">
          <h2 className="card-title">Subject-wise progress</h2>
          {w.subjects.length === 0 ? <p className="muted small">No subject activity recorded.</p> : (
            <ul className="hbars">
              {w.subjects.map((s) => (
                <li key={s.name}>
                  <div className="row between small"><span><span className="dot" style={{ background: s.color }} aria-hidden /> {s.name}</span><span>{fmtHours(s.minutes)} · {s.done}/{s.planned} tasks</span></div>
                  <div className="hbar-track"><div className="hbar" style={{ width: `${(s.minutes / maxSubj) * 100}%`, background: s.color }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card stack">
          <h2 className="card-title c-bad"><Icon name="alert" /> Areas that need attention</h2>
          {attention.length === 0 ? <p className="c-good">Nothing critical. Solid week.</p> : <ul className="plain-list">{attention.map((a) => <li key={a}>{a}</li>)}</ul>}
        </section>
        <section className="card stack">
          <h2 className="card-title c-good"><Icon name="compass" /> Plan for next week</h2>
          <ol className="plain-list numbered">{suggestions.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="tiny muted">Based only on what you recorded this week.</p>
        </section>
      </div>
    </div>
  );
}
