
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const supabase = db();

    const { data, error } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (error) {
      throw error;
    }

    return json(200, {
      ok: true,
      isOpen: data.is_open
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengambil status toko."
    });
  }
}
