import { db, json } from "./_shared.mjs";

const TABLE = "buyer_nokos_records";

async function getBuyer(event, supabase) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  const token = authorization.replace(/^Bearer\\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data?.user ? null : data.user;
}

function validPhone(value) {
  return /^[0-9+() .-]{5,30}$/.test(value);
}

export async function handler(event) {
  if (!["GET", "POST", "PATCH", "DELETE"].includes(event.httpMethod)) {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const supabase = db();
    const buyer = await getBuyer(event, supabase);
    if (!buyer) return json(401, { error: "Sesi buyer tidak valid. Silakan login kembali." });

    if (event.httpMethod === "GET") {
      const { data, error } = await supabase.from(TABLE)
        .select("id, name, phone, status, created_at, updated_at")
        .eq("user_id", buyer.id)
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return json(200, { ok: true, records: data || [] });
    }

    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return json(400, { error: "Format data tidak valid." }); }

    if (event.httpMethod === "POST") {
      const name = String(body.name || "").trim().slice(0, 80);
      const phone = String(body.phone || "").trim().slice(0, 30);
      const status = String(body.status || "Tersedia");
      if (!name) return json(400, { error: "Nama wajib diisi." });
      if (!validPhone(phone)) return json(400, { error: "Nomor tidak valid." });
      if (!["Tersedia", "Terjual"].includes(status)) return json(400, { error: "Status tidak valid." });
      const { data, error } = await supabase.from(TABLE)
        .insert({ user_id: buyer.id, name, phone, status })
        .select("id, name, phone, status, created_at, updated_at").single();
      if (error) throw error;
      return json(201, { ok: true, record: data });
    }

    const id = String(body.id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return json(400, { error: "ID catatan tidak valid." });
    }

    if (event.httpMethod === "PATCH") {
      const update = {};
      if (body.name !== undefined) {
        update.name = String(body.name || "").trim().slice(0, 80);
        if (!update.name) return json(400, { error: "Nama wajib diisi." });
      }
      if (body.phone !== undefined) {
        update.phone = String(body.phone || "").trim().slice(0, 30);
        if (!validPhone(update.phone)) return json(400, { error: "Nomor tidak valid." });
      }
      if (body.status !== undefined) {
        update.status = String(body.status);
        if (!["Tersedia", "Terjual"].includes(update.status)) return json(400, { error: "Status tidak valid." });
      }
      if (!Object.keys(update).length) return json(400, { error: "Tidak ada perubahan." });
      update.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from(TABLE).update(update)
        .eq("id", id).eq("user_id", buyer.id)
        .select("id, name, phone, status, created_at, updated_at").maybeSingle();
      if (error) throw error;
      if (!data) return json(404, { error: "Catatan tidak ditemukan." });
      return json(200, { ok: true, record: data });
    }

    const { data, error } = await supabase.from(TABLE).delete()
      .eq("id", id).eq("user_id", buyer.id).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return json(404, { error: "Catatan tidak ditemukan." });
    return json(200, { ok: true });
  } catch (error) {
    console.error("BUYER NOKOS RECORDS ERROR:", error);
    return json(500, { error: "Gagal memproses catatan. Pastikan tabel buyer_nokos_records sudah dibuat di Supabase." });
  }
}
