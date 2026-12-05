
import { db, json } from "./_shared.mjs";

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const token = getBearerToken(event);
    const depositId =
      event.queryStringParameters?.depositId || "";

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    if (!depositId || depositId.length > 100) {
      return json(400, {
        error: "ID deposit tidak valid."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const { data: deposit, error: depositError } =
      await supabase
        .from("wallet_deposits")
        .select(`
          deposit_id,
          amount,
          payment_total,
          payment_invoice_id,
          status,
          paid_at,
          created_at
        `)
        .eq("deposit_id", depositId)
        .eq("user_id", authData.user.id)
        .maybeSingle();

    if (depositError) throw depositError;

    if (!deposit) {
      return json(404, {
        error: "Deposit tidak ditemukan."
      });
    }

    let currentStatus = deposit.status;
    let paidAt = deposit.paid_at;

    // Pemeriksaan cadangan langsung ke Dipayuk.
    if (
      currentStatus === "pending" &&
      deposit.payment_invoice_id
    ) {
      const apiKey = process.env.DIPAYKU_API_KEY;

      if (apiKey) {
        try {
          const params = new URLSearchParams({
            apikey: apiKey,
            id: String(deposit.payment_invoice_id)
          });

          const response = await fetch(
            "https://www.dipayuk.com/api/status?" + params,
            {
              method: "GET",
              signal: AbortSignal.timeout(12000)
            }
          );

          const invoice = await response.json();

          const validInvoice =
            response.ok &&
            String(invoice.id) ===
              String(deposit.payment_invoice_id) &&
            String(invoice.ref) ===
              String(deposit.deposit_id) &&
            Number(invoice.amount) ===
              Number(deposit.amount) &&
            Number(invoice.total) ===
              Number(deposit.payment_total);

          if (validInvoice && invoice.status === "paid") {
            const { data: applied, error: applyError } =
              await supabase.rpc("apply_wallet_deposit", {
                p_deposit_id: deposit.deposit_id,
                p_invoice_id: deposit.payment_invoice_id,
                p_paid_at:
                  invoice.paid_at || new Date().toISOString()
              });

            if (applyError) throw applyError;

            if (!applied?.ok) {
              throw new Error(
                applied?.message ||
                "Deposit gagal dikreditkan."
              );
            }

            currentStatus = "paid";
            paidAt =
              invoice.paid_at || new Date().toISOString();

          } else if (
            validInvoice &&
            invoice.status === "expired"
          ) {
            const { error: updateError } =
              await supabase
                .from("wallet_deposits")
                .update({
                  status: "expired"
                })
                .eq("deposit_id", deposit.deposit_id)
                .eq("user_id", authData.user.id)
                .eq("status", "pending");

            if (updateError) throw updateError;

            currentStatus = "expired";
          }
        } catch (checkError) {
          // Jika Dipayuk sedang tidak bisa diakses,
          // status database tetap digunakan.
          console.error(
            "Fallback status Dipayuk:",
            checkError.message
          );
        }
      }
    }

    // Ambil ulang status database setelah pemeriksaan gateway.
    const { data: latest, error: latestError } =
      await supabase
        .from("wallet_deposits")
        .select("status, paid_at")
        .eq("deposit_id", deposit.deposit_id)
        .eq("user_id", authData.user.id)
        .single();

    if (latestError) throw latestError;

    currentStatus = latest.status;
    paidAt = latest.paid_at;

    return json(200, {
      ok: true,
      depositId: deposit.deposit_id,
      amount: deposit.amount,
      total: deposit.payment_total,
      status: currentStatus,
      paidAt,
      createdAt: deposit.created_at
    });

  } catch (error) {
    console.error("Wallet deposit status:", error);

    return json(500, {
      error: "Gagal memeriksa status deposit."
    });
  }
}
