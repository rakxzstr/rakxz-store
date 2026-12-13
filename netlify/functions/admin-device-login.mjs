
import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual
} from "node:crypto";

import {
  db,
  createAdminToken,
  json
} from "./_shared.mjs";

const MAX_ATTEMPTS = 5;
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

function createIPHash(ip, secret) {
  return createHmac("sha256", secret)
    .update("rakxz-admin-login:")
    .update(ip)
    .digest("hex");
}

async function updateRateLimit(supabase, ipHash, success) {
  const { data, error } = await supabase.rpc(
    "consume_admin_login_attempt",
    {
      p_key_hash: ipHash,
      p_success: success,
      p_max_attempts: MAX_ATTEMPTS,
      p_window_seconds: WINDOW_SECONDS,
      p_block_seconds: BLOCK_SECONDS
    }
  );

  if (error) {
    console.error("Admin login rate limit error:", error);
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
    const expected = process.env.ADMIN_PASSWORD;
    const secret = process.env.ADMIN_SESSION_SECRET;

    if (!expected) {
      return json(500, {
        error: "Password admin belum dikonfigurasi."
      });
    }

    if (!secret) {
      return json(500, {
        error: "Konfigurasi sesi admin belum lengkap."
      });
    }

    const ip = getClientIP(event);

    if (!ip) {
      return json(503, {
        error: "Alamat koneksi tidak dapat diverifikasi. Silakan coba kembali."
      });
    }

    let body;

    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, {
        error: "Format data login tidak valid."
      });
    }

    const password = body.password;
    const deviceId = body.deviceId;

    const deviceName = String(
      body.deviceName || "Perangkat Admin"
    ).trim().slice(0, 100);

    if (
      typeof password !== "string" ||
      password.length < 1 ||
      password.length > 512 ||
      typeof deviceId !== "string" ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)
    ) {
      return json(400, {
        error: "Data login tidak valid."
      });
    }

    const supabase = db();
    const ipHash = createIPHash(ip, secret);

    const rateLimit = await updateRateLimit(
      supabase,
      ipHash,
      false
    );

    if (!rateLimit?.allowed) {
      const retryAfter = Math.max(
        1,
        Number(rateLimit?.retry_after_seconds) || BLOCK_SECONDS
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

    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(password);

    const passwordCorrect =
      expectedBuffer.length === suppliedBuffer.length &&
      timingSafeEqual(expectedBuffer, suppliedBuffer);

    if (!passwordCorrect) {
      return json(401, {
        error: "Password admin salah.",
        attemptsLeft: rateLimit.attempts_left
      });
    }

    await updateRateLimit(
      supabase,
      ipHash,
      true
    );

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    const { count: activeCount, error: countError } = await supabase
      .from("admin_devices").select("device_id", { count: "exact", head: true }).eq("is_active", true);
    if (countError) throw countError;
    const { data: existingDevice, error: existingDeviceError } = await supabase
      .from("admin_devices").select("device_id").eq("device_id", deviceId).eq("is_active", true).maybeSingle();
    if (existingDeviceError) throw existingDeviceError;

    if (Number(activeCount || 0) >= 4 && !existingDevice) {
      return json(403, { error: "Empat perangkat admin sudah terdaftar. Cabut akses salah satu perangkat sebelum menambahkan perangkat lain." });
    }

    if (Number(activeCount || 0) >= 3 && !existingDevice) {
      const requestSecret = randomBytes(32).toString("hex");
      const requestSecretHash = createHash("sha256").update(requestSecret).digest("hex");
      let geo = {};
      try {
        const geoResponse = await fetch("https://ipapi.co/" + encodeURIComponent(ip) + "/json/", {
          headers: { "User-Agent": "RAKXZ-STORE/1.0" },
          signal: AbortSignal.timeout(4500)
        });
        if (geoResponse.ok) {
          const info = await geoResponse.json();
          if (!info.error) geo = {
            province: info.region || null,
            city: info.city || null,
            postal_code: info.postal || null,
            country: info.country_name || null
          };
        }
      } catch (_) {}

      const { data: request, error: requestError } = await supabase
        .from("admin_device_login_requests")
        .insert({
          request_secret_hash: requestSecretHash,
          device_id: deviceId,
          device_name: deviceName || "Perangkat Admin",
          token_hash: tokenHash,
          token_value: rawToken,
          ip_address: ip,
          ...geo,
          status: "pending"
        })
        .select("request_id").single();

      if (requestError) {
        console.error("Create admin approval request error:", requestError);
        return json(500, { error: "Gagal mengirim permintaan persetujuan admin." });
      }

      return json(202, {
        approvalRequired: true,
        requestId: request.request_id,
        requestSecret,
        message: "Slot admin penuh. Menunggu persetujuan dari admin yang sedang login."
      });
    }

    const { data: registered, error } = await supabase.rpc("register_admin_device", {
      p_device_id: deviceId,
      p_device_name: deviceName || "Perangkat Admin",
      p_token_hash: tokenHash
    });

    if (error) {
      console.error("Register admin device error:", error);
      return json(500, { error: "Gagal mendaftarkan perangkat admin." });
    }
    if (registered !== true) {
      return json(403, { error: "Perangkat ini pernah dicabut aksesnya atau tidak dapat didaftarkan." });
    }

    let adminGeo = {};
    try {
      const geoResponse = await fetch("https://ipapi.co/" + encodeURIComponent(ip) + "/json/", {
        headers: { "User-Agent": "RAKXZ-STORE/1.0" }, signal: AbortSignal.timeout(4500)
      });
      if (geoResponse.ok) {
        const info = await geoResponse.json();
        if (!info.error) adminGeo = { province: info.region || null, city: info.city || null, postal_code: info.postal || null, country: info.country_name || null };
      }
    } catch (_) {}
    await supabase.from("admin_devices").update({
      ip_address: ip, ...adminGeo, last_seen_at: new Date().toISOString()
    }).eq("device_id", deviceId);

    const token = createAdminToken(deviceId, rawToken);
    return json(200, { success: true, token, deviceId, message: "Login admin berhasil." });

  } catch (error) {
    console.error("Admin device login error:", error);

    if (error.message === "RATE_LIMIT_DATABASE_ERROR") {
      return json(503, {
        error:
          "Sistem keamanan login sedang bermasalah. Silakan coba kembali."
      });
    }

    return json(500, {
      error: "Terjadi kesalahan saat login admin."
    });
  }
}
