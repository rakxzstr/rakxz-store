import { db, json } from "./_shared.mjs";
import { randomBytes } from "node:crypto";

function bearer(event) {
  const value = event.headers?.authorization || event.headers?.Authorization || "";
  return value.replace(/^Bearer\s+/i, "").trim();
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405,{ok:false,error:"Metode tidak diizinkan."});
  try {
    const token = bearer(event);
    if (!token) return json(401,{ok:false,error:"Silakan login terlebih dahulu."});
    const body = JSON.parse(event.body || "{}");
    const serviceType = String(body.serviceType || "");
    const channelLink = String(body.channelLink || "").trim();
    const quantity = Number(body.quantity);
    const emoji = String(body.emoji || "").trim();

    const config = {
      followers: { min:10, max:20000, price:75 },
      reactions: { min:1, max:10000, price:80 }
    }[serviceType];
    if (!config) return json(400,{ok:false,error:"Jenis layanan tidak valid."});
    if (!Number.isInteger(quantity) || quantity < config.min || quantity > config.max)
      return json(400,{ok:false,error:"Jumlah pesanan di luar batas."});
    let parsed;
    try { parsed = new URL(channelLink); } catch {}
    if (!parsed || !["http:","https:"].includes(parsed.protocol) ||
        !["whatsapp.com","www.whatsapp.com"].includes(parsed.hostname) ||
        !parsed.pathname.startsWith("/channel/"))
      return json(400,{ok:false,error:"Link Saluran WhatsApp tidak valid."});
    if (serviceType === "reactions" && (!emoji || emoji.length > 20))
      return json(400,{ok:false,error:"Request emoji wajib diisi."});

    const supabase = db();
    const {data: authData,error:authError} = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return json(401,{ok:false,error:"Sesi login tidak valid."});

    const orderId = "WAS-" + randomBytes(8).toString("hex").toUpperCase();
    const {data,error} = await supabase.rpc("create_whatsapp_service_order",{
      p_buyer_id:authData.user.id,
      p_order_id:orderId,
      p_service_type:serviceType,
      p_channel_link:channelLink,
      p_quantity:quantity,
      p_emoji:serviceType === "reactions" ? emoji : null
    });
    if (error) {
      const message = error.message || "";
      if (message.includes("Saldo wallet tidak mencukupi"))
        return json(400,{ok:false,error:"Saldo wallet tidak mencukupi. Silakan deposit terlebih dahulu."});
      if (message.includes("Web sedang tutup"))
        return json(403,{ok:false,error:"Web sedang tutup."});
      if (message.includes("Link Saluran")) return json(400,{ok:false,error:message});
      if (message.includes("Jumlah pesanan")) return json(400,{ok:false,error:message});
      if (message.includes("Request emoji")) return json(400,{ok:false,error:message});
      return json(500,{ok:false,error:message || "Transaksi database gagal."});
    }
    if (!data?.ok) throw new Error("Transaksi tidak berhasil.");
    return json(200,{ok:true,orderId:data.order_id,total:data.total_price,balance:data.balance,status:data.status,message:"Pesanan berhasil dibuat dan saldo wallet telah dipotong."});
  } catch(error) {
    console.error("CREATE WHATSAPP SERVICE ORDER:",error);
    return json(500,{ok:false,error:"Gagal membuat pesanan layanan WhatsApp."});
  }
}
