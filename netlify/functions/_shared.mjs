
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Konfigurasi database belum lengkap.");
  }

  return createClient(url, key);
}

export function isAdmin(event) {
  const expected = process.env.ADMIN_PASSWORD;

  const supplied =
    event.headers?.["x-admin-password"] ||
    event.headers?.["X-Admin-Password"];

  if (
    typeof expected !== "string" ||
    typeof supplied !== "string" ||
    !expected ||
    !supplied
  ) {
    return false;
  }

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);

  if (expectedBuffer.length !== suppliedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, suppliedBuffer);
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
