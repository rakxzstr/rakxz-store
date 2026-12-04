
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
      .select("file_path")
      .eq("chat_id", chatId)
      .not("file_path", "is", null)
      .range(offset, offset + MESSAGE_BATCH_SIZE - 1);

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
    const batch = paths.slice(i, i + STORAGE_BATCH_SIZE);

    const { error } = await supabase.storage
      .from("live-chat-files")
      .remove(batch);

    if (error) throw error;
  }
}

export default async function cleanupLiveChats() {
  const supabase = db();
  const now = new Date().toISOString();

  const { data: expiredChats, error: chatsError } = await supabase
    .from("live_chats")
    .select("id, delete_at")
    .not("delete_at", "is", null)
    .lte("delete_at", now)
    .order("delete_at", {
      ascending: true
    })
    .limit(CHAT_BATCH_SIZE);

  if (chatsError) {
    console.error("CHAT CLEANUP QUERY ERROR:", chatsError);
    throw chatsError;
  }

  for (const chat of expiredChats || []) {
    try {
      // Ambil seluruh lokasi file secara bertahap.
      const paths = await getAllFilePaths(
        supabase,
        chat.id
      );

      // Hapus file Storage terlebih dahulu.
      await removeStorageFiles(
        supabase,
        paths
      );

      // Hapus pesan percakapan.
      const { error: deleteMessagesError } = await supabase
        .from("live_chat_messages")
        .delete()
        .eq("chat_id", chat.id);

      if (deleteMessagesError) {
        throw deleteMessagesError;
      }

      // Hapus chat hanya jika masih melewati tenggat.
      const { error: deleteChatError } = await supabase
        .from("live_chats")
        .delete()
        .eq("id", chat.id)
        .lte("delete_at", now);

      if (deleteChatError) {
        throw deleteChatError;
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

export const config = {
  schedule: "* * * * *"
};
