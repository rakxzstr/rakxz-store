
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

    if (
      payload.deviceId !== deviceId ||
      typeof payload.rawToken !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Date.now()
    ) {
      return false;
    }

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

    return !error && !!data;

  } catch {
    return false;
  }
}

export function getClientIP(event) {
  const headers = event.headers || {};
  const ip = headers["x-nf-client-connection-ip"] ||
    headers["X-Nf-Client-Connection-Ip"] ||
    headers["x-forwarded-for"]?.split(",")[0]?.trim();
  if (typeof ip !== "string" || !ip.trim() || ip.length > 64 || ip.includes(",")) return null;
  return ip.trim();
}

export async function getIPLocation(ip) {
  if (!ip) return { province: null, city: null, country: null };
  try {
    const response = await fetch("https://ipwho.is/" + encodeURIComponent(ip), {
      signal: AbortSignal.timeout(2500),
      headers: { "Accept": "application/json" }
    });
    if (!response.ok) throw new Error("IP location lookup failed");
    const data = await response.json();
    if (data.success === false) return { province: null, city: null, country: null };
    return {
      province: typeof data.region === "string" ? data.region.slice(0,100) : null,
      city: typeof data.city === "string" ? data.city.slice(0,100) : null,
      country: typeof data.country === "string" ? data.country.slice(0,100) : null
    };
  } catch {
    return { province: null, city: null, country: null };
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
