
export async function notifyBuyerChatTelegram(
  supabase,
  {
    buyerId,
    chatId,
    message = "",
    fileName = "",
    type = "text"
  }
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !adminChatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  try {
    let buyerName = "Buyer";

    if (buyerId) {
      const { data: profile } = await supabase
        .from("buyer_profiles")
        .select("username, display_name")
        .eq("user_id", buyerId)
        .maybeSingle();

      buyerName =
        profile?.display_name ||
        profile?.username ||
        "Buyer";
    }

    const content = type === "file"
      ? `Mengirim file: ${escapeHTML(fileName || "File")}`
      : escapeHTML(String(message).slice(0, 2500));

    const notification = [
      "<b>RAKXZ STORE — CHAT BARU</b>",
      "",
      `<b>Buyer:</b> ${escapeHTML(buyerName)}`,
      `<b>ID Chat:</b> <code>${escapeHTML(chatId)}</code>`,
      "",
      "<b>Pesan:</b>",
      type === "file" ? content : `<pre>${content}</pre>`,
      "",
      "<i>Buka panel admin untuk membalas pesan.</i>"
    ].join("\n");

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: adminChatId,
          text: notification,
          parse_mode: "HTML"
        }),
        signal: AbortSignal.timeout(10000)
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram chat notification gagal:", result);
    }
  } catch (error) {
    console.error(
      "Telegram chat notification error:",
      error.message
    );
  }
}
