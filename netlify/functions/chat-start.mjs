
import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const accessToken = getBearerToken(event);

    if (!accessToken) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(accessToken);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const buyerId = authData.user.id;

    const { data: existingChat, error: findError } =
      await supabase
        .from("live_chats")
        .select("id, status, delete_at")
        .eq("buyer_id", buyerId)
        .maybeSingle();

    if (findError) throw findError;

    if (existingChat) {
      const deletionDue =
        existingChat.delete_at &&
        new Date(existingChat.delete_at).getTime() <= Date.now();

      if (!deletionDue) {
        if (existingChat.status !== "active") {
          await supabase
            .from("live_chats")
            .update({ status: "active" })
            .eq("id", existingChat.id);
        }

        return json(200, {
          success: true,
          chatId: existingChat.id,
          restored: true
        });
      }

      // Percakapan yang sudah melewati batas 24 jam dibersihkan
      // sebelum membuat percakapan baru.
      const { data: oldMessages, error: oldMessagesError } =
        await supabase
          .from("live_chat_messages")
          .select("file_path")
          .eq("chat_id", existingChat.id);

      if (oldMessagesError) throw oldMessagesError;

      const oldPaths = (oldMessages || [])
        .map(item => item.file_path)
        .filter(Boolean);

      if (oldPaths.length) {
        const { error: storageError } = await supabase.storage
          .from("live-chat-files")
          .remove(oldPaths);

        if (storageError) {
          console.error("OLD CHAT FILE CLEANUP ERROR:", storageError);
        }
      }

      const { error: deleteMessagesError } = await supabase
        .from("live_chat_messages")
        .delete()
        .eq("chat_id", existingChat.id);

      if (deleteMessagesError) throw deleteMessagesError;

      const { error: deleteChatError } = await supabase
        .from("live_chats")
        .delete()
        .eq("id", existingChat.id);

      if (deleteChatError) throw deleteChatError;
    }

    const { data: newChat, error: insertError } =
      await supabase
        .from("live_chats")
        .insert({
          buyer_id: buyerId,
          status: "active"
        })
        .select("id")
        .single();

    if (insertError) {
      // Tangani dua tab yang membuat chat bersamaan.
      if (insertError.code === "23505") {
        const { data: retryChat, error: retryError } =
          await supabase
            .from("live_chats")
            .select("id")
            .eq("buyer_id", buyerId)
            .maybeSingle();

        if (retryError) throw retryError;

        if (retryChat) {
          return json(200, {
            success: true,
            chatId: retryChat.id,
            restored: true
          });
        }
      }

      throw insertError;
    }

    return json(200, {
      success: true,
      chatId: newChat.id,
      restored: false
    });

  } catch (error) {
    console.error("CHAT START ERROR:", error);

    return json(500, {
      error: "Gagal menghubungkan Live Chat."
    });
  }
}
