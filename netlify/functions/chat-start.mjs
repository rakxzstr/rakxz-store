
import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

// Hapus file lama secara bertahap agar tidak membebani satu request.
async function removeOldChatFiles(supabase, chatId) {
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data: messages, error } = await supabase
      .from("live_chat_messages")
      .select("id, file_path")
      .eq("chat_id", chatId)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    const paths = (messages || [])
      .map(item => item.file_path)
      .filter(Boolean);

    // Storage dihapus dalam kelompok maksimal 100 file.
    for (let i = 0; i < paths.length; i += 100) {
      const batch = paths.slice(i, i + 100);

      const { error: storageError } = await supabase.storage
        .from("live-chat-files")
        .remove(batch);

      if (storageError) throw storageError;
    }

    if (!messages || messages.length < pageSize) break;

    offset += pageSize;
  }
}

async function deleteExpiredChat(supabase, chatId) {
  await removeOldChatFiles(supabase, chatId);

  const { error: messagesError } = await supabase
    .from("live_chat_messages")
    .delete()
    .eq("chat_id", chatId);

  if (messagesError) throw messagesError;

  const { error: chatError } = await supabase
    .from("live_chats")
    .delete()
    .eq("id", chatId);

  if (chatError) throw chatError;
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
          const { error: updateError } = await supabase
            .from("live_chats")
            .update({ status: "active" })
            .eq("id", existingChat.id);

          if (updateError) throw updateError;
        }

        return json(200, {
          success: true,
          chatId: existingChat.id,
          restored: true
        });
      }

      // Chat lama sudah melewati batas 24 jam.
      await deleteExpiredChat(supabase, existingChat.id);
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
      // Menangani dua tab yang membuat chat bersamaan.
      if (insertError.code === "23505") {
        const { data: retryChat, error: retryError } =
          await supabase
            .from("live_chats")
            .select("id, status, delete_at")
            .eq("buyer_id", buyerId)
            .maybeSingle();

        if (retryError) throw retryError;

        if (retryChat) {
          const retryExpired =
            retryChat.delete_at &&
            new Date(retryChat.delete_at).getTime() <= Date.now();

          if (!retryExpired) {
            return json(200, {
              success: true,
              chatId: retryChat.id,
              restored: true
            });
          }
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
