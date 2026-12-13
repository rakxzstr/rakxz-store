-- RAKXZ STORE: lokasi buyer dan persetujuan perangkat admin ke-4
create extension if not exists pgcrypto;

alter table public.buyer_profiles
  add column if not exists last_login_ip inet,
  add column if not exists last_login_city text,
  add column if not exists last_login_postal_code text,
  add column if not exists last_login_region text,
  add column if not exists last_login_country text,
  add column if not exists last_login_at timestamptz;

create table if not exists public.buyer_login_activity (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  username text,
  device_name text not null default 'Perangkat tidak diketahui',
  ip_address inet,
  province text,
  city text,
  postal_code text,
  country text,
  logged_in_at timestamptz not null default now()
);
alter table public.buyer_login_activity add column if not exists postal_code text;
create index if not exists buyer_login_activity_user_time_idx on public.buyer_login_activity(buyer_user_id, logged_in_at desc);
alter table public.buyer_login_activity enable row level security;
revoke all on public.buyer_login_activity from anon, authenticated;
grant all on public.buyer_login_activity to service_role;

create table if not exists public.admin_device_login_requests (
  request_id uuid primary key default gen_random_uuid(),
  request_secret_hash text not null,
  device_id text not null,
  device_name text not null default 'Perangkat Admin',
  token_hash text not null,
  token_value text,
  ip_address inet,
  province text,
  city text,
  postal_code text,
  country text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired','completed')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by_device_id text
);
alter table public.admin_device_login_requests add column if not exists postal_code text;
alter table public.admin_device_login_requests add column if not exists token_hash text;
alter table public.admin_device_login_requests add column if not exists token_value text;
create index if not exists admin_device_login_requests_status_time_idx on public.admin_device_login_requests(status, requested_at desc);
alter table public.admin_device_login_requests enable row level security;
revoke all on public.admin_device_login_requests from anon, authenticated;
grant all on public.admin_device_login_requests to service_role;

-- Approval memperbolehkan perangkat ke-4. Keputusan hanya bisa dibuat
-- oleh perangkat admin yang sesi aktifnya sudah diverifikasi backend.

alter table public.admin_devices
  add column if not exists ip_address inet,
  add column if not exists province text,
  add column if not exists city text,
  add column if not exists postal_code text,
  add column if not exists country text;
