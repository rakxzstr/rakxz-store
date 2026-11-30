
import { randomBytes, createHash } from "node:crypto";
import webpush from "web-push";
import { db, json } from "./_shared.mjs";

async function notifyTelegram(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) return;

  const message = [
    "🛒 PESANAN BARU RAKXZ STORE",
    "",
    `Order ID: ${order.order_id}`,
    `Produk: ${order.product}`,
    `Paket: ${order.license}`,
    `Harga: Rp${Number(order.price).toLocaleString("id-ID")}`,
    `Pembeli: ${order.username || "-"}`,
    "Pembayaran: Menunggu Pembayaran"
  ].join("\n");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message
      })
    });
  } catch (error) {
    console.error("Telegram notification error:", error);
  }
}

// KIRIM PUSH NOTIFICATION KE HP ADMIN
async function notifyPush(order, supabase) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    console.error("Konfigurasi VAPID belum lengkap.");
    return;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);

    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, subscription");

    if (error) throw error;

    const payload = JSON.stringify({
      title: "🛒 Pesanan Baru RAKXZ STORE",
      body:
        `${order.product} - ${order.license}\n` +
        `Total: Rp${Number(order.price).toLocaleString("id-ID")}`,
      url: "/admin.html"
    });

    await Promise.all(
      (subscriptions || []).map(async item => {
        try {
          await webpush.sendNotification(
            item.subscription,
            payload
          );
        } catch (error) {
          console.error("Push notification error:", error.statusCode);

          if (error.statusCode === 404 || error.statusCode === 410) {
            await supabase
              .from("push_subscriptions")
              .delete()
              .eq("id", item.id);
          }
        }
      })
    );

  } catch (error) {
    console.error("Push notification system error:", error);
  }
}

function getPrice(product, license) {
  if (product === "NOKOS") {
    if (license.toLowerCase() !== "nokos whatsapp indonesia") {
      throw new Error("Paket NOKOS tidak valid.");
    }

    return 5000;
  }

  const plans = {
    "member 1 hari": 3000,
    "member 7 hari": 15000,
    "member 30 hari": 25000,
    "full up (permanent)": 40000
  };

  const normalized = license.toLowerCase();

  if (plans[normalized]) {
    return plans[normalized];
  }

  const custom = normalized.match(/^member custom ([1-5]) hari$/);

  if (custom) {
    return Number(custom[1]) * 3000;
  }

  throw new Error("Paket SYAM tidak valid.");
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  let orderId;

  try {
    const body = JSON.parse(event.body || "{}");

    orderId = String(body.orderId || "").trim();

    const product = String(body.product || "").trim().toUpperCase();
    const license = String(body.license || "").trim();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!/^RKZ-[A-F0-9]{32}$/.test(orderId)) {
      return json(400, { error: "Order ID tidak valid." });
    }

    if (!["SYAM", "NOKOS"].includes(product)) {
      return json(400, { error: "Produk tidak valid." });
    }

    const price = getPrice(product, license);

    if (product === "SYAM") {
      if (!username || username.length > 100) {
        return json(400, { error: "Username tidak valid." });
      }

      if (!password || password.length > 200) {
        return json(400, { error: "Password tidak valid." });
      }
    }

    const supabase = db();

    // PERIKSA STATUS TOKO
    const { data: settings, error: settingsError } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError) throw settingsError;

    if (!settings || settings.is_open !== true) {
      return json(403, {
        error: "Web sedang tutup."
      });
    }

    // PERIKSA API KEY DIPAYUK
    const apiKey = process.env.DIPAYUK_API_KEY;

    if (!apiKey) {
      throw new Error("DIPAYUK_API_KEY belum diatur.");
    }

    // TOKEN AKSES PESANAN
    const accessToken = randomBytes(32).toString("hex");

    const accessTokenHash = createHash("sha256")
      .update(accessToken)
      .digest("hex");

    // SIMPAN PESANAN
    const { data: order, error: insertError } = await supabase
      .from("orders")
      .insert({
        order_id: orderId,
        product,
        license,
        price,
        username: product === "SYAM" ? username : "",
        request_password: product === "SYAM" ? password : "",
        access_token_hash: accessTokenHash,
        status: "Menunggu",
        payment_status: "Menunggu Pembayaran",
        payment_provider: "dipayuk"
      })
      .select("id, order_id")
      .single();

    if (insertError) {
      console.error("Order insert error:", insertError);

      return json(409, {
        error: "Pesanan gagal dibuat atau Order ID sudah digunakan."
      });
    }

    // BUAT INVOICE DIPAYUK
    const params = new URLSearchParams({
      apikey: apiKey,
      amount: String(price),
      ref: orderId,
      note: `RAKXZ STORE - ${product} - ${license}`
    });

    if (process.env.DIPAYUK_CALLBACK_URL) {
      params.set(
        "callback_url",
        process.env.DIPAYUK_CALLBACK_URL
      );
    }

    const response = await fetch(
      `https://www.dipayuk.com/api/create?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json"
        }
      }
    );

    const invoice = await response.json();

    if (
      !response.ok ||
      !invoice ||
      !invoice.id ||
      !invoice.pay_url ||
      !invoice.total
    ) {
      console.error("Dipayuk create error:", invoice);

      await supabase
        .from("orders")
        .update({
          payment_status: "Gagal Membuat Pembayaran"
        })
        .eq("order_id", orderId);

      return json(502, {
        error: invoice?.error || "Gagal membuat tagihan Dipayuk."
      });
    }

    // SIMPAN INFORMASI INVOICE
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        payment_invoice_id: invoice.id,
        payment_checkout_url: invoice.pay_url,
        payment_url: invoice.pay_url,
        payment_expires_at: invoice.expires_at || null,
        payment_total: Number(invoice.total),
        qris_image: invoice.qris_image || null,
        payment_status: "Menunggu Pembayaran"
      })
      .eq("order_id", orderId);

    if (updateError) {
      console.error("Invoice database update error:", updateError);

      return json(500, {
        error: "Invoice dibuat, tetapi gagal disimpan. Hubungi admin."
      });
    }

    // KIRIM NOTIFIKASI
    const notificationOrder = {
      order_id: orderId,
      product,
      license,
      price,
      username
    };

    await Promise.all([
      notifyTelegram(notificationOrder),
      notifyPush(notificationOrder, supabase)
    ]);

    return json(200, {
      ok: true,
      id: order.id,
      orderId,
      accessToken,
      payment: {
        invoiceId: invoice.id,
        amount: Number(invoice.amount),
        total: Number(invoice.total),
        payUrl: invoice.pay_url,
        qrisImage: invoice.qris_image || null,
        expiresAt: invoice.expires_at || null,
        status: invoice.status
      }
    });

  } catch (error) {
    console.error("Create order error:", error);

    return json(500, {
      error: error.message || "Terjadi kesalahan saat membuat pesanan."
    });
  }
}
