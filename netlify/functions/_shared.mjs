
import { createClient } from "@supabase/supabase-js";
import {
  createHmac,
  createHash,
  timingSafeEqual
} from "node:crypto";

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Konfigurasi database belum lengkap.");
  }

  return createClient(url, key);
}

export function createAdminToken(deviceId, rawToken) {
  const secret = process.env.ADMIN_SESSION_SECRET;

  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET belum diatur.");
  }

  const payload = {
    deviceId,
    rawToken,
    exp: Date.now() + 12 * 60 * 60 * 1000
  };

  const encoded = Buffer
    .from(JSON.stringify(payload))
    .toString("base64url");

  const signature = createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");

  return `${encoded}.${signature}`;
}

export async function isAdmin(event) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  // Header HTTP dari Node/Vercel umumnya lowercase, tetapi normalisasi
  // eksplisit membuat validasi tetap konsisten pada semua adapter.
  const headers = Object.fromEntries(
    Object.entries(event.headers || {}).map(([key, value]) => [
      String(key).toLowerCase(),
      Array.isArray(value) ? value[0] : value
    ])
  );

  // Terima token dari header khusus maupun Authorization standar.
  // Authorization lebih konsisten diteruskan oleh proxy/serverless adapter.
  const authorization = headers.authorization;
  const token = headers["x-admin-device-token"] ||
    (typeof authorization === "string" && authorization.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : "");

  if (!secret || typeof token !== "string" || !token) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 2) return false;

    const [encoded, suppliedSignature] = parts;
    const expectedSignature = createHmac("sha256", secret)
      .update(encoded)
      .digest("base64url");

    const expectedBuffer = Buffer.from(expectedSignature);
    const suppliedBuffer = Buffer.from(suppliedSignature);
    if (
      expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) return false;

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );

    // Device ID berasal dari payload bertanda tangan jika proxy tidak
    // meneruskan custom header. Jika header tersedia, tetap harus cocok.
    const headerDeviceId = headers["x-admin-device-id"];
    const deviceId = payload.deviceId;

    if (
      typeof deviceId !== "string" ||
      (typeof headerDeviceId === "string" && headerDeviceId !== deviceId) ||
      typeof payload.rawToken !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Date.now()
    ) return false;

    const tokenHash = createHash("sha256")
      .update(payload.rawToken)
      .digest("hex");

    const supabase = db();
    const { data, error } = await supabase
      .from("admin_devices")
      .select("id")
      .eq("device_id", deviceId)
      .eq("token_hash", tokenHash)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      console.error("ADMIN_SESSION_DATABASE_CHECK_FAILED:", error.message);
      return false;
    }

    return !!data;
  } catch (error) {
    console.error("ADMIN_SESSION_VALIDATION_FAILED:", error?.message || error);
    return false;
  }
}


export async function verifyTurnstile(event, token, expectedAction) {
  const secret = process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET;
  const hostnames = String(process.env.TURNSTILE_HOSTNAMES || "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  const headers = event.headers || {};
  const host = String(headers.host || headers.Host || "").split(":")[0].toLowerCase();
  if (!secret || !hostnames.length || !hostnames.includes(host)) {
    throw new Error("TURNSTILE_CONFIGURATION_MISSING");
  }
  if (typeof token !== "string" || !token || token.length > 2048) {
    throw new Error("TURNSTILE_TOKEN_MISSING");
  }
  const ip = headers["x-nf-client-connection-ip"] ||
    headers["X-Nf-Client-Connection-Ip"] ||
    headers["x-forwarded-for"] || headers["X-Forwarded-For"];
  const params = new URLSearchParams({ secret, response: token });
  if (typeof ip === "string" && ip.trim()) params.set("remoteip", ip.split(",")[0].trim().slice(0, 64));
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("TURNSTILE_VERIFICATION_UNAVAILABLE");
  const result = await response.json();
  if (result.success !== true || result.action !== expectedAction ||
      typeof result.hostname !== "string" ||
      result.hostname.toLowerCase() !== host ||
      !hostnames.includes(result.hostname.toLowerCase())) {
    throw new Error("TURNSTILE_VERIFICATION_FAILED");
  }
}

export function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(body)
  };
}
