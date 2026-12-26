-- Jalankan SATU KALI di Supabase > SQL Editor, sebelum pembatalan deposit diaktifkan.
-- 1. Pembayaran yang masuk setelah tagihan dibatalkan/kedaluwarsa tetap dikreditkan.
-- 2. Fungsi ini hanya boleh dipanggil server, bukan browser atau aplikasi.
begin;

create or replace function public.apply_wallet_deposit(
  p_deposit_id text, p_invoice_id text, p_paid_at timestamp with time zone)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_deposit public.wallet_deposits%rowtype;
begin
  select * into v_deposit
  from public.wallet_deposits
  where deposit_id = p_deposit_id and payment_invoice_id = p_invoice_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Deposit tidak ditemukan');
  end if;

  if v_deposit.status = 'paid' then
    return jsonb_build_object('ok', true, 'already_paid', true);
  end if;

  if v_deposit.status not in ('pending', 'cancelled', 'expired') then
    return jsonb_build_object('ok', false, 'message', 'Status deposit tidak valid');
  end if;

  insert into public.buyer_wallets (user_id, balance)
  values (v_deposit.user_id, 0)
  on conflict (user_id) do nothing;

  update public.buyer_wallets
  set balance = balance + v_deposit.amount, updated_at = now()
  where user_id = v_deposit.user_id;

  insert into public.wallet_transactions (user_id, type, amount, description, reference_id, status)
  values (v_deposit.user_id, 'deposit', v_deposit.amount, 'Deposit saldo berhasil',
          v_deposit.deposit_id, 'completed');

  update public.wallet_deposits
  set status = 'paid', paid_at = coalesce(p_paid_at, now())
  where id = v_deposit.id;

  return jsonb_build_object('ok', true, 'already_paid', false);
end;
$function$;

revoke all on function public.apply_wallet_deposit(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_wallet_deposit(text, text, timestamptz) to service_role;

commit;
