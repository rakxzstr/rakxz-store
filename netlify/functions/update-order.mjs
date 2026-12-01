
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  if (!isAdmin(event)) {
    return json(401, { error: "Akses admin ditolak." });
  }

  try {
    const {
      id,
      status,
      rejectionReason,
      nokosNumber,
      nokosCode
    } = JSON.parse(event.body || "{}");

    if (!Number.isInteger(id) || id <= 0) {
      return json(400, { error: "ID pesanan tidak valid." });
    }

    const allowed = [
      "Menunggu Pembayaran",
      "Menunggu",
      "Diproses",
      "Akun Sedang Dibuat",
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Ditolak",
      "Menunggu Stok"
    ];

    if (!allowed.includes(status)) {
      return json(400, { error: "Status pesanan tidak valid." });
    }

    const reason =
      typeof rejectionReason === "string"
        ? rejectionReason.trim()
        : "";

    if (status === "Ditolak" && !reason) {
      return json(400, {
        error: "Alasan penolakan wajib diisi."
      });
    }

    if (reason.length > 500) {
      return json(400, {
        error: "Alasan maksimal 500 karakter."
      });
    }

    const supabase = db();

    const { data: order, error: findError } = await supabase
      .from("orders")
      .select("id, product, payment_status")
      .eq("id", id)
      .maybeSingle();

    if (findError) throw findError;

    if (!order) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    if (
      status !== "Ditolak" &&
      status !== "Menunggu Pembayaran" &&
      order.payment_status !== "paid"
    ) {
      return json(409, {
        error: "Status pengerjaan hanya dapat diubah setelah pembayaran Dipayuk terverifikasi."
      });
    }

    const updateData = {
      status,
      rejection_reason: status === "Ditolak" ? reason : null
    };

    if (order.product === "NOKOS") {
      if (typeof nokosNumber === "string") {
        updateData.nokos_number = nokosNumber.trim() || null;
      }

      if (typeof nokosCode === "string") {
        updateData.nokos_code = nokosCode.trim() || null;
      }
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", id);

    if (updateError) throw updateError;

    return json(200, {
      ok: true,
      message: "Pesanan berhasil diperbarui."
    });

  } catch (error) {
    console.error("Update order:", error);

    return json(500, {
      error: "Gagal memperbarui pesanan."
    });
  }
}
