
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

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

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    // WAJIB LOGIN BUYER
    const accessToken = getBearerToken(event);

    if (!accessToken) {
      return json(401, {
        error: "Silakan login terlebih dahulu untuk menggunakan Live Chat."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(accessToken);

    if (authError || !authData.user) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const body = JSON.parse(event.body || "{}");
    const orderId = String(body.orderId || "").trim();
    const existingToken = String(body.token || "").trim();

    if (!orderId) {
      return json(400, {
        error: "ID Order wajib diisi."
      });
    }

    // VALIDASI ORDER
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("order_id")
      .eq("order_id", orderId)
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!order) {
      return json(404, {
        error: "ID Order tidak valid."
      });
    }

    // PULIHKAN SESI CHAT YANG MASIH AKTIF
    if (existingToken) {
      const tokenHash = hashToken(existingToken);

      const { data: existingChat, error: chatError } =
        await supabase
          .from("live_chats")
          .select("id, order_id, status, expires_at")
          .eq("order_id", orderId)
          .eq("access_token_hash", tokenHash)
          .maybeSingle();

      if (chatError) {
        throw chatError;
      }

      if (existingChat) {
        const expired =
          existingChat.status !== "active" ||
          !existingChat.expires_at ||
          new Date(existingChat.expires_at).getTime() <= Date.now();

        if (!expired) {
          return json(200, {
            success: true,
            chatId: existingChat.id,
            orderId: existingChat.order_id,
            token: existingToken,
            expiresAt: existingChat.expires_at,
            restored: true
          });
        }

        await supabase
          .from("live_chats")
          .update({ status: "expired" })
          .eq("id", existingChat.id);
      }
    }

    // BUAT SESI CHAT BARU
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    const { data: newChat, error: insertError } =
      await supabase
        .from("live_chats")
        .insert({
          order_id: orderId,
          access_token_hash: tokenHash,
          status: "active",
          expires_at: new Date(
            Date.now() + 30 * 60 * 1000
          ).toISOString()
        })
        .select("id, order_id, expires_at")
        .single();

    if (insertError) {
      throw insertError;
    }

    return json(200, {
      success: true,
      chatId: newChat.id,
      orderId: newChat.order_id,
      token,
      expiresAt: newChat.expires_at,
      restored: false
    });

  } catch (error) {
    console.error("CHAT START ERROR:", error);

    return json(500, {
      error: "Gagal memulai Live Chat."
    });
  }
}
