import { randomBytes, createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { db, json } from "./_shared.mjs";

const MAX_ATTEMPTS=5, WINDOW_SECONDS=900, BLOCK_SECONDS=900;
function getIP(event){
  const h=event.headers||{};
  const direct=h["x-nf-client-connection-ip"]||h["X-Nf-Client-Connection-Ip"]||h["cf-connecting-ip"]||h["x-real-ip"]||"";
  const forwarded=h["x-forwarded-for"]||h["X-Forwarded-For"]||"";
  const candidates=[direct,...(typeof forwarded==="string"?forwarded.split(","):[])];
  for(const value of candidates){
    const ip=String(value||"").trim();
    if(ip.length<=64&&isIP(ip))return ip;
  }
  return null;
}
function hashIP(ip,secret){return createHmac("sha256",secret).update("rakxz-admin-login:").update(ip).digest("hex");}
async function geo(ip){
  try{
    const r=await fetch("https://ipapi.co/"+encodeURIComponent(ip)+"/json/",{headers:{"User-Agent":"RAKXZ-STORE/1.0"},signal:AbortSignal.timeout(4500)});
    if(r.ok){
      const d=await r.json();
      if(!d.error&&(d.city||d.region||d.country_name||d.country_code))
        return {province:d.region||null,city:d.city||null,postal_code:d.postal||null,country:d.country_name||d.country_code||null};
    }
  }catch{}
  try{
    const r=await fetch("https://ipwho.is/"+encodeURIComponent(ip),{headers:{"User-Agent":"RAKXZ-STORE/1.0"},signal:AbortSignal.timeout(4500)});
    if(!r.ok)return {};
    const d=await r.json(); if(d.success===false)return {};
    return {province:d.region||null,city:d.city||null,postal_code:d.postal||null,country:d.country||null};
  }catch{return {};}
}
export async function handler(event){
  if(event.httpMethod!=="POST")return json(405,{error:"Metode tidak diizinkan."});
  try{
    const expected=process.env.ADMIN_PASSWORD, secret=process.env.ADMIN_SESSION_SECRET;
    if(!expected||!secret)return json(500,{error:"Konfigurasi login admin belum lengkap."});
    const ip=getIP(event); if(!ip)return json(503,{error:"Alamat koneksi tidak dapat diverifikasi."});
    let b; try{b=JSON.parse(event.body||"{}");}catch{return json(400,{error:"Format data login tidak valid."});}
    const password=b.password,deviceId=b.deviceId,method=b.method;
    const deviceName=String(b.deviceName||"Browser Admin").trim().slice(0,100);
    if(typeof password!=="string"||password.length<1||password.length>512||typeof deviceId!=="string"||!/^[a-zA-Z0-9-]{16,80}$/.test(deviceId)||!["telegram","approval"].includes(method))
      return json(400,{error:"Data login atau metode verifikasi tidak valid."});
    const lat=b.location?.latitude,lon=b.location?.longitude,accuracy=b.location?.accuracy;
    if(![lat,lon,accuracy].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||accuracy<0||accuracy>500)
      return json(400,{error:"Login admin wajib mengizinkan lokasi akurat (maksimal ±500 m)."});
    const gpsLine="\nTitik GPS: https://maps.google.com/?q="+lat.toFixed(6)+","+lon.toFixed(6)+" (±"+Math.round(accuracy)+" m)";
    const supabase=db(), ipHash=hashIP(ip,secret);
    const {data:limit,error:limitError}=await supabase.rpc("consume_admin_login_attempt",{p_key_hash:ipHash,p_success:false,p_max_attempts:MAX_ATTEMPTS,p_window_seconds:WINDOW_SECONDS,p_block_seconds:BLOCK_SECONDS});
    if(limitError)throw limitError;
    if(!limit?.allowed)return json(429,{error:"Terlalu banyak percobaan login. Coba kembali setelah "+Math.ceil((Number(limit.retry_after_seconds)||BLOCK_SECONDS)/60)+" menit."});
    const a=Buffer.from(expected),v=Buffer.from(password);
    if(a.length!==v.length||!timingSafeEqual(a,v))return json(401,{error:"Password admin salah.",attemptsLeft:limit.attempts_left});
    await supabase.rpc("consume_admin_login_attempt",{p_key_hash:ipHash,p_success:true,p_max_attempts:MAX_ATTEMPTS,p_window_seconds:WINDOW_SECONDS,p_block_seconds:BLOCK_SECONDS});
    const {count:activeCount,error:countError}=await supabase.from("admin_devices").select("device_id",{count:"exact",head:true}).eq("is_active",true);
    if(countError)throw countError;
    const {data:existing,error:existingError}=await supabase.from("admin_devices").select("device_id,is_active").eq("device_id",deviceId).maybeSingle();
    if(existingError)throw existingError;
    if(existing&&!existing.is_active)return json(403,{error:"Akses perangkat ini pernah dicabut. Gunakan perangkat terdaftar atau minta admin mengaktifkannya kembali."});
    if(!existing&&Number(activeCount||0)>=4)return json(403,{error:"Empat perangkat admin sudah aktif. Cabut akses salah satu perangkat sebelum login dari perangkat baru."});

    const rawToken=randomBytes(32).toString("hex"),tokenHash=createHash("sha256").update(rawToken).digest("hex");
    const requestSecret=randomBytes(32).toString("hex"),requestSecretHash=createHash("sha256").update(requestSecret).digest("hex");
    const location=await geo(ip);
    const row={request_secret_hash:requestSecretHash,device_id:deviceId,device_name:deviceName||"Perangkat Admin",token_hash:tokenHash,token_value:rawToken,ip_address:ip,...location,method,status:"pending",expires_at:new Date(Date.now()+5*60*1000).toISOString(),verification_attempts:0};
    if(method==="telegram"){
      const code=String(randomBytes(4).readUInt32BE(0)%1000000).padStart(6,"0");
      row.verification_code_hash=createHash("sha256").update(code+":"+requestSecret).digest("hex");
      const {data:req,error}=await supabase.from("admin_device_login_requests").insert(row).select("request_id").single();
      if(error)throw error;
      const botToken=process.env.TELEGRAM_BOT_TOKEN,chatId=process.env.TELEGRAM_CHAT_ID;
      if(!botToken||!chatId){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",req.request_id);return json(503,{error:"Verifikasi Telegram belum dikonfigurasi. Hubungi administrator."});}
      const message="🔐 RAKXZ STORE — KODE VERIFIKASI ADMIN\n\nKode: "+code+"\nPerangkat: "+(deviceName||"Browser Admin")+"\nIP: "+ip+"\nLokasi: "+[location.city,location.province,location.country].filter(Boolean).join(", ")+gpsLine+"\n\nKode berlaku 5 menit dan hanya dapat digunakan sekali. Jangan bagikan kode ini.";
      const sent=await fetch("https://api.telegram.org/bot"+botToken+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatId,text:message})});
      const sentData=await sent.json().catch(()=>({}));
      if(!sent.ok||!sentData.ok){await supabase.from("admin_device_login_requests").update({status:"expired",token_value:null}).eq("request_id",req.request_id);console.error("Telegram admin verification delivery failed:",sentData);return json(502,{error:"Kode verifikasi gagal dikirim ke Telegram admin."});}
      return json(202,{telegramCodeRequired:true,requestId:req.request_id,requestSecret,message:"Kode verifikasi 6 digit telah dikirim ke Telegram admin. Masukkan kode untuk melanjutkan."});
    }
    const {data:req,error}=await supabase.from("admin_device_login_requests").insert(row).select("request_id").single();
    if(error)throw error;
    const botToken=process.env.TELEGRAM_BOT_TOKEN,chatId=process.env.TELEGRAM_CHAT_ID;
    if(botToken&&chatId){
      const notice="🔐 RAKXZ STORE — PERMINTAAN LOGIN ADMIN\n\nPerangkat: "+(deviceName||"Browser Admin")+"\nIP: "+ip+gpsLine;
      await fetch("https://api.telegram.org/bot"+botToken+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatId,text:notice}),signal:AbortSignal.timeout(4500)}).catch(()=>{});
    }
    return json(202,{approvalRequired:true,requestId:req.request_id,requestSecret,message:"Permintaan login dikirim. Menunggu persetujuan admin yang sedang login."});
  }catch(e){console.error("Admin login challenge error:",e);return json(500,{error:"Terjadi kesalahan saat memulai verifikasi admin."});}
}