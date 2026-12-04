
import { db } from "./_shared.mjs";

export default async function cleanupLiveChats() {
  const supabase = db();
  const now = new Date().toISOString();

  const { data: expiredChats, error: chatsError } = await supabase
    .from("live_chats")
    .select("id, delete_at")
    .not("delete_at", "is", null)
    .lte("delete_at", now)
    .limit(30);

  if (chatsError) {
    console.error("CHAT CLEANUP QUERY ERROR:", chatsError);
    throw chatsError;
  }

  for (const chat of expiredChats || []) {
    try {
      const { data: messages, error: messagesError } =
        await supabase
          .from("live_chat_messages")
          .select("file_path")
          .eq("chat_id", chat.id);

      if (messagesError) throw messagesError;

      const paths = (messages || [])
        .map(message => message.file_path)
        .filter(Boolean);

      if (paths.length) {
        const { error: storageError } = await supabase.storage
          .from("live-chat-files")
          .remove(paths);

        if (storageError) throw storageError;
      }

      const { error: deleteMessagesError } = await supabase
        .from("live_chat_messages")
        .delete()
        .eq("chat_id", chat.id);

      if (deleteMessagesError) throw deleteMessagesError;

      const { error: deleteChatError } = await supabase
        .from("live_chats")
        .delete()
        .eq("id", chat.id)
        .lte("delete_at", now);

      if (deleteChatError) throw deleteChatError;

      console.log("Live Chat berhasil dibersihkan:", chat.id);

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
