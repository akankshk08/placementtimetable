import type { DailyReport } from "../api/types";
import { fmtDay, fmtHours } from "./date";
import { statusFor } from "./metrics";
import { MISS_REASON_LABELS } from "./weekly";

/** Builds a clean, text-based PDF of a daily report and downloads it. */
export async function downloadReportPdf(r: DailyReport) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  let y = 0;
  const s = r.stats;
  const ensure = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const line = (label: string, value: string) => {
    ensure(18);
    doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(90, 98, 125);
    doc.text(label, M, y);
    doc.setFont("helvetica", "bold").setTextColor(20, 24, 40);
    doc.text(value, M + 190, y);
    y += 18;
  };
  const heading = (t: string) => {
    ensure(34);
    y += 10;
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(140, 98, 57);
    doc.text(t, M, y);
    y += 18;
  };
  const para = (t: string) => {
    doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(20, 24, 40);
    for (const l of doc.splitTextToSize(t, W - 2 * M) as string[]) {
      ensure(16);
      doc.text(l, M, y);
      y += 16;
    }
  };

  // Header band
  doc.setFillColor(251, 247, 238).rect(0, 0, W, 110, "F");
  doc.setFillColor(196, 154, 108).rect(0, 106, W, 4, "F");
  doc.setTextColor(62, 44, 32).setFont("helvetica", "bold").setFontSize(20);
  doc.text("MISSION 30 – DAILY REPORT", M, 50);
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(122, 99, 82);
  doc.text(`Day ${String(r.day_number).padStart(2, "0")}/30  ·  ${fmtDay(r.day, { year: "numeric", weekday: "long" })}`, M, 74);
  doc.text(
    `Generated ${new Date(r.generated_at).toLocaleString()}${r.late ? "  ·  generated after the report deadline" : ""}`,
    M,
    92,
  );
  y = 145;

  doc.setFont("helvetica", "bold").setFontSize(28).setTextColor(20, 24, 40);
  doc.text(`Performance: ${r.score}/100`, M, y);
  y += 22;
  doc.setFontSize(12).setTextColor(r.target_met ? 22 : 200, r.target_met ? 140 : 40, r.target_met ? 60 : 40);
  doc.text(`Status: ${statusFor(r.score).label}  ${r.target_met ? "(daily target met)" : "(daily target missed)"}`, M, y);
  y += 16;

  heading("Summary");
  line("Tasks planned", String(s.tasksPlanned));
  line("Tasks completed", String(s.tasksCompleted));
  line("Tasks incomplete", String(s.tasksIncomplete));
  line("Completion rate", `${s.completionPct}%`);
  line("Study hours", fmtHours(s.studyMinutes));
  line("Timetable adherence", s.adherencePct === null ? "No sessions planned" : `${s.adherencePct}% (${s.sessionsCompleted}/${s.sessionsPlanned} sessions)`);
  line("Focus sessions completed", String(s.focusSessionsCompleted));
  line("Most productive session", s.mostProductive ? `${s.mostProductive.title} (${s.mostProductive.minutes} min)` : "None recorded");

  heading("Subject-wise performance");
  if (s.subjects.length === 0) para("No activity recorded.");
  for (const x of s.subjects) line(x.name, `${x.tasksCompleted}/${x.tasksPlanned} tasks · ${x.minutes} min`);

  heading("Missed tasks");
  para(s.missedTasks.length ? s.missedTasks.map((t) => `• ${t.title} (${t.priority})`).join("\n") : "None. Every task completed.");

  heading("Tasks carried forward");
  para(s.carriedForward.length ? s.carriedForward.map((t) => `• ${t.title} -> ${fmtDay(t.to)}`).join("\n") : "None.");

  heading("Why did you miss your tasks?");
  const reasons = r.miss_reasons.map((x) => MISS_REASON_LABELS[x]);
  if (r.other_reason) reasons.push(`Other: ${r.other_reason}`);
  para(reasons.length ? reasons.join(", ") : "Not answered.");
  if (r.notes) {
    heading("Personal notes");
    para(r.notes);
  }

  ensure(30);
  y += 14;
  doc.setFont("helvetica", "italic").setFontSize(10).setTextColor(120, 128, 150);
  doc.text("All numbers come from your recorded tasks, timetable and focus sessions. 30 Days. No Excuses. One Comeback.", M, y);
  doc.save(`mission30-day-${String(r.day_number).padStart(2, "0")}-${r.day}.pdf`);
}
