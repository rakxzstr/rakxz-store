import { db, json } from "./_shared.mjs";

// Alamat IP dibaca dari permintaan itu sendiri (diisi Vercel), bukan dari kiriman aplikasi.
function clientIP(headers) {
  const raw = headers["x-vercel-forwarded-for"] || headers["x-real-ip"] || headers["x-forwarded-for"] || "";
  const ip = String(raw).split(",")[0].trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}

const header = (headers, name) => {
  const value = String(headers[name] || "");
  try { return decodeURIComponent(value).slice(0, 80) || null; } catch { return value.slice(0, 80) || null; }
};

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });
  try {
    const headers = event.headers || {};
    const token = String(headers.authorization || headers.Authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json(401, { error: "Sesi login tidak valid." });
    const supabase = db();
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) return json(401, { error: "Sesi login tidak valid." });
    const user = userData.user;
    const ip = clientIP(headers);
    if (!ip) return json(200, { ok: true, recorded: false });
    let body = {};
    try { body = JSON.parse(event.body || "{}"); } catch {}
    const device = String(body.deviceName || "").trim().slice(0, 100) || "Perangkat tidak diketahui";

    // Satu catatan per IP dan perangkat setiap 12 jam, supaya tabel tidak penuh.
    const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
    const { data: recent, error: recentError } = await supabase.from("buyer_login_activity").select("id")
      .eq("buyer_user_id", user.id).eq("ip_address", ip).eq("device_name", device).gte("logged_in_at", since).limit(1);
    if (recentError) throw recentError;
    if (recent?.length) return json(200, { ok: true, recorded: false });

    const { data: profile } = await supabase.from("buyer_profiles").select("username")
      .eq("user_id", user.id).maybeSingle();
    const { error } = await supabase.from("buyer_login_activity").insert({
      buyer_user_id: user.id,
      email: user.email || null,
      username: profile?.username || null,
      device_name: device,
      ip_address: ip,
      city: header(headers, "x-vercel-ip-city"),
      province: header(headers, "x-vercel-ip-country-region"),
      country: header(headers, "x-vercel-ip-country")
    });
    if (error) throw error;
    return json(200, { ok: true, recorded: true });
  } catch (error) {
    console.error("Buyer login activity record error:", error);
    return json(500, { error: "Gagal mencatat aktivitas login." });
  }
}
