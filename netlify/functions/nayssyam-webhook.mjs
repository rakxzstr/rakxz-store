
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

function verifySignature(rawBody, signature, timestamp, secret) {
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));

  if (!Number.isFinite(age) || age > 300) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature || ""), "utf8");

  return a.length === b.length && timingSafeEqual(a, b);
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  try {
    const secret = process.env.NAYSYAM_WEBHOOK_SECRET;

    if (!secret) {
      throw new Error("Webhook secret belum dikonfigurasi.");
    }

    const headers = event.headers || {};
    const signature =
      headers["x-naysyam-signature"] ||
      headers["X-NaySyam-Signature"];

    const timestamp =
      headers["x-naysyam-timestamp"] ||
      headers["X-NaySyam-Timestamp"];

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";

    if (!verifySignature(rawBody, signature, timestamp, secret)) {
      return json(401, { error: "Signature tidak valid." });
    }

    const payload = JSON.parse(rawBody);

    // Saat ini hanya memproses pembayaran berhasil.
    if (payload.event !== "invoice.paid" || payload.status !== "paid") {
      return json(200, { ok: true, ignored: true });
    }

    if (
      typeof payload.id !== "string" ||
      typeof payload.external_id !== "string" ||
      !Number.isInteger(payload.amount) ||
      payload.currency !== "IDR"
    ) {
      return json(400, { error: "Data invoice tidak valid." });
    }

    const supabase = db();

    const { data: order, error: findError } = await supabase
      .from("orders")
      .select("id, order_id, price, payment_status")
      .eq("payment_invoice_id", payload.id)
      .maybeSingle();

    if (findError) throw findError;

    if (!order) {
      return json(404, { error: "Invoice tidak ditemukan." });
    }

    if (
      order.order_id !== payload.external_id ||
      order.price !== payload.amount ||
      payload.metadata?.order_id !== order.order_id
    ) {
      return json(400, { error: "Data pembayaran tidak cocok." });
    }

    // Webhook berulang tidak mengubah pesanan yang sudah diproses.
    if (order.payment_status === "Pembayaran Berhasil") {
      return json(200, { ok: true, duplicate: true });
    }

    const { data: updated, error: updateError } = await supabase
      .from("orders")
      .update({ payment_status: "Pembayaran Berhasil" })
      .eq("id", order.id)
      .eq("payment_status", "Menunggu Pembayaran")
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;

    return json(200, {
      ok: true,
      updated: Boolean(updated)
    });

  } catch (error) {
    console.error("Nayssyam webhook error:", error);

    return json(500, {
      error: "Webhook gagal diproses."
    });
  }
}
