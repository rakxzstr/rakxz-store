
import { db, json, isAdmin } from "./_shared.mjs";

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

export async function handler(event) {
  if (event.httpMethod !== "GET") {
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

    const params = event.queryStringParameters || {};
    const chatId = String(params.chatId || "").trim();
    const messageId = String(params.messageId || "").trim();

    if (!chatId || !messageId) {
      return json(400, {
        error: "Data file tidak lengkap."
      });
    }

    let chatQuery = supabase
      .from("live_chats")
      .select("id, buyer_id, status, delete_at")
      .eq("id", chatId);

    if (!admin) {
      chatQuery = chatQuery.eq("buyer_id", buyer.id);
    }

    const { data: chat, error: chatError } =
      await chatQuery.maybeSingle();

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
        error: "Percakapan sudah melewati batas penyimpanan."
      });
    }

    const { data: message, error: messageError } =
      await supabase
        .from("live_chat_messages")
        .select("file_path, file_name, file_type")
        .eq("id", messageId)
        .eq("chat_id", chatId)
        .eq("message_type", "file")
        .maybeSingle();

    if (messageError) throw messageError;

    if (!message?.file_path) {
      return json(404, {
        error: "File tidak ditemukan."
      });
    }

    const { data: signed, error: signedError } =
      await supabase.storage
        .from("live-chat-files")
        .createSignedUrl(message.file_path, 60);

    if (signedError) throw signedError;

    return json(200, {
      success: true,
      url: signed.signedUrl,
      fileName: message.file_name,
      fileType: message.file_type
    });

  } catch (error) {
    console.error("CHAT FILE ERROR:", error);

    return json(500, {
      error: "Gagal membuka file."
    });
  }
}
