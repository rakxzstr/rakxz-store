
import { randomBytes } from "node:crypto";
import { db, json, isAdmin } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function getBuyer(event, supabase) {
  const token = getBearerToken(event);

  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) return null;

  return data.user;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  let uploadedPath = null;

  try {
    const supabase = db();
    const admin = await isAdmin(event);
    const buyer = admin ? null : await getBuyer(event, supabase);

    if (!admin && !buyer) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const body = JSON.parse(event.body || "{}");

    const chatId = String(body.chatId || "").trim();
    const fileName = String(body.fileName || "file").trim();
    const fileType = String(
      body.fileType || "application/octet-stream"
    );
    const fileData = String(body.fileData || "");

    if (!chatId || !fileData) {
      return json(400, {
        error: "Data file tidak lengkap."
      });
    }

    const base64 = fileData.replace(
      /^data:[^;]+;base64,/,
      ""
    );

    if (
      !base64 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)
    ) {
      return json(400, {
        error: "Format file tidak valid."
      });
    }

    const buffer = Buffer.from(base64, "base64");

    if (
      !buffer.length ||
      buffer.length > 4 * 1024 * 1024
    ) {
      return json(400, {
        error: "Ukuran file maksimal 4 MB."
      });
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
      "text/plain",
      "application/zip",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ];

    if (!allowedTypes.includes(fileType)) {
      return json(400, {
        error: "Jenis file tidak didukung."
      });
    }

    let query = supabase
      .from("live_chats")
      .select("id, buyer_id, status, delete_at")
      .eq("id", chatId);

    if (!admin) {
      query = query.eq("buyer_id", buyer.id);
    }

    const { data: chat, error: chatError } =
      await query.maybeSingle();

    if (chatError) throw chatError;

    if (!chat) {
      return json(403, {
        error: "Akses percakapan ditolak."
      });
    }

    if (
      chat.status !== "active" ||
      (
        chat.delete_at &&
        new Date(chat.delete_at).getTime() <= Date.now()
      )
    ) {
      return json(410, {
        error: "Percakapan sudah melewati batas penyimpanan."
      });
    }

    const extension = fileName.includes(".")
      ? fileName
          .split(".")
          .pop()
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
      : "bin";

    const path =
      `${chat.id}/${randomBytes(16).toString("hex")}.${extension || "bin"}`;

    const { error: uploadError } = await supabase.storage
      .from("live-chat-files")
      .upload(path, buffer, {
        contentType: fileType,
        upsert: false
      });

    if (uploadError) throw uploadError;

    uploadedPath = path;

    const { data: newMessage, error: insertError } =
      await supabase
        .from("live_chat_messages")
        .insert({
          chat_id: chat.id,
          sender: admin ? "admin" : "buyer",
          message_type: "file",
          message: null,
          file_path: path,
          file_name: fileName.slice(0, 200),
          file_type: fileType
        })
        .select(`
          id,
          sender,
          message_type,
          file_name,
          file_type,
          created_at
        `)
        .single();

    if (insertError) throw insertError;

    uploadedPath = null;

    return json(200, {
      success: true,
      message: newMessage
    });

  } catch (error) {
    console.error("CHAT UPLOAD ERROR:", error);

    if (uploadedPath) {
      try {
        await db()
          .storage
          .from("live-chat-files")
          .remove([uploadedPath]);
      } catch (cleanupError) {
        console.error("CHAT FILE CLEANUP ERROR:", cleanupError);
      }
    }

    return json(500, {
      error: "Gagal mengunggah file."
    });
  }
}
