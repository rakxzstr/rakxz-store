import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
  if (!isAdmin(event)) return json(401, { error: "Akses admin ditolak." });
  try {
    const body = JSON.parse(event.body || "{}");
    if (typeof body.codes !== "string") return json(400, { error: "Masukkan daftar kode kupon." });
    const codes = [...new Set(body.codes.split(/\r?\n/).map(x => x.trim()).filter(Boolean))];
    if (!codes.length) return json(400, { error: "Masukkan minimal satu kode kupon." });
    if (codes.length > 1000) return json(400, { error: "Maksimal 1000 kode dalam satu kali penambahan." });
    if (codes.some(code => code.length > 200)) return json(400, { error: "Setiap kode maksimal 200 karakter." });

    const supabase = db();
    const rows = codes.map(coupon_code => ({ coupon_code, status: "available" }));
    const { data: inserted, error } = await supabase.from("nokos_coupons")
      .upsert(rows, { onConflict: "coupon_code", ignoreDuplicates: true }).select("id");
    if (error) throw error;

    // Jika ada order NOKOS yang sudah dibayar tetapi menunggu stok, kirim kupon setelah stok ditambahkan.
    const { data: waiting, error: waitingError } = await supabase.from("orders")
      .select("id, order_id").eq("product", "NOKOS").eq("payment_status", "paid")
      .is("nokos_code", null).neq("status", "Ditolak").order("created_at", { ascending: true }).limit(100);
    if (waitingError) throw waitingError;
    let delivered = 0;
    for (const order of waiting || []) {
      const { data: coupon, error: assignError } = await supabase.rpc("assign_nokos_coupon", { p_order_id: order.order_id });
      if (assignError) throw assignError;
      if (coupon) {
        const { error: updateError } = await supabase.from("orders").update({ nokos_code: coupon, status: "Berhasil" }).eq("id", order.id);
        if (updateError) throw updateError;
        delivered++;
      }
    }
    const { count, error: countError } = await supabase.from("nokos_coupons")
      .select("id", { count: "exact", head: true }).eq("status", "available");
    if (countError) throw countError;
    return json(200, { ok: true, added: inserted?.length || 0, delivered, nokosStock: count || 0 });
  } catch (error) {
    console.error("Update stok kupon:", error);
    return json(500, { error: "Gagal menambahkan kode kupon NOKOS." });
  }
}
