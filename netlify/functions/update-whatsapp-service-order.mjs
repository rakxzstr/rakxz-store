import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405,{ok:false,error:"Metode tidak diizinkan."});
  if (!(await isAdmin(event))) return json(401,{ok:false,error:"Sesi admin tidak valid."});
  try {
    const body = JSON.parse(event.body || "{}");
    const id = Number(body.id);
    const status = String(body.status || "");
    const startingCount = body.startingCount === "" || body.startingCount == null ? null : Number(body.startingCount);
    const successfulCount = body.deliveredCount === "" || body.deliveredCount == null ? null : Number(body.deliveredCount);
    if (!Number.isSafeInteger(id) || id <= 0) return json(400,{ok:false,error:"ID pesanan tidak valid."});
    if (!["Pending","Processing","Berhasil"].includes(status)) return json(400,{ok:false,error:"Status tidak valid."});
    for (const value of [startingCount, successfulCount]) {
      if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 1000000000))
        return json(400,{ok:false,error:"Jumlah statistik tidak valid."});
    }
    const supabase = db();
    const {data,error} = await supabase.from("whatsapp_service_orders")
      .update({status,starting_count:startingCount,successful_count:successfulCount,updated_at:new Date().toISOString()})
      .eq("id",id)
      .select("id,order_id,status,starting_count,successful_count")
      .single();
    if (error) throw error;
    return json(200,{ok:true,order:data,message:"Detail pesanan WhatsApp berhasil diperbarui."});
  } catch(error) {
    console.error("UPDATE WHATSAPP SERVICE ORDER:",error);
    return json(500,{ok:false,error:"Gagal memperbarui pesanan WhatsApp."});
  }
}
