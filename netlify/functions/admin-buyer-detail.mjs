import { db, json, isAdmin } from "./_shared.mjs";
export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, { error: "Metode tidak diizinkan." });
  if (!(await isAdmin(event))) return json(401, { error: "Sesi admin tidak valid atau sudah berakhir." });
  const userId = String(event.queryStringParameters?.userId || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return json(400, { error: "ID akun buyer tidak valid." });
  try {
    const supabase = db();
    const [profileResult, loginResult, orderResult, depositResult] = await Promise.all([
      supabase.from("buyer_profiles").select("user_id,username,display_name,email,phone_number").eq("user_id", userId).maybeSingle(),
      supabase.from("buyer_login_activity").select("id,device_name,ip_address,province,city,country,logged_in_at").eq("buyer_user_id", userId).order("logged_in_at", { ascending: false }).limit(100),
      supabase.from("orders").select("order_id,product,license,price,status,payment_status,payment_total,created_at").eq("buyer_id", userId).order("created_at", { ascending: false }).limit(100),
      supabase.from("wallet_deposits").select("deposit_id,amount,payment_total,status,paid_at,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(100)
    ]);
    if (profileResult.error) throw profileResult.error;
    if (loginResult.error) throw loginResult.error;
    if (orderResult.error) throw orderResult.error;
    if (depositResult.error) throw depositResult.error;
    return json(200, { ok: true, profile: profileResult.data || null, logins: loginResult.data || [], orders: orderResult.data || [], deposits: depositResult.data || [] });
  } catch (error) {
    console.error("ADMIN BUYER DETAIL ERROR:", error);
    return json(500, { error: "Gagal mengambil detail riwayat akun buyer." });
  }
}