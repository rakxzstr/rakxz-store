
import {
  createHmac,
  timingSafeEqual
} from "node:crypto";

import { db, json } from "./_shared.mjs";

function verifySignature(rawBody, signature, timestamp, secret) {
  if (
    typeof signature !== "string" ||
    typeof timestamp !== "string" ||
    !/^\d+$/.test(timestamp)
  ) {
    return false;
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));

  if (!Number.isFinite(age) || age > 300) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest();

  const received = Buffer.from(signature, "hex");

  return (
    received.length === expected.length &&
    timingSafeEqual(expected, received)
  );
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  const supabase = db();

  try {
    const headers = event.headers || {};

    const secret = process.env.NAYSYAM_WEBHOOK_SECRET;

    if (!secret) {
      throw new Error("Webhook secret belum dikonfigurasi.");
    }

    const signature =
      headers["x-nayssyam-signature"];

    const timestamp =
      headers["x-nayssyam-timestamp"];

    const deliveryId =
      headers["x-nayssyam-delivery"];

    const eventHeader =
      headers["x-nayssyam-event"];

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";

    if (
      !verifySignature(
        rawBody,
        signature,
        timestamp,
        secret
      )
    ) {
      return json(401, {
        error: "Signature tidak valid."
      });
    }

    if (
      typeof deliveryId !== "string" ||
      !/^whd_[A-Za-z0-9_-]+$/.test(deliveryId)
    ) {
      return json(400, {
        error: "Delivery ID tidak valid."
      });
    }

    const payload = JSON.parse(rawBody);

    if (
      eventHeader &&
      eventHeader !== payload.event
    ) {
      return json(400, {
        error: "Event header tidak cocok."
      });
    }

    if (
      payload.event !== "invoice.paid" ||
      payload.status !== "paid"
    ) {
      return json(200, {
        ok: true,
        ignored: true
      });
    }

    if (
      typeof payload.id !== "string" ||
      typeof payload.external_id !== "string" ||
      !Number.isSafeInteger(payload.amount) ||
      !Number.isSafeInteger(payload.paid_amount) ||
      payload.amount <= 0 ||
      payload.paid_amount < payload.amount ||
      payload.currency !== "IDR" ||
      payload.metadata?.order_id !== payload.external_id
    ) {
      return json(400, {
        error: "Data pembayaran tidak valid."
      });
    }

    const { data: order, error: findError } =
      await supabase
        .from("orders")
        .select("id, order_id, price, payment_status")
        .eq("payment_invoice_id", payload.id)
        .maybeSingle();

    if (findError) throw findError;

    if (!order) {
      return json(404, {
        error: "Invoice tidak ditemukan."
      });
    }

    if (
      order.order_id !== payload.external_id ||
      order.order_id !== payload.metadata.order_id ||
      order.price !== payload.amount
    ) {
      return json(400, {
        error: "Data pembayaran tidak cocok."
      });
    }

    const { error: deliveryError } =
      await supabase
        .from("webhook_deliveries")
        .insert({
          delivery_id: deliveryId,
          event_type: payload.event
        });

    if (deliveryError) {
      if (deliveryError.code === "23505") {
        return json(200, {
          ok: true,
          duplicate: true
        });
      }

      throw deliveryError;
    }

    if (order.payment_status === "Pembayaran Berhasil") {
      return json(200, {
        ok: true,
        duplicate: true
      });
    }

    if (order.payment_status !== "Menunggu Pembayaran") {
      return json(409, {
        error: "Status pembayaran tidak dapat diubah."
      });
    }

    const { data: updated, error: updateError } =
      await supabase
        .from("orders")
        .update({
          payment_status: "Pembayaran Berhasil"
        })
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
