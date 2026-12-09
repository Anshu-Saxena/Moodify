-- MOODIFY: Milestone 1 — User Profiles & Daily Mood Entries
-- Run this migration in the Supabase SQL Editor or via `supabase db push`.

-- 1. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. User profiles table linked to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  timezone text not null default 'UTC',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Automatically create a profile row when a new user registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'timezone'), ''), 'UTC')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Mood entries table for daily mood check-ins and journal notes
create table if not exists public.mood_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mood_score smallint not null check (mood_score between 1 and 5),
  mood_label text not null check (mood_label in ('Very low', 'Low', 'Okay', 'Good', 'Very good')),
  entry_date date not null,
  journal_text text not null default '' check (char_length(journal_text) <= 1000),
  tags text[] not null default '{}',
  source text not null default 'checkin' check (source in ('checkin', 'device')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists mood_entries_set_updated_at on public.mood_entries;
create trigger mood_entries_set_updated_at
  before update on public.mood_entries
  for each row
  execute function public.set_updated_at();

-- One primary daily check-in per user per local calendar date
create unique index if not exists mood_entries_user_daily_checkin_idx
  on public.mood_entries (user_id, entry_date)
  where (source = 'checkin');

-- Fast lookup by user and date descending for Journal, Calendar, and Trends
create index if not exists mood_entries_user_date_idx
  on public.mood_entries (user_id, entry_date desc);

alter table public.mood_entries enable row level security;

revoke all on table public.mood_entries from anon;
grant select, insert, update, delete on table public.mood_entries to authenticated;

drop policy if exists "Users can view their own mood entries" on public.mood_entries;
create policy "Users can view their own mood entries"
  on public.mood_entries
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own mood entries" on public.mood_entries;
create policy "Users can insert their own mood entries"
  on public.mood_entries
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own mood entries" on public.mood_entries;
create policy "Users can update their own mood entries"
  on public.mood_entries
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own mood entries" on public.mood_entries;
create policy "Users can delete their own mood entries"
  on public.mood_entries
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
