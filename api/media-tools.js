import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const HOSTS={ytmp4:["youtube.com","youtu.be"],ig:["instagram.com"],pindl:["pinterest.com","pin.it"],spotify:["open.spotify.com","spotify.com"]};
function validUrl(value,hosts=null){
 try{
  const u=new URL(value);
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return false;
  if(hosts&&!hosts.some(h=>u.hostname===h||u.hostname.endsWith("."+h)))return false;
  if(!hosts&&(u.hostname==="localhost"||u.hostname.endsWith(".local")||/^(127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)))return false;
  return true;
 }catch{return false;}
}
function send(res,status,payload){
 res.status(status).setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("Cache-Control","no-store");
 return res.end(JSON.stringify(payload));
}
async function imageUpload(body){
 const tool=String(body.tool||"");
 const allowed=["upscale1","hd","removebg","ttqc","qcwa","fakecall"];
 if(!allowed.includes(tool))return {status:400,data:{error:"Metode upload gambar tidak valid."}};
 const mime=String(body.contentType||"");
 if(!["image/jpeg","image/png","image/webp"].includes(mime))return {status:400,data:{error:"Format gambar harus JPG, PNG, atau WEBP."}};
 const base64=String(body.imageBase64||"");
 if(!base64||base64.length>4.2*1024*1024)return {status:413,data:{error:"Ukuran gambar maksimal 3 MB."}};
 const bytes=Buffer.from(base64,"base64");
 if(!bytes.length||bytes.length>3*1024*1024)return {status:413,data:{error:"Ukuran gambar maksimal 3 MB."}};
 const supabaseUrl=process.env.SUPABASE_URL;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!supabaseUrl||!serviceKey)return {status:500,data:{error:"Penyimpanan gambar belum dikonfigurasi."}};
 const supabase=createClient(supabaseUrl,serviceKey,{auth:{persistSession:false}});
 const bucket="rakxz-temp-media",ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"})[mime];
 const path="temporary/"+randomUUID()+"."+ext;
 let uploaded=false;
 try{
  const {error:ce}=await supabase.storage.createBucket(bucket,{public:true,fileSizeLimit:"3MB",allowedMimeTypes:["image/jpeg","image/png","image/webp"]});
  if(ce&&!/already exists|resource already exists|duplicate/i.test(ce.message||""))throw new Error("Tidak dapat menyiapkan penyimpanan sementara.");
  const {error:ue}=await supabase.storage.from(bucket).upload(path,bytes,{contentType:mime,upsert:false,cacheControl:"60"});
  if(ue)throw new Error("Gagal mengunggah gambar sementara.");
  uploaded=true;
  const source=supabase.storage.from(bucket).getPublicUrl(path).data?.publicUrl;
  if(!validUrl(source))throw new Error("URL gambar sementara tidak valid.");
  let endpoint;
  const add=(key,value,max=600)=>{const v=String(value??"").trim();if(v)endpoint.searchParams.set(key,v.slice(0,max));};
  if(tool==="upscale1"||tool==="hd"){
   endpoint=new URL("https://api.nexadev.my.id"+(tool==="hd"?"/tools/hd/":"/api/upscale1"));
   endpoint.searchParams.set(tool==="hd"?"image":"url",source);
   if(tool==="upscale1"){
    const resolution=String(body.resolusi||"4");
    if(!["2","4","8"].includes(resolution))throw new Error("Resolusi harus 2, 4, atau 8.");
    endpoint.searchParams.set("resolusi",resolution);
   }
  }else if(tool==="removebg"){
   endpoint=new URL("https://api.nexadev.my.id/tools/remove/");
   endpoint.searchParams.set("url",source);
  }else if(tool==="ttqc"){
   if(!String(body.name||"").trim()||!String(body.text||"").trim())throw new Error("Nama dan teks komentar wajib diisi.");
   endpoint=new URL("https://api.nexadev.my.id/ttqc");
   endpoint.searchParams.set("url",source);add("name",body.name,60);add("text",body.text,500);
  }else if(tool==="qcwa"){
   if(!String(body.usn||"").trim()||!String(body.phone||"").trim()||!String(body.text||"").trim())throw new Error("Nama, nomor, dan isi chat wajib diisi.");
   if(!["light","dark"].includes(String(body.mode||"light")))throw new Error("Mode harus light atau dark.");
   endpoint=new URL("https://api.nexadev.my.id/qcwa");
   endpoint.searchParams.set("pp",source);
   for(const k of ["usn","phone","text","mode","tag"])add(k,body[k],k==="text"?600:150);
  }else{
   if(!String(body.name||"").trim()||!String(body.duration||"").trim())throw new Error("Nama dan durasi wajib diisi.");
   endpoint=new URL("https://api.nexadev.my.id/fakecall");
   endpoint.searchParams.set("ppurl",source);add("name",body.name,60);add("duration",body.duration,12);
  }
  const response=await fetch(endpoint,{headers:{Accept:"application/json, image/*"},signal:AbortSignal.timeout(90000),cache:"no-store"});
  if(!response.ok)throw new Error("Layanan gambar gagal memproses ("+response.status+").");
  const type=response.headers.get("content-type")||"";
  if(type.startsWith("image/")||type.includes("octet-stream")||type==="application/binary"){
   const result=Buffer.from(await response.arrayBuffer());
   if(!result.length||result.length>15*1024*1024)throw new Error("Ukuran hasil gambar terlalu besar atau kosong.");
   return {status:200,data:{imageBase64:result.toString("base64"),contentType:type.startsWith("image/")?type.split(";")[0]:"image/png"}};
  }
  const payload=await response.json().catch(()=>null);
  if(!payload||payload.success===false||payload.status===false)throw new Error(payload?.message||payload?.error||"Gambar gagal diproses.");
  if(payload.imageBase64)return {status:200,data:payload};
  throw new Error(payload.message||"API tidak mengembalikan file gambar.");
 }catch(error){return {status:502,data:{error:error.message||"Gagal memproses gambar."}};}
 finally{if(uploaded){const {error}=await supabase.storage.from(bucket).remove([path]);if(error)console.error("Temporary image cleanup failed:",error.message);}}
}
export default async function handler(req,res){
 if(req.method==="POST"){
  try{const result=await imageUpload(req.body||{});return send(res,result.status,result.data);}
  catch(e){return send(res,500,{error:"Gagal memproses upload gambar."});}
 }
 if(req.method!=="GET")return send(res,405,{error:"Metode tidak diizinkan."});
 const q=req.query||{},tool=String(q.tool||"");
 const routes={
  ytmp4:{path:"/api/ytmp4",hosts:HOSTS.ytmp4},
  ig:{path:"/api/ig",hosts:HOSTS.ig},
  ttqc:{path:"/ttqc"},brat:{path:"/api/canvas/brat"},
  pindl:{path:"/api/pin",hosts:HOSTS.pindl},
  spotify:{path:"/api/spotify",hosts:HOSTS.spotify},
  qcwa:{path:"/qcwa"},fakecall:{path:"/fakecall"},
  iqc:{path:"/api/canvas/iqc"},nokia:{path:"/nokia"},
  wmp1:{path:"/wmp1"},wmp2:{path:"/wmp2"}
 };
 const route=routes[tool];
 if(!route)return send(res,400,{error:"Tools tidak dikenal."});
 const source=String(q.url||"");
 if(route.hosts&&!validUrl(source,route.hosts))return send(res,400,{error:"URL tidak valid untuk tools ini."});
 if(tool==="ttqc"&&!validUrl(source))return send(res,400,{error:"URL gambar tidak valid."});
 if(tool==="qcwa"&&(!String(q.usn||"").trim()||!String(q.phone||"").trim()||!validUrl(String(q.pp||""))||!String(q.text||"").trim()))return send(res,400,{error:"Nama, nomor, URL foto profil, dan teks wajib diisi."});
 if(tool==="fakecall"&&(!validUrl(String(q.ppurl||""))||!String(q.name||"").trim()||!String(q.duration||"").trim()))return send(res,400,{error:"Foto profil, nama, dan durasi wajib diisi."});
 if(["brat","iqc"].includes(tool)&&(!String(q.text||"").trim()||String(q.text).length>(tool==="brat"?250:500)))return send(res,400,{error:"Teks wajib diisi atau terlalu panjang."});
 if(tool==="nokia"&&(!String(q.text||"").trim()||!String(q.from||"").trim()))return send(res,400,{error:"Isi SMS dan pengirim wajib diisi."});
 if(["wmp1","wmp2"].includes(tool)&&(!String(q.text||"").trim()||String(q.text).length>500))return send(res,400,{error:"Teks wajib diisi dan maksimal 500 karakter."});
 const endpoint=new URL("https://api.nexadev.my.id"+route.path);
 const add=(key,max=600)=>{if(String(q[key]||"").trim())endpoint.searchParams.set(key,String(q[key]).slice(0,max));};
 if(["ttqc","brat","iqc"].includes(tool)){if(tool==="ttqc"){add("url",1500);add("name",60);add("text",500);}else add("text",tool==="brat"?250:500);}
 else if(tool==="qcwa"){
  for(const k of ["usn","phone","pp","text","mode","tag"])add(k,k==="text"?600:1500);
  if(!["light","dark"].includes(String(q.mode||"light")))return send(res,400,{error:"Mode harus light atau dark."});
 }else if(tool==="fakecall"){for(const k of ["ppurl","name","duration"])add(k,1500);}
 else if(tool==="nokia"){for(const k of ["text","from","date","time","title"])add(k,600);}
 else if(["wmp1","wmp2"].includes(tool))add("text",500);
 else if(tool==="ytmp4"){
  add("url",1500);const type=String(q.type||"video"),quality=String(q.quality||"720p");
  if(!["video","audio"].includes(type)||!["360p","720p","1080p"].includes(quality))return send(res,400,{error:"Tipe atau kualitas tidak tersedia."});
  endpoint.searchParams.set("type",type);endpoint.searchParams.set("quality",quality);
 }else add("url",1500);
 try{
  const response=await fetch(endpoint,{headers:{Accept:"application/json, image/*"},cache:"no-store",signal:AbortSignal.timeout(90000)});
  if(!response.ok)return send(res,response.status===429?429:502,{error:"Layanan Nexa gagal memproses ("+response.status+")."});
  const type=response.headers.get("content-type")||"";
  if(["ttqc","brat","qcwa","fakecall","iqc","nokia","wmp1","wmp2"].includes(tool)&&(type.startsWith("image/")||type.includes("octet-stream")||type==="application/binary")){
   const bytes=Buffer.from(await response.arrayBuffer());
   if(!bytes.length||bytes.length>12*1024*1024)return send(res,502,{error:"Hasil gambar kosong atau terlalu besar."});
   return send(res,200,{imageBase64:bytes.toString("base64"),contentType:type.startsWith("image/")?type.split(";")[0]:"image/png"});
  }
  const payload=await response.json().catch(()=>null);
  if(!payload)return send(res,502,{error:"Respons layanan tidak dapat dibaca."});
  if(payload.success===false||payload.status===false)return send(res,502,{error:payload.message||"Layanan tidak berhasil memproses konten."});
  if(tool==="pindl"){
   const d=payload.data??payload.result??payload;
   return send(res,200,{data:d});
  }
  return send(res,200,payload);
 }catch(error){console.error("RAKXZ media tools:",error);return send(res,502,{error:"Tidak dapat terhubung ke layanan tools. Coba lagi nanti."});}
}
