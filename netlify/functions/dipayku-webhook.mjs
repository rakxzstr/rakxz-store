import { createHmac, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
  try {
    const apiKey = process.env.DIPAYKU_API_KEY;
    if (!apiKey) return json(500, { error: "Konfigurasi Dipayuk belum tersedia." });
    const rawBody = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "";
    const headers = event.headers || {};
    const signature = headers["x-dipay-signature"] || headers["X-Dipay-Signature"] || "";
    const expected = createHmac("sha256", apiKey).update(rawBody).digest("hex");
    if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return json(401, { error: "Signature tidak valid." });
    if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"))) return json(401, { error: "Signature tidak cocok." });

    const data = JSON.parse(rawBody);
    if (data.event !== "invoice.paid" || data.status !== "paid") return json(200, { ok: true, ignored: true });
    const supabase = db();
    const { data: order, error: findError } = await supabase.from("orders")
      .select("id, order_id, product, price, payment_total, status")
      .eq("payment_invoice_id", data.id).maybeSingle();
    if (findError) throw findError;
    if (!order || order.order_id !== data.ref) return json(404, { error: "Pesanan tidak ditemukan." });
    if (Number(data.amount) !== Number(order.price) || Number(data.total) !== Number(order.payment_total)) return json(400, { error: "Nominal pembayaran tidak cocok." });

    const paymentUpdate = { payment_status: "paid", payment_paid_at: data.paid_at || new Date().toISOString() };
    if (order.product === "SYAM" && ["Menunggu", "Menunggu Pembayaran"].includes(order.status)) paymentUpdate.status = "Akun Sedang Dibuat";
    const { error: paymentError } = await supabase.from("orders").update(paymentUpdate).eq("id", order.id);
    if (paymentError) throw paymentError;

    if (order.product === "NOKOS") {
      const { data: coupon, error: couponError } = await supabase.rpc("assign_nokos_coupon", { p_order_id: order.order_id });
      if (couponError) throw couponError;
      const { error: updateError } = await supabase.from("orders").update({ nokos_code: coupon || null, status: coupon ? "Berhasil" : "Menunggu Stok" }).eq("id", order.id);
      if (updateError) throw updateError;
    }
    return json(200, { ok: true, message: "Pembayaran berhasil diverifikasi." });
  } catch (error) {
    console.error("Dipayuk webhook:", error);
    return json(500, { error: "Gagal memproses webhook." });
  }
}
