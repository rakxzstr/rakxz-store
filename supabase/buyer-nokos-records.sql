-- Jalankan sekali di Supabase SQL Editor.
-- Setiap buyer hanya dapat melihat dan mengelola catatannya sendiri.
create table if not exists public.buyer_nokos_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 5 and 30),
  status text not null default 'Tersedia'
    check (status in ('Tersedia', 'Terjual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists buyer_nokos_records_user_created_idx
  on public.buyer_nokos_records (user_id, created_at desc);

alter table public.buyer_nokos_records enable row level security;
revoke all on table public.buyer_nokos_records from anon, authenticated;
grant all on table public.buyer_nokos_records to service_role;
