
import { db, json, isAdmin } from "./_shared.mjs";
import { isIP } from "node:net";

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

    // Segarkan lokasi IP perangkat yang tersimpan; hasil geolokasi IP tetap perkiraan.
    const devices = await Promise.all((data || []).map(async device => {
      const ip = String(device.ip_address || "").trim();
      if (!ip || !isIP(ip)) return device;
      let location = {};
      try {
        const response = await fetch("https://ipapi.co/" + encodeURIComponent(ip) + "/json/", {
          headers: { "User-Agent": "RAKXZ-STORE/1.0" },
          signal: AbortSignal.timeout(4000)
        });
        if (response.ok) {
          const geo = await response.json();
          if (!geo.error && (geo.city || geo.region || geo.country_name || geo.country_code)) {
            location = { city: geo.city || null, province: geo.region || null, postal_code: geo.postal || null, country: geo.country_name || geo.country_code || null };
          }
        }
      } catch {}
      if (!location.city && !location.province && !location.country) {
        try {
          const response = await fetch("https://ipwho.is/" + encodeURIComponent(ip), {
            headers: { "User-Agent": "RAKXZ-STORE/1.0" },
            signal: AbortSignal.timeout(4000)
          });
          if (response.ok) {
            const geo = await response.json();
            if (geo.success !== false) location = { city: geo.city || null, province: geo.region || null, postal_code: geo.postal || null, country: geo.country || null };
          }
        } catch {}
      }
      const refreshed = Object.fromEntries(Object.entries(location).filter(([, value]) => value));
      if (Object.keys(refreshed).length) {
        const { error: updateError } = await supabase.from("admin_devices").update(refreshed).eq("device_id", device.device_id);
        if (!updateError) return { ...device, ...refreshed };
      }
      return device;
    }));

    return json(200, {
      ok: true,
      devices,
      activeCount: devices.filter(device => device.is_active).length,
      maxDevices: 4
    });

  } catch (error) {
    console.error("Admin device list error:", error);

    return json(500, {
      error: "Gagal mengambil daftar perangkat admin."
    });
  }
}

