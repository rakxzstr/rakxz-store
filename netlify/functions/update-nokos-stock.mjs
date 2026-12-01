
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!isAdmin(event)) {
    return json(401, {
      error: "Akses admin ditolak."
    });
  }

  try {
    const { stock } = JSON.parse(event.body || "{}");

    if (
      !Number.isInteger(stock) ||
      stock < 0 ||
      stock > 100000
    ) {
      return json(400, {
        error: "Jumlah stok harus berupa angka bulat 0–100000."
      });
    }

    const { data, error } = await db()
      .from("store_settings")
      .update({
        nokos_stock: stock
      })
      .eq("id", 1)
      .select("nokos_stock")
      .single();

    if (error) throw error;

    return json(200, {
      ok: true,
      nokosStock: data.nokos_stock
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal menyimpan stok NOKOS."
    });
  }
}
