import { createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });
  try {
    const token = String(event.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
    const supabase = db();
    const { data: auth, error: authError } = await supabase.auth.getUser(token);
    if (authError || !auth?.user) return json(401, { error: "Sesi login tidak valid." });

    let code = "";
    try { code = String(JSON.parse(event.body || "{}").code || "").trim().toUpperCase(); } catch {}
    if (!/^[A-Z0-9-]{4,32}$/.test(code)) return json(400, { error: "Format kode tidak valid." });

    // Batas percobaan supaya kode tidak bisa ditebak terus-menerus.
    const { data: limit, error: limitError } = await supabase.rpc("consume_admin_login_attempt", {
      p_key_hash: createHash("sha256").update("redeem:" + auth.user.id).digest("hex"),
      p_success: false, p_max_attempts: 10, p_window_seconds: 900, p_block_seconds: 900
    });
    if (limitError) throw limitError;
    if (!limit?.allowed) return json(429, { error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." });

    const { data, error } = await supabase.rpc("redeem_claim", { p_user: auth.user.id, p_code: code });
    if (error) throw error;
    return json(data.ok ? 200 : 400, data);
  } catch (error) {
    console.error("REDEEM ERROR:", error);
    return json(500, { error: "Gagal memakai kode. Coba lagi." });
  }
}
