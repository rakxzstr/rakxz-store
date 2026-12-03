
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return json(401, { error: "Silakan login terlebih dahulu." });
    }

    const supabase = db();

    // Verifikasi identitas buyer menggunakan token Supabase Auth.
    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData.user) {
      return json(401, { error: "Sesi login tidak valid." });
    }

    const userId = authData.user.id;

    const [profileResult, walletResult] = await Promise.all([
      supabase
        .from("buyer_profiles")
        .select("username, email, phone_number, display_name")
        .eq("user_id", userId)
        .maybeSingle(),

      supabase
        .from("buyer_wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle()
    ]);

    if (profileResult.error) throw profileResult.error;
    if (walletResult.error) throw walletResult.error;

    return json(200, {
      user: {
        id: userId,
        email: authData.user.email,
        username: profileResult.data?.username || "",
        phone_number: profileResult.data?.phone_number || "",
        display_name: profileResult.data?.display_name || ""
      },
      balance: walletResult.data?.balance ?? 0
    });

  } catch (error) {
    console.error("Buyer dashboard error:", error.message);

    return json(500, {
      error: "Gagal mengambil data akun buyer."
    });
  }
}
