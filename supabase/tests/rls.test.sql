-- Two-user security tests. Any failed assertion aborts with a non-zero exit code.
\set ON_ERROR_STOP 1
\set A '11111111-1111-1111-1111-111111111111'
\set B '22222222-2222-2222-2222-222222222222'

insert into auth.users (id, email) values (:'A', 'a@test.dev'), (:'B', 'b@test.dev');

-- profile auto-created by trigger
do $$ begin
  assert (select count(*) from public.profiles) = 2, 'profiles not auto-created';
end $$;

-- ---------- user A creates data ----------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'A', true);
insert into public.categories (id, name, color) values ('aaaaaaaa-0000-0000-0000-000000000001', 'DSA', '#338ced');
insert into public.tasks (id, day, title, category_id) values
  ('aaaaaaaa-0000-0000-0000-000000000002', '2026-12-07', 'Solve 5 array problems', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.study_sessions (id, day, start_time, end_time, title)
  values ('aaaaaaaa-0000-0000-0000-000000000003', '2026-12-07', '09:00', '10:30', 'Arrays');
insert into public.topics (section, name) values ('dsa', 'Arrays');
insert into public.daily_reports (day, day_number, stats, score, target_met) values ('2026-12-07', 1, '{}', 70, true);
insert into public.focus_sessions (day, kind, planned_minutes, actual_seconds, started_at, ended_at)
  values ('2026-12-07', 'focus', 25, 1500, now() - interval '26 minutes', now());
update public.profiles set display_name = 'Alice' where id = :'A';
do $$ begin
  assert (select count(*) from public.tasks) = 1, 'A cannot see own task';
  assert (select display_name from public.profiles) = 'Alice', 'A cannot update own profile';
end $$;
commit;

-- ---------- user B: cannot read, change or delete A's rows ----------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'B', true);
do $$
declare n int;
begin
  assert (select count(*) from public.tasks) = 0, 'IDOR: B can read A tasks';
  assert (select count(*) from public.categories) = 0, 'IDOR: B can read A categories';
  assert (select count(*) from public.study_sessions) = 0, 'IDOR: B can read A sessions';
  assert (select count(*) from public.topics) = 0, 'IDOR: B can read A topics';
  assert (select count(*) from public.daily_reports) = 0, 'IDOR: B can read A reports';
  assert (select count(*) from public.focus_sessions) = 0, 'IDOR: B can read A focus';
  assert (select count(*) from public.profiles) = 1, 'IDOR: B sees other profiles';

  update public.tasks set title = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
  get diagnostics n = row_count; assert n = 0, 'IDOR: B updated A task';
  delete from public.tasks where id = 'aaaaaaaa-0000-0000-0000-000000000002';
  get diagnostics n = row_count; assert n = 0, 'IDOR: B deleted A task';
  update public.profiles set display_name = 'hacked' where id = '11111111-1111-1111-1111-111111111111';
  get diagnostics n = row_count; assert n = 0, 'IDOR: B updated A profile';

  -- B may not create rows owned by A
  begin
    insert into public.tasks (user_id, day, title) values ('11111111-1111-1111-1111-111111111111', '2026-12-07', 'x');
    assert false, 'B inserted a row for A';
  exception when insufficient_privilege then null; end;

  -- B may not move own row to A
  insert into public.tasks (id, day, title) values ('bbbbbbbb-0000-0000-0000-000000000002', '2026-12-07', 'B task');
  begin
    update public.tasks set user_id = '11111111-1111-1111-1111-111111111111' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
    assert false, 'B reassigned a row to A';
  exception when insufficient_privilege then null; end;

  -- B may not link own task to A's category (composite FK)
  begin
    insert into public.tasks (day, title, category_id) values ('2026-12-07', 'y', 'aaaaaaaa-0000-0000-0000-000000000001');
    assert false, 'B linked to A category';
  exception when foreign_key_violation then null; end;

  -- B may not change protected profile columns
  begin
    update public.profiles set id = '11111111-1111-1111-1111-111111111111';
    assert false, 'B changed profile id';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- ---------- validation (CHECK constraints) ----------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'B', true);
do $$ begin
  begin insert into public.tasks (day, title) values ('2026-12-07', '   '); assert false, 'empty title accepted';
  exception when check_violation then null; end;
  begin insert into public.tasks (day, title, priority) values ('2026-12-07', 't', 'urgent'); assert false, 'bad priority accepted';
  exception when check_violation then null; end;
  begin insert into public.study_sessions (day, start_time, end_time, title) values ('2026-12-07', '10:00', '09:00', 's'); assert false, 'end before start accepted';
  exception when check_violation then null; end;
  begin insert into public.daily_reports (day, day_number, stats, score, target_met, miss_reasons) values ('2026-12-08', 2, '{}', 50, false, '{hacking}'); assert false, 'bad reason accepted';
  exception when check_violation then null; end;
  begin insert into public.focus_sessions (day, kind, planned_minutes, actual_seconds, started_at, ended_at) values ('2026-12-07', 'focus', 25, 3600, now() - interval '10 minutes', now()); assert false, 'inflated focus time accepted';
  exception when check_violation then null; end;
  begin insert into public.categories (name, color) values ('x', 'red;}'); assert false, 'bad color accepted';
  exception when check_violation then null; end;
end $$;
commit;

-- ---------- logged out (anon) sees nothing ----------
begin;
set local role anon;
do $$ begin
  begin perform 1 from public.tasks; assert false, 'anon can read tasks';
  exception when insufficient_privilege then null; end;
  begin perform public.delete_my_account(); assert false, 'anon can call delete_my_account';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- ---------- delete account removes only the caller ----------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'B', true);
select public.delete_my_account();
commit;
do $$ begin
  assert (select count(*) from auth.users) = 1, 'delete_my_account removed wrong users';
  assert (select count(*) from public.tasks where user_id = '22222222-2222-2222-2222-222222222222') = 0, 'B data not cascaded';
  assert (select count(*) from public.tasks where user_id = '11111111-1111-1111-1111-111111111111') = 1, 'A data was touched';
end $$;

\echo 'ALL RLS TESTS PASSED'
