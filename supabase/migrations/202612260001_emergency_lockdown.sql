-- Jalankan sekali di Supabase SQL Editor.
create table if not exists public.emergency_lockdown (
  id text primary key check (id = 'global'),
  is_active boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by text
);

insert into public.emergency_lockdown (id, is_active)
values ('global', false)
on conflict (id) do nothing;

alter table public.emergency_lockdown enable row level security;

-- Tidak ada policy untuk anon/authenticated. Hanya service role backend
-- yang dapat membaca dan mengubah status lockdown.
