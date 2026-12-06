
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
    const now = Date.now();

    const { data: chats, error: chatError } = await supabase
      .from("live_chats")
      .select(`
        id,
        buyer_id,
        status,
        started_at,
        first_message_at,
        delete_at,
        last_message_at
      `)
      .eq("status", "active")
      .order("last_message_at", {
        ascending: false,
        nullsFirst: false
      })
      .limit(100);

    if (chatError) throw chatError;

    const activeChats = (chats || []).filter(chat =>
      !chat.delete_at ||
      new Date(chat.delete_at).getTime() > now
    );

    const buyerIds = [
      ...new Set(
        activeChats
          .map(chat => chat.buyer_id)
          .filter(Boolean)
      )
    ];

    let profiles = [];

    if (buyerIds.length) {
      const { data, error } = await supabase
        .from("buyer_profiles")
        .select("user_id, username, display_name, email")
        .in("user_id", buyerIds);

      if (error) throw error;

      profiles = data || [];
    }

    const profileMap = new Map(
      profiles.map(profile => [profile.user_id, profile])
    );

    const result = await Promise.all(
      activeChats.map(async chat => {
        const profile = profileMap.get(chat.buyer_id);

        const label =
          profile?.display_name ||
          profile?.username ||
          profile?.email ||
          (
            chat.buyer_id
              ? "Buyer " + chat.buyer_id.slice(0, 8)
              : "Percakapan lama"
          );

        const { data: latestMessage, error } = await supabase
          .from("live_chat_messages")
          .select(`
            id,
            chat_id,
            sender,
            message_type,
            message,
            file_name,
            file_type,
            created_at
          `)
          .eq("chat_id", chat.id)
          .order("created_at", {
            ascending: false
          })
          .order("id", {
            ascending: false
          })
          .limit(1)
          .maybeSingle();

        if (error) throw error;

        return {
          ...chat,
          buyer_label: label,
          buyer_username: profile?.username || "",
          latest_message: latestMessage || null
        };
      })
    );

    return json(200, {
      success: true,
      chats: result
    });

  } catch (error) {
    console.error("CHAT ADMIN LIST ERROR:", error);

    return json(500, {
      error: "Gagal mengambil daftar percakapan."
    });
  }
}
