-- Lokasi & alamat IP pengguna aplikasi (keamanan akun). Jalankan SATU KALI di Supabase > SQL Editor.
create table if not exists public.user_locations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  ip text,
  latitude double precision,
  longitude double precision,
  accuracy double precision,
  city text,
  region text,
  country text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists user_locations_created_at_idx on public.user_locations (created_at desc);
-- Tanpa policy: hanya server (service role) yang bisa membaca dan menulis.
alter table public.user_locations enable row level security;
revoke all on public.user_locations from anon, authenticated;
