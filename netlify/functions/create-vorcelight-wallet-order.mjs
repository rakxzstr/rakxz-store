import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  return authorization.replace(/^Bearer\s+/i, "").trim();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function notifyVorcelightPurchase(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const lines = [
    "<b>RAKXZ STORE — VORCELIGHT TERBELI</b>",
    "",
    "<b>ID Order:</b> " + escapeHTML(order.orderId),
    "<b>Buyer:</b> " + escapeHTML(order.email || "-"),
    "<b>Produk:</b> VORCELIGHT",
    "<b>Lisensi:</b> " + escapeHTML(order.license),
    "<b>Total:</b> Rp" + Number(order.total).toLocaleString("id-ID"),
    "<b>Pembayaran:</b> LUNAS VIA SALDO WALLET",
    "<b>Status:</b> Akun Sedang Dibuat"
  ];

  try {
    const response = await fetch("https://api.telegram.org/bot" + botToken + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), parse_mode: "HTML" }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.ok) console.error("Telegram VORCELIGHT notification gagal:", result);
  } catch (error) {
    console.error("Telegram VORCELIGHT notification error:", error);
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const token = getBearerToken(event);
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });

    const body = JSON.parse(event.body || "{}");
    const orderId = typeof body.orderId === "string" ? body.orderId.trim().toUpperCase() : "";
    const license = typeof body.license === "string" ? body.license.trim() : "";
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const requestPassword = typeof body.requestPassword === "string" ? body.requestPassword : "";

    if (!/^RKZ-[0-9]{10}$/.test(orderId) ||
        !["Member 30 Hari", "FULL UP PERMANEN"].includes(license) ||
        !username || username.length > 80 || /\s/.test(username) ||
        !/^\S{4,120}$/.test(requestPassword)) {
      return json(400, { error: "Data pembelian VORCELIGHT tidak valid." });
    }

    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) {
      return json(401, { error: "Sesi login tidak valid. Silakan login kembali." });
    }

    const { data, error } = await supabase.rpc("create_vorcelight_wallet_order", {
      p_buyer_id: authData.user.id,
      p_order_id: orderId,
      p_license: license,
      p_username: username,
      p_request_password: requestPassword
    });

    if (error) {
      const message = error.message || "";
      if (message.includes("Saldo wallet tidak mencukupi")) {
        return json(400, { error: "Saldo wallet tidak mencukupi. Silakan deposit terlebih dahulu." });
      }
      if (message.includes("Web sedang tutup")) return json(403, { error: "Web sedang tutup." });
      if (message.includes("ID Order sudah digunakan")) return json(409, { error: "ID Order sudah digunakan. Silakan coba lagi." });
      if (message.includes("Lisensi VORCELIGHT tidak valid")) return json(400, { error: message });
      throw error;
    }

    if (!data?.ok) throw new Error("Transaksi wallet VORCELIGHT tidak valid.");

    await notifyVorcelightPurchase({
      orderId: data.order_id,
      email: authData.user.email,
      license: data.license,
      total: data.price
    });

    return json(200, {
      ok: true,
      orderId: data.order_id,
      product: "VORCELIGHT",
      license: data.license,
      username,
      total: Number(data.price),
      balance: Number(data.balance),
      status: data.status,
      createdAt: data.created_at,
      paymentMethod: "wallet"
    });
  } catch (error) {
    console.error("CREATE VORCELIGHT WALLET ORDER ERROR:", error);
    return json(500, { error: "Terjadi kesalahan saat memproses pembelian VORCELIGHT. Silakan coba lagi." });
  }
}
