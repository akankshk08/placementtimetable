-- MISSION 30 — initial schema.
-- Every table holds one user's private data. Row-level security (RLS) makes the
-- database itself refuse to show or change rows that belong to anyone else.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- profiles: one row per user, created automatically at signup
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  challenge_start date,
  target_score smallint not null default 70 check (target_score between 10 and 100),
  target_hours numeric(4, 1) not null default 6 check (target_hours between 0.5 and 16),
  report_hour smallint not null default 22 check (report_hour between 0 and 23),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  no_excuses boolean not null default true,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- categories: editable study subjects
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  color text not null default '#338ced' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order smallint not null default 0 check (sort_order between 0 and 999),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, name)
);

-- ---------------------------------------------------------------------------
-- study_sessions: the daily timetable
-- Composite foreign keys (user_id, x_id) guarantee a row can only point at the
-- SAME user's category/task — never at someone else's.
-- ---------------------------------------------------------------------------
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  start_time time not null,
  end_time time not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  category_id uuid,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  completed_at timestamptz,
  actual_minutes smallint check (actual_minutes between 0 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id)
    on delete set null (category_id)
);
create index study_sessions_user_day_idx on public.study_sessions (user_id, day, start_time);
create index study_sessions_category_idx on public.study_sessions (user_id, category_id);
create trigger study_sessions_updated before update on public.study_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- tasks: the smart daily checklist
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  category_id uuid,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  est_minutes smallint not null default 30 check (est_minutes between 0 and 1440),
  deadline time,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  notes text not null default '' check (char_length(notes) <= 2000),
  completed_at timestamptz,
  carried_to date,
  carried_from uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'completed') = (completed_at is not null)),
  unique (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id)
    on delete set null (category_id),
  foreign key (user_id, carried_from) references public.tasks (user_id, id)
    on delete set null (carried_from)
);
create index tasks_user_day_idx on public.tasks (user_id, day);
create index tasks_category_idx on public.tasks (user_id, category_id);
create index tasks_carried_from_idx on public.tasks (user_id, carried_from);
create trigger tasks_updated before update on public.tasks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- focus_sessions: real time recorded by the focus timer
-- ---------------------------------------------------------------------------
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('focus', 'deep', 'custom')),
  planned_minutes smallint not null check (planned_minutes between 1 and 240),
  actual_seconds integer not null check (actual_seconds between 0 and 14400),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  completed boolean not null default false,
  category_id uuid,
  task_id uuid,
  study_session_id uuid,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at),
  -- recorded focus time can never exceed the wall-clock time that passed
  check (actual_seconds <= extract(epoch from (ended_at - started_at)) + 5),
  foreign key (user_id, category_id) references public.categories (user_id, id)
    on delete set null (category_id),
  foreign key (user_id, task_id) references public.tasks (user_id, id)
    on delete set null (task_id),
  foreign key (user_id, study_session_id) references public.study_sessions (user_id, id)
    on delete set null (study_session_id)
);
create index focus_sessions_user_day_idx on public.focus_sessions (user_id, day);
create index focus_sessions_category_idx on public.focus_sessions (user_id, category_id);
create index focus_sessions_task_idx on public.focus_sessions (user_id, task_id);
create index focus_sessions_session_idx on public.focus_sessions (user_id, study_session_id);

-- ---------------------------------------------------------------------------
-- daily_reports: the 10 PM report, a snapshot of that day's real records
-- ---------------------------------------------------------------------------
create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  day_number smallint not null check (day_number between 1 and 366),
  generated_at timestamptz not null default now(),
  late boolean not null default false,
  stats jsonb not null check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 65536),
  score smallint not null check (score between 0 and 100),
  target_met boolean not null,
  miss_reasons text[] not null default '{}' check (
    miss_reasons <@ array['procrastination', 'social_media', 'oversleeping', 'too_difficult',
                          'time_management', 'unexpected_work', 'other']::text[]
  ),
  other_reason text not null default '' check (char_length(other_reason) <= 200),
  notes text not null default '' check (char_length(notes) <= 2000),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
create trigger daily_reports_updated before update on public.daily_reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- topics: placement preparation tracker
-- ---------------------------------------------------------------------------
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  section text not null check (section in ('dsa', 'core', 'aptitude', 'interview')),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  notes text not null default '' check (char_length(notes) <= 2000),
  target_date date,
  sort_order smallint not null default 0 check (sort_order between 0 and 999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index topics_user_section_idx on public.topics (user_id, section, sort_order);
create trigger topics_updated before update on public.topics
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Abuse limits: generous caps so one account can't fill the database
-- ---------------------------------------------------------------------------
create or replace function public.enforce_row_cap() returns trigger
language plpgsql set search_path = '' as $$
declare
  cap integer := tg_argv[0]::integer;
  n integer;
begin
  if tg_argv[1] = 'day' then
    execute format('select count(*) from public.%I where user_id = $1 and day = $2', tg_table_name)
      into n using new.user_id, new.day;
  else
    execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
      into n using new.user_id;
  end if;
  if n >= cap then
    raise exception 'Limit reached: at most % items here', cap using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger tasks_cap before insert on public.tasks
  for each row execute function public.enforce_row_cap('300', 'day');
create trigger study_sessions_cap before insert on public.study_sessions
  for each row execute function public.enforce_row_cap('60', 'day');
create trigger focus_sessions_cap before insert on public.focus_sessions
  for each row execute function public.enforce_row_cap('100', 'day');
create trigger categories_cap before insert on public.categories
  for each row execute function public.enforce_row_cap('40', 'all');
create trigger topics_cap before insert on public.topics
  for each row execute function public.enforce_row_cap('300', 'all');

-- ---------------------------------------------------------------------------
-- Row-level security: owner-only on every table
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.study_sessions enable row level security;
alter table public.tasks enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.daily_reports enable row level security;
alter table public.topics enable row level security;

-- Nothing is readable while logged out.
revoke all on public.profiles, public.categories, public.study_sessions, public.tasks,
  public.focus_sessions, public.daily_reports, public.topics from anon, public;

grant select on public.profiles to authenticated;
grant update (display_name, challenge_start, target_score, target_hours, report_hour, timezone,
  no_excuses, onboarded_at) on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, insert, update, delete on public.categories, public.study_sessions, public.tasks,
  public.focus_sessions, public.daily_reports, public.topics to authenticated;

create policy categories_own on public.categories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy study_sessions_own on public.study_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy tasks_own on public.tasks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy focus_sessions_own on public.focus_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy daily_reports_own on public.daily_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy topics_own on public.topics for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Delete my account: removes the login and (via ON DELETE CASCADE) every row.
-- Only ever acts on the caller's own id.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
