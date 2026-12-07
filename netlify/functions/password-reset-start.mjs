import { db, json } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

const GENERIC_MESSAGE =
  "Jika akun ditemukan, kode verifikasi akan dikirim ke email terdaftar.";

async function resolveEmail(identity, supabase) {
  if (identity.includes("@")) {
    return identity;
  }

  if (!/^[a-z0-9_]{3,24}$/.test(identity)) {
    return null;
  }

  const { data: profile, error } = await supabase
    .from("buyer_profiles")
    .select("user_id")
    .eq("username", identity)
    .maybeSingle();

  if (error) {
    console.error("Password reset profile lookup failed.");
    throw error;
  }

  if (!profile?.user_id) {
    return null;
  }

  const { data, error: userError } =
    await supabase.auth.admin.getUserById(profile.user_id);

  if (userError || !data?.user?.email) {
    return null;
  }

  return data.user.email;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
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

  const identity = String(body.identity || "")
    .trim()
    .toLowerCase();

  if (!identity || identity.length > 254) {
    return json(400, {
      error: "Email atau username wajib diisi."
    });
  }

  try {
    if (!SUPABASE_KEY || !SUPABASE_URL) {
      throw new Error("Supabase configuration missing.");
    }

    const supabase = db();

    const email = await resolveEmail(identity, supabase);

    // Respons tetap sama meskipun akun tidak ditemukan.
    // Ini mencegah orang menggunakan fitur ini untuk menebak akun.
    if (!email) {
      return json(200, {
        success: true,
        message: GENERIC_MESSAGE
      });
    }

    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/recover`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY
        },
        body: JSON.stringify({
          email
        }),
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      // Jangan mengungkap apakah email terdaftar.
      console.error(
        "Supabase password recovery request failed:",
        response.status
      );
    }

    return json(200, {
      success: true,
      message: GENERIC_MESSAGE
    });

  } catch (error) {
    console.error("PASSWORD RESET START ERROR:", error);

    return json(500, {
      error: "Layanan pemulihan sandi sedang bermasalah. Silakan coba kembali."
    });
  }
}
