import { json } from "./_shared.mjs";

function isPublicHttpUrl(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return false;
    return true;
  } catch { return false; }
}

export async function handler(event) {
  if (event.httpMethod !== "GET") return json(405, {ok:false,error:"Method tidak diizinkan."});
  const targetUrl = String(event.queryStringParameters?.url || "").trim();
  const device = String(event.queryStringParameters?.device || "tablet").toLowerCase();
  if (!targetUrl || targetUrl.length > 2000 || !isPublicHttpUrl(targetUrl)) return json(400, {ok:false,error:"Masukkan URL website publik yang valid (HTTP/HTTPS)."});
  if (!["desktop","mobile","tablet"].includes(device)) return json(400, {ok:false,error:"Device harus desktop, mobile, atau tablet."});
  try {
    const endpoint = new URL("https://api.nexadev.my.id/api/ss");
    endpoint.searchParams.set("url", targetUrl);
    endpoint.searchParams.set("device", device);
    const response = await fetch(endpoint.toString(), {headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(60000)});
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.status === false || payload.success === false) {
      console.error("Nexa screenshot API error:", response.status, payload);
      return json(response.status === 429 ? 429 : 502, {ok:false,error:payload?.message || "Layanan screenshot sedang gagal. Coba lagi nanti."});
    }
    const data = payload.data ?? payload.result ?? payload;
    const image = typeof data === "string" ? data : data?.image || data?.image_url || data?.screenshot || data?.url || data?.result || data?.base64;
    if (!image) {
      console.error("Nexa screenshot response shape:", payload);
      return json(502, {ok:false,error:"Respons API tidak berisi gambar screenshot yang dikenali."});
    }
    return json(200, {ok:true,url:targetUrl,device,image});
  } catch (error) {
    console.error("Nexa screenshot proxy:", error);
    return json(502, {ok:false,error:"Tidak dapat terhubung ke layanan screenshot. Coba lagi nanti."});
  }
}
