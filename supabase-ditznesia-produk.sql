-- Top up game, pulsa/data, aplikasi premium, voucher (Ditznesia).
-- Jalankan SATU KALI di Supabase > SQL Editor, setelah supabase-nokos-otp.sql.
begin;

create table if not exists public.ppob_orders (
  id uuid primary key,
  order_id text not null unique,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('tp','pd','ap','vc')),
  code text not null,
  name text not null,
  category text not null default '',
  target text not null default '',
  zone text not null default '',
  cost bigint not null check (cost > 0),
  price bigint not null check (price > 0),
  provider_order_id text,
  status text not null default 'ordering'
    check (status in ('ordering','processing','success','refunded','review')),
  sn text,
  receipt_sent_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ppob_orders_buyer_idx on public.ppob_orders (buyer_id, created_at desc);
alter table public.ppob_orders enable row level security;

create or replace function public.ppob_reserve(
  p_id uuid, p_order_id text, p_buyer_id uuid, p_kind text, p_code text, p_name text,
  p_category text, p_target text, p_zone text, p_cost bigint, p_price bigint
) returns bigint
language plpgsql security definer set search_path = public
as $$
declare v_balance numeric(14,0);
begin
  if coalesce((select is_open from store_settings where id = 1), false) is not true then
    raise exception 'STORE_CLOSED';
  end if;
  select balance into v_balance from buyer_wallets where user_id = p_buyer_id for update;
  if v_balance is null or v_balance < p_price then raise exception 'INSUFFICIENT'; end if;

  insert into ppob_orders (id, order_id, buyer_id, kind, code, name, category, target, zone, cost, price)
  values (p_id, p_order_id, p_buyer_id, p_kind, p_code, p_name, p_category, p_target, p_zone, p_cost, p_price);

  update buyer_wallets set balance = v_balance - p_price where user_id = p_buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (p_buyer_id, 'purchase', p_price, v_balance, v_balance - p_price, p_name || ' · ' || p_order_id);
  return v_balance - p_price;
end $$;

-- Aman dipanggil berkali-kali; saldo hanya kembali sekali.
create or replace function public.ppob_refund(p_id uuid) returns boolean
language plpgsql security definer set search_path = public
as $$
declare o ppob_orders%rowtype; v_balance numeric(14,0);
begin
  select * into o from ppob_orders where id = p_id for update;
  if not found or o.refunded_at is not null or o.status = 'success' then return false; end if;
  select balance into v_balance from buyer_wallets where user_id = o.buyer_id for update;
  update buyer_wallets set balance = v_balance + o.price where user_id = o.buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (o.buyer_id, 'refund', o.price, v_balance, v_balance + o.price, 'Refund ' || o.name || ' · ' || o.order_id);
  update ppob_orders set status = 'refunded', refunded_at = now() where id = p_id;
  return true;
end $$;

revoke all on function public.ppob_reserve(uuid,text,uuid,text,text,text,text,text,text,bigint,bigint) from public, anon, authenticated;
revoke all on function public.ppob_refund(uuid) from public, anon, authenticated;
grant execute on function public.ppob_reserve(uuid,text,uuid,text,text,text,text,text,text,bigint,bigint) to service_role;
grant execute on function public.ppob_refund(uuid) to service_role;
commit;
