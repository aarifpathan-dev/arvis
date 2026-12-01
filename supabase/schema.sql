-- A.R.V.I.S. Daily Command Center
-- Paste into the Supabase SQL editor and run once.
-- The script is safe to re-run: policies are dropped before they are recreated.

create extension if not exists pgcrypto;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_at timestamptz,
  reminder_at timestamptz,
  priority text not null default 'ROUTINE' check (priority in ('CRITICAL', 'HIGH', 'ROUTINE')),
  category text not null default 'PERSONAL' check (char_length(category) between 1 and 24),
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_at);
create index if not exists tasks_user_created_idx on public.tasks (user_id, created_at desc);
create index if not exists tasks_open_reminder_idx
  on public.tasks (user_id, reminder_at)
  where completed = false;

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  completions date[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists habits_user_idx on public.habits (user_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row
  execute function public.touch_updated_at();

alter table public.tasks enable row level security;
alter table public.habits enable row level security;

drop policy if exists tasks_select_own on public.tasks;
drop policy if exists tasks_insert_own on public.tasks;
drop policy if exists tasks_update_own on public.tasks;
drop policy if exists tasks_delete_own on public.tasks;
drop policy if exists habits_select_own on public.habits;
drop policy if exists habits_insert_own on public.habits;
drop policy if exists habits_update_own on public.habits;
drop policy if exists habits_delete_own on public.habits;

create policy tasks_select_own on public.tasks
  for select to authenticated using (auth.uid() = user_id);
create policy tasks_insert_own on public.tasks
  for insert to authenticated with check (auth.uid() = user_id);
create policy tasks_update_own on public.tasks
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy tasks_delete_own on public.tasks
  for delete to authenticated using (auth.uid() = user_id);

create policy habits_select_own on public.habits
  for select to authenticated using (auth.uid() = user_id);
create policy habits_insert_own on public.habits
  for insert to authenticated with check (auth.uid() = user_id);
create policy habits_update_own on public.habits
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy habits_delete_own on public.habits
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.habits to authenticated;

alter table public.tasks add column if not exists repeat text check (repeat in ('daily', 'weekdays', 'weekly'));
alter table public.tasks add column if not exists pinged_at timestamptz;
alter table public.habits add column if not exists nudge_at text;
