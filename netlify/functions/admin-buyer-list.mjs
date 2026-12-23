
import { db, json, isAdmin } from "./_shared.mjs";

const MAX_RESULTS = 500;

function cleanSearch(value) {
  return String(value || "")
    .trim()
    .slice(0, 120)
    .replace(/[\\%_*(),]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      error: "Sesi admin tidak valid."
    });
  }

  try {
    const supabase = db();
    const search = cleanSearch(
      event.queryStringParameters?.q
    );

    let profiles = [];

    if (!search) {
      const { data, error } = await supabase
        .from("buyer_profiles")
        .select(
          "user_id, username, display_name, email, phone_number, last_login_ip, last_login_city, last_login_region, last_login_postal_code, last_login_country, last_login_at"
        )
        .order("username", {
          ascending: true
        })
        .limit(MAX_RESULTS);

      if (error) throw error;

      profiles = data || [];

    } else {
      const pattern = `%${search}%`;

      // Query dipisahkan agar input tidak disisipkan
      // ke dalam ekspresi filter .or().
      const columns = [
        "username",
        "display_name",
        "email",
        "phone_number"
      ];

      const results = await Promise.all(
        columns.map(column =>
          supabase
            .from("buyer_profiles")
            .select(
              "user_id, username, display_name, email, phone_number, last_login_ip, last_login_city, last_login_region, last_login_postal_code, last_login_country, last_login_at"
            )
            .ilike(column, pattern)
            .limit(MAX_RESULTS)
        )
      );

      for (const result of results) {
        if (result.error) throw result.error;
      }

      const uniqueProfiles = new Map();

      for (const result of results) {
        for (const profile of result.data || []) {
          uniqueProfiles.set(
            profile.user_id,
            profile
          );
        }
      }

      profiles = [...uniqueProfiles.values()]
        .sort((a, b) =>
          String(a.username || "").localeCompare(
            String(b.username || ""),
            "id"
          )
        )
        .slice(0, MAX_RESULTS);
    }

    const ids = profiles
      .map(profile => profile.user_id)
      .filter(Boolean);

    let wallets = [];

    let walletWarning = "";

    if (ids.length) {
      const { data, error } = await supabase
        .from("buyer_wallets")
        .select("user_id, balance")
        .in("user_id", ids);

      if (error) {
        // Jangan gagalkan daftar akun hanya karena tabel saldo bermasalah.
        // Profil buyer tetap dapat ditampilkan; saldo sementara bernilai 0.
        console.error("ADMIN BUYER WALLET READ ERROR:", error);
        walletWarning = "Data akun berhasil dimuat, tetapi saldo belum dapat dibaca.";
      } else {
        wallets = data || [];
      }
    }

    const balances = new Map(
      wallets.map(wallet => [
        wallet.user_id,
        Number(wallet.balance || 0)
      ])
    );

    return json(200, {
      ok: true,
      buyers: profiles.map(profile => ({
        ...profile,
        balance: balances.get(profile.user_id) || 0
      })),
      walletWarning
    });

  } catch (error) {
    console.error("ADMIN BUYER LIST ERROR:", error);

    return json(500, {
      error: "Gagal mengambil daftar akun buyer."
    });
  }
}
