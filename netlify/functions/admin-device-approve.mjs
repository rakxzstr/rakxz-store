import { db, json, isAdmin } from "./_shared.mjs";
export async function handler(event) {
  if(event.httpMethod!=="POST") return json(405,{error:"Metode tidak diizinkan."});
  if(!(await isAdmin(event))) return json(401,{error:"Sesi admin tidak valid atau sudah berakhir."});
  try {
    const body=JSON.parse(event.body||"{}");
    const requestId=String(body.requestId||"");
    const decision=String(body.decision||"");
    if(!/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(requestId)||!["approved","rejected"].includes(decision))
      return json(400,{error:"Permintaan tidak valid."});
    const supabase=db();
    const reviewer=event.headers?.["x-admin-device-id"]||event.headers?.["X-Admin-Device-Id"]||null;
    const {data: pending,error: lookupError}=await supabase.from("admin_device_login_requests")
      .select("request_id,device_id,status,requested_at")
      .eq("request_id",requestId).maybeSingle();
    if(lookupError) throw lookupError;
    if(!pending) return json(404,{error:"Permintaan tidak ditemukan. Refresh daftar perangkat."});
    if(pending.status!=="pending") return json(409,{error:"Permintaan ini sudah diproses. Refresh daftar perangkat."});
    if(Date.now()-new Date(pending.requested_at).getTime()>10*60*1000) {
      await supabase.from("admin_device_login_requests").update({status:"expired"}).eq("request_id",requestId).eq("status","pending");
      return json(410,{error:"Permintaan sudah kedaluwarsa. Minta perangkat login kembali."});
    }
    const {data,error}=await supabase.from("admin_device_login_requests")
      .update({status:decision,reviewed_at:new Date().toISOString(),reviewed_by_device_id:reviewer})
      .eq("request_id",requestId).eq("status","pending")
      .select("request_id").maybeSingle();
    if(error) throw error;
    if(!data) return json(409,{error:"Status permintaan berubah. Refresh daftar perangkat."});
    return json(200,{ok:true,message:decision==="approved"?"Permintaan perangkat disetujui. Perangkat dapat mencoba login kembali.":"Permintaan perangkat ditolak."});
  } catch(error) {
    console.error("Admin device approval error:",error);
    return json(500,{error:"Gagal memproses persetujuan perangkat."});
  }
}