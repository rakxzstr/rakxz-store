-- Kode redeem saldo. Jalankan SATU KALI di Supabase > SQL Editor.
begin;

create table if not exists public.redeem_codes (
  code text primary key check (code ~ '^[A-Z0-9-]{4,32}$'),
  amount bigint not null check (amount between 1 and 10000000),
  expires_at timestamptz not null,
  max_claims int check (max_claims > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.redeem_claims (
  code text not null references public.redeem_codes(code),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount bigint not null,
  claimed_at timestamptz not null default now(),
  primary key (code, user_id)
);

alter table public.redeem_codes enable row level security;
alter table public.redeem_claims enable row level security;
revoke all on public.redeem_codes, public.redeem_claims from anon, authenticated;

alter table public.buyer_wallet_transactions
  drop constraint if exists buyer_wallet_transactions_transaction_type_check;
alter table public.buyer_wallet_transactions
  add constraint buyer_wallet_transactions_transaction_type_check
  check (transaction_type in ('admin_add', 'admin_subtract', 'purchase', 'refund', 'redeem'));

-- Baris kode dikunci, jadi satu akun tidak bisa klaim dua kali dan batas pengguna tidak bisa terlewati.
create or replace function public.redeem_claim(p_user uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c redeem_codes%rowtype; v_balance numeric;
begin
  select * into c from redeem_codes where code = upper(trim(p_code)) for update;
  if not found or not c.active then
    return jsonb_build_object('ok', false, 'error', 'Kode tidak ditemukan.');
  end if;
  if c.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'Masa berlaku kode sudah habis.');
  end if;
  if exists (select 1 from redeem_claims where code = c.code and user_id = p_user) then
    return jsonb_build_object('ok', false, 'error', 'Kode ini sudah kamu pakai.');
  end if;
  if c.max_claims is not null and (select count(*) from redeem_claims where code = c.code) >= c.max_claims then
    return jsonb_build_object('ok', false, 'error', 'Kuota kode ini sudah habis.');
  end if;
  if (select coalesce(sum(amount), 0) from wallet_deposits where user_id = p_user and status = 'paid') < 10000 then
    return jsonb_build_object('ok', false, 'error', 'Kode hanya bisa dipakai jika total deposit berhasil minimal Rp10.000.');
  end if;

  insert into buyer_wallets (user_id, balance) values (p_user, 0) on conflict (user_id) do nothing;
  select balance into v_balance from buyer_wallets where user_id = p_user for update;
  update buyer_wallets set balance = v_balance + c.amount, updated_at = now() where user_id = p_user;
  insert into buyer_wallet_transactions (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (p_user, 'redeem', c.amount, v_balance, v_balance + c.amount, 'Kode redeem ' || c.code);
  insert into redeem_claims (code, user_id, amount) values (c.code, p_user, c.amount);
  return jsonb_build_object('ok', true, 'amount', c.amount, 'balance', v_balance + c.amount);
end $$;

revoke all on function public.redeem_claim(uuid, text) from public, anon, authenticated;
grant execute on function public.redeem_claim(uuid, text) to service_role;

commit;
