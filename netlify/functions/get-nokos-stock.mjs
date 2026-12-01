
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const supabase = db();

    const { count, error } = await supabase
      .from("nokos_coupons")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (error) throw error;

    return json(200, {
      ok: true,
      stock: count || 0
    });

  } catch (error) {
    console.error("get-nokos-stock error:", error);

    return json(500, {
      ok: false,
      error: "Gagal mengambil stok nomor NOKOS."
    });
  }
}
