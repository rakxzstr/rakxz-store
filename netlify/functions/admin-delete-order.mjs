import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { ok: false, error: "Metode tidak diizinkan." });
  }
  if (!(await isAdmin(event))) {
    return json(401, { ok: false, error: "Sesi admin tidak valid." });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const id = Number(body.id);
    const type = String(body.type || "order");
    if (!Number.isSafeInteger(id) || id <= 0 || !["order", "whatsapp"].includes(type)) {
      return json(400, { ok: false, error: "Data pesanan tidak valid." });
    }

    const supabase = db();
    const table = type === "whatsapp" ? "whatsapp_service_orders" : "orders";
    const { data, error } = await supabase
      .from(table)
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return json(404, { ok: false, error: "Pesanan tidak ditemukan atau sudah dihapus." });

    return json(200, { ok: true, message: "Pesanan berhasil dihapus secara permanen." });
  } catch (error) {
    console.error("ADMIN DELETE ORDER ERROR:", error);
    return json(500, {
      ok: false,
      error: "Gagal menghapus pesanan. Data mungkin masih terhubung dengan catatan lain."
    });
  }
}
