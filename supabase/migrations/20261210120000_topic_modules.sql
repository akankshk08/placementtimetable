-- Placement Prep: group topics into modules (e.g. Web Development > HTML Fundamentals)
-- and allow a full curriculum per account. Additive only: existing topics keep their data
-- and get an empty module ('' = shown without a module heading).
alter table public.topics add column if not exists module text not null default ''
  check (char_length(module) <= 80);

-- The built-in curriculum alone is ~390 topics; raise the per-account cap from 300 to 1000.
drop trigger if exists topics_cap on public.topics;
create trigger topics_cap before insert on public.topics
  for each row execute function public.enforce_row_cap('1000', 'all');
