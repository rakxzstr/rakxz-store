
import { createHmac } from "node:crypto";
import { db, json, getIPLocation } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 15 * 60;
const BLOCK_SECONDS = 15 * 60;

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
    .update("rakxz-buyer-login:")
    .update(ip)
    .digest("hex");
}

async function updateRateLimit(supabase, keyHash, success) {
  const { data, error } = await supabase.rpc(
    "consume_buyer_login_attempt",
    {
      p_key_hash: keyHash,
      p_success: success,
      p_max_attempts: MAX_ATTEMPTS,
      p_window_seconds: WINDOW_SECONDS,
      p_block_seconds: BLOCK_SECONDS
    }
  );

  if (error) {
    console.error("Buyer login rate limit error:", error);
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
    const secret = process.env.ADMIN_SESSION_SECRET;

    if (!secret) {
      return json(503, {
        error: "Konfigurasi keamanan login belum lengkap."
      });
    }

    const ip = getClientIP(event);

    if (!ip) {
      return json(503, {
        error: "Alamat koneksi tidak dapat diverifikasi."
      });
    }

    let body;

    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, {
        error: "Format data tidak valid."
      });
    }

    const turnstileToken = String(body.turnstileToken || "");
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;

    if (!turnstileSecret) {
      console.error("TURNSTILE_SECRET_KEY belum dikonfigurasi.");
      return json(503, {
        error: "Verifikasi keamanan belum dikonfigurasi. Silakan hubungi admin."
      });
    }

    if (!turnstileToken || turnstileToken.length > 2048) {
      return json(400, {
        error: "Silakan selesaikan verifikasi keamanan terlebih dahulu."
      });
    }

    const turnstileResponse = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: turnstileToken
        })
      }
    );

    if (!turnstileResponse.ok) {
      return json(503, {
        error: "Layanan verifikasi keamanan sedang tidak tersedia. Coba lagi."
      });
    }

    const turnstileResult = await turnstileResponse.json();

    if (!turnstileResult.success) {
      return json(403, {
        error: "Verifikasi keamanan gagal atau kedaluwarsa. Silakan coba lagi."
      });
    }

    const identity = String(body.identity || "")
      .trim()
      .toLowerCase();

    const password = String(body.password || "");
    const deviceName = String(body.deviceName || "Perangkat tidak diketahui").trim().slice(0,100) || "Perangkat tidak diketahui";

    if (
      !identity ||
      !password ||
      identity.length > 254 ||
      password.length > 1024
    ) {
      return json(400, {
        error: "Username/email dan password wajib diisi."
      });
    }

    const supabase = db();
    const keyHash = hashIP(ip, secret);

    const rateLimit = await updateRateLimit(
      supabase,
      keyHash,
      false
    );

    if (!rateLimit?.allowed) {
      const retryAfter = Math.max(
        1,
        Number(rateLimit.retry_after_seconds) || BLOCK_SECONDS
      );

      return {
        ...json(429, {
          error:
            "Terlalu banyak percobaan login. Silakan coba kembali setelah " +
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

    let email = identity;

    // Login menggunakan username.
    if (!identity.includes("@")) {
      if (!/^[a-z0-9_]{3,24}$/.test(identity)) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      const { data: profile, error } = await supabase
        .from("buyer_profiles")
        .select("user_id, username")
        .eq("username", identity)
        .maybeSingle();

      if (error) {
        console.error("Username lookup error:", error);
        throw error;
      }

      if (!profile?.user_id) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      const { data: authResult, error: authError } =
        await supabase.auth.admin.getUserById(profile.user_id);

      if (authError || !authResult?.user?.email) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      email = authResult.user.email;
    }

    // Verifikasi password melalui Supabase Auth.
    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({
          email,
          password
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.access_token) {
      return json(401, {
        error: "Username/email atau password salah."
      });
    }

    // Catat aktivitas terakhir buyer untuk aturan akun tidak aktif.
    const { error: activityError } = await supabase
      .from("buyer_profiles")
      .update({ last_active_at: new Date().toISOString() })
      .eq("user_id", result.user.id);

    if (activityError) {
      console.error("Gagal memperbarui aktivitas buyer:", activityError);
    }

    // Catat perangkat dan lokasi perkiraan saat login buyer berhasil.
    const location = await getIPLocation(ip);
    const { data: buyerProfile } = await supabase
      .from("buyer_profiles")
      .select("username")
      .eq("user_id", result.user.id)
      .maybeSingle();

    const { error: loginLogError } = await supabase
      .from("buyer_login_activity")
      .insert({
        buyer_user_id: result.user.id,
        email: result.user.email || email,
        username: buyerProfile?.username || null,
        device_name: deviceName,
        ip_address: ip,
        province: location.province,
        city: location.city,
        country: location.country
      });

    if (loginLogError) {
      console.error("Buyer login activity log error:", loginLogError);
    }

    // Login berhasil: reset hitungan percobaan IP.
    await updateRateLimit(
      supabase,
      keyHash,
      true
    );

    return json(200, {
      session: {
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
        token_type: result.token_type
      },
      user: {
        id: result.user.id,
        email: result.user.email
      }
    });

  } catch (error) {
    console.error("BUYER LOGIN ERROR:", error);

    if (error.message === "RATE_LIMIT_DATABASE_ERROR") {
      return json(503, {
        error: "Sistem keamanan login sedang bermasalah. Silakan coba kembali."
      });
    }

    return json(500, {
      error: "Terjadi kesalahan server saat login."
    });
  }
}
