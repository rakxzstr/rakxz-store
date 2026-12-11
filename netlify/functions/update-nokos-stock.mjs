import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { ok: false, error: "Method tidak diizinkan." });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      ok: false,
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    if (typeof body.available !== "boolean") {
      return json(400, {
        ok: false,
        error: "Status ketersediaan NOKOS tidak valid."
      });
    }

    const supabase = db();
    const { data, error } = await supabase
      .from("store_settings")
      .update({ nokos_stock: body.available ? 1 : 0 })
      .eq("id", 1)
      .select("nokos_stock")
      .single();
    if (error) throw error;

    const available = Number(data?.nokos_stock || 0) > 0;
    return json(200, {
      ok: true,
      available,
      stock: available ? 1 : 0,
      message: available ? "Status NOKOS berhasil diubah menjadi TERSEDIA." : "Status NOKOS berhasil diubah menjadi HABIS."
    });
  } catch (error) {
    console.error("UPDATE NOKOS AVAILABILITY ERROR:", error);
    return json(500, {
      ok: false,
      error: "Gagal mengubah status ketersediaan NOKOS."
    });
  }
}
