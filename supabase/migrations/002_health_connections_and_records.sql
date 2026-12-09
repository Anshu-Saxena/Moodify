-- MOODIFY: Milestone 2 — Health Device Connections & Imported Wellness Records
-- Run this migration after 001_auth_profiles_and_mood_entries.sql.

-- 1. User health provider connections (stores status & user-approved categories, never device tokens)
create table if not exists public.health_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('android-health-connect')),
  status text not null default 'not_connected'
    check (status in ('not_connected', 'connecting', 'connected', 'permission_denied', 'error')),
  selected_categories text[] not null default '{}',
  granted_categories text[] not null default '{}',
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists health_connections_set_updated_at on public.health_connections;
create trigger health_connections_set_updated_at
  before update on public.health_connections
  for each row
  execute function public.set_updated_at();

create unique index if not exists health_connections_user_provider_idx
  on public.health_connections (user_id, provider);

alter table public.health_connections enable row level security;

revoke all on table public.health_connections from anon;
grant select, insert, update, delete on table public.health_connections to authenticated;

drop policy if exists "Users can view their own health connections" on public.health_connections;
create policy "Users can view their own health connections"
  on public.health_connections
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own health connections" on public.health_connections;
create policy "Users can insert their own health connections"
  on public.health_connections
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own health connections" on public.health_connections;
create policy "Users can update their own health connections"
  on public.health_connections
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own health connections" on public.health_connections;
create policy "Users can delete their own health connections"
  on public.health_connections
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Imported health records with source-record deduplication
create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('android-health-connect')),
  source_record_id text not null,
  data_type text not null check (data_type in ('sleep', 'steps', 'activity', 'heart_rate')),
  value numeric not null check (value >= 0),
  unit text not null,
  recorded_at timestamptz not null,
  entry_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists health_records_set_updated_at on public.health_records;
create trigger health_records_set_updated_at
  before update on public.health_records
  for each row
  execute function public.set_updated_at();

-- Prevent duplicate imports of the same source record per user and provider
create unique index if not exists health_records_dedup_idx
  on public.health_records (user_id, provider, source_record_id, data_type);

create index if not exists health_records_user_date_idx
  on public.health_records (user_id, entry_date desc);

alter table public.health_records enable row level security;

revoke all on table public.health_records from anon;
grant select, insert, update, delete on table public.health_records to authenticated;

drop policy if exists "Users can view their own health records" on public.health_records;
create policy "Users can view their own health records"
  on public.health_records
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own health records" on public.health_records;
create policy "Users can insert their own health records"
  on public.health_records
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own health records" on public.health_records;
create policy "Users can update their own health records"
  on public.health_records
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own health records" on public.health_records;
create policy "Users can delete their own health records"
  on public.health_records
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
