
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    if (!authorization.startsWith("Bearer ")) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(authorization.slice(7));

    if (authError || !authData.user) {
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
        payment_url,
        qris_image,
        status,
        paid_at,
        created_at
      `)
      .eq("user_id", authData.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    return json(200, {
      ok: true,
      deposits: deposits || []
    });

  } catch (error) {
    console.error("Wallet deposit history:", error);

    return json(500, {
      error: "Gagal memuat riwayat deposit."
    });
  }
}
