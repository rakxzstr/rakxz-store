// Kirim struk memakai kredensial Telegram khusus, terpisah dari bot notification.
const esc = value => String(value ?? "-").replace(/[&<>]/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;"
})[char]);

export async function sendReceipt(title, rows) {
  const token = process.env.TELEGRAM_RECEIPT_BOT_TOKEN;
  const adminChat = process.env.TELEGRAM_RECEIPT_ADMIN_CHAT_ID;
  const channel = process.env.TELEGRAM_RECEIPT_CHANNEL || "@testirakxz";
  if (!token || !adminChat) {
    console.error("Konfigurasi Telegram struk belum lengkap: TELEGRAM_RECEIPT_BOT_TOKEN dan TELEGRAM_RECEIPT_ADMIN_CHAT_ID wajib diisi.");
    return false;
  }

  const time = new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta", dateStyle: "long", timeStyle: "short"
  });
  const message = [
    "<b>RAKXZ STORE — " + esc(title) + "</b>",
    "<i>NOTIFIKASI TRANSAKSI</i>",
    "━━━━━━━━━━━━━━",
    ...rows.map(([key, value]) => "<b>" + esc(key) + ":</b> " + esc(value)),
    "━━━━━━━━━━━━━━",
    "<b>Tanggal:</b> " + esc(time) + " WIB",
    "<b>Status:</b> LUNAS"
  ].join("\n");

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: adminChat, text: message, parse_mode: "HTML" }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.ok || !result.result?.message_id) {
      console.error("Kirim struk admin gagal:", result);
      return false;
    }

    // Hanya struk sukses yang diteruskan ke channel, bukan notifikasi review.
    if (/BERHASIL/i.test(title)) {
      const copied = await fetch(`https://api.telegram.org/bot${token}/copyMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: channel,
          from_chat_id: adminChat,
          message_id: result.result.message_id,
          reply_markup: {
            inline_keyboard: [[{
              text: "🚀 Start Bot",
              url: "https://t.me/rakxznokos_bot?start=receipt"
            }]]
          }
        }),
        signal: AbortSignal.timeout(10000)
      });
      const copyResult = await copied.json();
      if (!copied.ok || !copyResult.ok) console.error("Salin struk ke channel gagal:", copyResult);
    }
    return true;
  } catch (error) {
    console.error("Struk Telegram:", error.message);
    return false;
  }
}
