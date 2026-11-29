
import {
  createHmac,
  timingSafeEqual
} from "node:crypto";

import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const apiKey = process.env.DIPAYKU_API_KEY;

    if (!apiKey) {
      return json(500, {
        error: "Konfigurasi Dipayku belum tersedia."
      });
    }

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";

    const signature =
      event.headers["x-dipay-signature"] ||
      event.headers["X-Dipay-Signature"] ||
      "";

    const expected = createHmac("sha256", apiKey)
      .update(rawBody)
      .digest("hex");

    if (
      typeof signature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(signature)
    ) {
      return json(401, {
        error: "Signature tidak valid."
      });
    }

    const expectedBuffer = Buffer.from(expected, "hex");
    const signatureBuffer = Buffer.from(signature, "hex");

    if (
      !timingSafeEqual(expectedBuffer, signatureBuffer)
    ) {
      return json(401, {
        error: "Signature tidak cocok."
      });
    }

    const data = JSON.parse(rawBody);

    if (
      data.event !== "invoice.paid" ||
      data.status !== "paid"
    ) {
      return json(200, {
        ok: true,
        ignored: true
      });
    }

    const supabase = db();

    const { data: order, error: findError } = await supabase
      .from("orders")
      .select(
        "order_id, price, payment_total, payment_status"
      )
      .eq("payment_invoice_id", data.id)
      .maybeSingle();

    if (findError) throw findError;

    if (!order || order.order_id !== data.ref) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    // Cocokkan nominal dengan invoice
    if (
      Number(data.amount) !== order.price ||
      Number(data.total) !== order.payment_total
    ) {
      return json(400, {
        error: "Nominal pembayaran tidak cocok."
      });
    }

    // Jangan mengubah status pengerjaan admin
    if (order.payment_status !== "paid") {
      const { error } = await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          payment_paid_at:
            data.paid_at || new Date().toISOString()
        })
        .eq("payment_invoice_id", data.id);

      if (error) throw error;
    }

    return json(200, {
      ok: true,
      message: "Pembayaran berhasil diverifikasi."
    });

  } catch (error) {
    console.error("Dipayku webhook:", error);

    return json(500, {
      error: "Gagal memproses webhook."
    });
  }
}
