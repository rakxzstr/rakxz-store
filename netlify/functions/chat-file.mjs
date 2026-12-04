
import { createHash } from "node:crypto";
import { db, json, isAdmin } from "./_shared.mjs";

function hashToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function verifyBuyer(event, supabase) {
  const token = getBearerToken(event);

  if (!token) return false;

  const { data, error } = await supabase.auth.getUser(token);

  return !error && !!data?.user;
}

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const admin = await isAdmin(event);
    const supabase = db();

    if (!admin && !(await verifyBuyer(event, supabase))) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const params = event.queryStringParameters || {};

    const chatId = String(params.chatId || "").trim();
    const messageId = String(params.messageId || "").trim();

    const token = String(
      event.headers?.["x-chat-token"] ||
      event.headers?.["X-Chat-Token"] ||
      ""
    ).trim();

    if (!chatId || !messageId) {
      return json(400, {
        error: "Data file tidak lengkap."
      });
    }

    if (!admin && !token) {
      return json(401, {
        error: "Token akses Live Chat tidak ditemukan."
      });
    }

    let chatQuery = supabase
      .from("live_chats")
      .select("id, status, expires_at")
      .eq("id", chatId);

    if (!admin) {
      chatQuery = chatQuery.eq(
        "access_token_hash",
        hashToken(token)
      );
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
      !chat.expires_at ||
      new Date(chat.expires_at).getTime() <= Date.now()
    ) {
      await supabase
        .from("live_chats")
        .update({ status: "expired" })
        .eq("id", chat.id);

      return json(410, {
        error: "Sesi Live Chat sudah berakhir."
      });
    }

    const { data: message, error: messageError } =
      await supabase
        .from("live_chat_messages")
        .select("file_path, file_name, file_type, message_type")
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
