import { createHash, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";
export async function handler(event) {
  if(event.httpMethod!=="GET") return json(405,{error:"Metode tidak diizinkan."});
  try {
    const q=event.queryStringParameters||{};
    const requestId=String(q.requestId||"");
    const requestSecret=String(q.requestSecret||"");
    if(!/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(requestId)||!/^[a-f0-9]{64}$/i.test(requestSecret))
      return json(400,{error:"Data permintaan tidak valid."});
    const supabase=db();
    const {data,error}=await supabase.from("admin_device_login_requests")
      .select("request_secret_hash,status,requested_at")
      .eq("request_id",requestId).maybeSingle();
    if(error) throw error;
    if(!data) return json(404,{error:"Permintaan tidak ditemukan."});
    const supplied=createHash("sha256").update(requestSecret).digest("hex");
    const a=Buffer.from(data.request_secret_hash||"");
    const b=Buffer.from(supplied);
    if(a.length!==b.length||!timingSafeEqual(a,b)) return json(403,{error:"Akses permintaan ditolak."});
    if(Date.now()-new Date(data.requested_at).getTime()>10*60*1000 && data.status==="pending") {
      await supabase.from("admin_device_login_requests").update({status:"expired"}).eq("request_id",requestId);
      return json(200,{status:"expired"});
    }
    return json(200,{status:data.status});
  } catch(error) {
    console.error("Admin device request status error:",error);
    return json(500,{error:"Gagal memeriksa status permintaan."});
  }
}