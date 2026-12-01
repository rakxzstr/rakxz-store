
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!isAdmin(event)) {
    return json(401, {
      error: "Password admin salah."
    });
  }

  try {
    const supabase = db();

    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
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
        payment_provider,
        payment_invoice_id,
        payment_total,
        payment_expires_at,
        payment_paid_at,
        rejection_reason,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const { data: settings, error: settingsError } =
      await supabase
        .from("store_settings")
        .select("nokos_stock")
        .eq("id", 1)
        .single();

    if (settingsError) throw settingsError;

    return json(200, {
      orders: data || [],
      nokosStock: settings.nokos_stock ?? 0
    });

  } catch (error) {
    console.error("LIST ORDERS ERROR:", error);

    return json(500, {
      error: "Gagal mengambil pesanan."
    });
  }
}
