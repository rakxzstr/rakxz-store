
import { db } from "./_shared.mjs";

const BUCKET = "live-chat-files";
const MESSAGE_BATCH = 500;
const FILE_BATCH = 100;
const CHAT_BATCH = 30;

export default async function cleanupLiveChats() {
  const supabase = db();
  const now = new Date().toISOString();

  const { data: expiredChats, error: chatsError } = await supabase
    .from("live_chats")
    .select("id, delete_at")
    .not("delete_at", "is", null)
    .lte("delete_at", now)
    .order("delete_at", { ascending: true })
    .limit(CHAT_BATCH);

  if (chatsError) throw chatsError;

  for (const chat of expiredChats || []) {
    try {
      const paths = [];
      let offset = 0;

      // Ambil seluruh daftar file secara bertahap.
      while (true) {
        const { data: messages, error } = await supabase
          .from("live_chat_messages")
          .select("file_path")
          .eq("chat_id", chat.id)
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

      // Hapus file dari Storage dalam kelompok kecil.
      for (let i = 0; i < paths.length; i += FILE_BATCH) {
        const batch = paths.slice(i, i + FILE_BATCH);

        const { error } = await supabase.storage
          .from(BUCKET)
          .remove(batch);

        if (error) throw error;
      }

      // Hapus chat. Pesan ikut terhapus melalui ON DELETE CASCADE.
      const { data: deleted, error: deleteError } = await supabase
        .from("live_chats")
        .delete()
        .eq("id", chat.id)
        .lte("delete_at", now)
        .select("id");

      if (deleteError) throw deleteError;

      if (deleted?.length) {
        console.log("Live Chat dihapus:", chat.id);
      }

    } catch (error) {
      console.error(
        "Gagal menghapus Live Chat:",
        chat.id,
        error
      );
    }
  }
}

export const config = {
  schedule: "* * * * *"
};
