
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

// KIRIM NOTIFIKASI TELEGRAM
async function notifyTelegram(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const message = [
    "🔔 RAKXZ STORE — ORDER BARU",
    "",
    `ID Order: ${order.orderId}`,
    `Produk: ${order.product}`,
    `Lisensi: ${order.license}`,
    `Total: Rp${Number(order.price).toLocaleString("id-ID")}`,
    "Status: Menunggu",
    "",
    "Silakan periksa dashboard admin."
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message
        })
      }
    );

    if (!response.ok) {
      console.error("Notifikasi Telegram gagal dikirim.");
    }
  } catch (error) {
    console.error("Gangguan saat mengirim notifikasi Telegram.");
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  let proofPath = null;
  let supabase = null;

  try {
    // HUBUNGKAN DATABASE
    supabase = db();

    // PERIKSA STATUS TOKO
    const { data: store, error: storeError } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (storeError || !store) {
      console.error("Gagal memeriksa status toko:", storeError);

      return json(500, {
        error: "Gagal memeriksa status toko. Silakan coba lagi."
      });
    }

    if (store.is_open !== true) {
      return json(403, {
        error: "Web sedang tutup."
      });
    }

    const b = JSON.parse(event.body || "{}");

    const {
      orderId,
      product,
      license,
      price,
      username,
      password,
      proofBase64,
      proofType
    } = b;

    // VALIDASI ID ORDER
    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-F0-9]{32}$/.test(orderId)
    ) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    // VALIDASI PRODUK
    if (!["SYAM", "NOKOS"].includes(product)) {
      return json(400, {
        error: "Produk tidak valid."
      });
    }

    // VALIDASI LISENSI DAN HARGA
    let validPrice;

    if (product === "SYAM") {
      const fixedPrices = {
        "Member 1 Hari": 3000,
        "Member 7 Hari": 15000,
        "Member 30 Hari": 25000,
        "FULL UP (PERMANENT)": 40000
      };

      validPrice = fixedPrices[license];

      if (
        typeof license === "string" &&
        /^Member Custom [1-5] Hari$/.test(license)
      ) {
        const days = Number(license.match(/[1-5]/)[0]);
        validPrice = days * 3000;
      }
    }

    if (product === "NOKOS") {
      if (license !== "Nokos Whatsapp Indonesia") {
        return json(400, {
          error: "Produk NOKOS tidak valid."
        });
      }

      validPrice = 5000;
    }

    if (
      validPrice === undefined ||
      !Number.isInteger(price) ||
      price !== validPrice
    ) {
      return json(400, {
        error: "Lisensi atau harga tidak valid."
      });
    }

    // VALIDASI USERNAME DAN PASSWORD KHUSUS SYAM
    if (product === "SYAM") {
      if (
        typeof username !== "string" ||
        !username.trim() ||
        username.length > 80 ||
        /\s/.test(username)
      ) {
        return json(400, {
          error: "Username wajib diisi dan tidak boleh mengandung spasi."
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

    // VALIDASI BUKTI PEMBAYARAN
    if (
      typeof proofBase64 !== "string" ||
      !proofBase64 ||
      !["image/jpeg", "image/png", "image/webp"].includes(proofType)
    ) {
      return json(400, {
        error: "Bukti pembayaran tidak valid."
      });
    }

    const buffer = Buffer.from(proofBase64, "base64");

    if (
      !buffer.length ||
      buffer.length > 4 * 1024 * 1024
    ) {
      return json(400, {
        error: "Bukti pembayaran maksimal 4 MB."
      });
    }

    // KODE AKSES INTERNAL
    const accessCode = randomBytes(32).toString("hex");

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    const ext = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[proofType];

    // UPLOAD BUKTI PEMBAYARAN
    proofPath = `${orderId}.${ext}`;

    const upload = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, buffer, {
        contentType: proofType,
        upsert: false
      });

    if (upload.error) {
      throw upload.error;
    }

    // SIMPAN PESANAN NOKOS DENGAN TRANSAKSI ATOMIK
    if (product === "NOKOS") {
      const { data, error } = await supabase.rpc(
        "create_nokos_order",
        {
          p_order_id: orderId,
          p_license: license,
          p_price: price,
          p_proof_path: proofPath,
          p_access_token_hash: accessHash
        }
      );

      if (error) {
        if (
          String(error.message || "").includes("STOK_NOKOS_HABIS")
        ) {
          await supabase.storage
            .from("payment-proofs")
            .remove([proofPath]);

          proofPath = null;

          return json(409, {
            error: "Stok NOKOS sedang habis."
          });
        }

        throw error;
      }

      // NOTIFIKASI ORDER NOKOS
      await notifyTelegram({
        orderId,
        product,
        license,
        price
      });

      return json(200, {
        ok: true,
        id: data.id
      });
    }

    // SIMPAN PESANAN SYAM
    const { data: created, error } = await supabase
      .from("orders")
      .insert({
        order_id: orderId,
        product,
        license,
        price,
        username: username.trim(),
        request_password: password,
        proof_path: proofPath,
        access_token_hash: accessHash,
        status: "Menunggu"
      })
      .select("id")
      .single();

    if (error) {
      throw error;
    }

    // NOTIFIKASI ORDER SYAM
    await notifyTelegram({
      orderId,
      product,
      license,
      price
    });

    return json(200, {
      ok: true,
      id: created.id
    });

  } catch (e) {
    console.error(e);

    if (proofPath && supabase) {
      try {
        await supabase.storage
          .from("payment-proofs")
          .remove([proofPath]);
      } catch {}
    }

    return json(500, {
      error: "Pesanan gagal disimpan. Periksa konfigurasi atau coba lagi."
    });
  }
}
