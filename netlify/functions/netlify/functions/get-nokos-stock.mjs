
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const { data, error } = await db()
      .from("store_settings")
      .select("nokos_stock")
      .eq("id", 1)
      .single();

    if (error) throw error;

    return json(200, {
      stock: data.nokos_stock
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengambil stok NOKOS."
    });
  }
}
