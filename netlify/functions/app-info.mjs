import { db, json, isAdmin } from "./_shared.mjs";

/* Versi dan deskripsi aplikasi disimpan sebagai satu file JSON di Supabase Storage.
   Bucket dibuat otomatis saat pertama kali disimpan, jadi tidak perlu SQL. */
const BUCKET = "app-settings";
const FILE = "app-info.json";

async function read(storage) {
  const { data, error } = await storage.from(BUCKET).download(FILE);
  if (error) {
    const text = `${error.message || ""} ${error.originalError?.status || error.status || ""}`;
    if (/not.?found|404|400/i.test(text)) return null;
    throw error;
  }
  return JSON.parse(await data.text());
}

async function write(storage, info) {
  const save = () => storage.from(BUCKET).upload(FILE, JSON.stringify(info), {
    contentType: "application/json", upsert: true, cacheControl: "0"
  });
  let { error } = await save();
  if (error && /bucket.*not.?found/i.test(error.message || "")) {
    const created = await storage.createBucket(BUCKET, { public: false });
    if (created.error) throw created.error;
    ({ error } = await save());
  }
  if (error) throw error;
}

export async function handler(event) {
  try {
    if (event.httpMethod === "GET") {
      return json(200, { ok: true, info: await read(db().storage) });
    }
    if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
    if (!(await isAdmin(event))) return json(401, { error: "Sesi admin tidak valid atau sudah berakhir." });

    let body;
    try { body = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Data tidak valid." }); }
    const version = String(body.version || "").trim();
    const features = (Array.isArray(body.features) ? body.features : [])
      .map(item => String(item).trim()).filter(Boolean);
    if (!/^\d{1,3}(\.\d{1,3}){1,2}$/.test(version)) {
      return json(400, { error: "Versi harus berupa angka, misalnya 3.2.0." });
    }
    if (!features.length || features.length > 12 || features.some(item => item.length > 200)) {
      return json(400, { error: "Isi 1 sampai 12 fitur, maksimal 200 huruf per baris." });
    }
    const info = { version, features, updatedAt: new Date().toISOString() };
    await write(db().storage, info);
    return json(200, { ok: true, info });
  } catch (error) {
    console.error("APP INFO ERROR:", error);
    return json(500, { error: "Gagal memproses setelan aplikasi." });
  }
}
