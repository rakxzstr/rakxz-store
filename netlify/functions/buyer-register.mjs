
import { createHmac } from "node:crypto";
import { db, json, verifyTurnstile } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 60 * 60;
const BLOCK_SECONDS = 60 * 60;

function getClientIP(event) {
  const headers = event.headers || {};

  const ip =
    headers["x-nf-client-connection-ip"] ||
    headers["X-Nf-Client-Connection-Ip"];

  if (
    typeof ip !== "string" ||
    !ip.trim() ||
    ip.length > 64 ||
    ip.includes(",")
  ) {
    return null;
  }

  return ip.trim();
}

function hashIP(ip, secret) {
  return createHmac("sha256", secret)
    .update("rakxz-buyer-register:")
    .update(ip)
    .digest("hex");
}

async function checkRateLimit(supabase, keyHash) {
  const { data, error } = await supabase.rpc(
    "consume_buyer_register_attempt",
    {
      p_key_hash: keyHash,
      p_max_attempts: MAX_ATTEMPTS,
      p_window_seconds: WINDOW_SECONDS,
      p_block_seconds: BLOCK_SECONDS
    }
  );

  if (error) {
    console.error("Buyer registration rate limit error:", error);
    throw new Error("RATE_LIMIT_DATABASE_ERROR");
  }

  return data;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return json(400, { error: "Format data tidak valid." }); }
    await verifyTurnstile(event, body.turnstileToken, "buyer_register");

    const secret = process.env.ADMIN_SESSION_SECRET;

    if (!secret || !SUPABASE_KEY || !SUPABASE_URL) {
      return json(503, {
        error: "Konfigurasi pendaftaran belum lengkap."
      });
    }

    if (
      event.body &&
      Buffer.byteLength(event.body, "utf8") > 16384
    ) {
      return json(413, {
        error: "Data pendaftaran terlalu besar."
      });
    }


    const ip = getClientIP(event);

    if (!ip) {
      return json(503, {
        error: "Alamat koneksi tidak dapat diverifikasi."
      });
    }

    const supabase = db();
    const keyHash = hashIP(ip, secret);

    // Batasi percobaan sebelum memproses pendaftaran.
    const rateLimit = await checkRateLimit(
      supabase,
      keyHash
    );

    if (!rateLimit?.allowed) {
      const retryAfter = Math.max(
        1,
        Number(rateLimit.retry_after_seconds) || BLOCK_SECONDS
      );

      return {
        ...json(429, {
          error:
            "Terlalu banyak percobaan pendaftaran. Silakan coba kembali setelah " +
            Math.ceil(retryAfter / 60) +
            " menit.",
          retryAfterSeconds: retryAfter
        }),
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter)
        }
      };
    }

    const username = String(body.username || "")
      .trim()
      .toLowerCase();

    const phone = String(body.phone || "").trim();

    const email = String(body.email || "")
      .trim()
      .toLowerCase();

    const password = String(body.password || "");

    // Validasi dilakukan di backend, bukan hanya browser.
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return json(400, {
        error:
          "Username harus 3-24 karakter dan hanya boleh memakai huruf, angka, atau underscore."
      });
    }

    if (!/^[0-9+ -]{8,20}$/.test(phone)) {
      return json(400, {
        error: "Nomor handphone tidak valid."
      });
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
    ) {
      return json(400, {
        error: "Format email tidak valid."
      });
    }

    if (password.length < 8 || password.length > 128) {
      return json(400, {
        error: "Password harus terdiri dari 8-128 karakter."
      });
    }

    // Membuat akun melalui Supabase Auth.
    // Password tidak disimpan atau dicatat oleh fungsi ini.
    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/signup`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({
          email,
          password,
          data: {
            username,
            phone_number: phone,
            display_name: username
          }
        })
      }
    );

    let result;

    try {
      result = await response.json();
    } catch {
      result = {};
    }

    if (!response.ok) {
      const message = String(
        result.msg ||
        result.message ||
        result.error_description ||
        result.error ||
        ""
      ).toLowerCase();

      if (
        message.includes("already registered") ||
        message.includes("already been registered") ||
        message.includes("user_already_exists")
      ) {
        return json(409, {
          error: "Email tersebut sudah terdaftar."
        });
      }

      if (
        message.includes("password") &&
        message.includes("weak")
      ) {
        return json(400, {
          error: "Password terlalu lemah."
        });
      }

      console.error(
        "Supabase registration failed:",
        response.status
      );

      return json(400, {
        error: "Pendaftaran gagal. Periksa data dan coba kembali."
      });
    }

    const session = result.access_token
      ? {
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          expires_in: result.expires_in,
          token_type: result.token_type
        }
      : null;

    return json(201, {
      success: true,
      session,
      user: result.user
        ? {
            id: result.user.id,
            email: result.user.email
          }
        : null
    });

  } catch (error) {
    console.error("BUYER REGISTER ERROR:", error.message);

    if (error.message === "TURNSTILE_CONFIGURATION_MISSING") {
      return json(503, { error: "Verifikasi keamanan belum dikonfigurasi untuk domain ini." });
    }
    if (error.message?.startsWith("TURNSTILE_")) {
      return json(400, { error: "Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi." });
    }

    if (error.message === "RATE_LIMIT_DATABASE_ERROR") {
      return json(503, {
        error:
          "Sistem keamanan pendaftaran sedang bermasalah. Silakan coba kembali."
      });
    }

    return json(500, {
      error: "Terjadi kesalahan server saat pendaftaran."
    });
  }
}
