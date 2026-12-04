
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

    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        order_id,
        product,
        license,
        price,
        username,
        request_password,
        nokos_number,
        nokos_code,
        status,
        payment_status,
        payment_total,
        rejection_reason,
        created_at
      `)
      .eq("buyer_id", authData.user.id)
      .order("created_at", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    return json(200, {
      ok: true,
      orders: orders || []
    });

  } catch (error) {
    console.error("ORDER HISTORY ERROR:", error);

    return json(500, {
      error: "Gagal memuat riwayat order."
    });
  }
}
