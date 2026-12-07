import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    const token = authorization
      .replace(/^Bearer\s+/i, "")
      .trim();

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const { data: deposits, error } = await supabase
      .from("wallet_deposits")
      .select(`
        deposit_id,
        amount,
        payment_total,
        qris_image,
        payment_url,
        expires_at,
        status,
        paid_at,
        created_at
      `)
      .eq("user_id", authData.user.id)
      .order("created_at", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    const safeDeposits = (deposits || []).map(deposit => ({
      deposit_id: deposit.deposit_id,
      amount: Number(deposit.amount || 0),
      payment_total: Number(deposit.payment_total || 0),
      qris_image: deposit.qris_image || null,
      payment_url: deposit.payment_url || null,
      expires_at: deposit.expires_at || null,
      status: deposit.status,
      paid_at: deposit.paid_at,
      created_at: deposit.created_at
    }));

    return json(200, {
      ok: true,
      deposits: safeDeposits
    });

  } catch (error) {
    console.error("WALLET DEPOSIT HISTORY ERROR:", error);

    return json(500, {
      error: "Gagal memuat riwayat deposit."
    });
  }
}
