
import { db, json, isAdmin } from "./_shared.mjs";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function sendStatusNotification(order, previousStatus, newStatus, reason) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const lines = [
    "<b>RAKXZ STORE — STATUS PESANAN DIPERBARUI</b>",
    "",
    `<b>ID Order:</b> ${escapeHTML(order.order_id)}`,
    `<b>Username:</b> ${escapeHTML(order.username || "-")}`,
    `<b>Produk:</b> ${escapeHTML(order.product)}`,
    `<b>Lisensi:</b> ${escapeHTML(order.license)}`,
    `<b>Harga:</b> Rp${Number(order.price || 0).toLocaleString("id-ID")}`,
    "",
    `<b>Status sebelumnya:</b> ${escapeHTML(previousStatus)}`,
    `<b>Status terbaru:</b> ${escapeHTML(newStatus)}`
  ];

  if (newStatus === "Ditolak" && reason) {
    lines.push(
      "",
      `<b>Alasan penolakan:</b> ${escapeHTML(reason)}`
    );
  }

  if (order.product === "NOKOS") {
    lines.push(
      "",
      `<b>Nomor NOKOS:</b> ${escapeHTML(order.nokos_number || "-")}`,
      `<b>Kode NOKOS:</b> ${escapeHTML(order.nokos_code || "-")}`
    );
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram status notification gagal:", result);
    }
  } catch (error) {
    console.error("Telegram status notification error:", error);
  }
}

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
        license,
        price,
        username,
        payment_status,
        status,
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

    const previousStatus = order.status;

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

    // Tidak perlu mengirim notifikasi jika status tidak berubah
    // dan tidak ada perubahan data NOKOS.
    const statusChanged = previousStatus !== status;

    const { data: updatedRows, error: updateError } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", id)
      .eq("status", previousStatus)
      .select("id");

    if (updateError) throw updateError;

    if (!updatedRows || updatedRows.length === 0) {
      return json(409, {
        error: "Pesanan sudah berubah. Muat ulang data lalu coba lagi."
      });
    }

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

    // Kirim Telegram hanya jika status benar-benar berubah.
    if (statusChanged) {
      await sendStatusNotification(
        order,
        previousStatus,
        status,
        reason
      );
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
