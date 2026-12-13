-- RAKXZ STORE: verifikasi dua langkah wajib untuk semua login admin
alter table public.admin_device_login_requests
 add column if not exists method text not null default 'approval',
 add column if not exists verification_code_hash text,
 add column if not exists verification_attempts integer not null default 0,
 add column if not exists expires_at timestamptz;
create index if not exists admin_login_requests_expiry_idx on public.admin_device_login_requests(status,expires_at);
