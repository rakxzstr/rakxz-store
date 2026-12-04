
import { randomBytes } from "node:crypto";
import { db, json, isAdmin } from "./_shared.mjs";

const MAX_FILE_SIZE = 4 * 1024 * 1024;

const ALLOWED_TYPES = [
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

function detectFileType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )
  ) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  if (
    buffer.length >= 6 &&
    ["GIF87a", "GIF89a"].includes(
      buffer.toString("ascii", 0, 6)
    )
  ) {
    return "image/gif";
  }

  if (
    buffer.length >= 5 &&
    buffer.toString("ascii", 0, 5) === "%PDF-"
  ) {
    return "application/pdf";
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    [0x03, 0x05, 0x07].includes(buffer[2]) &&
    [0x04, 0x06, 0x08].includes(buffer[3])
  ) {
    return "application/zip";
  }

  // Teks biasa: tolak byte kontrol yang tidak lazim.
  if (buffer.length > 0) {
    let validText = true;

    for (const byte of buffer) {
      if (
        byte === 0 ||
        (
          byte < 9 ||
          (byte > 13 && byte < 32)
        )
      ) {
        validText = false;
        break;
      }
    }

    if (validText) return "text/plain";
  }

  return null;
}

function isChatActive(chat) {
  return (
    chat &&
    chat.status === "active" &&
    (
      !chat.delete_at ||
      new Date(chat.delete_at).getTime() > Date.now()
    )
  );
}

function cleanFileName(name) {
  const cleaned = String(name || "file")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/[\x00-\x1f]/g, "")
    .trim()
    .slice(0, 150);

  return cleaned || "file";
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
    const fileName = cleanFileName(body.fileName);
    const claimedType = String(body.fileType || "").trim();
    const fileData = String(body.fileData || "");

    if (!chatId || !fileData) {
      return json(400, {
        error: "Data file tidak lengkap."
      });
    }

    if (!ALLOWED_TYPES.includes(claimedType)) {
      return json(400, {
        error: "Jenis file tidak didukung."
      });
    }

    const base64 = fileData.replace(
      /^data:[^;]+;base64,/i,
      ""
    );

    if (
      !base64 ||
      base64.length > Math.ceil(MAX_FILE_SIZE * 4 / 3) + 8 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)
    ) {
      return json(400, {
        error: "Format atau ukuran file tidak valid."
      });
    }

    const buffer = Buffer.from(base64, "base64");

    if (
      !buffer.length ||
      buffer.length > MAX_FILE_SIZE
    ) {
      return json(400, {
        error: "Ukuran file maksimal 4 MB."
      });
    }

    const detectedType = detectFileType(buffer);

    const compatible =
      detectedType === claimedType ||
      (
        detectedType === "application/zip" &&
        [
          "application/zip",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ].includes(claimedType)
      );

    if (!compatible) {
      return json(400, {
        error: "Isi file tidak cocok dengan jenis file yang dipilih."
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

    if (!isChatActive(chat)) {
      return json(410, {
        error: "Percakapan sudah melewati batas penyimpanan."
      });
    }

    const extension = fileName.includes(".")
      ? fileName.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "")
      : "bin";

    const path =
      `${chat.id}/${randomBytes(16).toString("hex")}.${extension || "bin"}`;

    const { error: uploadError } = await supabase.storage
      .from("live-chat-files")
      .upload(path, buffer, {
        contentType: claimedType,
        upsert: false
      });

    if (uploadError) throw uploadError;

    uploadedPath = path;

    // Periksa ulang chat setelah proses upload selesai.
    const { data: freshChat, error: freshChatError } =
      await supabase
        .from("live_chats")
        .select("id, buyer_id, status, delete_at")
        .eq("id", chatId)
        .maybeSingle();

    if (freshChatError) throw freshChatError;

    if (
      !freshChat ||
      freshChat.status !== "active" ||
      (
        freshChat.delete_at &&
        new Date(freshChat.delete_at).getTime() <= Date.now()
      )
    ) {
      await supabase.storage
        .from("live-chat-files")
        .remove([uploadedPath]);

      uploadedPath = null;

      return json(410, {
        error: "Percakapan sudah melewati batas penyimpanan."
      });
    }

    const { data: newMessage, error: insertError } =
      await supabase
        .from("live_chat_messages")
        .insert({
          chat_id: chat.id,
          sender: admin ? "admin" : "buyer",
          message_type: "file",
          message: null,
          file_path: path,
          file_name: fileName,
          file_type: claimedType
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

    if (
      String(error?.message || "").includes("LIVE_CHAT_EXPIRED") ||
      String(error?.details || "").includes("LIVE_CHAT_EXPIRED")
    ) {
      return json(410, {
        error: "Percakapan telah melewati batas penyimpanan 24 jam."
      });
    }

    return json(500, {
      error: "Gagal mengunggah file."
    });
  }
}
