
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
    const { id, accountStatus } =
      JSON.parse(event.body || "{}");

    if (!Number.isInteger(id) || id <= 0) {
      return json(400, {
        error: "ID pesanan tidak valid."
      });
    }

    const allowedStatuses = [
      "Belum Dibuat",
      "Sedang Dibuat",
      "Pembuatan Akun Berhasil"
    ];

    if (!allowedStatuses.includes(accountStatus)) {
      return json(400, {
        error: "Status pembuatan akun tidak valid."
      });
    }

    const { data, error } = await db()
      .from("orders")
      .update({
        account_status: accountStatus
      })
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
      ok: true,
      account_status: accountStatus
    });

  } catch (error) {
    console.error("Update account status error:", error);

    return json(500, {
      error: "Gagal memperbarui status pembuatan akun."
    });
  }
}
