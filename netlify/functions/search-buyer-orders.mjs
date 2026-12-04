
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const search = String(
      event.queryStringParameters?.q || ""
    ).trim();

    if (!search) {
      return json(400, {
        error: "Masukkan Order ID atau username."
      });
    }

    if (search.length > 150) {
      return json(400, {
        error: "Pencarian terlalu panjang."
      });
    }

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
        payment_total,
        payment_paid_at,
        rejection_reason,
        created_at
      `)
      .or(
        `order_id.eq.${search},username.eq.${search}`
      )
      .order("created_at", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    return json(200, {
      orders: data || []
    });

  } catch (error) {
    console.error("SEARCH BUYER ORDERS ERROR:", error);

    return json(500, {
      error: "Gagal mencari riwayat pesanan."
    });
  }
}
