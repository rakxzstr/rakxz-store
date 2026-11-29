
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const { orderId } = JSON.parse(event.body || "{}");

    const cleanOrderId =
      typeof orderId === "string" ? orderId.trim() : "";

    if (!/^RKZ-[A-F0-9]{32}$/.test(cleanOrderId)) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    const { data, error } = await db()
      .from("orders")
      .select(
        "order_id, product, status, username, request_password, rejection_reason, nokos_number, nokos_code, payment_status, payment_total, payment_url, qris_image, payment_expires_at"
      )
      .eq("order_id", cleanOrderId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    // HASIL NOKOS TETAP MENGGUNAKAN SISTEM LAMA
    if (data.product === "NOKOS") {
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status,
          nokos_number: data.nokos_number || "",
          nokos_code: data.nokos_code || "",
          rejection_reason: data.rejection_reason
        }
      });
    }

    // INFORMASI PEMBAYARAN SYAM
    const payment = {
      payment_status: data.payment_status || "unpaid",
      payment_total: data.payment_total || null,
      payment_url: data.payment_url || null,
      qris_image: data.qris_image || null,
      payment_expires_at: data.payment_expires_at || null
    };

    // PESANAN DITOLAK
    if (data.status === "Ditolak") {
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status,
          rejection_reason: data.rejection_reason,
          ...payment
        }
      });
    }

    // PESANAN BELUM BERHASIL DIPROSES ADMIN
    if (data.status !== "Berhasil") {
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status,
          ...payment
        }
      });
    }

    // HASIL SYAM
    return json(200, {
      order: {
        order_id: data.order_id,
        product: data.product,
        status: data.status,
        username: data.username,
        password: data.request_password,
        ...payment
      }
    });

  } catch (error) {
    console.error("Order result:", error);

    return json(500, {
      error: "Gagal mengambil hasil pesanan."
    });
  }
}
