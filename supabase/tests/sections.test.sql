-- Placement sections migration: new sections accepted, unknown ones refused,
-- and topics in new sections are still owner-only. Runs after rls.test.sql (user A remains).
\set ON_ERROR_STOP 1
\set A '11111111-1111-1111-1111-111111111111'

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'A', true);
insert into public.topics (section, name) values
  ('fullstack', 'MERN project'), ('backend', 'REST APIs'), ('frontend', 'React'),
  ('webdev', 'HTTP'), ('devops', 'Docker'), ('system_design', 'Caching'),
  ('ai', 'Prompt engineering'), ('ml', 'Linear regression');
do $$ begin
  assert (select count(*) from public.topics where section in ('devops', 'ai', 'ml')) = 3, 'new section rejected';
  assert (select count(*) from public.topics where section = 'dsa') = 1, 'existing topics changed';
  begin
    insert into public.topics (section, name) values ('cooking', 'Pasta');
    assert false, 'unknown section accepted';
  exception when check_violation then null; end;
end $$;
-- another user (and logged-out visitors) still cannot see them
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
do $$ begin
  assert (select count(*) from public.topics) = 0, 'IDOR: other user sees new-section topics';
end $$;
rollback;
\echo 'SECTION TESTS PASSED'
