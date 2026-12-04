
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
  if (!["GET", "POST"].includes(event.httpMethod)) {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const admin = await isAdmin(event);
    const supabase = db();

    // Buyer wajib login. Admin memakai autentikasi perangkat.
    if (!admin && !(await verifyBuyer(event, supabase))) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const body = event.httpMethod === "POST"
      ? JSON.parse(event.body || "{}")
      : {};

    const params = event.queryStringParameters || {};

    const chatId = String(
      body.chatId || params.chatId || ""
    ).trim();

    const token = String(
      body.token ||
      event.headers?.["x-chat-token"] ||
      event.headers?.["X-Chat-Token"] ||
      params.token ||
      ""
    ).trim();

    if (!chatId) {
      return json(400, {
        error: "ID percakapan tidak ditemukan."
      });
    }

    if (!admin && !token) {
      return json(401, {
        error: "Token akses Live Chat tidak ditemukan."
      });
    }

    let chatQuery = supabase
      .from("live_chats")
      .select("id, order_id, status, expires_at")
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
          .order("created_at", {
            ascending: true
          })
          .limit(300);

      if (messagesError) throw messagesError;

      return json(200, {
        success: true,
        messages: messages || []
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

    const { error: updateError } =
      await supabase
        .from("live_chats")
        .update({
          last_message_at: new Date().toISOString()
        })
        .eq("id", chat.id);

    if (updateError) throw updateError;

    return json(200, {
      success: true,
      message: newMessage
    });

  } catch (error) {
    console.error("CHAT MESSAGES ERROR:", error);

    return json(500, {
      error: "Gagal memproses pesan Live Chat."
    });
  }
}
