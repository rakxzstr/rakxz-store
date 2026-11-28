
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

    const validNewId = /^RKZ-[A-F0-9]{32}$/;
    const validOldId = /^RKZ-[A-Z0-9]+-[A-Z0-9]+$/;

    if (
      !validNewId.test(cleanOrderId) &&
      !validOldId.test(cleanOrderId)
    ) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    const { data, error } = await db()
      .from("orders")
      .select(`
        order_id,
        product,
        license,
        price,
        status,
        payment_status,
        account_status,
        created_at
      `)
      .eq("order_id", cleanOrderId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan. Periksa kembali ID Order."
      });
    }

    return json(200, {
      order: {
        order_id: data.order_id,
        product: data.product,
        license: data.license,
        price: data.price,
        payment_status:
          data.payment_status || "Menunggu Pembayaran",
        account_status:
          data.account_status || "Belum Dibuat",
        created_at: data.created_at
      }
    });

  } catch (error) {
    console.error("Order history error:", error);

    return json(500, {
      error: "Gagal memeriksa riwayat pesanan."
    });
  }
}
