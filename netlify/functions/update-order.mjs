import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
  if (!isAdmin(event)) return json(401, { error: "Akses admin ditolak." });
  try {
    const { id, status, rejectionReason } = JSON.parse(event.body || "{}");
    if (!Number.isInteger(id) || id <= 0) return json(400, { error: "ID pesanan tidak valid." });
    const allowed = ["Menunggu Pembayaran", "Diproses", "Akun Sedang Dibuat", "Akun Berhasil Dibuat", "Berhasil", "Ditolak", "Menunggu Stok"];
    if (!allowed.includes(status)) return json(400, { error: "Status pesanan tidak valid." });
    const reason = typeof rejectionReason === "string" ? rejectionReason.trim() : "";
    if (status === "Ditolak" && !reason) return json(400, { error: "Alasan penolakan wajib diisi." });
    if (reason.length > 500) return json(400, { error: "Alasan maksimal 500 karakter." });

    const supabase = db();
    const { data: order, error: findError } = await supabase.from("orders")
      .select("id, product, payment_status, nokos_code").eq("id", id).maybeSingle();
    if (findError) throw findError;
    if (!order) return json(404, { error: "Pesanan tidak ditemukan." });
    if (status !== "Ditolak" && status !== "Menunggu Pembayaran" && order.payment_status !== "paid") {
      return json(409, { error: "Status pengerjaan hanya dapat diubah setelah pembayaran Dipayuk terverifikasi." });
    }
    if (order.product === "NOKOS" && status === "Berhasil" && !order.nokos_code) {
      return json(409, { error: "Kode kupon belum tersedia untuk pesanan ini." });
    }
    const { error } = await supabase.from("orders").update({
      status, rejection_reason: status === "Ditolak" ? reason : null
    }).eq("id", id);
    if (error) throw error;
    return json(200, { ok: true });
  } catch (error) {
    console.error("Update order:", error);
    return json(500, { error: "Gagal memperbarui pesanan." });
  }
}
