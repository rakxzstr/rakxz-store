import { db, json, isAdmin } from "./_shared.mjs";
export async function handler(event) {
  if(event.httpMethod!=="GET") return json(405,{error:"Metode tidak diizinkan."});
  if(!(await isAdmin(event))) return json(401,{error:"Sesi admin tidak valid atau sudah berakhir."});
  try {
    const supabase=db();
    const {data,error}=await supabase.from("buyer_login_activity")
      .select("id,buyer_user_id,email,username,device_name,ip_address,province,city,country,logged_in_at")
      .order("logged_in_at",{ascending:false}).limit(500);
    if(error) throw error;
    return json(200,{ok:true,activities:data||[]});
  } catch(error) {
    console.error("Admin buyer login activity error:",error);
    return json(500,{error:"Gagal mengambil aktivitas login buyer."});
  }
}