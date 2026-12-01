
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!isAdmin(event)) {
    return json(401, {
      error: "Password admin salah."
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");

    if (typeof body.isOpen !== "boolean") {
      return json(400, {
        error: "Status toko tidak valid."
      });
    }

    const supabase = db();

    const { data, error } = await supabase
      .from("store_settings")
      .update({
        is_open: body.isOpen
      })
      .eq("id", 1)
      .select("is_open")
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
      error: "Gagal mengubah status toko."
    });
  }
}
