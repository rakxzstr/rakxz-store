import { db, isAdmin, json } from "./_shared.mjs";

// Lokasi dan alamat IP pengguna aplikasi, untuk keamanan akun. Disimpan 30 hari.
const KEEP_DAYS = 30;

const number = (value, limit) =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? value : null;

const header = (headers, name) => String(headers[name] || "").slice(0, 300);

export async function handler(event) {
  try {
    const headers = event.headers || {};

    if (event.httpMethod === "GET") {
      if (!(await isAdmin(event))) return json(401, { error: "Sesi admin tidak valid." });
      const { data, error } = await db()
        .from("user_locations")
        .select("id,email,ip,latitude,longitude,accuracy,city,region,country,user_agent,created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return json(200, { ok: true, rows: data || [] });
    }

    if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });

    const token = String(headers.authorization || "").match(/^Bearer\s+([A-Za-z0-9._-]+)$/i)?.[1];
    if (!token) return json(401, { error: "Login diperlukan." });
    const supabase = db();
    const { data: auth, error: authError } = await supabase.auth.getUser(token);
    if (authError || !auth?.user) return json(401, { error: "Sesi tidak valid." });

    let body = {};
    try { body = JSON.parse(event.body || "{}"); } catch {}
    const latitude = number(body.latitude, 90);
    const longitude = number(body.longitude, 180);
    const ip = (header(headers, "x-real-ip") || header(headers, "x-forwarded-for")).split(",")[0].trim();
    let city = header(headers, "x-vercel-ip-city");
    try { city = decodeURIComponent(city); } catch {}

    const { error } = await supabase.from("user_locations").insert({
      user_id: auth.user.id,
      email: auth.user.email || null,
      ip: ip || null,
      latitude: latitude !== null && longitude !== null ? latitude : null,
      longitude: latitude !== null && longitude !== null ? longitude : null,
      accuracy: number(body.accuracy, 1e7),
      city: city || null,
      region: header(headers, "x-vercel-ip-country-region") || null,
      country: header(headers, "x-vercel-ip-country") || null,
      user_agent: header(headers, "user-agent")
    });
    if (error) throw error;

    await supabase.from("user_locations").delete()
      .lt("created_at", new Date(Date.now() - KEEP_DAYS * 864e5).toISOString());

    return json(200, { ok: true });
  } catch (error) {
    console.error("user-location:", error.message || error);
    return json(500, { error: "Data lokasi belum bisa diproses." });
  }
}
