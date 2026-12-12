
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      ok: false,
      error: "Method tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      ok: false,
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const id = Number(body.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return json(400, {
        ok: false,
        error: "ID stok tidak valid."
      });
    }

    const supabase = db();

    const { data: deleted, error } = await supabase
      .from("nokos_coupons")
      .delete()
      .eq("id", id)
      .eq("status", "available")
      .select("id");

    if (error) throw error;

    if (!deleted || deleted.length === 0) {
      return json(409, {
        ok: false,
        error: "Nomor tidak ditemukan atau sudah digunakan pesanan."
      });
    }

    const { count, error: countError } = await supabase
      .from("nokos_coupons")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (countError) throw countError;

    return json(200, {
      ok: true,
      deleted: true,
      stock: count || 0,
      message: "Nomor NOKOS berhasil dihapus."
    });

  } catch (error) {
    console.error("DELETE NOKOS STOCK ERROR:", error);

    return json(500, {
      ok: false,
      error: "Gagal menghapus stok NOKOS."
    });
  }
}
