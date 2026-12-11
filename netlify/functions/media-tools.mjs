import { json, db } from "./_shared.mjs";
import { randomUUID } from "node:crypto";

const HOSTS = { ytmp4:["youtube.com","youtu.be"], ig:["instagram.com"] };
function validUrl(value, hosts = null) {
  try {
    const u=new URL(value);
    if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return false;
    if(hosts&&!hosts.some(host=>u.hostname===host||u.hostname.endsWith("."+host)))return false;
    if(!hosts&&(u.hostname==="localhost"||u.hostname.endsWith(".local")||/^(127\\.|10\\.|192\\.168\\.|169\\.254\\.)/.test(u.hostname)))return false;
    return true;
  } catch{return false;}
}
async function processImageUpload(event,tool){
  let body;
  try{body=JSON.parse(event.body||"{}");}catch{return json(400,{error:"Data gambar tidak valid."});}
  if(!["upscale1","hd"].includes(tool))return json(400,{error:"Metode upload hanya untuk tools gambar."});
  const mime=String(body.contentType||"");
  if(!["image/jpeg","image/png","image/webp"].includes(mime))return json(400,{error:"Format gambar harus JPG, PNG, atau WEBP."});
  const base64=String(body.imageBase64||"");
  if(!base64||base64.length>4.2*1024*1024)return json(413,{error:"Ukuran gambar maksimal 3 MB."});
  const bytes=Buffer.from(base64,"base64");
  if(!bytes.length||bytes.length>3*1024*1024)return json(413,{error:"Ukuran gambar maksimal 3 MB."});
  const extension=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"})[mime];
  const bucket="rakxz-temp-media";
  const path="temporary/"+randomUUID()+"."+extension;
  const supabase=db();
  let uploaded=false;
  try{
    const {error:createError}=await supabase.storage.createBucket(bucket,{public:true,fileSizeLimit:"3MB",allowedMimeTypes:["image/jpeg","image/png","image/webp"]});
    if(createError&&!/already exists|resource already exists|duplicate/i.test(createError.message||""))throw new Error("Tidak dapat menyiapkan penyimpanan sementara: "+createError.message);
    const {error:uploadError}=await supabase.storage.from(bucket).upload(path,bytes,{contentType:mime,upsert:false,cacheControl:"60"});
    if(uploadError)throw new Error("Gagal mengunggah gambar sementara: "+uploadError.message);
    uploaded=true;
    const {data}=supabase.storage.from(bucket).getPublicUrl(path);
    const source=data?.publicUrl;
    if(!validUrl(source))throw new Error("URL gambar sementara tidak valid.");
    const endpoint=new URL("https://api.nexadev.my.id"+(tool==="hd"?"/tools/hd/":"/api/upscale1"));
    endpoint.searchParams.set(tool==="hd"?"image":"url",source);
    if(tool==="upscale1"){
      const resolution=String(body.resolusi||"4");
      if(!["2","4","8"].includes(resolution))return json(400,{error:"Resolusi harus 2, 4, atau 8."});
      endpoint.searchParams.set("resolusi",resolution);
    }
    const response=await fetch(endpoint.toString(),{headers:{Accept:"application/json, image/*"},cache:"no-store",signal:AbortSignal.timeout(90000)});
    const contentType=response.headers.get("content-type")||"";
    if(!response.ok)return json(response.status===429?429:502,{error:"Layanan gambar gagal memproses ("+response.status+")."});
    if(contentType.startsWith("image/")||contentType.includes("application/octet-stream")){
      const result=Buffer.from(await response.arrayBuffer());
      if(result.length>15*1024*1024)return json(413,{error:"Ukuran hasil gambar terlalu besar."});
      return json(200,{imageBase64:result.toString("base64"),contentType:contentType.split(";")[0]||"image/png"});
    }
    const payload=await response.json().catch(()=>null);
    if(!payload)return json(502,{error:"Respons layanan tidak dapat dibaca."});
    if(payload.success===false||payload.status===false)return json(502,{error:payload.message||"Gambar gagal diproses."});
    return json(200,payload);
  }catch(error){
    console.error("RAKXZ temporary image processing:",error);
    return json(502,{error:error.message||"Gagal memproses gambar."});
  }finally{
    if(uploaded){
      const {error}=await supabase.storage.from(bucket).remove([path]);
      if(error)console.error("Gagal menghapus file sementara RAKXZ:",path,error.message);
    }
  }
}
export async function handler(event){
  const q=event.queryStringParameters||{};
  if(event.httpMethod==="POST"){
    let body;try{body=JSON.parse(event.body||"{}");}catch{return json(400,{error:"Permintaan tidak valid."});}
    return processImageUpload(event,String(body.tool||""));
  }
  if(event.httpMethod!=="GET")return json(405,{error:"Metode tidak diizinkan."});
  const tool=String(q.tool||"");
  if(!["ytmp4","ig"].includes(tool))return json(400,{error:"Tools tidak dikenal."});
  const source=String(q.url||"");
  if(!validUrl(source,HOSTS[tool]))return json(400,{error:"URL tidak valid untuk tools ini."});
  const endpoint=new URL("https://api.nexadev.my.id"+(tool==="ytmp4"?"/api/ytmp4":"/api/ig"));
  endpoint.searchParams.set("url",source);
  if(tool==="ytmp4"){
    const type=String(q.type||"video"),quality=String(q.quality||"720p");
    if(!["video","audio"].includes(type))return json(400,{error:"Tipe media harus video atau audio."});
    if(!["360p","720p","1080p"].includes(quality))return json(400,{error:"Kualitas tidak tersedia."});
    endpoint.searchParams.set("type",type);endpoint.searchParams.set("quality",quality);
  }
  try{
    const response=await fetch(endpoint.toString(),{headers:{Accept:"application/json, image/*"},cache:"no-store",signal:AbortSignal.timeout(90000)});
    if(!response.ok)return json(response.status===429?429:502,{error:"Layanan Nexa gagal memproses ("+response.status+")."});
    const payload=await response.json().catch(()=>null);
    if(!payload)return json(502,{error:"Respons layanan tidak dapat dibaca."});
    if(payload.success===false||payload.status===false)return json(502,{error:payload.message||"Layanan tidak berhasil memproses konten."});
    return json(200,payload);
  }catch(error){console.error("RAKXZ media tools error:",error);return json(502,{error:"Tidak dapat terhubung ke layanan tools. Coba lagi nanti."});}
}
