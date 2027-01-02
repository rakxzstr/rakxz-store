import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (!["GET", "POST"].includes(event.httpMethod)) return json(405, { error: "Metode tidak diizinkan." });
  try {
    if (!await isAdmin(event)) return json(401, { error: "Akses admin ditolak." });
    const supabase = db();

    if (event.httpMethod === "POST") {
      let b; try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Data tidak valid." }); }
      const code = String(b.code || "").trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,32}$/.test(code)) return json(400, { error: "Kode 4–32 karakter: huruf, angka, atau tanda hubung." });

      if (b.action === "disable") {
        const { error } = await supabase.from("redeem_codes").update({ active: false }).eq("code", code);
        if (error) throw error;
        return json(200, { ok: true });
      }

      const amount = Number(b.amount);
      const expires = new Date(b.expires_at);
      const max = b.max_claims === "" || b.max_claims == null ? null : Number(b.max_claims);
      if (!Number.isInteger(amount) || amount < 1 || amount > 10000000) return json(400, { error: "Saldo harus Rp1 sampai Rp10.000.000." });
      if (!(expires.getTime() > Date.now())) return json(400, { error: "Masa berlaku harus di masa depan." });
      if (max !== null && (!Number.isInteger(max) || max < 1 || max > 100000)) return json(400, { error: "Batas pengguna tidak valid." });

      const { error } = await supabase.from("redeem_codes")
        .insert({ code, amount, expires_at: expires.toISOString(), max_claims: max });
      if (error?.code === "23505") return json(409, { error: "Kode itu sudah pernah dibuat." });
      if (error) throw error;
      return json(200, { ok: true });
    }

    const { data, error } = await supabase.from("redeem_codes")
      .select("code, amount, expires_at, max_claims, active, redeem_claims(count)")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return json(200, { codes: (data || []).map(({ redeem_claims, ...c }) => ({ ...c, used: redeem_claims?.[0]?.count || 0 })) });
  } catch (error) {
    console.error("ADMIN REDEEM ERROR:", error);
    return json(500, { error: "Gagal memproses kode redeem." });
  }
}
