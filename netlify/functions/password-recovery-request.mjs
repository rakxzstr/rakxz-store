import { createHmac } from "node:crypto";
import { db, json } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

const TURNSTILE_SITEVERIFY =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const COOLDOWN_SECONDS = 10 * 60;

function getClientIP(event) {
  const headers = event.headers || {};
  const ip =
    headers["x-nf-client-connection-ip"] ||
    headers["X-Nf-Client-Connection-Ip"] ||
    headers["x-forwarded-for"] ||
    headers["X-Forwarded-For"];

  if (typeof ip !== "string" || !ip.trim()) return null;
  return ip.split(",")[0].trim().slice(0, 64);
}

function allowedHostnames() {
  return String(process.env.TURNSTILE_HOSTNAMES || "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
}

function getHeader(event, name) {
  const headers = event.headers || {};
  return headers[name.toLowerCase()] || headers[name] || "";
}

async function verifyTurnstile(token, ip, requestHostname) {
  // Accept either existing Vercel variable name; never expose its value.
  const secret =
    process.env.TURNSTILE_SECRET_KEY ||
    process.env.TURNSTILE_SECRET;

  const hostnames = allowedHostnames();

  if (!secret || !hostnames.length) {
    throw new Error("TURNSTILE_CONFIGURATION_MISSING");
  }

  if (!hostnames.includes(requestHostname)) {
    throw new Error("REQUEST_HOSTNAME_NOT_ALLOWED");
  }

  const params = new URLSearchParams({
    secret,
    response: token
  });
  if (ip) params.set("remoteip", ip);

  const response = await fetch(TURNSTILE_SITEVERIFY, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString(),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error("TURNSTILE_VERIFICATION_UNAVAILABLE");
  }

  const result = await response.json();

  if (
    result.success !== true ||
    result.action !== "password_reset" ||
    typeof result.hostname !== "string" ||
    !hostnames.includes(result.hostname.toLowerCase()) ||
    result.hostname.toLowerCase() !== requestHostname
  ) {
    throw new Error("TURNSTILE_VERIFICATION_FAILED");
  }
}

async function consumeCooldown(email, secret) {
  const emailHash = createHmac("sha256", secret)
    .update("rakxz-password-recovery:")
    .update(email)
    .digest("hex");

  const { data, error } = await db().rpc(
    "consume_buyer_register_attempt",
    {
      p_key_hash: emailHash,
      p_max_attempts: 1,
      p_window_seconds: COOLDOWN_SECONDS,
      p_block_seconds: COOLDOWN_SECONDS
    }
  );

  if (error) {
    console.error("Password recovery cooldown error:", error);
    throw new Error("COOLDOWN_DATABASE_ERROR");
  }

  return data;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    if (event.body && Buffer.byteLength(event.body, "utf8") > 8192) {
      return json(413, { error: "Data permintaan terlalu besar." });
    }

    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "Format data tidak valid." });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const token = String(body.turnstileToken || "");
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
    ) {
      return json(400, { error: "Format email tidak valid." });
    }

    if (!token || token.length > 2048) {
      return json(400, { error: "Selesaikan verifikasi keamanan terlebih dahulu." });
    }

    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || !SUPABASE_URL || !SUPABASE_KEY) {
      return json(503, { error: "Layanan pemulihan sandi belum dikonfigurasi." });
    }

    const requestHost = String(getHeader(event, "host"))
      .split(":")[0]
      .toLowerCase();

    await verifyTurnstile(token, getClientIP(event), requestHost);

    const rateLimit = await consumeCooldown(email, secret);
    if (!rateLimit?.allowed) {
      const retryAfter = Math.max(
        1,
        Number(rateLimit?.retry_after_seconds) || COOLDOWN_SECONDS
      );
      return {
        ...json(429, {
          error: "Tautan pemulihan untuk email ini baru saja diminta. Coba lagi setelah 10 menit.",
          retryAfterSeconds: retryAfter
        }),
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter)
        }
      };
    }

    const redirectTo = `https://${requestHost}/reset-password`;
    const recoveryResponse = await fetch(
      `${SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!recoveryResponse.ok) {
      console.error("Supabase recovery request failed:", recoveryResponse.status);
      return json(502, {
        error: "Permintaan email pemulihan gagal diproses. Silakan coba lagi nanti."
      });
    }

    return json(200, {
      success: true,
      message: "Jika email terdaftar, tautan pemulihan sudah dikirim. Periksa kotak masuk dan folder spam."
    });
  } catch (error) {
    const message = error?.message || "";
    if (message === "TURNSTILE_VERIFICATION_FAILED") {
      return json(400, { error: "Verifikasi keamanan gagal. Silakan coba lagi." });
    }
    if (
      message === "TURNSTILE_CONFIGURATION_MISSING" ||
      message === "REQUEST_HOSTNAME_NOT_ALLOWED"
    ) {
      console.error("Turnstile configuration/hostname check failed:", message);
      return json(503, { error: "Verifikasi keamanan belum dikonfigurasi untuk domain ini." });
    }
    if (message === "COOLDOWN_DATABASE_ERROR") {
      return json(503, { error: "Sistem pembatasan permintaan sedang bermasalah." });
    }
    console.error("PASSWORD RECOVERY REQUEST ERROR:", message);
    return json(500, { error: "Terjadi kesalahan server. Silakan coba kembali." });
  }
}
