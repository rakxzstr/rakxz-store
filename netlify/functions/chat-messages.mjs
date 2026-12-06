import { notifyBuyerChatTelegram } from "./_shared-telegram.mjs";
import { db, json, isAdmin } from "./_shared.mjs";

const MAX_MESSAGES = 10;
const WINDOW_SECONDS = 60;

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function getBuyer(event, supabase) {
  const token = getBearerToken(event);
  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) return null;
  return data.user;
}

function isExpiredError(error) {
  return [
    error?.message,
    error?.details,
    error?.hint
  ].some(value =>
    String(value || "").includes("LIVE_CHAT_EXPIRED")
  );
}

async function checkMessageRateLimit(supabase, buyerId) {
  const { data, error } = await supabase.rpc(
    "consume_live_chat_message_attempt",
    {
      p_buyer_id: buyerId,
      p_max_attempts: MAX_MESSAGES,
      p_window_seconds: WINDOW_SECONDS
    }
  );

  if (error) {
    console.error("LIVE CHAT RATE LIMIT ERROR:", error);
    throw new Error("LIVE_CHAT_RATE_LIMIT_DATABASE_ERROR");
  }

  return data;
}

export async function handler(event) {
  if (!["GET", "POST"].includes(event.httpMethod)) {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const supabase = db();
    const admin = await isAdmin(event);
    const buyer = admin ? null : await getBuyer(event, supabase);

    if (!admin && !buyer) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    let body = {};

    if (event.httpMethod === "POST") {
      try {
        body = JSON.parse(event.body || "{}");
      } catch {
        return json(400, {
          error: "Format permintaan tidak valid."
        });
      }
    }

    const params = event.queryStringParameters || {};
    const chatId = String(
      body.chatId || params.chatId || ""
    ).trim();

    if (!chatId) {
      return json(400, {
        error: "ID percakapan tidak ditemukan."
      });
    }

    let query = supabase
      .from("live_chats")
      .select("id, buyer_id, status, delete_at")
      .eq("id", chatId);

    if (!admin) {
      query = query.eq("buyer_id", buyer.id);
    }

    const { data: chat, error: chatError } =
      await query.maybeSingle();

    if (chatError) throw chatError;

    if (!chat) {
      return json(403, {
        error: "Akses percakapan ditolak."
      });
    }

    if (
      chat.status !== "active" ||
      (
        chat.delete_at &&
        new Date(chat.delete_at).getTime() <= Date.now()
      )
    ) {
      return json(410, {
        error: "Percakapan telah melewati batas penyimpanan 24 jam."
      });
    }

    // Mengambil pesan tidak dihitung sebagai pengiriman pesan.
    if (event.httpMethod === "GET") {
      const { data: messages, error: messagesError } =
        await supabase
          .from("live_chat_messages")
          .select(`
            id,
            sender,
            message_type,
            message,
            file_name,
            file_type,
            created_at
          `)
          .eq("chat_id", chat.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(300);

      if (messagesError) throw messagesError;

      return json(200, {
        success: true,
        messages: (messages || []).reverse()
      });
    }

    const message = String(body.message || "").trim();

    if (!message) {
      return json(400, {
        error: "Pesan tidak boleh kosong."
      });
    }

    if (message.length > 4000) {
      return json(400, {
        error: "Pesan maksimal 4000 karakter."
      });
    }

    // Buyer dibatasi 10 pesan per 60 detik.
    // Admin tidak terkena batas ini.
    if (!admin) {
      const rateLimit = await checkMessageRateLimit(
        supabase,
        buyer.id
      );

      if (!rateLimit?.allowed) {
        const retryAfter = Math.max(
          1,
          Number(rateLimit.retry_after_seconds) || WINDOW_SECONDS
        );

        return {
          ...json(429, {
            error:
              "Kamu mengirim pesan terlalu cepat. Silakan tunggu " +
              retryAfter +
              " detik sebelum mengirim pesan lagi.",
            retryAfterSeconds: retryAfter
          }),
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "Retry-After": String(retryAfter)
          }
        };
      }
    }

    const { data: newMessage, error: insertError } =
      await supabase
        .from("live_chat_messages")
        .insert({
          chat_id: chat.id,
          sender: admin ? "admin" : "buyer",
          message_type: "text",
          message
        })
        .select(`
          id,
          sender,
          message_type,
          message,
          file_name,
          file_type,
          created_at
        `)
        .single();

   if (insertError) throw insertError;

// Kirim notifikasi Telegram hanya untuk pesan buyer.
if (!admin) {
  await notifyBuyerChatTelegram(supabase, {
    buyerId: buyer.id,
    chatId: chat.id,
    message,
    type: "text"
  });
}

return json(200, {
  success: true,
  message: newMessage
});
    
  } catch (error) {
    console.error("CHAT MESSAGES ERROR:", error);

    if (isExpiredError(error)) {
      return json(410, {
        error: "Percakapan telah melewati batas penyimpanan 24 jam."
      });
    }

    if (
      error.message ===
      "LIVE_CHAT_RATE_LIMIT_DATABASE_ERROR"
    ) {
      return json(503, {
        error: "Sistem keamanan chat sedang bermasalah. Coba kembali nanti."
      });
    }

    return json(500, {
      error: "Gagal memproses pesan Live Chat."
    });
  }
}
