import { createClient } from "@supabase/supabase-js";
import { db, json } from "./_shared.mjs";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://ngkfuwkycldpylgdpdis.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH";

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

  const token = String(body.token || "").trim();
  const password = String(body.password || "");

  if (!identity || identity.length > 254) {
    return json(400, {
      error: "Email atau username tidak valid."
    });
  }

  if (!/^[0-9]{6,8}$/.test(token)) {
    return json(400, {
      error: "Kode OTP tidak valid."
    });
  }

  if (password.length < 8 || password.length > 128) {
    return json(400, {
      error: "Password harus terdiri dari 8 sampai 128 karakter."
    });
  }

  try {
    if (!SUPABASE_KEY || !SUPABASE_URL) {
      throw new Error("Supabase configuration missing.");
    }

    const admin = db();

    const email = await resolveEmail(identity, admin);

    if (!email) {
      return json(400, {
        error: "Kode OTP salah, kedaluwarsa, atau akun tidak ditemukan."
      });
    }

    // Verifikasi OTP recovery menggunakan Supabase Auth.
    const verifier = createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      }
    );

    const { data, error } = await verifier.auth.verifyOtp({
      email,
      token,
      type: "recovery"
    });

    if (
      error ||
      !data?.user?.id
    ) {
      return json(400, {
        error: "Kode OTP salah atau sudah kedaluwarsa. Silakan coba kembali."
      });
    }

    // Password baru hanya diubah setelah OTP terbukti valid.
    const { error: updateError } =
      await admin.auth.admin.updateUserById(
        data.user.id,
        {
          password
        }
      );

    if (updateError) {
      console.error("PASSWORD UPDATE FAILED:", updateError);

      return json(500, {
        error: "Kode berhasil diverifikasi, tetapi password gagal diperbarui. Silakan minta kode OTP baru."
      });
    }

    return json(200, {
      success: true,
      message: "Password berhasil diubah."
    });

  } catch (error) {
    console.error("PASSWORD RESET VERIFY ERROR:", error);

    return json(500, {
      error: "Terjadi kesalahan server saat mengubah password."
    });
  }
}
