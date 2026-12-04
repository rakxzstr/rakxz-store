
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

      return json(200, {
        ok: true,
        profile
      });
    }

    const body = JSON.parse(event.body || "{}");

    const displayName = String(
      body.display_name || ""
    ).trim();

    const phoneNumber = String(
      body.phone_number || ""
    ).trim();

    if (!displayName || displayName.length > 60) {
      return json(400, {
        error: "Nama tampilan wajib diisi dan maksimal 60 karakter."
      });
    }

    if (phoneNumber.length > 20) {
      return json(400, {
        error: "Nomor handphone maksimal 20 karakter."
      });
    }

    const { data: profile, error: findError } = await supabase
      .from("buyer_profiles")
      .select("user_id")
      .eq("user_id", buyer.id)
      .maybeSingle();

    if (findError) throw findError;

    if (!profile) {
      return json(404, {
        error: "Profil buyer belum ditemukan."
      });
    }

    const { data, error } = await supabase
      .from("buyer_profiles")
      .update({
        display_name: displayName,
        phone_number: phoneNumber,
        updated_at: new Date().toISOString()
      })
      .eq("user_id", buyer.id)
      .select("user_id, username, phone_number, display_name, email")
      .single();

    if (error) throw error;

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
