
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
        "order_id, status, username, request_password, rejection_reason"
      )
      .eq("order_id", cleanOrderId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    if (data.status === "Ditolak") {
      return json(200, {
        order: {
          order_id: data.order_id,
          status: data.status,
          rejection_reason: data.rejection_reason
        }
      });
    }

    if (data.status !== "Berhasil") {
      return json(200, {
        order: {
          order_id: data.order_id,
          status: data.status
        }
      });
    }

    return json(200, {
      order: {
        order_id: data.order_id,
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
