import { randomBytes, createHash } from "node:crypto";
import { db, json, isAdmin } from "./_shared.mjs";

function ipOf(event) {
  const h=event.headers||{};
  const value=h["x-nf-client-connection-ip"]||h["X-Nf-Client-Connection-Ip"]||h["x-forwarded-for"]||"";
  return String(value).split(",")[0].trim().slice(0,64)||null;
}
async function geo(ip) {
  if(!ip) return {};
  try {
    const r=await fetch("https://ipapi.co/"+encodeURIComponent(ip)+"/json/",{headers:{"User-Agent":"RAKXZ-STORE/1.0"},signal:AbortSignal.timeout(4500)});
    if(!r.ok) return {};
    const d=await r.json();
    if(d.error) return {};
    return {province:d.region||null,city:d.city||null,postal_code:d.postal||null,country:d.country_name||null};
  } catch { return {}; }
}
export async function handler(event) {
  if(event.httpMethod==="GET") {
    if(!(await isAdmin(event))) return json(401,{error:"Sesi admin tidak valid."});
    try {
      const {data,error}=await db().from("admin_device_login_requests")
        .select("request_id,device_id,device_name,ip_address,province,city,postal_code,country,requested_at,status")
        .eq("status","pending").order("requested_at",{ascending:true}).limit(100);
      if(error) throw error;
      return json(200,{ok:true,requests:data||[]});
    } catch(e) { console.error(e); return json(500,{error:"Gagal memuat permintaan login admin."}); }
  }
  if(event.httpMethod!=="POST") return json(405,{error:"Metode tidak diizinkan."});
  if(!(await isAdmin(event))) return json(401,{error:"Sesi admin tidak valid."});
  try {
    const b=JSON.parse(event.body||"{}");
    const requestId=String(b.requestId||"");
    const decision=String(b.decision||"");
    if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["approve","reject"].includes(decision)) return json(400,{error:"Data persetujuan tidak valid."});
    const supabase=db();
    const {data:req,error}=await supabase.from("admin_device_login_requests").select("*").eq("request_id",requestId).eq("status","pending").maybeSingle();
    if(error) throw error;
    if(!req) return json(404,{error:"Permintaan tidak ditemukan atau sudah diproses."});
    if(decision==="approve") {
      const {count:activeCount,error:countError}=await supabase.from("admin_devices").select("device_id",{count:"exact",head:true}).eq("is_active",true);
      if(countError) throw countError;
      const {data:alreadyActive,error:activeError}=await supabase.from("admin_devices").select("device_id").eq("device_id",req.device_id).eq("is_active",true).maybeSingle();
      if(activeError) throw activeError;
      if(Number(activeCount||0)>=4&&!alreadyActive) return json(409,{error:"Empat perangkat sudah aktif. Cabut akses salah satu perangkat terlebih dahulu."});
      const {error:insertError}=await supabase.from("admin_devices").upsert({
        device_id:req.device_id,device_name:req.device_name,token_hash:req.token_hash,is_active:true,last_seen_at:new Date().toISOString(),ip_address:req.ip_address,province:req.province,city:req.city,postal_code:req.postal_code,country:req.country
      },{onConflict:"device_id"});
      if(insertError) throw insertError;
    }
    const {error:updateError}=await supabase.from("admin_device_login_requests").update({
      status:decision==="approve"?"approved":"rejected",
      reviewed_at:new Date().toISOString(),
      reviewed_by_device_id:String(event.headers?.["x-admin-device-id"]||"").slice(0,80),
      token_value:decision==="approve"?req.token_value:null
    }).eq("request_id",requestId).eq("status","pending");
    if(updateError) throw updateError;
    return json(200,{ok:true,message:decision==="approve"?"Perangkat ke-4 disetujui.":"Permintaan login ditolak."});
  } catch(e) { console.error("ADMIN APPROVAL:",e); return json(500,{error:"Gagal memproses persetujuan perangkat."}); }
}
