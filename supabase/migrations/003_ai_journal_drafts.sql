-- Store user-reviewed AI journal draft details alongside the existing mood entry.
alter table public.mood_entries
  add column if not exists journal_title text not null default '',
  add column if not exists emotions text[] not null default '{}',
  add column if not exists activities text[] not null default '{}',
  add column if not exists ai_analysis jsonb;

alter table public.mood_entries
  drop constraint if exists mood_entries_journal_title_length_check;

alter table public.mood_entries
  add constraint mood_entries_journal_title_length_check
  check (char_length(journal_title) <= 80);
