-- SwapIt Phase 1 schema for Neon Postgres + Managed Better Auth + Neon Data API
-- Run this in the Neon SQL Editor AFTER enabling Data API with Managed Better Auth.

-- 1. Private user profiles (phone numbers are never exposed publicly).
create table if not exists public.profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  display_name text,
  phone text,
  area text,
  created_at timestamptz not null default now()
);

-- 2. Items posted for swap.
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default (auth.uid()) references neon_auth."user" (id) on delete cascade,
  title text not null,
  description text,
  condition text,
  est_value_ugx integer check (est_value_ugx is null or est_value_ugx >= 0),
  wants text,
  area text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- Speeds up the home feed query (open items newest first).
create index if not exists items_status_created_idx
  on public.items (status, created_at desc);

-- 3. Table privileges for Neon Data API roles.
grant usage on schema public to anonymous, authenticated;

-- Visitors (anonymous or signed in) can read open items. Only signed-in users write.
grant select on public.items to anonymous, authenticated;
grant insert, update on public.items to authenticated;

-- Never expose profiles (or phone numbers) to anonymous visitors.
revoke all on public.profiles from anonymous;
grant select, insert, update on public.profiles to authenticated;

-- 4. Row Level Security (mandatory on every exposed table).
alter table public.profiles enable row level security;
alter table public.items enable row level security;

-- Profiles: each user can only read, insert, and update their own row.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Items: anyone can view open items.
drop policy if exists "items_select_open" on public.items;
create policy "items_select_open"
  on public.items
  for select
  to anonymous, authenticated
  using (status = 'open');

-- Items: signed-in users can insert only items they own.
drop policy if exists "items_insert_own" on public.items;
create policy "items_insert_own"
  on public.items
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

-- Items: signed-in owners can update only their own items.
drop policy if exists "items_update_own" on public.items;
create policy "items_update_own"
  on public.items
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
