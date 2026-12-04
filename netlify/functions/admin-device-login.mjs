
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { db, createAdminToken, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const expected = process.env.ADMIN_PASSWORD;

    if (!expected) {
      return json(500, { error: "Password admin belum dikonfigurasi." });
    }

    const body = JSON.parse(event.body || "{}");
    const password = body.password;
    const deviceId = body.deviceId;
    const deviceName = String(body.deviceName || "Perangkat Admin").slice(0, 100);

    if (
      typeof password !== "string" ||
      typeof deviceId !== "string" ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)
    ) {
      return json(400, { error: "Data login tidak valid." });
    }

    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(password);

    if (
      expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) {
      return json(401, { error: "Password admin salah." });
    }

    const supabase = db();

    const { data: existing, error: findError } = await supabase
      .from("admin_devices")
      .select("id, device_id, is_active")
      .eq("device_id", deviceId)
      .maybeSingle();

    if (findError) throw findError;

    if (existing && !existing.is_active) {
      return json(403, {
        error: "Perangkat ini telah dicabut aksesnya. Hubungi admin utama."
      });
    }

    if (!existing) {
      const { count, error: countError } = await supabase
        .from("admin_devices")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true);

      if (countError) throw countError;

      if ((count || 0) >= 3) {
        return json(403, {
          error: "Batas 3 perangkat admin sudah tercapai."
        });
      }
    }

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    const { error: saveError } = await supabase
      .from("admin_devices")
      .upsert({
        device_id: deviceId,
        device_name: deviceName,
        token_hash: tokenHash,
        is_active: true,
        last_seen_at: new Date().toISOString()
      }, { onConflict: "device_id" });

    if (saveError) throw saveError;

    const token = createAdminToken(deviceId, rawToken);

    return json(200, {
      success: true,
      token,
      deviceId,
      message: "Login admin berhasil."
    });

  } catch (error) {
    console.error("Admin device login error:", error);
    return json(500, { error: "Terjadi kesalahan saat login admin." });
  }
}
