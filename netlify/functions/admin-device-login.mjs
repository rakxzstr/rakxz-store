import {
  randomBytes, createHash, createHmac, timingSafeEqual
} from "node:crypto";
import {
  db, createAdminToken, json, getClientIP, getIPLocation
} from "./_shared.mjs";

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60;
const BLOCK_SECONDS = 15 * 60;
const MAX_DEVICES = 3;

function createIPHash(ip, secret) {
  return createHmac("sha256", secret).update("rakxz-admin-login:").update(ip).digest("hex");
}

async function updateRateLimit(supabase, ipHash, success) {
  const { data, error } = await supabase.rpc("consume_admin_login_attempt", {
    p_key_hash: ipHash, p_success: success,
    p_max_attempts: MAX_ATTEMPTS, p_window_seconds: WINDOW_SECONDS,
    p_block_seconds: BLOCK_SECONDS
  });
  if (error) {
    console.error("Admin login rate limit error:", error);
    throw new Error("RATE_LIMIT_DATABASE_ERROR");
  }
  return data;
}

async function createApprovalRequest(supabase, {
  deviceId, deviceName, ip, location
}) {
  const requestId = randomBytes(16).toString("hex");
  const requestSecret = randomBytes(32).toString("hex");
  const requestSecretHash = createHash("sha256").update(requestSecret).digest("hex");
  const { error } = await supabase.from("admin_device_login_requests").insert({
    request_id: requestId,
    request_secret_hash: requestSecretHash,
    device_id: deviceId,
    device_name: deviceName || "Perangkat Admin",
    ip_address: ip,
    province: location.province,
    city: location.city,
    country: location.country,
    status: "pending"
  });
  if (error) throw error;
  return {
    pendingApproval: true,
    requestId,
    requestSecret,
    message: "Perangkat ini pernah dicabut aksesnya. Menunggu persetujuan admin untuk masuk kembali."
  };
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });

  try {
    const expected = process.env.ADMIN_PASSWORD;
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!expected) return json(500, { error: "Password admin belum dikonfigurasi." });
    if (!secret) return json(500, { error: "Konfigurasi sesi admin belum lengkap." });

    const ip = getClientIP(event);
    if (!ip) return json(503, { error: "Alamat koneksi tidak dapat diverifikasi. Silakan coba kembali." });

    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return json(400, { error: "Format data login tidak valid." }); }

    const password = body.password;
    const deviceId = body.deviceId;
    const deviceName = String(body.deviceName || "Perangkat Admin").trim().slice(0,100);
    const approvalRequestId = typeof body.approvalRequestId === "string" ? body.approvalRequestId : "";

    if (typeof password !== "string" || password.length < 1 || password.length > 512 ||
        typeof deviceId !== "string" || !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)) {
      return json(400, { error: "Data login tidak valid." });
    }

    const supabase = db();
    const ipHash = createIPHash(ip, secret);
    const rateLimit = await updateRateLimit(supabase, ipHash, false);
    if (!rateLimit?.allowed) {
      const retryAfter = Math.max(1, Number(rateLimit?.retry_after_seconds) || BLOCK_SECONDS);
      return { ...json(429, {
        error: "Terlalu banyak percobaan login. Silakan coba kembali setelah " + Math.ceil(retryAfter / 60) + " menit.",
        retryAfterSeconds: retryAfter
      }), headers: { "Content-Type":"application/json", "Cache-Control":"no-store", "Retry-After":String(retryAfter) } };
    }

    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(password);
    const passwordCorrect = expectedBuffer.length === suppliedBuffer.length &&
      timingSafeEqual(expectedBuffer, suppliedBuffer);
    if (!passwordCorrect) return json(401, { error: "Password admin salah.", attemptsLeft: rateLimit.attempts_left });

    await updateRateLimit(supabase, ipHash, true);
    const location = await getIPLocation(ip);

    let approved = false;
    if (approvalRequestId) {
      const { data: request, error: requestError } = await supabase
        .from("admin_device_login_requests")
        .select("request_id,device_id,status,requested_at")
        .eq("request_id", approvalRequestId)
        .eq("device_id", deviceId)
        .maybeSingle();
      if (requestError) throw requestError;
      if (!request || request.status !== "approved" ||
          Date.now() - new Date(request.requested_at).getTime() > 10 * 60 * 1000) {
        return json(403, { error: "Persetujuan perangkat tidak ditemukan atau sudah kedaluwarsa." });
      }
      approved = true;
    }

    // Hanya perangkat yang sebelumnya dicabut yang wajib meminta persetujuan.
    const [{ data: existingDevice, error: deviceLookupError },
      { data: revocationRecord, error: revocationError }] = await Promise.all([
      supabase.from("admin_devices").select("is_active").eq("device_id", deviceId).maybeSingle(),
      supabase.from("admin_device_revocations").select("device_id").eq("device_id", deviceId).maybeSingle()
    ]);
    if (deviceLookupError) throw deviceLookupError;
    if (revocationError) throw revocationError;

    // Perangkat yang pernah dicabut wajib disetujui, meskipun baris perangkatnya sudah dibersihkan.
    if (!approved && (revocationRecord || (existingDevice && existingDevice.is_active !== true))) {
      const pending = await createApprovalRequest(supabase, {
        deviceId, deviceName, ip, location
      });
      return json(202, pending);
    }

    // Perangkat baru tanpa riwayat pencabutan boleh masuk langsung selama slot tersedia.
    if (!approved && !existingDevice && !revocationRecord) {
      const { count, error: countError } = await supabase
        .from("admin_devices")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true);
      if (countError) throw countError;
      if ((count || 0) >= MAX_DEVICES) {
        return json(403, {
          error: "Maksimal 3 perangkat admin sudah aktif. Cabut akses salah satu perangkat terlebih dahulu."
        });
      }
    }

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    let registered;
    let registerError;
    if (approved) {
      ({ data: registered, error: registerError } = await supabase.rpc("register_admin_device_approved", {
        p_device_id: deviceId, p_device_name: deviceName || "Perangkat Admin", p_token_hash: tokenHash
      }));
    } else {
      ({ data: registered, error: registerError } = await supabase.rpc("register_admin_device_v2", {
        p_device_id: deviceId, p_device_name: deviceName || "Perangkat Admin", p_token_hash: tokenHash
      }));
    }
    if (registerError) {
      console.error("Register admin device error:", registerError);
      return json(500, { error: "Gagal mendaftarkan perangkat admin." });
    }

    if (registered !== true) {
      if (approvalRequestId) return json(403, {
        error: "Slot perangkat penuh atau persetujuan tidak dapat digunakan. Cabut akses perangkat lain terlebih dahulu."
      });
      return json(403, {
        error: "Perangkat tidak dapat didaftarkan. Periksa batas maksimal 3 perangkat aktif."
      });
    }

    if (approvalRequestId) {
      const { error: clearRevocationError } = await supabase
        .from("admin_device_revocations").delete().eq("device_id", deviceId);
      if (clearRevocationError) throw clearRevocationError;
      await supabase.from("admin_device_login_requests")
        .update({ status: "completed" }).eq("request_id", approvalRequestId);
    }

    const token = createAdminToken(deviceId, rawToken);
    return json(200, { success: true, token, deviceId, message: "Login admin berhasil." });
  } catch (error) {
    console.error("Admin device login error:", error);
    if (error.message === "RATE_LIMIT_DATABASE_ERROR") return json(503, {
      error: "Sistem keamanan login sedang bermasalah. Silakan coba kembali."
    });
    return json(500, { error: "Terjadi kesalahan saat login admin." });
  }
}
