-- Jalankan sekali di Supabase SQL Editor untuk membuat tabel Catatan NOKOS.
create table if not exists public.nokos_records (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 5 and 30),
  status text not null default 'Tersedia'
    check (status in ('Tersedia', 'Terjual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.nokos_records enable row level security;

-- Data hanya diakses melalui API server yang memvalidasi sesi admin.
revoke all on table public.nokos_records from anon, authenticated;
grant all on table public.nokos_records to service_role;
