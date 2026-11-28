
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
    const { data, error } = await db()
      .from("orders")
      .select(`
        id,
        order_id,
        product,
        license,
        price,
        username,
        request_password,
        status,
        payment_status,
        account_status,
        payment_invoice_id,
        payment_expires_at,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return json(200, {
      orders: data || []
    });

  } catch (error) {
    console.error("List orders error:", error);

    return json(500, {
      error: "Gagal mengambil pesanan."
    });
  }
}
