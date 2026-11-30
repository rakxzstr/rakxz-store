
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
        "order_id, product, status, username, request_password, rejection_reason, nokos_number, nokos_code"
      )
      .eq("order_id", cleanOrderId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    // PESANAN DITOLAK
    if (data.status === "Ditolak") {
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status,
          rejection_reason: data.rejection_reason
        }
      });
    }

    // HASIL NOKOS
    if (data.product === "NOKOS") {

      // NOMOR BELUM BOLEH DITAMPILKAN
      // SEBELUM ADMIN MENYETUJUI PEMBAYARAN
      if (data.status !== "Berhasil") {
        return json(200, {
          order: {
            order_id: data.order_id,
            product: data.product,
            status: data.status
          }
        });
      }

      // NOMOR DAN KODE MUNCUL SETELAH BERHASIL
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status,
          nokos_number: data.nokos_number || "",
          nokos_code: data.nokos_code || ""
        }
      });
    }

    // PESANAN SYAM BELUM BERHASIL
    if (data.status !== "Berhasil") {
      return json(200, {
        order: {
          order_id: data.order_id,
          product: data.product,
          status: data.status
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
        password: data.request_password
      }
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengambil hasil pesanan."
    });
  }
}
