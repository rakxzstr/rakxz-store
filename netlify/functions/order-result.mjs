
import { createHash, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const { orderId, accessCode } =
      JSON.parse(event.body || "{}");

    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-F0-9]{32}$/.test(orderId.trim())
    ) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    if (
      typeof accessCode !== "string" ||
      !/^[a-f0-9]{64}$/.test(accessCode)
    ) {
      return json(401, {
        error: "Kode akses tidak valid."
      });
    }

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    const { data, error } = await db()
      .from("orders")
      .select(`
        order_id,
        payment_status,
        account_status,
        access_token_hash,
        username,
        request_password
      `)
      .eq("order_id", orderId.trim())
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    const savedHash = String(data.access_token_hash || "");

    const a = Buffer.from(accessHash, "utf8");
    const b = Buffer.from(savedHash, "utf8");

    if (
      !savedHash ||
      a.length !== b.length ||
      !timingSafeEqual(a, b)
    ) {
      return json(401, {
        error: "Kode akses tidak cocok."
      });
    }

    const order = {
      order_id: data.order_id,
      payment_status: data.payment_status,
      account_status: data.account_status || "Belum Dibuat"
    };

    if (data.payment_status === "Pembayaran Berhasil") {
      order.username = data.username;
      order.password = data.request_password;
    }

    return json(200, { order });

  } catch (error) {
    console.error("Order result error:", error);

    return json(500, {
      error: "Gagal mengambil hasil pesanan."
    });
  }
}
