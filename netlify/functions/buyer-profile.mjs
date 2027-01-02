
import { db, json } from "./_shared.mjs";

async function getBuyer(event, supabase) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  const token = authorization.replace(/^Bearer\s+/i, "").trim();

  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) return null;

  return data.user;
}

// Angka ringkas untuk kartu di halaman Akun.
async function stats(supabase, id) {
  const count = (table, states) => supabase.from(table).select("*", { count: "exact", head: true })
    .eq("buyer_id", id).in("status", states).then(r => r.count || 0, () => 0);
  const [wallet, deposits, ...orders] = await Promise.all([
    supabase.from("buyer_wallets").select("balance").eq("user_id", id).maybeSingle(),
    supabase.from("wallet_deposits").select("amount").eq("user_id", id).eq("status", "paid"),
    count("orders", ["Berhasil", "Akun Berhasil Dibuat"]),
    count("otp_orders", ["success"]),
    count("ppob_orders", ["success"]),
    count("ditz_orders", ["success", "completed", "partial"])
  ]);
  return {
    balance: Number(wallet.data?.balance || 0),
    totalDeposit: (deposits.data || []).reduce((sum, d) => sum + Number(d.amount || 0), 0),
    successOrders: orders.reduce((a, b) => a + b, 0)
  };
}

export async function handler(event) {
  if (!["GET", "POST"].includes(event.httpMethod)) {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const supabase = db();
    const buyer = await getBuyer(event, supabase);

    if (!buyer) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    if (event.httpMethod === "GET") {
      const { data: profile, error } = await supabase
        .from("buyer_profiles")
        .select("user_id, username, phone_number, display_name, email")
        .eq("user_id", buyer.id)
        .maybeSingle();

      if (error) throw error;

      if (!profile) {
        return json(404, {
          error: "Profil buyer belum ditemukan."
        });
      }

      // Sinkronkan email dengan email aktif Supabase Auth.
      if (
        buyer.email &&
        profile.email !== buyer.email
      ) {
        const { data: updated, error: updateError } =
          await supabase
            .from("buyer_profiles")
            .update({
              email: buyer.email,
              updated_at: new Date().toISOString()
            })
            .eq("user_id", buyer.id)
            .select("user_id, username, phone_number, display_name, email")
            .single();

        if (updateError) throw updateError;

        return json(200, {
          ok: true,
          profile: updated,
          stats: await stats(supabase, buyer.id)
        });
      }

      return json(200, {
        ok: true,
        profile,
        stats: await stats(supabase, buyer.id)
      });
    }

    let body;

    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, {
        error: "Format data tidak valid."
      });
    }

    const displayName = String(
      body.display_name ?? ""
    ).trim();

    const phoneNumber = String(
      body.phone_number ?? ""
    ).trim();

    if (!displayName || displayName.length > 60) {
      return json(400, {
        error: "Nama tampilan wajib diisi dan maksimal 60 karakter."
      });
    }

    if (
      phoneNumber &&
      !/^[0-9+()\-\s]{8,20}$/.test(phoneNumber)
    ) {
      return json(400, {
        error: "Format nomor handphone tidak valid."
      });
    }

    const { data, error } = await supabase
      .from("buyer_profiles")
      .update({
        display_name: displayName,
        phone_number: phoneNumber || null,
        email: buyer.email || null,
        updated_at: new Date().toISOString()
      })
      .eq("user_id", buyer.id)
      .select("user_id, username, phone_number, display_name, email")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(404, {
        error: "Profil buyer belum ditemukan."
      });
    }

    return json(200, {
      ok: true,
      profile: data
    });

  } catch (error) {
    console.error("BUYER PROFILE ERROR:", error);

    return json(500, {
      error: "Gagal memproses profil buyer."
    });
  }
}
