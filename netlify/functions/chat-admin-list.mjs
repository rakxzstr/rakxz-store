
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const supabase = db();

    const { data: chats, error: chatError } = await supabase
      .from("live_chats")
      .select(
        "id, order_id, status, started_at, expires_at, last_message_at"
      )
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .order("last_message_at", {
        ascending: false,
        nullsFirst: false
      });

    if (chatError) throw chatError;

    const chatIds = (chats || []).map(chat => chat.id);

    let messages = [];

    if (chatIds.length > 0) {
      const { data, error: messageError } = await supabase
        .from("live_chat_messages")
        .select(
          "id, chat_id, sender, message_type, message, file_name, file_type, created_at"
        )
        .in("chat_id", chatIds)
        .order("created_at", {
          ascending: false
        });

      if (messageError) throw messageError;

      messages = data || [];
    }

    const result = (chats || []).map(chat => ({
      ...chat,
      latest_message:
        messages.find(message => message.chat_id === chat.id) || null
    }));

    return json(200, {
      chats: result
    });

  } catch (error) {
    console.error("CHAT ADMIN LIST ERROR:", error);

    return json(500, {
      error: "Gagal mengambil daftar percakapan."
    });
  }
}
