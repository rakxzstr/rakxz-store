
import { createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  try {
    const { orderId, accessCode } = JSON.parse(event.body || "{}");

    if (
      typeof orderId !== "string" ||
      typeof accessCode !== "string" ||
      !orderId.trim() ||
      accessCode.length < 20 ||
      accessCode.length > 200
    ) {
      return json(400, { error: "ID Order atau kode akses tidak valid." });
    }

    const hash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    const { data, error } = await db()
      .from("orders")
      .select("order_id, product, license, price, status, created_at")
      .eq("order_id", orderId.trim())
      .eq("access_token_hash", hash)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Pesanan tidak ditemukan atau kode akses salah."
      });
    }

    return json(200, { order: data });
  } catch (error) {
    console.error(error);
    return json(500, { error: "Gagal memeriksa riwayat pesanan." });
  }
}
