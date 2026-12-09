
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    // Verifikasi sesi buyer.
    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const user = authData.user;
    const userId = user.id;

    // Setiap dashboard dibuka, perbarui waktu aktivitas buyer.
    const { error: activityError } = await supabase
      .from("buyer_profiles")
      .update({ last_active_at: new Date().toISOString() })
      .eq("user_id", userId);

    if (activityError) {
      console.error("Gagal memperbarui aktivitas buyer:", activityError);
    }

    // Ambil profil, saldo, jumlah order, dan status toko.
    const [
      profileResult,
      walletResult,
      orderResult,
      storeResult
    ] = await Promise.all([
      supabase
        .from("buyer_profiles")
        .select("username, email, phone_number, display_name")
        .eq("user_id", userId)
        .maybeSingle(),

      supabase
        .from("buyer_wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle(),

      supabase
        .from("orders")
        .select("order_id", {
          count: "exact",
          head: true
        })
        .eq("buyer_id", userId),

      supabase
        .from("store_settings")
        .select("is_open")
        .eq("id", 1)
        .maybeSingle()
    ]);

    if (profileResult.error) throw profileResult.error;
    if (walletResult.error) throw walletResult.error;
    if (orderResult.error) throw orderResult.error;
    if (storeResult.error) throw storeResult.error;

    return json(200, {
      ok: true,

      user: {
        id: userId,
        email: user.email || "",
        username: profileResult.data?.username || "",
        phone_number: profileResult.data?.phone_number || "",
        display_name: profileResult.data?.display_name || ""
      },

      balance: Number(walletResult.data?.balance || 0),

      orderCount: orderResult.count || 0,

      store: {
        isOpen: storeResult.data?.is_open ?? false
      }
    });

  } catch (error) {
    console.error("BUYER DASHBOARD ERROR:", error);

    return json(500, {
      error: "Gagal mengambil data dashboard buyer."
    });
  }
}
