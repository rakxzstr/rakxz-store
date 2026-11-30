
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

// ==========================================
// NOTIFIKASI TELEGRAM
// ==========================================

async function notifyTelegram(order, proofBuffer, proofType, extension) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const message = [
    "🔔 PESANAN BARU — RAKXZ STORE",
    "",
    `🆔 Order ID: ${order.orderId}`,
    `📦 Produk: ${order.product}`,
    `📋 Lisensi: ${order.license}`,
    `💰 Total: Rp${order.price.toLocaleString("id-ID")}`,
    order.username ? `👤 Username: ${order.username}` : "",
    order.password ? `🔑 Password akses: ${order.password}` : "",
    "",
    "⏳ Status: Menunggu verifikasi pembayaran"
  ].filter(Boolean).join("\n");

  try {
    const form = new FormData();

    form.append("chat_id", chatId);
    form.append("caption", message);
    form.append(
      "photo",
      new Blob([proofBuffer], { type: proofType }),
      `bukti-${order.orderId}.${extension}`
    );

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendPhoto`,
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(10000)
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram notification failed:", result);
    }
  } catch (error) {
    console.error("Telegram notification error:", error.message);
  }
}

// ==========================================
// HARGA PRODUK
// ==========================================

function getPrice(product, license) {
  const normalized = license.toLowerCase();

  if (product === "NOKOS") {
    if (normalized !== "nokos whatsapp indonesia") {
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

  if (plans[normalized]) {
    return plans[normalized];
  }

  const custom = normalized.match(/^member custom ([1-5]) hari$/);

  if (custom) {
    return Number(custom[1]) * 3000;
  }

  throw new Error("Paket SYAM tidak valid.");
}

// ==========================================
// BUAT PESANAN
// ==========================================

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  let proofPath = null;
  let supabase = null;

  try {
    const body = JSON.parse(event.body || "{}");

    const orderId = String(body.orderId || "").trim();
    const product = String(body.product || "").trim().toUpperCase();
    const license = String(body.license || "").trim();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const proofBase64 = String(body.proofBase64 || "");
    const proofType = String(body.proofType || "").toLowerCase();

    if (!/^RKZ-[A-F0-9]{32}$/.test(orderId)) {
      return json(400, {
        error: "Order ID tidak valid."
      });
    }

    if (!["SYAM", "NOKOS"].includes(product)) {
      return json(400, {
        error: "Produk tidak valid."
      });
    }

    const price = getPrice(product, license);

    // VALIDASI AKSES SYAM
    if (product === "SYAM") {
      if (!username || username.length > 100 || /\s/.test(username)) {
        return json(400, {
          error: "Username tidak valid."
        });
      }

      if (!password || password.length > 200) {
        return json(400, {
          error: "Password tidak valid."
        });
      }
    }

    // VALIDASI FOTO BUKTI PEMBAYARAN
    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };

    const extension = extensions[proofType];

    if (!extension || !proofBase64) {
      return json(400, {
        error: "Bukti pembayaran harus berupa JPG, PNG, atau WEBP."
      });
    }

    const proofBuffer = Buffer.from(proofBase64, "base64");

    if (
      !proofBuffer.length ||
      proofBuffer.length > 4 * 1024 * 1024
    ) {
      return json(400, {
        error: "Ukuran bukti pembayaran maksimal 4 MB."
      });
    }

    supabase = db();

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

    // TOKEN AKSES PESANAN
    const accessToken = randomBytes(32).toString("hex");

    const accessTokenHash = createHash("sha256")
      .update(accessToken)
      .digest("hex");

    // UPLOAD BUKTI PEMBAYARAN
    proofPath = `${orderId}.${extension}`;

    const { error: uploadError } = await supabase
      .storage
      .from("payment-proofs")
      .upload(proofPath, proofBuffer, {
        contentType: proofType,
        upsert: false
      });

    if (uploadError) {
      throw new Error("Gagal menyimpan bukti pembayaran.");
    }

    let order;

    if (product === "NOKOS") {
      // BUAT PESANAN NOKOS DAN KURANGI STOK
      const { data, error } = await supabase.rpc(
        "create_nokos_order",
        {
          p_order_id: orderId,
          p_license: license,
          p_price: price,
          p_proof_path: proofPath,
          p_access_token_hash: accessTokenHash
        }
      );

      if (error) {
        if (error.message?.includes("STOK_NOKOS_HABIS")) {
          await supabase.storage
            .from("payment-proofs")
            .remove([proofPath]);

          proofPath = null;

          return json(409, {
            error: "Stok NOKOS habis. Silakan coba lagi nanti."
          });
        }

        throw error;
      }

      order = data;

    } else {
      // SIMPAN PESANAN SYAM
      const { data, error } = await supabase
        .from("orders")
        .insert({
          order_id: orderId,
          product,
          license,
          price,
          username,
          request_password: password,
          proof_path: proofPath,
          access_token_hash: accessTokenHash,
          status: "Menunggu"
        })
        .select("id, order_id")
        .single();

      if (error) throw error;

      order = data;
    }

    // KIRIM NOTIFIKASI SETELAH PESANAN BERHASIL DISIMPAN
    // Berlaku untuk SYAM dan NOKOS.
    // Jika Telegram gagal, pesanan tetap tersimpan.
    await notifyTelegram(
      {
        orderId,
        product,
        license,
        price,
        username: product === "SYAM" ? username : "",
        password: product === "SYAM" ? password : ""
      },
      proofBuffer,
      proofType,
      extension
    );

    return json(200, {
      ok: true,
      id: order.id,
      orderId,
      accessToken
    });

  } catch (error) {
    console.error("Create order error:", error);

    if (proofPath && supabase) {
      await supabase.storage
        .from("payment-proofs")
        .remove([proofPath])
        .catch(cleanupError => {
          console.error("Proof cleanup error:", cleanupError);
        });
    }

    return json(500, {
      error: error.message || "Terjadi kesalahan saat membuat pesanan."
    });
  }
}
