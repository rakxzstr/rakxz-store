import { db, json } from "./_shared.mjs";
import { randomUUID } from "node:crypto";

function getBearerToken(event) {
  const header = event.headers?.authorization || event.headers?.Authorization || "";
  return header.replace(/^Bearer\\s+/i, "").trim();
}

function parseBody(event) {
  try { return JSON.parse(event.body || "{}"); }
  catch { return null; }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });

  try {
    const apiKey = process.env.QIOSPAY_API_KEY;
    if (!apiKey) return json(500, { error: "Konfigurasi QiosPay belum lengkap. Tambahkan QIOSPAY_API_KEY di Vercel." });

    const token = getBearerToken(event);
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });

    const body = parseBody(event);
    if (!body) return json(400, { error: "Format data tidak valid." });

    const amount = Number(body.amount);
    if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 10000000) {
      return json(400, { error: "Nominal deposit minimal Rp1.000 dan maksimal Rp10.000.000." });
    }

    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return json(401, { error: "Sesi login tidak valid." });

    const depositId = "RKZD-" + randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase();
    const baseUrl = process.env.QIOSPAY_CALLBACK_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://rakxzstore.web.id");

    let callbackUrl;
    try { callbackUrl = new URL("/api/qiospay-webhook", baseUrl).toString(); }
    catch { return json(500, { error: "URL callback QiosPay tidak valid." }); }

    if (!callbackUrl.startsWith("https://")) {
      return json(500, { error: "Callback pembayaran wajib menggunakan HTTPS." });
    }

    const response = await fetch("https://my.qiospay.com/v1/invoices", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        order_id: depositId,
        amount,
        keterangan: "RAKXZ STORE - Deposit Wallet",
        callback_url: callbackUrl
      }),
      signal: AbortSignal.timeout(20000)
    });

    const responseText = await response.text();
    let payload;
    try { payload = JSON.parse(responseText); }
    catch {
      console.error("Respons QiosPay bukan JSON:", response.status);
      return json(502, { error: "Server QiosPay memberikan respons yang tidak valid." });
    }

    const invoice = payload?.data;
    if (!response.ok || !invoice) {
      console.error("QiosPay create invoice:", response.status, payload);
      return json(502, {
        error: payload?.message || payload?.error || "Gagal membuat tagihan QiosPay."
      });
    }

    const validInvoice =
      typeof invoice.id === "string" &&
      invoice.id.length > 0 &&
      String(invoice.ref_id) === depositId &&
      Number(invoice.amount) === amount &&
      Number.isSafeInteger(Number(invoice.total_amount)) &&
      Number(invoice.total_amount) >= amount &&
      typeof invoice.pay_url === "string" &&
      invoice.pay_url.startsWith("https://my.qiospay.com/pay/") &&
      typeof invoice.qr_image_url === "string" &&
      invoice.qr_image_url.startsWith("https://my.qiospay.com/");

    if (!validInvoice) {
      console.error("Data invoice QiosPay tidak cocok:", payload);
      return json(502, { error: "Data tagihan dari QiosPay tidak cocok. Jangan lakukan pembayaran." });
    }

    const parsedExpiry = invoice.expires_at ? new Date(invoice.expires_at) : null;
    const expiresAt = parsedExpiry && Number.isFinite(parsedExpiry.getTime())
      ? parsedExpiry.toISOString() : null;

    const { data: created, error: insertError } = await supabase
      .from("wallet_deposits")
      .insert({
        user_id: authData.user.id,
        deposit_id: depositId,
        amount,
        payment_total: Number(invoice.total_amount),
        payment_invoice_id: String(invoice.id),
        payment_url: invoice.pay_url,
        qris_image: invoice.qr_image_url,
        expires_at: expiresAt,
        status: "pending"
      })
      .select("deposit_id")
      .single();

    if (insertError) {
      console.error("Simpan wallet deposit:", insertError.message);
      return json(500, {
        error: "Tagihan berhasil dibuat, tetapi penyimpanan deposit gagal. Hubungi admin dengan ID " + depositId + "."
      });
    }

    return json(200, {
      ok: true,
      depositId: created.deposit_id,
      amount,
      total: Number(invoice.total_amount),
      invoiceId: String(invoice.id),
      payUrl: invoice.pay_url,
      qrisImage: invoice.qr_image_url,
      expiresAt
    });
  } catch (error) {
    console.error("Create QiosPay wallet deposit:", error);
    return json(500, {
      error: error.name === "TimeoutError"
        ? "Server QiosPay terlalu lama merespons. Coba lagi nanti."
        : "Gagal membuat deposit. Silakan coba lagi."
    });
  }
}
