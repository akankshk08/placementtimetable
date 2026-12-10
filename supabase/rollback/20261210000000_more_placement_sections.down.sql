-- Undo 20261210000000_more_placement_sections.
-- Refuses to run while any topic still uses a new section, so no data is lost silently:
-- move or delete those topics first (a deliberate, separate decision).
do $$
begin
  if exists (select 1 from public.topics
             where section in ('fullstack', 'backend', 'frontend', 'webdev', 'devops', 'system_design', 'ai', 'ml')) then
    raise exception 'Topics still use the new sections; move or delete them before rolling back.';
  end if;
end $$;
alter table public.topics drop constraint if exists topics_section_check;
alter table public.topics add constraint topics_section_check check (section in ('dsa', 'core', 'aptitude', 'interview'));
