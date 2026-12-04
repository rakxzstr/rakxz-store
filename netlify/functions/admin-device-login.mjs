
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { db, createAdminToken, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const expected = process.env.ADMIN_PASSWORD;

    if (!expected) {
      return json(500, {
        error: "Password admin belum dikonfigurasi."
      });
    }

    if (!process.env.ADMIN_SESSION_SECRET) {
      return json(500, {
        error: "Konfigurasi sesi admin belum lengkap."
      });
    }

    const body = JSON.parse(event.body || "{}");

    const password = body.password;
    const deviceId = body.deviceId;
    const deviceName = String(
      body.deviceName || "Perangkat Admin"
    ).trim().slice(0, 100);

    if (
      typeof password !== "string" ||
      typeof deviceId !== "string" ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)
    ) {
      return json(400, {
        error: "Data login tidak valid."
      });
    }

    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(password);

    if (
      expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) {
      return json(401, {
        error: "Password admin salah."
      });
    }

    const rawToken = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const supabase = db();

    const { data: registered, error } = await supabase.rpc(
      "register_admin_device",
      {
        p_device_id: deviceId,
        p_device_name: deviceName || "Perangkat Admin",
        p_token_hash: tokenHash
      }
    );

    if (error) {
      console.error("Register admin device error:", error);

      return json(500, {
        error: "Gagal mendaftarkan perangkat admin."
      });
    }

    if (registered !== true) {
      return json(403, {
        error: "Batas 3 perangkat admin sudah tercapai atau perangkat ini telah dicabut aksesnya."
      });
    }

    const token = createAdminToken(deviceId, rawToken);

    return json(200, {
      success: true,
      token,
      deviceId,
      message: "Login admin berhasil."
    });

  } catch (error) {
    console.error("Admin device login error:", error);

    return json(500, {
      error: "Terjadi kesalahan saat login admin."
    });
  }
}
