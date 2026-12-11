import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, { ok: false, error: "Method tidak diizinkan." });
  }

  try {
    const supabase = db();
    const { data, error } = await supabase
      .from("store_settings")
      .select("nokos_stock")
      .eq("id", 1)
      .single();
    if (error) throw error;

    const available = Number(data?.nokos_stock || 0) > 0;
    return json(200, {
      ok: true,
      available,
      stock: available ? 1 : 0
    });
  } catch (error) {
    console.error("get-nokos-stock error:", error);
    return json(500, {
      ok: false,
      error: "Gagal mengambil status ketersediaan NOKOS."
    });
  }
}
