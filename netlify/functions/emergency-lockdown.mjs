import { db, json } from "./_shared.mjs";
import { createHash, randomBytes } from "node:crypto";

const MESSAGE = "Website sedang dalam perlindungan dari peretas yang ingin masuk, mohon maaf kami terpaksa mencabut semua akses login anda demi keamanan bersama";

async function readState(supabase) {
  const { data, error } = await supabase
    .from("emergency_lockdown")
    .select("is_active, updated_at")
    .eq("id", "global")
    .maybeSingle();
  if (error) throw error;
  return { active: data?.is_active === true, updatedAt: data?.updated_at || null };
}

async function telegramReply(token, chatId, text) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
    signal: AbortSignal.timeout(10000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok !== true) throw new Error("TELEGRAM_SEND_FAILED");
}

export async function handler(event) {
  const method = String(event.httpMethod || "GET").toUpperCase();

  if (method === "GET") {
    try {
      const state = await readState(db());
      return json(200, {
        active: state.active,
        message: state.active ? MESSAGE : null,
        updatedAt: state.updatedAt
      });
    } catch (error) {
      console.error("Emergency status unavailable:", error);
      return json(503, { error: "Status keamanan sementara tidak tersedia." });
    }
  }

  if (method !== "POST") return json(405, { error: "Metode tidak diizinkan." });

  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const suppliedSecret =
    event.headers?.["x-telegram-bot-api-secret-token"] ||
    event.headers?.["X-Telegram-Bot-Api-Secret-Token"];
  if (!expectedSecret || typeof suppliedSecret !== "string" || suppliedSecret !== expectedSecret) {
    return json(401, { error: "Webhook tidak terautentikasi." });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const adminChatId = String(process.env.TELEGRAM_CHAT_ID || "");
  if (!token || !adminChatId) return json(503, { error: "Konfigurasi Telegram belum lengkap." });

  let responseChatId = null;
  let requestedCommand = null;

  try {
    const update = JSON.parse(event.body || "{}");
    const message = update.message;
    const chat = message?.chat;
    const sender = message?.from;
    const text = String(message?.text || "").trim();
    responseChatId = chat?.id ?? null;

    if (!message || chat?.type !== "private" ||
        String(chat.id) !== adminChatId ||
        String(sender?.id) !== adminChatId) {
      return json(200, { ok: true });
    }

    const command = text.split(/\s+/, 1)[0].split("@", 1)[0].toLowerCase();
    requestedCommand = command;
    if (command !== "/off" && command !== "/on") {
      if (text.startsWith("/")) {
        await telegramReply(token, chat.id, "Perintah tersedia: /off untuk mengaktifkan perlindungan dan /on untuk membuka kembali website.");
      }
      return json(200, { ok: true });
    }

    const active = command === "/off";
    const supabase = db();
    const changedAt = new Date().toISOString();
    const { error } = await supabase.from("emergency_lockdown").upsert({
      id: "global",
      is_active: active,
      updated_at: changedAt,
      updated_by: adminChatId
    }, { onConflict: "id" });
    if (error) throw error;

    // Invalidasi token semua perangkat admin tanpa menghapus daftar perangkat. Admin harus login ulang setelah /on.
    if (active) {
      const invalidatedHash = createHash("sha256").update(randomBytes(32)).digest("hex");
      const { error: revokeError } = await supabase
        .from("admin_devices")
        .update({ token_hash: invalidatedHash })
        .eq("is_active", true);
      if (revokeError) throw revokeError;
    }

    await telegramReply(
      token,
      chat.id,
      active
        ? "🚨 MODE PERLINDUNGAN AKTIF. Akses akun dan proses login website diblokir sampai /on dijalankan."
        : "✅ MODE PERLINDUNGAN DINONAKTIFKAN. Website kembali dapat diakses."
    );

    return json(200, { ok: true, active });
  } catch (error) {
    console.error("Emergency Telegram command failed:", error);

    // Beri tahu admin melalui Telegram jika proses /on atau /off gagal.
    // Jika penyimpanan status sudah berhasil tetapi langkah berikutnya gagal,
    // pesan ini memperingatkan bahwa status mungkin sudah berubah sebagian.
    if (responseChatId !== null && (requestedCommand === "/on" || requestedCommand === "/off")) {
      try {
        await telegramReply(
          token,
          responseChatId,
          `❌ GAGAL MEMPROSES ${requestedCommand}. Website belum dapat dipastikan berada pada status yang diminta. Periksa konfigurasi Supabase dan log deployment, lalu cek status keamanan sebelum mengulangi perintah.`
        );
      } catch (replyError) {
        console.error("Failed to send emergency failure reply:", replyError);
      }
    }

    return json(500, { error: "Gagal memproses perintah darurat." });
  }
}
