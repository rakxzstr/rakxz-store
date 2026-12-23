import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, { ok: false, error: "Metode tidak diizinkan." });
  try {
    const supabase = db();
    const { data, error } = await supabase
      .from("game_topup_catalog")
      .select("game_key,game_name,item_name,price")
      .eq("is_active", true)
      .order("id", { ascending: true });
    if (error) throw error;
    return json(200, { ok: true, items: data || [] });
  } catch (error) {
    console.error("GET GAME TOPUP CATALOG:", error);
    return json(500, { ok: false, error: "Gagal memuat katalog Top Up Game." });
  }
}
