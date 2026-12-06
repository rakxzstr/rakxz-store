
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  if (!(await isAdmin(event))) {
    return json(401, { error: "Sesi admin tidak valid." });
  }

  try {
    const supabase = db();
    const q = String(event.queryStringParameters?.q || "")
      .trim()
      .slice(0, 120);

    let query = supabase
      .from("buyer_profiles")
      .select("user_id, username, display_name, email, phone_number")
      .order("username", { ascending: true })
      .limit(500);

    if (q) {
      const safe = q.replace(/[,%()]/g, " ").trim();

      if (safe) {
        query = query.or(
          `username.ilike.%${safe}%,display_name.ilike.%${safe}%,email.ilike.%${safe}%,phone_number.ilike.%${safe}%`
        );
      }
    }

    const { data: profiles, error } = await query;
    if (error) throw error;

    const ids = (profiles || [])
      .map(row => row.user_id)
      .filter(Boolean);

    let wallets = [];

    if (ids.length) {
      const result = await supabase
        .from("buyer_wallets")
        .select("user_id, balance")
        .in("user_id", ids);

      if (result.error) throw result.error;
      wallets = result.data || [];
    }

    const balances = new Map(
      wallets.map(wallet => [
        wallet.user_id,
        Number(wallet.balance || 0)
      ])
    );

    return json(200, {
      ok: true,
      buyers: (profiles || []).map(profile => ({
        ...profile,
        balance: balances.get(profile.user_id) || 0
      }))
    });

  } catch (error) {
    console.error("ADMIN BUYER LIST ERROR:", error);
    return json(500, {
      error: "Gagal mengambil daftar akun buyer."
    });
  }
}
