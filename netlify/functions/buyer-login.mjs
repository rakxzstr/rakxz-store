
import { db, json } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    let body;

    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, {
        error: "Format data tidak valid."
      });
    }

    const identity = String(body.identity || "")
      .trim()
      .toLowerCase();

    const password = String(body.password || "");

    if (
      !identity ||
      !password ||
      identity.length > 254 ||
      password.length > 1024
    ) {
      return json(400, {
        error: "Username/email dan password wajib diisi."
      });
    }

    let email = identity;

    // Jika bukan email, cari username secara tepat.
    if (!identity.includes("@")) {
      if (!/^[a-z0-9_]{3,24}$/.test(identity)) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      const supabase = db();

      const { data: profile, error } = await supabase
        .from("buyer_profiles")
        .select("user_id")
        .eq("username", identity)
        .maybeSingle();

      if (error) {
        console.error("USERNAME LOOKUP ERROR:", error);
        throw error;
      }

      if (!profile?.user_id) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      const { data: authResult, error: authError } =
        await supabase.auth.admin.getUserById(
          profile.user_id
        );

      if (
        authError ||
        !authResult?.user?.email
      ) {
        return json(401, {
          error: "Username atau password salah."
        });
      }

      email = authResult.user.email;
    }

    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({
          email,
          password
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.access_token) {
      return json(401, {
        error: "Username/email atau password salah."
      });
    }

    return json(200, {
      session: {
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
        token_type: result.token_type
      },
      user: {
        id: result.user.id,
        email: result.user.email
      }
    });

  } catch (error) {
    console.error("BUYER LOGIN ERROR:", error);

    return json(500, {
      error: "Terjadi kesalahan server saat login."
    });
  }
}
