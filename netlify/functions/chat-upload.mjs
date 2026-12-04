
import { randomBytes, createHash } from "node:crypto";
import { db, json, isAdmin } from "./_shared.mjs";

function hashToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

async function verifyBuyer(event, supabase) {
  const token = getBearerToken(event);

  if (!token) return false;

  const { data, error } = await supabase.auth.getUser(token);

  return !error && !!data?.user;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  let uploadedPath = null;

  try {
    const admin = await isAdmin(event);
    const supabase = db();

    if (!admin && !(await verifyBuyer(event, supabase))) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const body = JSON.parse(event.body || "{}");

    const chatId = String(body.chatId || "").trim();
    const token = String(body.token || "").trim();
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

    if (!admin && !token) {
      return json(401, {
        error: "Token akses Live Chat tidak ditemukan."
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
      .select("id, status, expires_at, access_token_hash")
      .eq("id", chatId);

    if (!admin) {
      query = query.eq(
        "access_token_hash",
        hashToken(token)
      );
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
      !chat.expires_at ||
      new Date(chat.expires_at).getTime() <= Date.now()
    ) {
      await supabase
        .from("live_chats")
        .update({ status: "expired" })
        .eq("id", chat.id);

      return json(410, {
        error: "Sesi Live Chat sudah berakhir."
      });
    }

    const safeExtension = fileName.includes(".")
      ? fileName
          .split(".")
          .pop()
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
      : "bin";

    const extension = safeExtension || "bin";

    const path =
      `${chat.id}/${randomBytes(16).toString("hex")}.${extension}`;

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

    const { error: updateError } = await supabase
      .from("live_chats")
      .update({
        last_message_at: new Date().toISOString()
      })
      .eq("id", chat.id);

    if (updateError) {
      console.error("CHAT LAST MESSAGE UPDATE ERROR:", updateError);
    }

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
