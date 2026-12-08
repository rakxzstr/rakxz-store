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
    const serviceType = "followers";
    const channelLink = String(body.channelLink || "").trim();
    const quantity = Number(body.quantity);

    const config = { min:10, max:20000, price:75 };
    if (!config) return json(400,{ok:false,error:"Jenis layanan tidak valid."});
    if (!Number.isInteger(quantity) || quantity < config.min || quantity > config.max)
      return json(400,{ok:false,error:"Jumlah pesanan di luar batas."});
    let parsed;
    try { parsed = new URL(channelLink); } catch {}
    if (!parsed || !["http:","https:"].includes(parsed.protocol) ||
        !["whatsapp.com","www.whatsapp.com"].includes(parsed.hostname) ||
        !parsed.pathname.startsWith("/channel/"))
      return json(400,{ok:false,error:"Link Saluran WhatsApp tidak valid."});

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
      p_requested_emoji:null
    });
    if (error) {
      const message = error.message || "";
      if (message.includes("Saldo wallet tidak mencukupi"))
        return json(400,{ok:false,error:"Saldo wallet tidak mencukupi. Silakan deposit terlebih dahulu."});
      if (message.includes("Web sedang tutup"))
        return json(403,{ok:false,error:"Web sedang tutup."});
      if (message.includes("Link Saluran")) return json(400,{ok:false,error:message});
      if (message.includes("Jumlah pesanan")) return json(400,{ok:false,error:message});
      return json(500,{ok:false,error:message || "Transaksi database gagal."});
    }
    if (!data?.ok) throw new Error("Transaksi tidak berhasil.");

    // Kirim notifikasi Telegram setelah transaksi database benar-benar sukses.
    // Kegagalan Telegram tidak membatalkan pesanan atau pemotongan saldo.
    try {
      const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
      const telegramChatId = process.env.TELEGRAM_CHAT_ID;
      if (telegramToken && telegramChatId) {
        const { data: profile } = await supabase
          .from("buyer_profiles")
          .select("username, display_name")
          .eq("user_id", authData.user.id)
          .maybeSingle();

        const safe = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
          "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[ch]);

        const notification = [
          "<b>RAKXZ STORE — ORDER SUNTIK SALURAN BARU</b>",
          "",
          "<b>ID Order:</b> <code>" + safe(data.order_id) + "</code>",
          "<b>Buyer:</b> " + safe(profile?.display_name || profile?.username || authData.user.email || "Buyer"),
          "<b>Layanan:</b> Suntik Pengikut Saluran",
          "<b>Link Saluran:</b> " + safe(channelLink),
          "<b>Jumlah:</b> " + quantity.toLocaleString("id-ID"),
          "<b>Total:</b> Rp" + Number(data.total_price || 0).toLocaleString("id-ID"),
          "<b>Status:</b> " + safe(data.status || "Pending"),
          "<b>Waktu:</b> " + new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
        ].join("\\n");

        const telegramResponse = await fetch(
          "https://api.telegram.org/bot" + telegramToken + "/sendMessage",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: notification,
              parse_mode: "HTML",
              disable_web_page_preview: true
            }),
            signal: AbortSignal.timeout(3000)
          }
        );
        const telegramResult = await telegramResponse.json();
        if (!telegramResponse.ok || !telegramResult.ok) {
          console.error("NOTIFIKASI ORDER WHATSAPP TELEGRAM GAGAL:", telegramResult);
        }
      } else {
        console.error("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diatur.");
      }
    } catch (telegramError) {
      console.error("NOTIFIKASI ORDER WHATSAPP TELEGRAM ERROR:", telegramError.message);
    }

    return json(200,{ok:true,orderId:data.order_id,total:data.total_price,balance:data.balance,status:data.status,message:"Pesanan berhasil dibuat dan saldo wallet telah dipotong."});
  } catch(error) {
    console.error("CREATE WHATSAPP SERVICE ORDER:",error);
    return json(500,{ok:false,error:"Gagal membuat pesanan layanan WhatsApp."});
  }
}
