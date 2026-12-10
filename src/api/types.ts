export type Priority = "high" | "medium" | "low";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type TopicStatus = "not_started" | "in_progress" | "completed";
export type Section =
  | "dsa" | "core" | "aptitude" | "interview"
  | "fullstack" | "backend" | "frontend" | "webdev" | "devops" | "system_design" | "ai" | "ml";
export type FocusKind = "focus" | "deep" | "custom";
export type MissReason =
  | "procrastination"
  | "social_media"
  | "oversleeping"
  | "too_difficult"
  | "time_management"
  | "unexpected_work"
  | "other";

export interface Profile {
  id: string;
  display_name: string;
  challenge_start: string | null;
  target_score: number;
  target_hours: number;
  report_hour: number;
  timezone: string;
  no_excuses: boolean;
  onboarded_at: string | null;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  sort_order: number;
}

export interface StudySession {
  id: string;
  day: string;
  start_time: string;
  end_time: string;
  title: string;
  description: string;
  category_id: string | null;
  priority: Priority;
  completed_at: string | null;
  actual_minutes: number | null;
}

export interface Task {
  id: string;
  day: string;
  title: string;
  category_id: string | null;
  priority: Priority;
  est_minutes: number;
  deadline: string | null;
  status: TaskStatus;
  notes: string;
  completed_at: string | null;
  carried_to: string | null;
  carried_from: string | null;
  created_at?: string;
}

export interface FocusSession {
  id: string;
  day: string;
  kind: FocusKind;
  planned_minutes: number;
  actual_seconds: number;
  started_at: string;
  ended_at: string;
  completed: boolean;
  category_id: string | null;
  task_id: string | null;
  study_session_id: string | null;
}

export interface SubjectStat {
  categoryId: string | null;
  name: string;
  color: string;
  tasksPlanned: number;
  tasksCompleted: number;
  minutes: number;
}

export interface DayStats {
  day: string;
  tasksPlanned: number;
  tasksCompleted: number;
  tasksInProgress: number;
  tasksIncomplete: number;
  completionPct: number;
  sessionsPlanned: number;
  sessionsCompleted: number;
  adherencePct: number | null;
  studyMinutes: number;
  focusMinutes: number;
  focusSessionsCompleted: number;
  subjects: SubjectStat[];
  mostProductive: { title: string; minutes: number } | null;
  missedTasks: { title: string; priority: Priority }[];
  carriedForward: { title: string; to: string }[];
  score: number;
  hasActivity: boolean;
}

export interface DailyReport {
  id: string;
  day: string;
  day_number: number;
  generated_at: string;
  late: boolean;
  stats: DayStats;
  score: number;
  target_met: boolean;
  miss_reasons: MissReason[];
  other_reason: string;
  notes: string;
}

export interface Topic {
  id: string;
  section: Section;
  module: string;
  name: string;
  status: TopicStatus;
  notes: string;
  target_date: string | null;
  sort_order: number;
}

export type TableName =
  | "profiles"
  | "categories"
  | "study_sessions"
  | "tasks"
  | "focus_sessions"
  | "daily_reports"
  | "topics";
