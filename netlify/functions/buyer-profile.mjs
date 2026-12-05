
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
          profile: updated
        });
      }

      return json(200, {
        ok: true,
        profile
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
