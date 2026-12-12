import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  return authorization.replace(/^Bearer\\s+/i, "").trim();
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });

  try {
    const token = getBearerToken(event);
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });

    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return json(400, { error: "Format permintaan tidak valid." }); }

    const depositId = String(body.depositId || "").trim();
    if (!depositId || depositId.length > 100) return json(400, { error: "ID deposit tidak valid." });

    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return json(401, { error: "Sesi login tidak valid." });

    const { data: deposit, error: findError } = await supabase
      .from("wallet_deposits")
      .select("deposit_id,user_id,amount,payment_total,payment_invoice_id,status")
      .eq("deposit_id", depositId)
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (findError) throw findError;
    if (!deposit) return json(404, { error: "Deposit tidak ditemukan." });
    if (deposit.status === "paid") return json(200, { ok: true, status: "paid" });
    if (deposit.status !== "pending") return json(409, { error: "Deposit sudah tidak aktif." });

    const apiKey = process.env.DIPAYKU_API_KEY;
    if (!apiKey) return json(500, { error: "Konfigurasi Dipayuk belum lengkap." });
    if (!deposit.payment_invoice_id) return json(409, { error: "ID tagihan pembayaran tidak tersedia." });

    // Pastikan invoice belum dibayar sebelum mengizinkan pembatalan.
    const params = new URLSearchParams({
      apikey: apiKey,
      id: String(deposit.payment_invoice_id)
    });

    const gatewayResponse = await fetch("https://www.dipayuk.com/api/status?" + params, {
      method: "GET",
      signal: AbortSignal.timeout(12000),
      cache: "no-store"
    });

    const invoice = await gatewayResponse.json();
    const valid = gatewayResponse.ok &&
      String(invoice.id) === String(deposit.payment_invoice_id) &&
      String(invoice.ref) === String(deposit.deposit_id) &&
      Number(invoice.amount) === Number(deposit.amount) &&
      Number(invoice.total) === Number(deposit.payment_total);

    if (!valid) {
      return json(502, { error: "Status pembayaran belum dapat dipastikan. Coba lagi beberapa saat." });
    }

    if (invoice.status === "paid") {
      const { data: applied, error: applyError } = await supabase.rpc("apply_wallet_deposit", {
        p_deposit_id: deposit.deposit_id,
        p_invoice_id: deposit.payment_invoice_id,
        p_paid_at: invoice.paid_at || new Date().toISOString()
      });
      if (applyError) throw applyError;
      if (!applied?.ok) throw new Error(applied?.message || "Pembayaran terdeteksi, tetapi saldo gagal diperbarui.");
      return json(200, { ok: true, status: "paid" });
    }

    if (invoice.status === "expired") {
      await supabase.from("wallet_deposits")
        .update({ status: "expired" })
        .eq("deposit_id", deposit.deposit_id)
        .eq("user_id", authData.user.id)
        .eq("status", "pending");
      return json(200, { ok: true, status: "expired" });
    }

    if (invoice.status !== "pending") {
      return json(502, { error: "Status tagihan dari Dipayuk tidak dikenali. Deposit belum dibatalkan." });
    }

    const { data: updated, error: updateError } = await supabase
      .from("wallet_deposits")
      .update({ status: "cancelled" })
      .eq("deposit_id", deposit.deposit_id)
      .eq("user_id", authData.user.id)
      .eq("status", "pending")
      .select("deposit_id");

    if (updateError) throw updateError;
    if (!updated?.length) {
      const { data: latest } = await supabase.from("wallet_deposits")
        .select("status").eq("deposit_id", deposit.deposit_id).single();
      if (latest?.status === "paid") return json(200, { ok: true, status: "paid" });
      return json(409, { error: "Status deposit berubah. Muat ulang halaman." });
    }

    return json(200, { ok: true, status: "cancelled" });
  } catch (error) {
    console.error("Cancel wallet deposit:", error);
    return json(500, { error: "Gagal membatalkan deposit." });
  }
}
