import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  return authorization.replace(/^Bearer\\s+/i, "").trim();
}

export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, { error: "Metode tidak diizinkan." });

  try {
    const token = getBearerToken(event);
    const depositId = event.queryStringParameters?.depositId || "";
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
    if (!depositId || depositId.length > 100) return json(400, { error: "ID deposit tidak valid." });

    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return json(401, { error: "Sesi login tidak valid." });

    const { data: deposit, error: depositError } = await supabase
      .from("wallet_deposits")
      .select("deposit_id,amount,payment_total,payment_invoice_id,expires_at,status,paid_at,created_at")
      .eq("deposit_id", depositId)
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (depositError) throw depositError;
    if (!deposit) return json(404, { error: "Deposit tidak ditemukan." });

    if (deposit.status === "pending" && deposit.payment_invoice_id && process.env.QIOSPAY_API_KEY) {
      try {
        const response = await fetch(
          "https://my.qiospay.com/v1/invoices/" + encodeURIComponent(deposit.payment_invoice_id),
          {
            headers: { "x-api-key": process.env.QIOSPAY_API_KEY },
            signal: AbortSignal.timeout(12000),
            cache: "no-store"
          }
        );

        const payload = await response.json();
        const invoice = payload?.data;
        const validInvoice =
          response.ok && invoice &&
          String(invoice.id) === String(deposit.payment_invoice_id) &&
          String(invoice.ref_id) === String(deposit.deposit_id) &&
          Number(invoice.amount) === Number(deposit.amount) &&
          Number(invoice.total_amount) === Number(deposit.payment_total);

        if (validInvoice && invoice.status === "paid") {
          const paidAt = invoice.paid_at || new Date().toISOString();
          const { data: applied, error: applyError } = await supabase.rpc("apply_wallet_deposit", {
            p_deposit_id: deposit.deposit_id,
            p_invoice_id: deposit.payment_invoice_id,
            p_paid_at: paidAt
          });
          if (applyError) throw applyError;
          if (!applied?.ok) throw new Error(applied?.message || "Deposit gagal dikreditkan.");
        } else if (validInvoice && ["expired", "cancelled"].includes(invoice.status)) {
          const { error } = await supabase.from("wallet_deposits")
            .update({ status: "expired" })
            .eq("deposit_id", deposit.deposit_id)
            .eq("user_id", authData.user.id)
            .eq("status", "pending");
          if (error) throw error;
        }
      } catch (error) {
        console.error("Fallback status QiosPay:", error.message);
      }
    }

    const { data: latest, error: latestError } = await supabase
      .from("wallet_deposits")
      .select("status,paid_at,expires_at")
      .eq("deposit_id", deposit.deposit_id)
      .eq("user_id", authData.user.id)
      .single();

    if (latestError) throw latestError;

    return json(200, {
      ok: true,
      depositId: deposit.deposit_id,
      amount: deposit.amount,
      total: deposit.payment_total,
      status: latest.status,
      paidAt: latest.paid_at,
      createdAt: deposit.created_at,
      expiresAt: latest.expires_at || deposit.expires_at || null
    });
  } catch (error) {
    console.error("Wallet deposit QiosPay status:", error);
    return json(500, { error: "Gagal memeriksa status deposit." });
  }
}
