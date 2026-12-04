
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Konfigurasi database belum lengkap.");
  }

  return createClient(url, key);
}

// MEMBUAT TOKEN SESI ADMIN
export function createAdminToken(deviceId) {
  const secret = process.env.ADMIN_SESSION_SECRET;

  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET belum diatur.");
  }

  const payload = {
    deviceId,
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

// MEMERIKSA TOKEN ADMIN
export function isAdmin(event) {
  const secret = process.env.ADMIN_SESSION_SECRET;

  const headers = event.headers || {};
  const token =
    headers["x-admin-device-token"] ||
    headers["X-Admin-Device-Token"];

  const deviceId =
    headers["x-admin-device-id"] ||
    headers["X-Admin-Device-Id"];

  if (
    !secret ||
    typeof token !== "string" ||
    typeof deviceId !== "string"
  ) {
    return false;
  }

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
    ) {
      return false;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );

    return (
      payload.deviceId === deviceId &&
      typeof payload.exp === "number" &&
      payload.exp > Date.now()
    );
  } catch {
    return false;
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
