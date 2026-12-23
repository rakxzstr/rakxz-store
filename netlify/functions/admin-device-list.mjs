
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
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
    const supabase = db();

    const { data, error } = await supabase
      .from("admin_devices")
      .select(`
        id,
        device_id,
        device_name,
        is_active,
        created_at,
        last_seen_at,
        ip_address,
        province,
        city,
        postal_code,
        country
      `)
      .order("created_at", {
        ascending: true
      });

    if (error) throw error;

    return json(200, {
      ok: true,
      devices: data || [],
      activeCount: (data || []).filter(
        device => device.is_active
      ).length,
      maxDevices: 4
    });

  } catch (error) {
    console.error("Admin device list error:", error);

    return json(500, {
      error: "Gagal mengambil daftar perangkat admin."
    });
  }
}

