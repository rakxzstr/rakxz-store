-- Pesanan otomatis Ditznesia (Suntik Sosmed & Top Up Game).
begin;

create table if not exists public.ditz_orders (
  id uuid primary key,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('smm', 'game')),
  provider_order_id text,
  name text not null,
  target text not null,
  quantity integer not null default 1 check (quantity > 0),
  price bigint not null check (price > 0),
  status text not null default 'ordering',
  result text,
  refunded bigint not null default 0,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ditz_orders_buyer on public.ditz_orders (buyer_id, created_at desc);
alter table public.ditz_orders enable row level security;
revoke all on public.ditz_orders from anon, authenticated;
grant all on public.ditz_orders to service_role;

-- Potong saldo dan catat order dalam satu transaksi.
create or replace function public.ditz_reserve(
  p_id uuid, p_buyer_id uuid, p_kind text, p_name text, p_target text,
  p_quantity integer, p_price bigint
) returns bigint
language plpgsql security definer set search_path = public
as $$
declare v_balance bigint;
begin
  if coalesce((select is_open from store_settings where id = 1), false) is not true then
    raise exception 'STORE_CLOSED';
  end if;
  select balance into v_balance from buyer_wallets where user_id = p_buyer_id for update;
  if v_balance is null or v_balance < p_price then raise exception 'INSUFFICIENT'; end if;

  insert into ditz_orders (id, buyer_id, kind, name, target, quantity, price)
  values (p_id, p_buyer_id, p_kind, p_name, p_target, p_quantity, p_price);
  update buyer_wallets set balance = v_balance - p_price, updated_at = now() where user_id = p_buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (p_buyer_id, 'purchase', p_price, v_balance, v_balance - p_price, left(p_name, 250));
  return v_balance - p_price;
end $$;

-- Kembalikan saldo (penuh atau sebagian). Hanya bisa sekali per pesanan.
create or replace function public.ditz_refund(p_id uuid, p_amount bigint default null, p_status text default 'refunded')
returns boolean
language plpgsql security definer set search_path = public
as $$
declare o ditz_orders%rowtype; v_balance bigint; v_amount bigint;
begin
  select * into o from ditz_orders where id = p_id for update;
  if not found or o.refunded_at is not null then return false; end if;
  v_amount := least(coalesce(p_amount, o.price), o.price);
  if v_amount <= 0 then return false; end if;
  select balance into v_balance from buyer_wallets where user_id = o.buyer_id for update;
  if v_balance is null then return false; end if;
  update buyer_wallets set balance = v_balance + v_amount, updated_at = now() where user_id = o.buyer_id;
  insert into buyer_wallet_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, note)
  values (o.buyer_id, 'refund', v_amount, v_balance, v_balance + v_amount, left('Refund ' || o.name, 250));
  update ditz_orders set status = p_status, refunded = v_amount, refunded_at = now() where id = p_id;
  return true;
end $$;

revoke all on function public.ditz_reserve(uuid, uuid, text, text, text, integer, bigint) from public, anon, authenticated;
revoke all on function public.ditz_refund(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.ditz_reserve(uuid, uuid, text, text, text, integer, bigint) to service_role;
grant execute on function public.ditz_refund(uuid, bigint, text) to service_role;

commit;
