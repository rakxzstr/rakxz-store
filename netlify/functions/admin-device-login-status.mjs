import { createHash } from "node:crypto";
import { db, json, createAdminToken } from "./_shared.mjs";
export async function handler(event) {
  if(event.httpMethod!=="POST") return json(405,{error:"Metode tidak diizinkan."});
  try {
    const b=JSON.parse(event.body||"{}");
    const id=String(b.requestId||""), secret=String(b.requestSecret||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||secret.length<32||secret.length>128) return json(400,{error:"Permintaan tidak valid."});
    const hash=createHash("sha256").update(secret).digest("hex");
    const supabase=db();
    const {data:r,error}=await supabase.from("admin_device_login_requests").select("request_id,device_id,status,token_value,expires_at").eq("request_id",id).eq("request_secret_hash",hash).maybeSingle();
    if(error) throw error;
    if(!r) return json(404,{error:"Permintaan login tidak ditemukan."});
    if(r.status==="pending"&&r.expires_at&&new Date(r.expires_at).getTime()<=Date.now()){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null,verification_code_hash:null}).eq("request_id",id).eq("status","pending");return json(410,{status:"expired",error:"Permintaan login sudah kedaluwarsa."});}
    if(r.status==="rejected") return json(403,{status:"rejected",error:"Permintaan login admin ditolak."});
    if(r.status!=="approved"||!r.token_value) return json(200,{status:"pending",message:"Menunggu persetujuan admin yang sedang aktif."});
    const token=createAdminToken(r.device_id,r.token_value);
    await supabase.from("admin_device_login_requests").update({status:"completed",token_value:null}).eq("request_id",id).eq("status","approved");
    return json(200,{status:"approved",token,deviceId:r.device_id,message:"Login admin disetujui."});
  } catch(e) { console.error("ADMIN LOGIN STATUS:",e); return json(500,{error:"Gagal memeriksa persetujuan login."}); }
}
