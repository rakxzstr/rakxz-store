
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  if (!(await isAdmin(event))) {
    return json(401, { error: "Sesi admin tidak valid." });
  }

  let body;

  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Format data tidak valid." });
  }

  const userId = String(body.userId || "").trim();
  const direction = String(body.direction || "");
  const amount = Number(body.amount);
  const note = String(body.note || "").trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)
  ) {
    return json(400, { error: "Akun buyer tidak valid." });
  }

  if (!["add", "subtract"].includes(direction)) {
    return json(400, { error: "Jenis perubahan saldo tidak valid." });
  }

  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 100000000
  ) {
    return json(400, {
      error: "Nominal harus Rp1 sampai Rp100.000.000."
    });
  }

  if (note.length > 250) {
    return json(400, {
      error: "Catatan maksimal 250 karakter."
    });
  }

  try {
    const supabase = db();

    const { data: profile, error: profileError } = await supabase
      .from("buyer_profiles")
      .select("user_id, username")
      .eq("user_id", userId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return json(404, { error: "Akun buyer tidak ditemukan." });
    }

    const { data, error } = await supabase.rpc(
      "admin_adjust_buyer_wallet",
      {
        p_user_id: userId,
        p_direction: direction,
        p_amount: amount,
        p_note: note || null
      }
    );

    if (error) throw error;

    if (!data?.ok) {
      return json(400, {
        error: data?.message || "Perubahan saldo gagal."
      });
    }

    return json(200, {
      ok: true,
      username: profile.username,
      previousBalance: Number(data.previous_balance || 0),
      balance: Number(data.balance || 0),
      amount,
      direction,
      message: direction === "add"
        ? "Saldo buyer berhasil ditambahkan."
        : "Saldo buyer berhasil dikurangi."
    });

  } catch (error) {
    console.error("ADMIN WALLET ADJUST ERROR:", error);

    return json(500, {
      error: "Gagal mengubah saldo buyer. Periksa konfigurasi database."
    });
  }
}
