import { db, json, getClientIP, getIPLocation } from "./_shared.mjs";
export async function handler(event) {
  if(event.httpMethod!=="POST") return json(405,{error:"Metode tidak diizinkan."});
  try {
    const authorization=event.headers?.authorization||event.headers?.Authorization||"";
    const token=authorization.replace(/^Bearer\s+/i,"").trim();
    if(!token) return json(401,{error:"Sesi login tidak valid."});
    const supabase=db();
    const {data:userData,error:userError}=await supabase.auth.getUser(token);
    if(userError||!userData?.user) return json(401,{error:"Sesi login tidak valid."});
    const ip=getClientIP(event);
    const location=await getIPLocation(ip);
    let body={};
    try{body=JSON.parse(event.body||"{}");}catch{}
    const deviceName=String(body.deviceName||"Perangkat tidak diketahui").trim().slice(0,100)||"Perangkat tidak diketahui";
    const {data:profile}=await supabase.from("buyer_profiles").select("username")
      .eq("user_id",userData.user.id).maybeSingle();
    const {error}=await supabase.from("buyer_login_activity").insert({
      buyer_user_id:userData.user.id,email:userData.user.email||null,
      username:profile?.username||null,device_name:deviceName,ip_address:ip,
      province:location.province,city:location.city,country:location.country
    });
    if(error) throw error;
    return json(200,{ok:true});
  } catch(error) {
    console.error("Buyer login activity record error:",error);
    return json(500,{error:"Gagal mencatat aktivitas login."});
  }
}