
import { db, json } from "./_shared.mjs";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function sendWalletOrderNotification(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const lines = [
    "<b>RAKXZ STORE — PEMBELIAN WALLET BERHASIL</b>",
    "",
    `<b>ID Order:</b> ${escapeHTML(order.order_id)}`,
    `<b>Buyer:</b> ${escapeHTML(order.email || "-")}`,
    `<b>Username:</b> ${escapeHTML(order.username || "-")}`,
    `<b>Password:</b> ${escapeHTML(order.password || "-")}`,
    `<b>Produk:</b> ${escapeHTML(order.product)}`,
    `<b>Lisensi:</b> ${escapeHTML(order.license)}`,
    `<b>Total:</b> Rp${Number(order.amount).toLocaleString("id-ID")}`,
    "<b>Pembayaran:</b> LUNAS VIA WALLET"
  ];

  if (order.product === "NOKOS") {
    lines.push(
      "",
      `<b>Nomor NOKOS:</b> ${escapeHTML(order.nokos_number || "Menunggu stok")}`
    );
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram notification gagal:", result);
    }
  } catch (error) {
    console.error("Telegram notification error:", error);
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const token = getBearerToken(event);

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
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

    // Verifikasi sesi buyer.
    const {
      data: authData,
      error: authError
    } = await supabase.auth.getUser(token);

    if (authError || !authData.user) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const user = authData.user;

    // Proses pembuatan order dan pemotongan saldo
    // dilakukan secara atomik di database.
    const { data: result, error: purchaseError } =
      await supabase.rpc("create_wallet_order", {
        p_user_id: user.id,
        p_order_id: cleanOrderId,
        p_product: product,
        p_license: license,
        p_username: product === "SYAM" ? username.trim() : null,
        p_password: product === "SYAM" ? password : null
      });

    if (purchaseError) {
      console.error("Wallet purchase error:", {
        code: purchaseError.code,
        message: purchaseError.message
      });

      const message = purchaseError.message || "";

      if (message.includes("Saldo tidak mencukupi")) {
        return json(400, {
          error: "Saldo wallet tidak mencukupi. Silakan deposit terlebih dahulu."
        });
      }

      if (message.includes("Stok NOKOS habis")) {
        return json(409, {
          error: "Stok NOKOS habis, tunggu admin mengisi stok kembali."
        });
      }

      if (message.includes("Web sedang tutup")) {
        return json(403, {
          error: "Web sedang tutup."
        });
      }

      if (message.includes("ID Order sudah digunakan")) {
        return json(409, {
          error: "ID Order sudah digunakan. Silakan pilih ulang produk."
        });
      }

      if (
        message.includes("Username atau password") ||
        message.includes("Produk tidak valid") ||
        message.includes("Lisensi SYAM") ||
        message.includes("Produk NOKOS")
      ) {
        return json(400, {
          error: message
        });
      }

      throw purchaseError;
    }

    if (!result?.ok) {
      throw new Error("Transaksi wallet tidak memberikan hasil yang valid.");
    }

    // Kirim notifikasi setelah transaksi database berhasil.
    await sendWalletOrderNotification({
      order_id: result.order_id,
      email: user.email,
      username: product === "SYAM" ? username.trim() : null,
      password: product === "SYAM" ? password : null,
      product: result.product,
      license: result.license,
      amount: result.price,
      nokos_number: result.nokos_number
    });

    return json(200, {
      ok: true,
      id: result.order_id,
      orderId: result.order_id,
      product: result.product,
      license: result.license,
      amount: result.price,
      total: result.price,
      balance: result.balance,
      status: result.status,
      nokosNumber: result.nokos_number || null,
      paymentMethod: "wallet",
      message: "Pembelian berhasil menggunakan saldo wallet."
    });

  } catch (error) {
    console.error("Create wallet order:", error);

    return json(500, {
      error: "Terjadi kesalahan saat memproses pembelian. Silakan coba lagi."
    });
  }
}
