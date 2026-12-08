-- DANGER: drops every MISSION 30 table and ALL user data in them.
-- Only run on a database you can restore from backup.
drop function if exists public.delete_my_account();
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.topics, public.daily_reports, public.focus_sessions,
  public.tasks, public.study_sessions, public.categories, public.profiles cascade;
drop function if exists public.handle_new_user(), public.set_updated_at(), public.enforce_row_cap();
