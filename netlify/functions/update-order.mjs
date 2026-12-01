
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
    const body = JSON.parse(event.body || "{}");

    const {
      id,
      status,
      rejectionReason,
      nokosNumber,
      nokosCode
    } = body;

    if (!Number.isInteger(id) || id <= 0) {
      return json(400, {
        error: "ID pesanan tidak valid."
      });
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
      return json(400, {
        error: "Status pesanan tidak valid."
      });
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
      .select(`
        id,
        order_id,
        product,
        payment_status,
        nokos_number,
        nokos_code
      `)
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
        error:
          "Status pengerjaan hanya dapat diubah setelah pembayaran terverifikasi."
      });
    }

    const updateData = {
      status,
      rejection_reason:
        status === "Ditolak" ? reason : null
    };

    if (order.product === "NOKOS") {
      if (
        Object.prototype.hasOwnProperty.call(body, "nokosNumber")
      ) {
        if (typeof nokosNumber !== "string") {
          return json(400, {
            error: "Nomor NOKOS tidak valid."
          });
        }

        const number = nokosNumber.trim();

        if (number.length > 100) {
          return json(400, {
            error: "Nomor NOKOS maksimal 100 karakter."
          });
        }

        updateData.nokos_number = number || null;
      }

      if (
        Object.prototype.hasOwnProperty.call(body, "nokosCode")
      ) {
        if (typeof nokosCode !== "string") {
          return json(400, {
            error: "Kode NOKOS tidak valid."
          });
        }

        const code = nokosCode.trim();

        if (code.length > 200) {
          return json(400, {
            error: "Kode NOKOS maksimal 200 karakter."
          });
        }

        updateData.nokos_code = code || null;
      }

      const finalNumber =
        updateData.nokos_number !== undefined
          ? updateData.nokos_number
          : order.nokos_number;

      const finalCode =
        updateData.nokos_code !== undefined
          ? updateData.nokos_code
          : order.nokos_code;

      if (status === "Berhasil") {
        if (!finalNumber) {
          return json(400, {
            error: "Nomor NOKOS belum tersedia."
          });
        }

        if (!finalCode) {
          return json(400, {
            error: "Kode OTP wajib diisi oleh admin."
          });
        }
      }

      if (status === "Ditolak") {
        updateData.nokos_number = null;
        updateData.nokos_code = null;
      }
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", id);

    if (updateError) throw updateError;

    // Kembalikan stok NOKOS jika pesanan ditolak.
    if (
      status === "Ditolak" &&
      order.product === "NOKOS"
    ) {
      const { error: releaseError } = await supabase
        .from("nokos_coupons")
        .update({
          status: "available",
          order_id: null,
          assigned_at: null
        })
        .eq("order_id", order.order_id)
        .eq("status", "assigned");

      if (releaseError) {
        console.error(
          "NOKOS STOCK RELEASE ERROR:",
          releaseError
        );

        return json(500, {
          error:
            "Pesanan ditolak, tetapi stok gagal dikembalikan."
        });
      }
    }

    return json(200, {
      ok: true,
      message: "Pesanan berhasil diperbarui."
    });

  } catch (error) {
    console.error("UPDATE ORDER ERROR:", error);

    return json(500, {
      error: "Gagal memperbarui pesanan."
    });
  }
}
