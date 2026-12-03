
import { db, json } from "./_shared.mjs";

const SUPABASE_URL = "https://ngkfuwkycldpylgdpdis.supabase.co";
const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const identity = String(body.identity || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!identity || !password) {
      return json(400, {
        error: "Username/email dan password wajib diisi."
      });
    }

    let email = identity;

    // Jika input bukan email, cari email berdasarkan username.
    if (!identity.includes("@")) {
      const { data: profile, error } = await db()
        .from("buyer_profiles")
        .select("email")
        .eq("username", identity)
        .maybeSingle();

      if (error) throw error;

      if (!profile || !profile.email) {
        return json(404, {
          error: "Tidak dapat menemukan akun."
        });
      }

      email = profile.email;
    }

    // Verifikasi password melalui Supabase Auth.
    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({ email, password })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return json(401, {
        error: "Email/username atau password salah."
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
    console.error("Buyer login error:", error.message);

    return json(500, {
      error: "Terjadi kesalahan server saat login."
    });
  }
}
