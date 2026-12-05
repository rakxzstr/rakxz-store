
-- ============================================
-- RAKXZ STORE
-- ADMIN LOGIN RATE LIMIT
-- ============================================

-- 1. TABEL PENYIMPANAN PERCOBAAN LOGIN

CREATE TABLE IF NOT EXISTS public.admin_login_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INTEGER NOT NULL DEFAULT 0,
  blocked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. AKTIFKAN ROW LEVEL SECURITY

ALTER TABLE public.admin_login_rate_limits
ENABLE ROW LEVEL SECURITY;

-- 3. BATASI AKSES TABEL

REVOKE ALL ON TABLE public.admin_login_rate_limits
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.admin_login_rate_limits
TO service_role;

-- 4. FUNGSI PEMBATASAN LOGIN ADMIN

CREATE OR REPLACE FUNCTION public.consume_admin_login_attempt(
  p_key_hash TEXT,
  p_success BOOLEAN,
  p_max_attempts INTEGER,
  p_window_seconds INTEGER,
  p_block_seconds INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.admin_login_rate_limits%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
  v_retry INTEGER;
BEGIN

  -- Validasi parameter
  IF p_key_hash IS NULL
     OR p_key_hash = ''
     OR p_success IS NULL
     OR p_max_attempts < 1
     OR p_window_seconds < 1
     OR p_block_seconds < 1
  THEN
    RAISE EXCEPTION 'Parameter rate limit tidak valid';
  END IF;

  -- Buat data awal jika belum tersedia
  INSERT INTO public.admin_login_rate_limits (
    ip_hash
  )
  VALUES (
    p_key_hash
  )
  ON CONFLICT (ip_hash) DO NOTHING;

  -- Kunci baris agar percobaan bersamaan tetap aman
  SELECT *
  INTO v_row
  FROM public.admin_login_rate_limits
  WHERE ip_hash = p_key_hash
  FOR UPDATE;

  -- Password benar: reset percobaan IP
  IF p_success THEN

    UPDATE public.admin_login_rate_limits
    SET
      attempts = 0,
      window_started_at = v_now,
      blocked_until = NULL,
      updated_at = v_now
    WHERE ip_hash = p_key_hash;

    RETURN jsonb_build_object(
      'allowed', TRUE,
      'attempts_left', p_max_attempts,
      'retry_after_seconds', 0
    );

  END IF;

  -- Jika masih dalam masa blokir
  IF v_row.blocked_until IS NOT NULL
     AND v_row.blocked_until > v_now
  THEN

    v_retry := GREATEST(
      1,
      CEIL(
        EXTRACT(
          EPOCH FROM (v_row.blocked_until - v_now)
        )
      )::INTEGER
    );

    RETURN jsonb_build_object(
      'allowed', FALSE,
      'attempts_left', 0,
      'retry_after_seconds', v_retry
    );

  END IF;

  -- Reset jika jendela percobaan sudah berakhir
  IF v_row.window_started_at <=
     v_now - make_interval(secs => p_window_seconds)
  THEN

    UPDATE public.admin_login_rate_limits
    SET
      window_started_at = v_now,
      attempts = 0,
      blocked_until = NULL,
      updated_at = v_now
    WHERE ip_hash = p_key_hash;

    v_row.attempts := 0;

  END IF;

  -- Jika batas sudah tercapai, mulai blokir
  IF v_row.attempts >= p_max_attempts THEN

    UPDATE public.admin_login_rate_limits
    SET
      blocked_until = v_now +
        make_interval(secs => p_block_seconds),
      updated_at = v_now
    WHERE ip_hash = p_key_hash;

    RETURN jsonb_build_object(
      'allowed', FALSE,
      'attempts_left', 0,
      'retry_after_seconds', p_block_seconds
    );

  END IF;

  -- Tambahkan satu percobaan login
  UPDATE public.admin_login_rate_limits
  SET
    attempts = attempts + 1,
    updated_at = v_now
  WHERE ip_hash = p_key_hash
  RETURNING *
  INTO v_row;

  RETURN jsonb_build_object(
    'allowed', TRUE,
    'attempts_left', GREATEST(
      0,
      p_max_attempts - v_row.attempts
    ),
    'retry_after_seconds', 0
  );

END;
$$;

-- 5. BATASI AKSES RPC

REVOKE ALL ON FUNCTION public.consume_admin_login_attempt(
  TEXT,
  BOOLEAN,
  INTEGER,
  INTEGER,
  INTEGER
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_admin_login_attempt(
  TEXT,
  BOOLEAN,
  INTEGER,
  INTEGER,
  INTEGER
)
TO service_role;

-- ============================================
-- SELESAI
-- ============================================
