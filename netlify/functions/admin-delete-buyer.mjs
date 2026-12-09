import { db, json, isAdmin } from "./_shared.mjs";
import { deleteBuyerAccount } from "./_buyer-deletion.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  if (!(await isAdmin(event))) {
    return json(401, { error: "Sesi admin tidak valid." });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const userId = String(body.userId || "").trim();
    const requestedUsername = String(body.username || "").trim();

    if (!/^[0-9a-f-]{36}$/i.test(userId) || !requestedUsername) {
      return json(400, { error: "Data akun buyer tidak valid." });
    }

    const supabase = db();
    const { data: profile, error } = await supabase
      .from("buyer_profiles")
      .select("user_id, username")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;

    if (!profile) {
      return json(404, { error: "Akun buyer tidak ditemukan." });
    }

    if (String(profile.username || "") !== requestedUsername) {
      return json(409, { error: "Konfirmasi username tidak cocok. Penghapusan dibatalkan." });
    }

    const result = await deleteBuyerAccount(userId, false);

    if (!result.success) {
      return json(result.partial ? 500 : 409, {
        error: result.message,
        partial: Boolean(result.partial)
      });
    }

    return json(200, {
      success: true,
      username: result.username,
      message: result.message
    });

  } catch (error) {
    console.error("ADMIN DELETE BUYER ERROR:", error);
    return json(500, {
      error: "Terjadi kesalahan saat menghapus akun buyer. Periksa log server."
    });
  }
}
