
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

    const columns = `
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
    `;

    // Pencarian Order ID menggunakan exact match.
    const orderQuery = supabase
      .from("orders")
      .select(columns)
      .eq("order_id", search)
      .limit(100);

    // Pencarian username menggunakan exact match.
    const usernameQuery = supabase
      .from("orders")
      .select(columns)
      .eq("username", search)
      .limit(100);

    const [
      { data: orderResults, error: orderError },
      { data: usernameResults, error: usernameError }
    ] = await Promise.all([
      orderQuery,
      usernameQuery
    ]);

    if (orderError) throw orderError;
    if (usernameError) throw usernameError;

    // Gabungkan hasil dan hilangkan duplikasi.
    const uniqueOrders = new Map();

    for (const order of [
      ...(orderResults || []),
      ...(usernameResults || [])
    ]) {
      uniqueOrders.set(order.id, order);
    }

    const orders = [...uniqueOrders.values()]
      .sort((a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      )
      .slice(0, 100);

    return json(200, {
      orders
    });

  } catch (error) {
    console.error("SEARCH BUYER ORDERS ERROR:", error);

    return json(500, {
      error: "Gagal mencari riwayat pesanan."
    });
  }
}
