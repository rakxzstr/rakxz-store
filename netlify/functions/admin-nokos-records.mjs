import { db, json, isAdmin } from "./_shared.mjs";

const TABLE = "nokos_records";

export async function handler(event) {
  if (!(await isAdmin(event))) {
    return json(401, { ok: false, error: "Sesi admin tidak valid. Silakan login melalui halaman admin." });
  }

  const supabase = db();

  try {
    if (event.httpMethod === "GET") {
      const { data, error } = await supabase
        .from(TABLE)
        .select("id, name, phone, status, created_at, updated_at")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return json(200, { ok: true, records: data || [] });
    }

    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return json(400, { ok: false, error: "Format data tidak valid." }); }

    if (event.httpMethod === "POST") {
      const name = String(body.name || "").trim().slice(0, 80);
      const phone = String(body.phone || "").trim().slice(0, 30);
      const status = String(body.status || "Tersedia");
      if (!name) return json(400, { ok: false, error: "Nama wajib diisi." });
      if (!/^[0-9+() .-]{5,30}$/.test(phone)) return json(400, { ok: false, error: "Nomor tidak valid. Gunakan angka dan tanda +, -, atau spasi." });
      if (!["Tersedia", "Terjual"].includes(status)) return json(400, { ok: false, error: "Status tidak valid." });

      const { data, error } = await supabase
        .from(TABLE)
        .insert({ name, phone, status })
        .select("id, name, phone, status, created_at, updated_at")
        .single();
      if (error) throw error;
      return json(201, { ok: true, record: data, message: "Catatan NOKOS berhasil ditambahkan." });
    }

    const id = String(body.id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return json(400, { ok: false, error: "ID catatan tidak valid." });
    }

    if (event.httpMethod === "PATCH") {
      const update = {};
      if (body.name !== undefined) {
        update.name = String(body.name || "").trim().slice(0, 80);
        if (!update.name) return json(400, { ok: false, error: "Nama wajib diisi." });
      }
      if (body.phone !== undefined) {
        update.phone = String(body.phone || "").trim().slice(0, 30);
        if (!/^[0-9+() .-]{5,30}$/.test(update.phone)) return json(400, { ok: false, error: "Nomor tidak valid." });
      }
      if (body.status !== undefined) {
        update.status = String(body.status);
        if (!["Tersedia", "Terjual"].includes(update.status)) return json(400, { ok: false, error: "Status tidak valid." });
      }
      if (!Object.keys(update).length) return json(400, { ok: false, error: "Tidak ada perubahan." });
      update.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from(TABLE).update(update).eq("id", id)
        .select("id, name, phone, status, created_at, updated_at").maybeSingle();
      if (error) throw error;
      if (!data) return json(404, { ok: false, error: "Catatan tidak ditemukan." });
      return json(200, { ok: true, record: data, message: "Catatan berhasil diperbarui." });
    }

    if (event.httpMethod === "DELETE") {
      const { data, error } = await supabase.from(TABLE).delete().eq("id", id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return json(404, { ok: false, error: "Catatan tidak ditemukan." });
      return json(200, { ok: true, message: "Catatan berhasil dihapus." });
    }

    return json(405, { ok: false, error: "Metode tidak diizinkan." });
  } catch (error) {
    console.error("ADMIN NOKOS RECORDS ERROR:", error);
    return json(500, { ok: false, error: "Gagal memproses catatan. Pastikan tabel nokos_records sudah dibuat di Supabase." });
  }
}
