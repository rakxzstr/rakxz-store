-- RAKXZ STORE: transaksi pembelian layanan Saluran WhatsApp.
-- Menyelaraskan kolom dengan tabel whatsapp_service_orders yang sudah dibuat.

ALTER TABLE public.whatsapp_service_orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'whatsapp_service_orders'
      AND policyname = 'Buyer can view own WhatsApp orders'
  ) THEN
    CREATE POLICY "Buyer can view own WhatsApp orders"
      ON public.whatsapp_service_orders
      FOR SELECT TO authenticated
      USING (auth.uid() = buyer_id);
  END IF;
END;
$$;

GRANT SELECT ON public.whatsapp_service_orders TO authenticated;
GRANT ALL ON public.whatsapp_service_orders TO service_role;

-- Izinkan pencatatan pembelian selain perubahan saldo oleh admin.
ALTER TABLE public.buyer_wallet_transactions
  DROP CONSTRAINT IF EXISTS buyer_wallet_transactions_transaction_type_check;

ALTER TABLE public.buyer_wallet_transactions
  ADD CONSTRAINT buyer_wallet_transactions_transaction_type_check
  CHECK (transaction_type IN ('admin_add', 'admin_subtract', 'purchase'));


DROP FUNCTION IF EXISTS public.create_whatsapp_service_order(uuid, text, text, text, integer, text);

CREATE OR REPLACE FUNCTION public.create_whatsapp_service_order(
  p_buyer_id uuid,
  p_order_id text,
  p_service_type text,
  p_channel_link text,
  p_quantity integer,
  p_emoji text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_unit_price bigint;
  v_min integer;
  v_max integer;
  v_total bigint;
  v_balance numeric(14,0);
  v_new_balance numeric(14,0);
  v_store_open boolean;
  v_emoji text;
BEGIN
  IF p_buyer_id IS NULL OR p_order_id IS NULL OR length(trim(p_order_id)) < 8 THEN
    RAISE EXCEPTION 'Data pesanan tidak valid.';
  END IF;

  IF p_service_type <> 'followers' THEN
    RAISE EXCEPTION 'Layanan suntik reactions sudah tidak tersedia.';
  END IF;

  v_unit_price := 75;
  v_min := 10;
  v_max := 20000;

  IF p_quantity IS NULL OR p_quantity < v_min OR p_quantity > v_max THEN
    RAISE EXCEPTION 'Jumlah pesanan di luar batas.';
  END IF;

  IF p_channel_link IS NULL OR
     p_channel_link !~* '^https?://(www\.)?whatsapp\.com/channel/' THEN
    RAISE EXCEPTION 'Link Saluran WhatsApp tidak valid.';
  END IF;

  v_emoji := NULL;

  SELECT coalesce(is_open, false)
    INTO v_store_open
    FROM public.store_settings
   WHERE id = 1;

  IF coalesce(v_store_open, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Web sedang tutup.';
  END IF;

  v_total := v_unit_price * p_quantity;

  INSERT INTO public.buyer_wallets (user_id, balance)
  VALUES (p_buyer_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT coalesce(balance, 0)
    INTO v_balance
    FROM public.buyer_wallets
   WHERE user_id = p_buyer_id
   FOR UPDATE;

  IF v_balance < v_total THEN
    RAISE EXCEPTION 'Saldo wallet tidak mencukupi.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.whatsapp_service_orders
     WHERE order_id = p_order_id
  ) THEN
    RAISE EXCEPTION 'ID Order sudah digunakan.';
  END IF;

  v_new_balance := v_balance - v_total;

  INSERT INTO public.whatsapp_service_orders (
    order_id,
    buyer_id,
    service_type,
    channel_link,
    quantity,
    unit_price,
    total_price,
    requested_emoji,
    status
  ) VALUES (
    p_order_id,
    p_buyer_id,
    p_service_type,
    trim(p_channel_link),
    p_quantity,
    v_unit_price,
    v_total,
    v_emoji,
    'Pending'
  );

  UPDATE public.buyer_wallets
     SET balance = v_new_balance
   WHERE user_id = p_buyer_id;

  INSERT INTO public.buyer_wallet_transactions (
    user_id,
    transaction_type,
    amount,
    balance_before,
    balance_after,
    note
  ) VALUES (
    p_buyer_id,
    'purchase',
    v_total,
    v_balance,
    v_new_balance,
    'Pembelian Suntik Pengikut Saluran WhatsApp · ' || p_order_id
  );

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'total_price', v_total,
    'balance', v_new_balance,
    'status', 'Pending'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_whatsapp_service_order(uuid, text, text, text, integer, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_whatsapp_service_order(uuid, text, text, text, integer, text)
TO service_role;
