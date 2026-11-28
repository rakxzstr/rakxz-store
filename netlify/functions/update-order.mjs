
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  if (!isAdmin(event)) {
    return json(401, { error: "Akses admin ditolak." });
  }

  try {
    const { id, accountStatus } = JSON.parse(event.body || "{}");

    if (!Number.isInteger(id) || id <= 0) {
      return json(400, { error: "ID pesanan tidak valid." });
    }

    const allowedStatuses = [
      "Belum Dibuat",
      "Sedang Dibuat",
      "Pembuatan Akun Berhasil"
    ];

    if (!allowedStatuses.includes(accountStatus)) {
      return json(400, { error: "Status akun tidak valid." });
    }

    const supabase = db();

    const { data: order, error: findError } = await supabase
      .from("orders")
      .select("id, payment_status")
      .eq("id", id)
      .maybeSingle();

    if (findError) throw findError;

    if (!order) {
      return json(404, { error: "Pesanan tidak ditemukan." });
    }

    if (
      order.payment_status !== "Pembayaran Berhasil" &&
      accountStatus !== "Belum Dibuat"
    ) {
      return json(403, {
        error: "Akun hanya dapat diproses setelah pembayaran berhasil."
      });
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update({ account_status: accountStatus })
      .eq("id", id);

    if (updateError) throw updateError;

    return json(200, {
      ok: true,
      account_status: accountStatus
    });

  } catch (error) {
    console.error("Update account status error:", error);

    return json(500, {
      error: "Gagal memperbarui status akun."
    });
  }
}
