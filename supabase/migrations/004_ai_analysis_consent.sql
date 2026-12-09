-- AI analysis is opt-in and enforced by the authenticated analysis endpoint.
alter table public.profiles
  add column if not exists ai_analysis_enabled boolean not null default false;
