
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const { count, error } = await db()
      .from("nokos_numbers")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (error) throw error;

    return json(200, {
      stock: count || 0
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengambil stok NOKOS."
    });
  }
}
