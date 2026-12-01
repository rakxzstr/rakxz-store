
import { db, json } from "./_shared.mjs";

const PRICES = {
  "Member 1 Hari": 3000,
  "Member 7 Hari": 15000,
  "Member 30 Hari": 25000,
  "FULL UP (PERMANENT)": 40000,
  "Nokos Whatsapp Indonesia": 5000
};

function getPrice(product, license) {
  if (product === "NOKOS") {
    return license === "Nokos Whatsapp Indonesia"
      ? PRICES[license]
      : null;
  }

  if (product !== "SYAM") return null;

  if (PRICES[license]) return PRICES[license];

  const custom =
    typeof license === "string"
      ? license.match(/^Member Custom ([1-5]) Hari$/)
      : null;

  return custom ? Number(custom[1]) * 3000 : null;
}

async function notifyTelegram(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) return;

  try {
    await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: [
            "🔔 RAKXZ STORE — ORDER BARU",
            "",
            `ID Order: ${order.orderId}`,
            `Produk: ${order.product}`,
            `Lisensi: ${order.license}`,
            `Total: Rp${Number(order.price).toLocaleString("id-ID")}`,
            "Status: Menunggu Pembayaran Dipayuk",
            "Silakan periksa dashboard admin."
          ].join("\n")
        })
      }
    );
  } catch {
    console.error("Notifikasi Telegram gagal dikirim.");
  }
}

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
        error: "DIPAYKU_API_KEY belum dikonfigurasi di Netlify."
      });
    }

    const body = JSON.parse(event.body || "{}");

    const {
      orderId,
      product,
      license,
      username,
      password
    } = body;

    const cleanOrderId =
      typeof orderId === "string"
        ? orderId.trim().toUpperCase()
        : "";

    // RKZ- + 10 karakter = 14 karakter
    if (!/^RKZ-[A-Z0-9]{10}$/.test(cleanOrderId)) {
      return json(400, {
        error: "ID Order tidak valid."
      });
    }

    if (!["SYAM", "NOKOS"].includes(product)) {
      return json(400, {
        error: "Produk tidak valid."
      });
    }

    const amount = getPrice(product, license);

    if (!amount) {
      return json(400, {
        error: "Produk atau harga tidak valid."
      });
    }

    if (product === "SYAM") {
      if (
        typeof username !== "string" ||
        !username.trim() ||
        username.length > 80 ||
        /\s/.test(username)
      ) {
        return json(400, {
          error: "Username tidak valid."
        });
      }

      if (
        typeof password !== "string" ||
        !/^\S{4,120}$/.test(password)
      ) {
        return json(400, {
          error: "Password minimal 4 karakter dan tidak boleh mengandung spasi."
        });
      }
    }

    const supabase = db();

    const {
      data: existing,
      error: existingError
    } = await supabase
      .from("orders")
      .select("id")
      .eq("order_id", cleanOrderId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      return json(409, {
        error: "ID Order sudah pernah digunakan. Silakan pilih ulang produk."
      });
    }

    const {
      data: store,
      error: storeError
    } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (storeError || !store) {
      throw new Error("Gagal memeriksa status toko.");
    }

    if (store.is_open !== true) {
      return json(403, {
        error: "Web sedang tutup."
      });
    }

    if (product === "NOKOS") {
      const {
        count,
        error
      } = await supabase
        .from("nokos_coupons")
        .select("id", {
          count: "exact",
          head: true
        })
        .eq("status", "available");

      if (error) throw error;

      if (!count) {
        return json(409, {
          error: "Stok nokos habis, tunggu admin mengisi stok kembali."
        });
      }
    }

    const baseUrl =
      process.env.DIPAYKU_CALLBACK_URL ||
      process.env.URL ||
      process.env.DEPLOY_PRIME_URL;

    const callbackUrl = baseUrl
      ? (
          baseUrl.endsWith("/.netlify/functions/dipayku-webhook")
            ? baseUrl
            : baseUrl.replace(/\/$/, "") +
              "/.netlify/functions/dipayku-webhook"
        )
      : "";

    const params = new URLSearchParams({
      apikey: apiKey,
      amount: String(amount),
      ref: cleanOrderId,
      note: `RAKXZ STORE - ${product} - ${license}`,
      qris_type: "qris"
    });

    if (callbackUrl) {
      params.set("callback_url", callbackUrl);
    }

    const response = await fetch(
      "https://www.dipayuk.com/api/create?" + params
    );

    const invoice = await response.json();

    if (!response.ok || !invoice.id) {
      console.error("Dipayuk create invoice:", invoice);

      return json(502, {
        error: invoice.error || "Gagal membuat tagihan Dipayuk."
      });
    }

    if (
      Number(invoice.amount) !== amount ||
      !Number.isInteger(Number(invoice.total)) ||
      typeof invoice.pay_url !== "string" ||
      !invoice.pay_url.startsWith("https://www.dipayuk.com/pay/") ||
      typeof invoice.qris_image !== "string" ||
      !invoice.qris_image.startsWith("https://www.dipayuk.com/qr/")
    ) {
      throw new Error("Respons tagihan Dipayuk tidak valid.");
    }

    const {
      data: created,
      error: insertError
    } = await supabase
      .from("orders")
      .insert({
        order_id: cleanOrderId,
        product,
        license,
        price: amount,
        username:
          product === "SYAM" ? username.trim() : null,
        request_password:
          product === "SYAM" ? password : null,
        proof_path: null,
        status: "Menunggu Pembayaran",
        payment_status: "pending",
        payment_provider: "dipayuk",
        payment_invoice_id: invoice.id,
        payment_total: Number(invoice.total),
        payment_url: invoice.pay_url,
        qris_image: invoice.qris_image,
        payment_expires_at: invoice.expires_at || null
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Simpan order Dipayuk:", insertError);

      throw new Error(
        "Tagihan dibuat, tetapi pesanan gagal disimpan. Hubungi admin dengan ID Order: " +
        cleanOrderId
      );
    }

    await notifyTelegram({
      orderId: cleanOrderId,
      product,
      license,
      price: amount
    });

    return json(200, {
      ok: true,
      id: created.id,
      orderId: cleanOrderId,
      product,
      amount,
      total: Number(invoice.total),
      invoiceId: invoice.id,
      qrisImage: invoice.qris_image,
      payUrl: invoice.pay_url,
      expiresAt: invoice.expires_at || null
    });

  } catch (error) {
    console.error("Create Dipayuk invoice:", error);

    return json(500, {
      error: error.message || "Gagal membuat pembayaran."
    });
  }
}
