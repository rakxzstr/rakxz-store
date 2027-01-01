// Jumlah akun pembeli untuk kartu "Total User" di dashboard admin.
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, { error: "Metode tidak diizinkan." });
  if (!(await isAdmin(event))) return json(401, { error: "Sesi admin tidak valid." });

  const { count, error } = await db()
    .from("buyer_profiles")
    .select("user_id", { count: "exact", head: true });

  if (error) {
    console.error("ADMIN USER COUNT:", error.message);
    return json(500, { error: "Gagal menghitung user." });
  }
  return json(200, { total: count || 0 });
}
