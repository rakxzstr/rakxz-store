import { createHmac, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function headerValue(headers, wanted) {
  const key = Object.keys(headers || {}).find(name => name.toLowerCase() === wanted.toLowerCase());
  return key ? headers[key] : "";
}

function verifySignature(rawBody, signature, secret) {
  if (typeof signature !== "string" || !secret) return false;
  const match = signature.match(/(?:^|,)\s*t=(\d+)(?:,|$).*?(?:^|,)\s*v1=([a-f0-9]{64})(?:,|$)/i);
  if (!match) return false;

  const timestamp = Number(match[1]);
  if (!Number.isSafeInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 600) return false;

  const expected = createHmac("sha256", secret)
    .update(match[1] + "." + rawBody)
    .digest();
  const supplied = Buffer.from(match[2], "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function validAmount(value) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount > 0;
}

async function sendPaymentNotification(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;

  const lines = [
    "<b>RAKXZ STORE — PEMBAYARAN BERHASIL</b>", "",
    `<b>ID Order:</b> ${escapeHTML(order.order_id)}`,
    `<b>Username:</b> ${escapeHTML(order.username || "-")}`,
    `<b>Produk:</b> ${escapeHTML(order.product)}`,
    `<b>Lisensi:</b> ${escapeHTML(order.license)}`,
    `<b>Total:</b> Rp${Number(order.payment_total || 0).toLocaleString("id-ID")}`,
    "<b>Pembayaran:</b> LUNAS"
  ];
  if (order.product === "NOKOS") {
    lines.push("", `<b>Nomor NOKOS:</b> ${escapeHTML(order.nokos_number || "Menunggu alokasi stok")}`,
      `<b>Kode NOKOS:</b> ${escapeHTML(order.nokos_code || "Belum diisi admin")}`);
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), parse_mode: "HTML" }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.ok) console.error("Telegram notification gagal:", result);
  } catch (error) {
    console.error("Telegram notification error:", error.message);
  }
}

async function processWalletDeposit(supabase, data) {
  const { data: deposit, error } = await supabase
    .from("wallet_deposits")
    .select("deposit_id,amount,payment_total,payment_invoice_id,status")
    .eq("deposit_id", String(data.ref_id))
    .maybeSingle();

  if (error) throw error;
  if (!deposit) return null;
  if (deposit.status === "cancelled" || deposit.status === "expired") {
    return { response: json(409, { error: "Deposit sudah tidak aktif." }) };
  }

  if (!validAmount(data.amount) || !validAmount(data.total_amount) ||
      Number(data.amount) !== Number(deposit.amount) ||
      Number(data.total_amount) !== Number(deposit.payment_total)) {
    return { response: json(400, { error: "Nominal deposit tidak cocok." }) };
  }

  const { data: result, error: applyError } = await supabase.rpc("apply_wallet_deposit", {
    p_deposit_id: deposit.deposit_id,
    p_invoice_id: deposit.payment_invoice_id,
    p_paid_at: data.paid_at || new Date().toISOString()
  });
  if (applyError) throw applyError;
  if (!result?.ok) return { response: json(409, { error: result?.message || "Deposit gagal diproses." }) };

  return { response: json(200, {
    ok: true,
    message: result.already_paid ? "Deposit sudah pernah diproses." : "Deposit berhasil. Saldo wallet telah ditambahkan."
  }) };
}

async function getOrderById(supabase, id) {
  const { data, error } = await supabase.from("orders")
    .select("id,order_id,product,license,price,username,payment_total,payment_status,payment_invoice_id,status,nokos_number,nokos_code")
    .eq("id", id).single();
  if (error) throw error;
  return data;
}

async function processOrderPayment(supabase, data) {
  const { data: found, error } = await supabase.from("orders")
    .select("id,order_id,product,license,price,username,payment_total,payment_status,payment_invoice_id,status,nokos_number,nokos_code")
    .eq("order_id", String(data.ref_id)).maybeSingle();
  if (error) throw error;
  if (!found) return json(404, { error: "Pesanan tidak ditemukan." });

  if (!validAmount(data.amount) || !validAmount(data.total_amount) ||
      Number(data.amount) !== Number(found.price) ||
      Number(data.total_amount) !== Number(found.payment_total)) {
    return json(400, { error: "Nominal pembayaran tidak cocok." });
  }

  let paymentJustPaid = false;
  if (found.payment_status !== "paid") {
    if (found.payment_status !== "pending") {
      return json(409, { error: "Status pembayaran pesanan bukan pending." });
    }

    const changes = { payment_status: "paid", payment_paid_at: data.paid_at || new Date().toISOString() };
    if (found.product === "SYAM" && ["Menunggu", "Menunggu Pembayaran"].includes(found.status)) {
      changes.status = "Akun Sedang Dibuat";
    }

    const { data: updated, error: updateError } = await supabase.from("orders")
      .update(changes).eq("id", found.id).eq("payment_status", "pending").select("id");
    if (updateError) throw updateError;
    paymentJustPaid = Array.isArray(updated) && updated.length > 0;
  }

  let order = await getOrderById(supabase, found.id);
  if (order.payment_status !== "paid") return json(409, { error: "Pembayaran belum tercatat sebagai lunas." });

  if (order.product === "NOKOS") {
    const { data: latest, error: latestError } = await supabase.from("orders")
      .select("id,order_id,status,nokos_number,nokos_code").eq("id", order.id).single();
    if (latestError) throw latestError;

    if (latest.status !== "Ditolak" && !latest.nokos_number) {
      const { data: coupon, error: couponError } = await supabase.rpc("assign_nokos_coupon", {
        p_order_id: latest.order_id
      });
      if (couponError) throw couponError;
      if (coupon) {
        const { error: numberError } = await supabase.from("orders")
          .update({ nokos_number: coupon }).eq("id", latest.id).is("nokos_number", null).neq("status", "Ditolak");
        if (numberError) throw numberError;
      }
    }

    const { data: current, error: currentError } = await supabase.from("orders")
      .select("status,nokos_number").eq("id", order.id).single();
    if (currentError) throw currentError;

    if (current.status !== "Ditolak" && ["Menunggu", "Menunggu Pembayaran", "Menunggu Stok"].includes(current.status)) {
      const nextStatus = current.nokos_number ? "Diproses" : "Menunggu Stok";
      const { error: statusError } = await supabase.from("orders")
        .update({ status: nextStatus }).eq("id", order.id)
        .in("status", ["Menunggu", "Menunggu Pembayaran", "Menunggu Stok"]);
      if (statusError) throw statusError;
    }
    order = await getOrderById(supabase, found.id);
  }

  if (paymentJustPaid) await sendPaymentNotification(order);
  return json(200, { ok: true, message: "Pembayaran berhasil diverifikasi." });
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });

  try {
    const secret = process.env.QIOSPAY_WEBHOOK_SECRET;
    if (!secret) return json(500, { error: "Konfigurasi QIOSPAY_WEBHOOK_SECRET belum diatur." });

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";
    if (!rawBody || rawBody.length > 100000) return json(400, { error: "Isi webhook kosong atau terlalu besar." });

    if (!verifySignature(rawBody, headerValue(event.headers, "x-qiospay-signature"), secret)) {
      return json(401, { error: "Verifikasi signature QiosPay gagal." });
    }

    let payload;
    try { payload = JSON.parse(rawBody); }
    catch { return json(400, { error: "Format data webhook tidak valid." }); }

    const data = payload?.data;
    if (payload?.event !== "invoice.paid" || data?.status !== "paid") {
      return json(200, { ok: true, ignored: true });
    }
    if (typeof data.ref_id !== "string" || !data.ref_id.trim()) {
      return json(400, { error: "Referensi invoice tidak lengkap." });
    }

    const supabase = db();
    const walletResult = await processWalletDeposit(supabase, data);
    if (walletResult) return walletResult.response;
    return await processOrderPayment(supabase, data);
  } catch (error) {
    console.error("QiosPay webhook:", error);
    return json(500, { error: "Gagal memproses webhook." });
  }
}
