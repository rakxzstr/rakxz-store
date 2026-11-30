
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
      .upsert(
        {
          id: 1,
          is_open: body.isOpen
        },
        {
          onConflict: "id"
        }
      )
      .select("is_open")
      .single();

    if (error) {
      console.error("Update store status error:", error);
      throw error;
    }

    return json(200, {
      ok: true,
      isOpen: data.is_open,
      message: data.is_open
        ? "Toko berhasil dibuka."
        : "Toko berhasil ditutup."
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengubah status toko."
    });
  }
}
