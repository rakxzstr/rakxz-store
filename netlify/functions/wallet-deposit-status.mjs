
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    if (!authorization.startsWith("Bearer ")) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const token = authorization.slice(7);

    const depositId =
      event.queryStringParameters?.depositId || "";

    if (!depositId || depositId.length > 100) {
      return json(400, {
        error: "ID deposit tidak valid."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData.user) {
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

    return json(200, {
      ok: true,
      depositId: deposit.deposit_id,
      amount: deposit.amount,
      total: deposit.payment_total,
      status: deposit.status,
      paidAt: deposit.paid_at,
      createdAt: deposit.created_at
    });

  } catch (error) {
    console.error("Wallet deposit status:", error);

    return json(500, {
      error: "Gagal memeriksa status deposit."
    });
  }
}
