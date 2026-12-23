import {createHash} from "node:crypto";
import {db,json,createAdminToken} from "./_shared.mjs";
export async function handler(event){
 if(event.httpMethod!=="POST")return json(405,{error:"Metode tidak diizinkan."});
 try{
  const b=JSON.parse(event.body||"{}"),id=String(b.requestId||""),secret=String(b.requestSecret||""),code=String(b.code||"").trim();
  if(!/^[0-9a-f-]{36}$/i.test(id)||secret.length<32||secret.length>128||!/^\d{6}$/.test(code))return json(400,{error:"Kode atau permintaan verifikasi tidak valid."});
  const supabase=db(),secretHash=createHash("sha256").update(secret).digest("hex");
  const {data:req,error}=await supabase.from("admin_device_login_requests").select("*").eq("request_id",id).eq("request_secret_hash",secretHash).maybeSingle();
  if(error)throw error;
  if(!req||req.method!=="telegram")return json(404,{error:"Permintaan verifikasi tidak ditemukan."});
  if(req.status!=="pending")return json(410,{error:"Kode sudah digunakan atau permintaan sudah berakhir."});
  if(!req.expires_at||new Date(req.expires_at).getTime()<=Date.now()){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",id);return json(410,{error:"Kode verifikasi sudah kedaluwarsa. Silakan login kembali."});}
  const attempts=Number(req.verification_attempts||0);
  if(attempts>=5){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",id);return json(429,{error:"Batas percobaan kode tercapai. Silakan login kembali."});}
  const expected=createHash("sha256").update(code+":"+secret).digest("hex");
  if(expected!==req.verification_code_hash){
    const next=attempts+1;await supabase.from("admin_device_login_requests").update({verification_attempts:next,...(next>=5?{status:"expired",token_value:null}:{})}).eq("request_id",id).eq("status","pending");
    return json(401,{error:"Kode verifikasi salah.",attemptsLeft:Math.max(0,5-next)});
  }
  const {count:activeCount,error:countError}=await supabase.from("admin_devices").select("device_id",{count:"exact",head:true}).eq("is_active",true);
  if(countError)throw countError;
  const {data:existing,error:existingError}=await supabase.from("admin_devices").select("device_id,is_active").eq("device_id",req.device_id).maybeSingle();
  if(existingError)throw existingError;
  if(existing&&!existing.is_active)return json(403,{error:"Akses perangkat ini sudah dicabut."});
  if(!existing&&Number(activeCount||0)>=4){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",id);return json(403,{error:"Empat perangkat sudah aktif. Cabut akses salah satu perangkat terlebih dahulu."});}
  // Pastikan token mentah tersedia sebelum menerbitkan sesi.
  if(typeof req.token_value!=="string"||req.token_value.length<32||
     typeof req.token_hash!=="string"||
     createHash("sha256").update(req.token_value).digest("hex")!==req.token_hash){
    throw new Error("ADMIN_LOGIN_TOKEN_DATA_INVALID");
  }

  // Simpan perangkat, lalu baca kembali untuk memastikan hash yang akan
  // diperiksa oleh isAdmin benar-benar sudah tersimpan.
  const {error:saveError}=await supabase.from("admin_devices").upsert({
    device_id:req.device_id,
    device_name:req.device_name,
    token_hash:req.token_hash,
    is_active:true,
    last_seen_at:new Date().toISOString(),
    ip_address:req.ip_address,
    province:req.province,
    city:req.city,
    postal_code:req.postal_code,
    country:req.country
  },{onConflict:"device_id"});
  if(saveError)throw saveError;

  const {data:savedDevice,error:readBackError}=await supabase
    .from("admin_devices")
    .select("device_id,token_hash,is_active")
    .eq("device_id",req.device_id)
    .maybeSingle();
  if(readBackError)throw readBackError;
  if(!savedDevice||savedDevice.is_active!==true||
     savedDevice.token_hash!==req.token_hash){
    throw new Error("ADMIN_DEVICE_SESSION_SAVE_FAILED");
  }

  const token=createAdminToken(req.device_id,req.token_value);
  await supabase.from("admin_device_login_requests").update({status:"completed",token_value:null,verification_code_hash:null,reviewed_at:new Date().toISOString()}).eq("request_id",id).eq("status","pending");
  return json(200,{success:true,token,deviceId:req.device_id,message:"Verifikasi berhasil. Login admin berhasil."});
 }catch(e){console.error("Admin Telegram verification error:",e);return json(500,{error:"Gagal memverifikasi kode admin."});}
}