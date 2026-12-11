-- RAKXZ STORE: monitoring login buyer dan persetujuan perangkat admin
-- Jalankan sekali di Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.admin_device_login_requests (
  request_id uuid primary key default gen_random_uuid(),
  request_secret_hash text not null,
  device_id text not null,
  device_name text not null,
  ip_address inet,
  province text,
  city text,
  country text,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','expired','completed')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by_device_id text
);

create index if not exists admin_device_login_requests_status_time_idx
  on public.admin_device_login_requests(status, requested_at desc);

create table if not exists public.buyer_login_activity (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  username text,
  device_name text not null default 'Perangkat tidak diketahui',
  ip_address inet,
  province text,
  city text,
  country text,
  logged_in_at timestamptz not null default now()
);

create index if not exists buyer_login_activity_user_time_idx
  on public.buyer_login_activity(buyer_user_id, logged_in_at desc);
create index if not exists buyer_login_activity_time_idx
  on public.buyer_login_activity(logged_in_at desc);

alter table public.admin_device_login_requests enable row level security;
alter table public.buyer_login_activity enable row level security;

revoke all on public.admin_device_login_requests from anon, authenticated;
revoke all on public.buyer_login_activity from anon, authenticated;
grant all on public.admin_device_login_requests to service_role;
grant all on public.buyer_login_activity to service_role;

-- Jalankan hanya dari backend setelah admin menyetujui permintaan.
-- Persetujuan eksplisit boleh melewati batas normal 3 perangkat.
create or replace function public.register_admin_device_approved(
  p_device_id text,
  p_device_name text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_device_id is null or length(p_device_id) < 16
     or p_device_name is null or length(p_device_name) > 100
     or p_token_hash is null or length(p_token_hash) <> 64 then
    return false;
  end if;

  insert into public.admin_devices (
    device_id, device_name, token_hash, is_active, created_at, last_seen_at
  )
  values (
    p_device_id, p_device_name, p_token_hash, true, now(), now()
  )
  on conflict (device_id) do update
    set device_name = excluded.device_name,
        token_hash = excluded.token_hash,
        is_active = true,
        last_seen_at = now();

  return true;
end;
$$;

revoke all on function public.register_admin_device_approved(text,text,text) from public;
grant execute on function public.register_admin_device_approved(text,text,text) to service_role;

-- Data IP dan lokasi adalah data pribadi: akses hanya melalui backend admin.
-- Disarankan hapus data aktivitas login buyer yang lebih lama dari 90 hari
-- secara berkala sesuai kebijakan privasi situs.
