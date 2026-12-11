import { json } from "./_shared.mjs";

const HOSTS = {
  ytmp4: ["youtube.com","youtu.be"],
  ig: ["instagram.com"]
};
function validUrl(value, hosts = null) {
  try {
    const u = new URL(value);
    if (!["http:","https:"].includes(u.protocol) || u.username || u.password) return false;
    if (hosts && !hosts.some(host => u.hostname === host || u.hostname.endsWith("."+host))) return false;
    if (!hosts && (u.hostname === "localhost" || u.hostname.endsWith(".local") || /^(127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname))) return false;
    return true;
  } catch { return false; }
}
export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405,{error:"Method tidak diizinkan."});
  const q=event.queryStringParameters||{};
  const tool=String(q.tool||"");
  if(!["ytmp4","ig","upscale1","hd"].includes(tool)) return json(400,{error:"Tools tidak dikenal."});
  const source=tool==="hd"?String(q.image||""):String(q.url||"");
  if(!validUrl(source,HOSTS[tool]||null)) return json(400,{error:"URL tidak valid untuk tools ini."});
  const endpoint=new URL("https://api.nexadev.my.id"+({
    ytmp4:"/api/ytmp4",ig:"/api/ig",upscale1:"/api/upscale1",hd:"/tools/hd/"
  })[tool]);
  endpoint.searchParams.set(tool==="hd"?"image":"url",source);
  if(tool==="ytmp4"){
    const type=String(q.type||"video"),quality=String(q.quality||"720p");
    if(!["video","audio"].includes(type))return json(400,{error:"Tipe media harus video atau audio."});
    if(!["360p","720p","1080p"].includes(quality))return json(400,{error:"Kualitas tidak tersedia."});
    endpoint.searchParams.set("type",type);endpoint.searchParams.set("quality",quality);
  }
  if(tool==="upscale1"){
    const resolution=String(q.resolusi||"4");
    if(!["2","4","8"].includes(resolution))return json(400,{error:"Resolusi harus 2, 4, atau 8."});
    endpoint.searchParams.set("resolusi",resolution);
  }
  try{
    const response=await fetch(endpoint.toString(),{headers:{Accept:"application/json, image/*"},cache:"no-store",signal:AbortSignal.timeout(90000)});
    const contentType=response.headers.get("content-type")||"";
    if(!response.ok)return json(response.status===429?429:502,{error:"Layanan Nexa gagal memproses permintaan ("+response.status+")."});
    if(contentType.startsWith("image/") || contentType.includes("application/octet-stream")){
      const bytes=Buffer.from(await response.arrayBuffer());
      if(bytes.length>15*1024*1024)return json(413,{error:"Ukuran hasil gambar terlalu besar."});
      return {statusCode:200,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify({imageBase64:bytes.toString("base64"),contentType})};
    }
    const payload=await response.json().catch(()=>null);
    if(!payload)return json(502,{error:"Respons layanan tidak dapat dibaca."});
    if(payload.success===false||payload.status===false)return json(502,{error:payload.message||"Layanan tidak berhasil memproses konten."});
    if(payload.data && typeof payload.data==="object" && payload.data.imageBase64)return json(200,payload);
    return json(200,payload);
  }catch(error){
    console.error("RAKXZ media tools error:",error);
    return json(502,{error:"Tidak dapat terhubung ke layanan tools. Coba lagi nanti."});
  }
}
