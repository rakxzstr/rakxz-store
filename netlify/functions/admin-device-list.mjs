import { db, json, isAdmin } from "./_shared.mjs";
export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405,{error:"Metode tidak diizinkan."});
  if (!(await isAdmin(event))) return json(401,{error:"Sesi admin tidak valid atau sudah berakhir."});
  try {
    const supabase=db();
    const [{data:devices,error:deviceError},{data:requests,error:requestError}] = await Promise.all([
      supabase.from("admin_devices").select("id,device_id,device_name,is_active,created_at,last_seen_at").eq("is_active",true).order("created_at",{ascending:true}),
      supabase.from("admin_device_login_requests").select("request_id,device_id,device_name,ip_address,province,city,country,requested_at,status").eq("status","pending").order("requested_at",{ascending:false}).limit(50)
    ]);
    if(deviceError) throw deviceError;
    if(requestError) throw requestError;
    return json(200,{ok:true,devices:devices||[],pendingRequests:requests||[],
      activeCount:(devices||[]).filter(d=>d.is_active).length,maxDevices:3});
  } catch(error) {
    console.error("Admin device list error:",error);
    return json(500,{error:"Gagal mengambil daftar perangkat admin."});
  }
}