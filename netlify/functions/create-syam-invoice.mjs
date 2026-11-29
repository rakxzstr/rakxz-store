
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

const PRICES = {
  "Member 1 Hari": 3000,
  "Member 7 Hari": 15000,
  "Member 30 Hari": 25000,
  "FULL UP (PERMANENT)": 40000
};

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  try {
    const apiKey = process.env.DIPAYKU_API_KEY;

    if (!apiKey) {
      throw new Error("DIPAYKU_API_KEY belum dikonfigurasi.");
    }

    const b = JSON.parse(event.body || "{}");

    const {
      orderId,
      license,
      username,
      password
    } = b;

    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-F0-9]{32}$/.test(orderId)
    ) {
      return json(400, { error: "ID Order tidak valid." });
    }

    let amount = PRICES[license];

    if (
      typeof license === "string" &&
      /^Member Custom [1-5] Hari$/.test(license)
    ) {
      const days = Number(license.match(/[1-5]/)[0]);
      amount = days * 3000;
    }

    if (!amount) {
      return json(400, { error: "Produk tidak valid." });
    }

    if (
      typeof username !== "string" ||
      !username.trim() ||
      username.length > 80 ||
      /\s/.test(username)
    ) {
      return json(400, { error: "Username tidak valid." });
    }

    if (
      typeof password !== "string" ||
      !/^\S{4,120}$/.test(password)
    ) {
      return json(400, { error: "Password tidak valid." });
    }

    const supabase = db();

    const { data: store, error: storeError } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (storeError || !store) {
      throw new Error("Gagal memeriksa status toko.");
    }

    if (!store.is_open) {
      return json(403, { error: "Web sedang tutup." });
    }

    // Buat callback URL otomatis dari URL Netlify
    const baseUrl =
      process.env.DIPAYKU_CALLBACK_URL ||
      process.env.URL ||
      process.env.DEPLOY_PRIME_URL;

    let callbackUrl = "";

    if (baseUrl) {
      callbackUrl = baseUrl.endsWith("/.netlify/functions/dipayku-webhook")
        ? baseUrl
        : baseUrl.replace(/\/$/, "") +
          "/.netlify/functions/dipayku-webhook";
    }

    // Buat tagihan Dipayku
    const params = new URLSearchParams({
      apikey: apiKey,
      amount: String(amount),
      ref: orderId,
      note: `RAKXZ STORE - ${license}`
    });

    if (callbackUrl) {
      params.set("callback_url", callbackUrl);
    }

    const response = await fetch(
      "https://www.dipayuk.com/api/create?" + params
    );

    const invoice = await response.json();

    if (!response.ok || !invoice.id) {
      console.error("Dipayku:", invoice);

      return json(502, {
        error: invoice.error || "Gagal membuat tagihan Dipayku."
      });
    }

    if (
      Number(invoice.amount) !== amount ||
      !Number.isInteger(Number(invoice.total)) ||
      !invoice.pay_url ||
      !invoice.qris_image
    ) {
      throw new Error("Respons tagihan Dipayku tidak valid.");
    }

    const accessHash = createHash("sha256")
      .update(randomBytes(32).toString("hex"))
      .digest("hex");

    // Simpan pesanan dan invoice
    const { data: created, error } = await supabase
      .from("orders")
      .insert({
        order_id: orderId,
        product: "SYAM",
        license,
        price: amount,
        username: username.trim(),
        request_password: password,
        proof_path: null,
        access_token_hash: accessHash,
        status: "Menunggu",

        payment_status: "pending",
        payment_provider: "dipayku",
        payment_invoice_id: invoice.id,
        payment_total: Number(invoice.total),
        payment_url: invoice.pay_url,
        qris_image: invoice.qris_image,
        payment_expires_at: invoice.expires_at
      })
      .select("id")
      .single();

    if (error) {
      console.error("Simpan pesanan:", error);
      throw new Error("Gagal menyimpan pesanan.");
    }

    return json(200, {
      ok: true,
      id: created.id,
      orderId,
      amount: Number(invoice.amount),
      total: Number(invoice.total),
      invoiceId: invoice.id,
      qrisImage: invoice.qris_image,
      payUrl: invoice.pay_url,
      expiresAt: invoice.expires_at
    });

  } catch (error) {
    console.error("Create Dipayku:", error);

    return json(500, {
      error: error.message || "Gagal membuat pembayaran."
    });
  }
}
