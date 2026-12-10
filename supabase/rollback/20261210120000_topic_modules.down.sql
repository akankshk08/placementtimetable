-- Undo 20261210120000_topic_modules.
-- Topics are kept; only their module grouping is removed. The 300 cap applies to NEW topics only.
drop trigger if exists topics_cap on public.topics;
create trigger topics_cap before insert on public.topics
  for each row execute function public.enforce_row_cap('300', 'all');
alter table public.topics drop column if exists module;
