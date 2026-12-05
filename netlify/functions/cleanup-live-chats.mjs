
import { db } from "./_shared.mjs";

const MESSAGE_BATCH_SIZE = 500;
const STORAGE_BATCH_SIZE = 100;
const CHAT_BATCH_SIZE = 30;

async function getAllFilePaths(supabase, chatId) {
  const paths = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("live_chat_messages")
      .select("id, file_path")
      .eq("chat_id", chatId)
      .not("file_path", "is", null)
      .order("id", { ascending: true })
      .range(
        offset,
        offset + MESSAGE_BATCH_SIZE - 1
      );

    if (error) throw error;

    const rows = data || [];

    for (const row of rows) {
      if (row.file_path) {
        paths.push(row.file_path);
      }
    }

    if (rows.length < MESSAGE_BATCH_SIZE) {
      break;
    }

    offset += MESSAGE_BATCH_SIZE;
  }

  return paths;
}

async function removeStorageFiles(supabase, paths) {
  for (
    let i = 0;
    i < paths.length;
    i += STORAGE_BATCH_SIZE
  ) {
    const batch = paths.slice(
      i,
      i + STORAGE_BATCH_SIZE
    );

    const { error } = await supabase.storage
      .from("live-chat-files")
      .remove(batch);

    if (error) throw error;
  }
}

async function cleanupLiveChats() {
  const supabase = db();
  const now = new Date().toISOString();

  const { data: expiredChats, error: chatsError } =
    await supabase
      .from("live_chats")
      .select("id, delete_at")
      .not("delete_at", "is", null)
      .lte("delete_at", now)
      .order("delete_at", { ascending: true })
      .limit(CHAT_BATCH_SIZE);

  if (chatsError) {
    console.error(
      "CHAT CLEANUP QUERY ERROR:",
      chatsError
    );

    throw chatsError;
  }

  for (const chat of expiredChats || []) {
    try {
      const paths = await getAllFilePaths(
        supabase,
        chat.id
      );

      await removeStorageFiles(
        supabase,
        paths
      );

      const { error: messagesError } =
        await supabase
          .from("live_chat_messages")
          .delete()
          .eq("chat_id", chat.id);

      if (messagesError) {
        throw messagesError;
      }

      const { error: chatError } =
        await supabase
          .from("live_chats")
          .delete()
          .eq("id", chat.id)
          .lte("delete_at", now);

      if (chatError) {
        throw chatError;
      }

      console.log(
        "Live Chat berhasil dibersihkan:",
        chat.id
      );

    } catch (error) {
      console.error(
        "Gagal membersihkan Live Chat:",
        chat.id,
        error
      );
    }
  }
}

export default async function handler() {
  try {
    await cleanupLiveChats();

    return new Response(null, {
      status: 204
    });

  } catch (error) {
    console.error(
      "Live Chat scheduled cleanup gagal:",
      error
    );

    return new Response("Cleanup gagal", {
      status: 500
    });
  }
}

export const config = {
  schedule: "* * * * *"
};
