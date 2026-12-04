
import { db, json } from "./_shared.mjs";

const MESSAGE_BATCH = 500;
const FILE_BATCH = 100;
const BUCKET = "live-chat-files";

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function deleteExpiredChat(supabase, chatId, now) {
  let offset = 0;
  let paths = [];

  // Ambil seluruh file secara bertahap.
  while (true) {
    const { data: messages, error } = await supabase
      .from("live_chat_messages")
      .select("file_path")
      .eq("chat_id", chatId)
      .not("file_path", "is", null)
      .range(offset, offset + MESSAGE_BATCH - 1);

    if (error) throw error;

    const rows = messages || [];

    paths.push(
      ...rows.map(item => item.file_path).filter(Boolean)
    );

    if (rows.length < MESSAGE_BATCH) break;

    offset += MESSAGE_BATCH;
  }

  // Hapus file Storage.
  for (let i = 0; i < paths.length; i += FILE_BATCH) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .remove(paths.slice(i, i + FILE_BATCH));

    if (error) throw error;
  }

  // Hapus percakapan hanya jika batas waktunya memang sudah lewat.
  const { error } = await supabase
    .from("live_chats")
    .delete()
    .eq("id", chatId)
    .lte("delete_at", now);

  if (error) throw error;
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
    const now = new Date().toISOString();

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
          const { error } = await supabase
            .from("live_chats")
            .update({ status: "active" })
            .eq("id", existingChat.id);

          if (error) throw error;
        }

        return json(200, {
          success: true,
          chatId: existingChat.id,
          restored: true
        });
      }

      await deleteExpiredChat(
        supabase,
        existingChat.id,
        now
      );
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
      // Jika dua tab membuat chat bersamaan,
      // gunakan percakapan yang berhasil dibuat lebih dulu.
      if (insertError.code === "23505") {
        const { data: retryChat, error: retryError } =
          await supabase
            .from("live_chats")
            .select("id, status, delete_at")
            .eq("buyer_id", buyerId)
            .maybeSingle();

        if (retryError) throw retryError;

        if (
          retryChat &&
          retryChat.status === "active" &&
          (
            !retryChat.delete_at ||
            new Date(retryChat.delete_at).getTime() > Date.now()
          )
        ) {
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
