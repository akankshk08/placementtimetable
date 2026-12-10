-- Placement Prep: allow the new CSE sections (Full Stack, Backend, Frontend,
-- Web Development, DevOps, System Design, AI, Machine Learning). Additive only: existing rows keep
-- their section ('dsa', 'core', 'aptitude', 'interview') and nothing is deleted.
alter table public.topics drop constraint if exists topics_section_check;
alter table public.topics add constraint topics_section_check check (
  section in (
    'dsa', 'core', 'aptitude', 'interview',
    'fullstack', 'backend', 'frontend', 'webdev', 'devops', 'system_design', 'ai', 'ml'
  )
);
