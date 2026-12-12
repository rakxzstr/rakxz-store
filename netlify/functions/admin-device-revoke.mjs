
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const deviceId = body.deviceId;

    if (
      typeof deviceId !== "string" ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)
    ) {
      return json(400, {
        error: "ID perangkat tidak valid."
      });
    }

    const currentDeviceId =
      event.headers?.["x-admin-device-id"] ||
      event.headers?.["X-Admin-Device-Id"];

    if (deviceId === currentDeviceId) {
      return json(400, {
        error: "Perangkat yang sedang digunakan tidak dapat mencabut aksesnya sendiri."
      });
    }

    const supabase = db();

    const { data, error } = await supabase.rpc("revoke_admin_device", {
      p_device_id: deviceId
    });

    if (error) throw error;
    if (data !== true) {
      return json(404, {
        error: "Perangkat tidak ditemukan atau sudah tidak aktif."
      });
    }

    return json(200, {
      ok: true,
      message: "Akses perangkat berhasil dicabut."
    });

  } catch (error) {
    console.error("Admin device revoke error:", error);

    return json(500, {
      error: "Gagal mencabut akses perangkat."
    });
  }
}
