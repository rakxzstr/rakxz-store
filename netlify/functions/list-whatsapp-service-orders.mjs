import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, { ok: false, error: "Metode tidak diizinkan." });
  if (!(await isAdmin(event))) return json(401, { ok: false, error: "Sesi admin tidak valid." });
  try {
    const supabase = db();
    const { data, error } = await supabase
      .from("whatsapp_service_orders")
      .select("id,order_id,buyer_id,service_type,channel_link,quantity,unit_price,total_price,status,starting_count,delivered_count,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return json(200, { ok: true, orders: data || [] });
  } catch (error) {
    console.error("LIST WHATSAPP SERVICE ORDERS:", error);
    return json(500, { ok: false, error: "Gagal mengambil pesanan Suntik Saluran." });
  }
}
