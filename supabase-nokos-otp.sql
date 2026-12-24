-- NOKOS otomatis (Ditznesia). Jalankan SATU KALI di Supabase > SQL Editor.
-- Prasyarat: tabel buyer_wallets, buyer_wallet_transactions, store_settings sudah ada.
begin;

alter table public.buyer_wallet_transactions
  drop constraint if exists buyer_wallet_transactions_transaction_type_check;
alter table public.buyer_wallet_transactions
  add constraint buyer_wallet_transactions_transaction_type_check
  check (transaction_type in ('admin_add', 'admin_subtract', 'purchase', 'refund'));

create table if not exists public.otp_orders (
  id uuid primary key,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  provider_order_id text,
  server text not null,
  country_name text not null,
  service_name text not null,
  number text,
  otp text,
  sms_text text,
  cost bigint not null check (cost > 0),
  price bigint not null check (price > 0),
  status text not null default 'ordering'
    check (status in ('ordering', 'pending', 'success', 'canceled', 'review')),
  expires_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists otp_orders_buyer_idx on public.otp_orders (buyer_id, created_at desc);
alter table public.otp_orders enable row level security;

-- Potong saldo dan catat order dalam satu transaksi.
create or replace function public.otp_reserve(
  p_id uuid, p_buyer_id uuid, p_server text, p_country text,
  p_service text, p_cost bigint, p_price bigint
) returns bigint
language plpgsql security definer set search_path = public
as $$
declare v_balance numeric(14,0);
begin
  if coalesce((select is_open from store_settings where id = 1), false) is not true then
    raise exception 'STORE_CLOSED';
  end if;

  -- Kunci wallet supaya pembelian bersamaan diproses bergantian.
  select balance into v_balance from buyer_wallets where user_id = p_buyer_id for update;
  if v_balance is null or v_balance < p_price then raise exception 'INSUFFICIENT'; end if;
  if (select count(*) from otp_orders
      where buyer_id = p_buyer_id and status in ('ordering', 'pending')) >= 3 then
    raise exception 'TOO_MANY';
  end if;

  insert into otp_orders (id, buyer_id, server, country_name, service_name, cost, price)
  values (p_id, p_buyer_id, p_server, p_country, p_service, p_cost, p_price);

  update buyer_wallets set balance = v_balance - p_price where user_id = p_buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (p_buyer_id, 'purchase', p_price, v_balance, v_balance - p_price,
          'NOKOS ' || p_service || ' · ' || p_country);
  return v_balance - p_price;
end $$;

-- Kembalikan saldo. Aman dipanggil berkali-kali; ditolak jika OTP sudah masuk.
create or replace function public.otp_refund(p_id uuid) returns boolean
language plpgsql security definer set search_path = public
as $$
declare o otp_orders%rowtype; v_balance numeric(14,0);
begin
  select * into o from otp_orders where id = p_id for update;
  if not found or o.refunded_at is not null or o.otp is not null
     or o.status not in ('ordering', 'pending') then
    return false;
  end if;
  select balance into v_balance from buyer_wallets where user_id = o.buyer_id for update;
  update buyer_wallets set balance = v_balance + o.price where user_id = o.buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (o.buyer_id, 'refund', o.price, v_balance, v_balance + o.price,
          'Refund NOKOS ' || o.service_name);
  update otp_orders set status = 'canceled', refunded_at = now() where id = p_id;
  return true;
end $$;

revoke all on function public.otp_reserve(uuid, uuid, text, text, text, bigint, bigint) from public, anon, authenticated;
revoke all on function public.otp_refund(uuid) from public, anon, authenticated;
grant execute on function public.otp_reserve(uuid, uuid, text, text, text, bigint, bigint) to service_role;
grant execute on function public.otp_refund(uuid) to service_role;
commit;
