-- Pembelian lisensi VORCELIGHT langsung dari saldo wallet buyer.
-- Jalankan satu kali di Supabase > SQL Editor.

create or replace function public.create_vorcelight_wallet_order(
  p_buyer_id uuid,
  p_order_id text,
  p_license text,
  p_username text,
  p_request_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price bigint;
  v_balance numeric(14,0);
  v_after numeric(14,0);
  v_open boolean;
  v_created_at timestamptz;
begin
  if p_buyer_id is null
     or p_order_id is null
     or p_order_id !~ '^RKZ-[0-9]{10}$'
     or p_license is null
     or p_username is null
     or length(trim(p_username)) = 0
     or length(p_username) > 80
     or p_username ~ '\s'
     or p_request_password is null
     or length(p_request_password) < 4
     or length(p_request_password) > 120
     or p_request_password ~ '\s' then
    raise exception 'Data pembelian VORCELIGHT tidak valid.';
  end if;

  v_price := case p_license
    when 'Member 30 Hari' then 10000
    when 'FULL UP PERMANEN' then 20000
    else null
  end;

  if v_price is null then
    raise exception 'Lisensi VORCELIGHT tidak valid.';
  end if;

  select coalesce(is_open, false)
    into v_open
    from public.store_settings
   where id = 1;

  if coalesce(v_open, false) is not true then
    raise exception 'Web sedang tutup.';
  end if;

  insert into public.buyer_wallets (user_id, balance)
  values (p_buyer_id, 0)
  on conflict (user_id) do nothing;

  select coalesce(balance, 0)
    into v_balance
    from public.buyer_wallets
   where user_id = p_buyer_id
   for update;

  if v_balance < v_price then
    raise exception 'Saldo wallet tidak mencukupi.';
  end if;

  if exists (
    select 1 from public.orders where order_id = p_order_id
  ) then
    raise exception 'ID Order sudah digunakan.';
  end if;

  v_after := v_balance - v_price;

  insert into public.orders (
    order_id,
    buyer_id,
    product,
    license,
    price,
    username,
    request_password,
    status,
    payment_status,
    payment_total,
    payment_provider,
    payment_paid_at
  ) values (
    p_order_id,
    p_buyer_id,
    'VORCELIGHT',
    p_license,
    v_price,
    trim(p_username),
    p_request_password,
    'Akun Sedang Dibuat',
    'paid',
    v_price,
    'wallet',
    now()
  ) returning created_at into v_created_at;

  update public.buyer_wallets
     set balance = v_after
   where user_id = p_buyer_id;

  insert into public.buyer_wallet_transactions (
    user_id,
    transaction_type,
    amount,
    balance_before,
    balance_after,
    note
  ) values (
    p_buyer_id,
    'purchase',
    v_price,
    v_balance,
    v_after,
    'Pembelian VORCELIGHT - ' || p_license || ' · ' || p_order_id
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'product', 'VORCELIGHT',
    'license', p_license,
    'price', v_price,
    'balance', v_after,
    'status', 'Akun Sedang Dibuat',
    'created_at', v_created_at
  );
end;
$$;

revoke all on function public.create_vorcelight_wallet_order(uuid, text, text, text, text)
from public, anon, authenticated;

grant execute on function public.create_vorcelight_wallet_order(uuid, text, text, text, text)
to service_role;
