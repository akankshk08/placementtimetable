import { Link } from "react-router-dom";
import { useOverdueTasks } from "../../api/hooks";
import { BarChart } from "../../components/BarChart";
import { Empty, ErrorBox, ProgressBar, Ring, Spinner } from "../../components/ui";
import { CHALLENGE_DAYS, addDays, fmtDay, fmtHours, fmtTime, nowMinutes, timeToMinutes } from "../../lib/date";
import { FINAL_MESSAGE, quoteForDay } from "../../lib/constants";
import { useMission } from "../../lib/mission";
import { QuickAdd } from "../checklist/QuickAdd";
import { NoExcuses } from "./NoExcuses";
import { Icon, type IconName } from "../../components/Icon";

export function Dashboard() {
  const m = useMission();
  const overdue = useOverdueTasks(m.todayDay);
  if (m.loading) return <Spinner />;
  if (m.error || !m.profile || !m.stats) return <ErrorBox error={m.error} retry={m.refetch} />;

  const { profile, todayDay, stats, streak, dayN = 1 } = m;
  const before = dayN < 1;
  const after = dayN > CHALLENGE_DAYS;
  const dayShown = Math.min(CHALLENGE_DAYS, Math.max(1, dayN));
  const remaining = Math.max(0, CHALLENGE_DAYS - Math.max(dayN, 0));
  const today = m.live?.[todayDay] ?? null;
  const todayTasks = m.tasks.filter((t) => t.day === todayDay);
  const todaySessions = m.sessions.filter((s) => s.day === todayDay);
  const totalMinutes = Object.values(stats).reduce((a, s) => a + s.studyMinutes, 0);
  const metDays = Object.values(m.met ?? {}).filter(Boolean).length;
  const nowMin = nowMinutes(m.now);
  const current = todaySessions.find((s) => timeToMinutes(s.start_time) <= nowMin && nowMin < timeToMinutes(s.end_time));
  const next = todaySessions.find((s) => timeToMinutes(s.start_time) > nowMin && !s.completed_at);

  // Weekly productivity: last 7 days (ending today) inside the challenge
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(todayDay, i - 6));
  const bars = last7.map((d) => {
    const s = stats[d];
    return {
      key: d,
      label: fmtDay(d, { weekday: "short", month: undefined, day: undefined }),
      value: s?.score ?? 0,
      muted: d === todayDay || !s,
      details: s
        ? [`${s.tasksCompleted}/${s.tasksPlanned} tasks`, `${fmtHours(s.studyMinutes)} studied`, d === todayDay ? "In progress" : m.met?.[d] ? "Target met ✓" : "Target missed"]
        : ["Outside the challenge"],
    };
  });

  return (
    <div className="stack-lg">
      <section className="hero card">
        <div className="hero-left">
          <p className="eyebrow">My Command Center</p>
          <h1>
            {profile.display_name ? `Hey ${profile.display_name}, ` : ""}
            {before ? "your mission starts soon." : after ? "mission complete." : <>it's <span className="grad-text">Day {dayShown} of 30</span>.</>}
          </h1>
          <blockquote className="quote">"{after ? FINAL_MESSAGE : quoteForDay(dayShown)}"</blockquote>
          <div className="row gap wrap">
            <Link to="/focus" className="btn btn-primary"><Icon name="timer" size={16} /> Start focusing</Link>
            <Link to="/checklist" className="btn btn-ghost"><Icon name="checklist" size={16} /> Today's checklist</Link>
            {after && <Link to="/challenge" className="btn btn-ghost"><Icon name="trophy" size={16} /> Final report</Link>}
          </div>
        </div>
        <div className="countdown" aria-label={`${remaining} days remaining`}>
          <span className="countdown-num">{before ? Math.abs(dayN - 1) : remaining}</span>
          <span className="countdown-label">{before ? "days until Day 1" : "days remaining"}</span>
          <ProgressBar value={((dayShown - (after ? 0 : 1)) / CHALLENGE_DAYS) * 100} label="Challenge timeline" />
          <span className="tiny muted">{fmtDay(m.start)} → {fmtDay(m.end)}</span>
        </div>
      </section>

      <section className="stat-grid" aria-label="Today at a glance">
        <div className="card stat">
          <Ring value={today?.completionPct ?? 0} label="Today's completion">
            <strong>{today?.completionPct ?? 0}%</strong>
            <span className="tiny muted">done</span>
          </Ring>
          <div>
            <p className="stat-label">Today's completion</p>
            <p className="small"><span className="c-good">{today?.tasksCompleted ?? 0} completed</span> · <span className="c-warn">{(today?.tasksIncomplete ?? 0)} pending</span></p>
            <p className="tiny muted">Score so far: {today?.score ?? 0}/100</p>
          </div>
        </div>
        <StatCard label="Completed today" value={today?.tasksCompleted ?? 0} tone="good" icon="check" />
        <StatCard label="Pending today" value={today?.tasksIncomplete ?? 0} tone="warn" icon="pending" />
        <StatCard label="Studied today" value={fmtHours(today?.studyMinutes ?? 0)} sub={`Target ${profile.target_hours}h`} icon="book" />
        <StatCard label="Total study hours" value={fmtHours(totalMinutes)} sub="All 30 days" icon="hourglass" />
        <StatCard label="Current streak" value={`${streak?.current ?? 0} ${(streak?.current ?? 0) === 1 ? "day" : "days"}`} sub={`Best: ${streak?.best ?? 0}`} icon="flame" />
        <div className="card stat stat-wide">
          <div className="w-100">
            <p className="stat-label">Overall 30-day progress</p>
            <p className="big">{metDays}<span className="muted">/30 days on target</span></p>
            <ProgressBar value={(metDays / 30) * 100} tone="good" label="Days on target" />
          </div>
        </div>
      </section>

      {profile.no_excuses && (
        <NoExcuses todayTasks={todayTasks} overdue={overdue.data ?? []} sessions={todaySessions} wasted={streak?.wasted ?? 0} streak={streak?.current ?? 0} now={m.now} dayN={dayShown} />
      )}

      <div className="grid-2-1">
        <section className="card">
          <BarChart title="Weekly productivity — daily score (last 7 days)" bars={bars} max={100} unit="/100" target={{ value: profile.target_score, label: `Target ${profile.target_score}` }} />
        </section>
        <section className="card stack">
          <h2 className="card-title">Right now</h2>
          {current ? (
            <div className="now-box live">
              <span className="pulse" aria-hidden /> <strong>{current.title}</strong>
              <p className="small muted">{fmtTime(current.start_time)} – {fmtTime(current.end_time)}</p>
              <Link to={`/focus?session=${current.id}`} className="btn btn-primary btn-sm">Focus on this</Link>
            </div>
          ) : next ? (
            <div className="now-box">
              <span className="small muted">Up next at {fmtTime(next.start_time)}</span>
              <strong>{next.title}</strong>
            </div>
          ) : (
            <Empty icon="calendar" title="No session scheduled right now">
              <Link to="/timetable" className="btn btn-ghost btn-sm">Plan your timetable</Link>
            </Empty>
          )}
          <h3 className="small-title">Quick add for today</h3>
          <QuickAdd day={todayDay} categories={m.categories} />
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, tone }: { label: string; value: string | number; sub?: string; icon: IconName; tone?: string }) {
  return (
    <div className={`card stat ${tone ? `stat-${tone}` : ""}`}>
      <span className="stat-icon"><Icon name={icon} size={22} /></span>
      <div>
        <p className="stat-label">{label}</p>
        <p className="big">{value}</p>
        {sub && <p className="tiny muted">{sub}</p>}
      </div>
    </div>
  );
}
