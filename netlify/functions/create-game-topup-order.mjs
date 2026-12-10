import { db, json } from "./_shared.mjs";

function bearer(event) {
  const value = event.headers?.authorization || event.headers?.Authorization || "";
  return value.replace(/^Bearer\s+/i, "").trim();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
}

async function notifyGameTopupTelegram(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) { console.error("Konfigurasi Telegram belum lengkap."); return; }
  const lines = [
    "<b>RAKXZ STORE — PESANAN TOP UP GAME BARU</b>", "",
    "<b>ID Pesanan:</b> <code>" + escapeHTML(order.orderId) + "</code>",
    "<b>Buyer:</b> " + escapeHTML(order.email || "-"),
    "<b>Game:</b> " + escapeHTML(order.gameName || "-"),
    "<b>Nominal:</b> " + escapeHTML(order.itemName || "-"),
    "<b>ID Akun Game:</b> <code>" + escapeHTML(order.gameAccountId || "-") + "</code>",
    "<b>Total:</b> Rp" + Number(order.total || 0).toLocaleString("id-ID"),
    "<b>Pembayaran:</b> LUNAS VIA SALDO BUYER",
    "<b>Status:</b> Menunggu diproses admin"
  ];
  try {
    const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), parse_mode: "HTML" }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.ok) console.error("Telegram top up notification gagal:", result);
  } catch (error) { console.error("Telegram top up notification error:", error.message); }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });
  try {
    const token = bearer(event);
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
    const body = JSON.parse(event.body || "{}");
    const orderId = typeof body.orderId === "string" ? body.orderId.trim().toUpperCase() : "";
    const gameKey = typeof body.gameKey === "string" ? body.gameKey.trim() : "";
    const itemName = typeof body.itemName === "string" ? body.itemName.trim() : "";
    const gameAccountId = typeof body.gameAccountId === "string" ? body.gameAccountId.trim() : "";
    if (!/^RKZ-[0-9]{10}$/.test(orderId) || !/^(aov|blood|codm|delta|fc|ff|hok|ml|pubg)$/.test(gameKey) || !itemName || itemName.length > 100 || gameAccountId.length < 3 || gameAccountId.length > 80) return json(400, { error: "Data top up tidak valid." });
    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return json(401, { error: "Sesi login tidak valid. Silakan login kembali." });
    const { data, error } = await supabase.rpc("create_game_topup_wallet_order", { p_buyer_id: authData.user.id, p_order_id: orderId, p_game_key: gameKey, p_item_name: itemName, p_game_account_id: gameAccountId });
    if (error) {
      const msg = error.message || "";
      if (msg.includes("Saldo wallet tidak mencukupi")) return json(400, { error: "Saldo buyer tidak mencukupi. Silakan deposit terlebih dahulu." });
      if (msg.includes("Web sedang tutup")) return json(403, { error: "Web sedang tutup." });
      if (msg.includes("Nominal top up tidak tersedia")) return json(400, { error: "Nominal top up tidak tersedia. Muat ulang halaman." });
      if (msg.includes("ID Order sudah digunakan")) return json(409, { error: "ID pesanan bentrok. Silakan coba sekali lagi." });
      if (msg.includes("Data top up tidak valid")) return json(400, { error: msg });
      throw error;
    }
    if (!data?.ok) throw new Error("Transaksi saldo tidak valid.");
    await notifyGameTopupTelegram({ orderId: data.order_id, email: authData.user.email, gameName: data.game_name, itemName: data.item_name, gameAccountId, total: data.price });
    return json(200, { ok: true, orderId: data.order_id, gameName: data.game_name, itemName: data.item_name, total: Number(data.price), balance: Number(data.balance), status: data.status, paymentMethod: "wallet" });
  } catch (error) {
    console.error("CREATE GAME TOPUP ORDER ERROR:", error);
    return json(500, { error: "Terjadi kesalahan saat memproses top up. Silakan coba lagi." });
  }
}