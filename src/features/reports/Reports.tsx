import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { backend } from "../../api/backend";
import { useToast } from "../../components/Toast";
import { Empty, ErrorBox, PageHeader, Spinner } from "../../components/ui";
import { fmtDay, fmtHours } from "../../lib/date";
import { useMission } from "../../lib/mission";
import { statusFor, targetMet } from "../../lib/metrics";
import { ReportView, StatsBlock } from "./ReportView";

export function Reports() {
  const { day } = useParams();
  const m = useMission();
  const qc = useQueryClient();
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);
  if (m.loading) return <Spinner />;
  if (m.error || !m.profile) return <ErrorBox error={m.error} retry={m.refetch} />;

  const reports = m.reports;
  const selected = day ? reports.find((r) => r.day === day) : reports[0];
  const todayLive = m.live?.[m.todayDay];
  const hasToday = reports.some((r) => r.day === m.todayDay);
  const h = m.profile.report_hour;
  const reportTime = `${((h + 11) % 12) + 1}:00 ${h >= 12 ? "PM" : "AM"}`;

  const refresh = async () => {
    const r = reports.find((x) => x.day === m.todayDay);
    if (!r || !todayLive || !m.profile) return;
    setRefreshing(true);
    try {
      await backend.update("daily_reports", r.id, {
        stats: todayLive, score: todayLive.score, target_met: targetMet(todayLive.score, m.profile), generated_at: new Date().toISOString(),
      });
      await qc.invalidateQueries({ queryKey: ["daily_reports"] });
      toast.success("Report updated from your latest records.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't refresh the report.");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="stack-lg">
      <PageHeader title="Daily Reports" subtitle={`Generated every day at ${reportTime} from your real activity.`} />
      {!hasToday && todayLive && m.dayN !== undefined && m.dayN >= 1 && m.dayN <= 30 && (
        <section className="card stack preview">
          <div className="row between wrap">
            <h2 className="card-title">Today so far — live preview</h2>
            <span className="badge badge-upcoming">Report generates at {reportTime}</span>
          </div>
          <p className="small muted">Score so far: <strong>{todayLive.score}/100</strong> · {statusFor(todayLive.score).label}</p>
          <StatsBlock s={todayLive} />
        </section>
      )}
      <div className="reports-layout">
        <nav className="card report-list" aria-label="Report history">
          <h2 className="small-title">History</h2>
          {reports.length === 0 ? (
            <p className="small muted">Your first report appears at {reportTime} today.</p>
          ) : (
            <ul>
              {reports.map((r) => (
                <li key={r.id}>
                  <Link to={`/reports/${r.day}`} className={selected?.id === r.id ? "active" : ""} aria-current={selected?.id === r.id ? "page" : undefined}>
                    <span>Day {r.day_number} · {fmtDay(r.day)}</span>
                    <span className={`score-pill score-${statusFor(r.score).tone}`}>{r.score}</span>
                  </Link>
                  <span className="tiny muted">{fmtHours(r.stats.studyMinutes)} · {r.stats.tasksCompleted}/{r.stats.tasksPlanned} tasks{r.late ? " · late" : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <div>
          {selected ? (
            <ReportView key={selected.id + selected.generated_at} r={selected} canRefresh={selected.day === m.todayDay} onRefresh={refresh} refreshing={refreshing} />
          ) : day ? (
            <div className="card"><Empty icon="search" title="No report for that day">
              <Link className="btn btn-ghost btn-sm" to="/reports">See all reports</Link>
            </Empty></div>
          ) : (
            <div className="card"><Empty icon="report" title="No reports yet">
              <p className="muted">Complete tasks, follow your timetable and use the focus timer — tonight's report will show exactly what you did.</p>
            </Empty></div>
          )}
        </div>
      </div>
    </div>
  );
}
