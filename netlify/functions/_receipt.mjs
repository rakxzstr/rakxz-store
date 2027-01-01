// Struk order berhasil ke bot Telegram.
const esc = v => String(v ?? "-").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

export async function sendReceipt(title, rows) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!token || !chat) return false;
  const time = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
  const text = [`<b>RAKXZ STORE — ${esc(title)}</b>`, "━━━━━━━━━━━━━━",
    ...rows.map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`), "━━━━━━━━━━━━━━", `${time} WIB`].join("\n");
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML" }),
      signal: AbortSignal.timeout(8000)
    });
    return response.ok;
  } catch (error) {
    console.error("Struk Telegram:", error.message);
    return false;
  }
}
