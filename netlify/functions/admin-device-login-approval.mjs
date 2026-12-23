import {db,json,isAdmin} from "./_shared.mjs";
export async function handler(event){
 if(event.httpMethod==="GET"){
  if(!(await isAdmin(event)))return json(401,{error:"Sesi admin tidak valid."});
  try{const {data,error}=await db().from("admin_device_login_requests").select("request_id,device_id,device_name,ip_address,province,city,postal_code,country,requested_at,status,method").eq("status","pending").eq("method","approval").order("requested_at",{ascending:true}).limit(100);if(error)throw error;return json(200,{ok:true,requests:data||[]});}
  catch(e){console.error(e);return json(500,{error:"Gagal memuat permintaan login admin."});}
 }
 if(event.httpMethod!=="POST")return json(405,{error:"Metode tidak diizinkan."});
 if(!(await isAdmin(event)))return json(401,{error:"Sesi admin tidak valid."});
 try{
  const b=JSON.parse(event.body||"{}"),id=String(b.requestId||""),decision=String(b.decision||"");
  if(!/^[0-9a-f-]{36}$/i.test(id)||!["approve","reject"].includes(decision))return json(400,{error:"Data persetujuan tidak valid."});
  const supabase=db();
  const {data:req,error}=await supabase.from("admin_device_login_requests").select("*").eq("request_id",id).eq("method","approval").eq("status","pending").maybeSingle();
  if(error)throw error;if(!req)return json(404,{error:"Permintaan tidak ditemukan atau sudah diproses."});
  if(!req.expires_at||new Date(req.expires_at).getTime()<=Date.now()){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",id);return json(410,{error:"Permintaan persetujuan sudah kedaluwarsa."});}
  if(decision==="approve"){
   const {count,error:countError}=await supabase.from("admin_devices").select("device_id",{count:"exact",head:true}).eq("is_active",true);if(countError)throw countError;
   const {data:existing,error:existingError}=await supabase.from("admin_devices").select("device_id,is_active").eq("device_id",req.device_id).maybeSingle();if(existingError)throw existingError;
   if(existing&&!existing.is_active)return json(403,{error:"Akses perangkat ini pernah dicabut."});
   if(!existing&&Number(count||0)>=4)return json(409,{error:"Empat perangkat sudah aktif. Cabut akses salah satu perangkat terlebih dahulu."});
   const {error:saveError}=await supabase.from("admin_devices").upsert({device_id:req.device_id,device_name:req.device_name,token_hash:req.token_hash,is_active:true,last_seen_at:new Date().toISOString(),ip_address:req.ip_address,province:req.province,city:req.city,postal_code:req.postal_code,country:req.country},{onConflict:"device_id"});if(saveError)throw saveError;
  }
  const {error:updateError}=await supabase.from("admin_device_login_requests").update({status:decision==="approve"?"approved":"rejected",reviewed_at:new Date().toISOString(),reviewed_by_device_id:String(event.headers?.["x-admin-device-id"]||"").slice(0,80),token_value:decision==="approve"?req.token_value:null}).eq("request_id",id).eq("status","pending");if(updateError)throw updateError;
  return json(200,{ok:true,message:decision==="approve"?"Login admin disetujui.":"Permintaan login ditolak."});
 }catch(e){console.error("ADMIN APPROVAL:",e);return json(500,{error:"Gagal memproses persetujuan login admin."});}
}