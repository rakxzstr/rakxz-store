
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
    const { id, status } = JSON.parse(event.body || "{}");

    // Validasi ID pesanan
    if (
      !Number.isInteger(id) ||
      id <= 0
    ) {
      return json(400, {
        error: "ID pesanan tidak valid."
      });
    }

    // Validasi status
    const allowedStatuses = [
      "Menunggu",
      "Diproses",
      "Berhasil",
      "Ditolak"
    ];

    if (!allowedStatuses.includes(status)) {
      return json(400, {
        error: "Status pesanan tidak valid."
      });
    }

    const { data, error } = await db()
      .from("orders")
      .update({ status })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    return json(200, {
      ok: true
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal memperbarui status."
    });
  }
}
