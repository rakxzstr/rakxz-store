// NOKOS otomatis via Ditznesia. API key hanya ada di server (env DITZNESIA_API_KEY).
import { randomUUID } from "node:crypto";
import { db, json } from "./_shared.mjs";
import { sendReceipt } from "./_receipt.mjs";

const BASE = "https://www.ditznesia.com/api/dev";
const MARKUP = 1000;
const SERVERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
// Server 8 (WhatsApp siap pakai) dan 9 (multi layanan) tidak memakai negara.
const NO_COUNTRY = ["8", "9"];
const OPERATOR_SERVERS = ["1", "6", "7"];
const COLUMNS = "id,server,country_name,service_name,number,otp,sms_text,price,status,expires_at,created_at";

async function ditz(path, params = {}) {
  const key = process.env.DITZNESIA_API_KEY;
  if (!key) throw Object.assign(new Error("DITZNESIA_API_KEY belum diatur."), { rejected: true });
  const url = new URL(BASE + path);
  Object.entries({ ...params, apikey: key }).forEach(([k, v]) => url.searchParams.set(k, v));
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    // rejected = provider pasti menolak; selain itu hasilnya tidak diketahui.
    throw Object.assign(new Error(body?.detail || "Provider HTTP " + response.status),
      { rejected: [400, 401, 403, 404].includes(response.status) });
  }
  return body;
}

const list = body => Array.isArray(body) ? body : (body.data || []);
const realOtp = otp => otp && String(otp).toLowerCase() !== "waiting" ? String(otp) : null;
const must = ({ data, error }) => { if (error) throw error; return data; };

// Satu layanan bisa punya beberapa provider, jadi kuncinya gabungan keduanya.
const serviceKey = s => [s.id, s.produk, s.provider].map(v => v ?? "").join("|");

async function services(server, country) {
  return list(await ditz("/services", NO_COUNTRY.includes(server) ? { server } : { server, country }))
    .filter(s => Number(s.price) > 0 && (s.count === undefined || Number(s.count) > 0));
}

async function alertAdmin(text) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!token || !chat) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text })
  }).catch(() => {});
}

const refund = async (sb, id) => must(await sb.rpc("otp_refund", { p_id: id }));

async function sync(sb, order) {
  if (order.status === "ordering" && Date.now() - Date.parse(order.created_at) > 120000) {
    must(await sb.from("otp_orders").update({ status: "review" }).eq("id", order.id).eq("status", "ordering"));
    await alertAdmin("NOKOS perlu dicek manual: " + order.id);
    return;
  }
  if (!order.provider_order_id) return;
  const expired = order.expires_at && Date.now() > Date.parse(order.expires_at);
  if (order.status === "success" && expired) return;
  if (!["pending", "success"].includes(order.status)) return;

  const info = await ditz("/status", { id: order.provider_order_id });
  const otp = realOtp(info.otp);
  if (otp) {
    const changed = must(await sb.from("otp_orders")
      .update({ status: "success", otp, sms_text: info.sms_text || null })
      .eq("id", order.id).eq("status", "pending").is("refunded_at", null).select("id"));
    // Update bersyarat menjadi klaim atomik agar polling paralel tidak mengirim struk ganda.
    if (changed?.length) await sendReceipt("ORDER BERHASIL", [
      ["ID Order", "NKS-" + order.id.replace(/-/g, "").slice(0, 10).toUpperCase()],
      ["Produk", "NOKOS " + order.service_name], ["Negara", order.country_name],
      ["Total", "Rp" + Number(order.price).toLocaleString("id-ID")], ["Pembayaran", "Saldo wallet (LUNAS)"]
    ]);
  } else if (order.status === "pending") {
    if (info.status === "canceled") await refund(sb, order.id);
    else if (expired) {
      const result = await ditz("/cancel", { id: order.provider_order_id });
      if (result.status === "canceled") await refund(sb, order.id);
    }
  }
}

const RESERVE_ERRORS = {
  STORE_CLOSED: "Web sedang tutup.", INSUFFICIENT: "Saldo wallet tidak mencukupi.",
  TOO_MANY: "Maksimal 3 pesanan aktif. Selesaikan atau batalkan dulu.", duplicate: "Pesanan ini sudah diproses."
};

async function placeOrder(sb, userId, id, body) {
  const server = String(body.server || "");
  if (!SERVERS.includes(server)) return json(400, { error: "Server tidak tersedia." });

  let country = { code: "", name: "Tanpa negara" };
  if (!NO_COUNTRY.includes(server)) {
    country = list(await ditz("/countries", { server })).find(c => String(c.code) === String(body.country));
    if (!country) return json(400, { error: "Negara tidak tersedia." });
  }

  const keys = [...new Set((Array.isArray(body.services) ? body.services : []).map(String))];
  // Server 9: satu nomor untuk 2-3 layanan (dibatasi 3 pesanan aktif per pembeli).
  if (server === "9" ? keys.length < 2 || keys.length > 3 : keys.length !== 1) {
    return json(400, { error: server === "9" ? "Pilih 2 sampai 3 layanan." : "Pilih satu layanan." });
  }
  const available = await services(server, country.code);
  const picked = keys.map(k => available.find(s => serviceKey(s) === k));
  if (picked.some(s => !s)) return json(400, { error: "Stok layanan ini sedang habis." });
  // Harga selalu dihitung ulang di server, tidak percaya angka dari browser.
  const prices = picked.map(s => Math.ceil(Number(s.price)) + MARKUP);
  if (prices.reduce((a, b) => a + b, 0) !== Number(body.price)) {
    return json(409, { error: "Harga berubah. Pilih ulang layanannya." });
  }

  const rowIds = picked.map((_, i) => i === 0 ? id : randomUUID());
  for (let i = 0; i < picked.length; i++) {
    const { error } = await sb.rpc("otp_reserve", {
      p_id: rowIds[i], p_buyer_id: userId, p_server: server, p_country: country.name,
      p_service: picked[i].service_name, p_cost: prices[i] - MARKUP, p_price: prices[i]
    });
    if (error) {
      for (const done of rowIds.slice(0, i)) await refund(sb, done);
      const code = Object.keys(RESERVE_ERRORS).find(k => String(error.message).includes(k));
      if (code) return json(400, { error: RESERVE_ERRORS[code] });
      throw error;
    }
  }

  const activate = async (rowId, placed, number) => must(await sb.from("otp_orders").update({
    provider_order_id: String(placed.id), number: String(number), status: "pending",
    expires_at: new Date(Number(placed.expires_at_ms) || Date.now() + 20 * 60000).toISOString()
  }).eq("id", rowId));

  try {
    if (server === "9") {
      const result = await ditz("/order-multi", { produk: picked.map(s => s.id).join(",") });
      const unused = [...(result.orders || [])];
      if (!result.number || !unused.length) throw new Error("Respons order tidak lengkap.");
      for (let i = 0; i < picked.length; i++) {
        const at = unused.findIndex(o => o.service_name === picked[i].service_name);
        if (at >= 0) await activate(rowIds[i], unused.splice(at, 1)[0], result.number);
        // Tidak dibuat provider: kembalikan saldo layanan itu.
        else if (result.orders.length < picked.length) await refund(sb, rowIds[i]);
        else throw new Error("Respons order tidak cocok.");
      }
    } else {
      const service = picked[0];
      const params = { server, produk: service.produk ?? service.id };
      if (!NO_COUNTRY.includes(server)) params.country = country.code;
      if (service.provider !== undefined && server !== "8") params.provider = service.provider;
      if (OPERATOR_SERVERS.includes(server)) params.operator = "any";
      const result = await ditz("/order", params);
      const placed = Array.isArray(result) ? result[0] : result;
      if (!placed?.id || !placed?.number) throw new Error("Respons order tidak lengkap.");
      await activate(rowIds[0], placed, placed.number);
    }
    return json(200, { ok: true });
  } catch (e) {
    console.error("OTP order:", e.message);
    if (e.rejected) {
      for (const rowId of rowIds) await refund(sb, rowId);
      return json(400, { error: "Nomor gagal dipesan. Saldo sudah dikembalikan." });
    }
    for (const rowId of rowIds) {
      must(await sb.from("otp_orders").update({ status: "review" }).eq("id", rowId).eq("status", "ordering"));
    }
    await alertAdmin("NOKOS perlu dicek manual (hasil order tidak pasti): " + rowIds.join(", "));
    return json(502, { error: "Pesanan sedang dicek admin. Jangan pesan ulang dulu." });
  }
}

export async function handler(event) {
  try {
    const token = String(event.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
    const sb = db();
    const { data: auth, error: authError } = await sb.auth.getUser(token);
    if (authError || !auth?.user) return json(401, { error: "Sesi login tidak valid." });
    const userId = auth.user.id;
    const q = event.queryStringParameters || {};

    if (event.httpMethod === "GET") {
      if (["countries", "services"].includes(q.action) && !SERVERS.includes(q.server)) {
        return json(400, { error: "Server tidak tersedia." });
      }
      if (q.action === "countries") {
        const countries = list(await ditz("/countries", { server: q.server }));
        return json(200, { countries: countries.map(c => ({ code: c.code, name: c.name, flag: c.flag })) });
      }
      if (q.action === "services") {
        return json(200, { services: (await services(q.server, String(q.country || ""))).map(s =>
          ({ id: serviceKey(s), name: s.service_name, price: Math.ceil(Number(s.price)) + MARKUP,
            stock: s.count === undefined ? null : Number(s.count),
            rate: s.rate_sms == null ? null : Number(s.rate_sms) })) });
      }
      if (q.action === "sync") {
        const activeOrders = must(await sb.from("otp_orders").select(COLUMNS + ",provider_order_id")
          .eq("buyer_id", userId).in("status", ["ordering", "pending", "success"]).order("created_at", { ascending: false }).limit(10));
        await Promise.all(activeOrders.map(order =>
          sync(sb, order).catch(e => console.error("OTP sync:", e.message))
        ));
        return json(200, { ok: true });
      }
      const rows = () => sb.from("otp_orders").select(COLUMNS + ",provider_order_id")
        .eq("buyer_id", userId).order("created_at", { ascending: false }).limit(10);
      // Saldo dan riwayat diambil langsung dari database, tanpa menunggu provider OTP.
      const [walletResult, orderResult] = await Promise.all([
        sb.from("buyer_wallets").select("balance").eq("user_id", userId).maybeSingle(),
        rows()
      ]);
      const wallet = must(walletResult);
      const orderList = must(orderResult);
      return json(200, {
        balance: Number(wallet?.balance || 0),
        orders: orderList.map(({ provider_order_id, ...o }) => o)
      });
    }

    if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
    const body = JSON.parse(event.body || "{}");
    const id = String(body.id || "");
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return json(400, { error: "ID tidak valid." });

    if (body.action === "order") return await placeOrder(sb, userId, id, body);

    const order = must(await sb.from("otp_orders").select("*").eq("id", id).eq("buyer_id", userId).maybeSingle());
    if (!order?.provider_order_id) return json(404, { error: "Pesanan tidak ditemukan." });

    if (body.action === "cancel") {
      if (order.status !== "pending") return json(400, { error: "Pesanan ini tidak bisa dibatalkan." });
      // Cek dulu: OTP yang baru masuk tidak boleh direfund.
      await sync(sb, order);
      const fresh = must(await sb.from("otp_orders").select("status").eq("id", id).single());
      if (fresh.status !== "pending") return json(200, { ok: true });
      const result = await ditz("/cancel", { id: order.provider_order_id });
      if (result.status !== "canceled") return json(400, { error: "Belum bisa dibatalkan." });
      await refund(sb, id);
      return json(200, { ok: true });
    }
    if (body.action === "request-code") {
      if (order.server !== "8" || order.status !== "pending") return json(400, { error: "Tidak tersedia." });
      await ditz("/request-code", { id: order.provider_order_id });
      return json(200, { ok: true });
    }
    if (body.action === "resend") {
      if (order.status !== "success" || Date.now() > Date.parse(order.expires_at)) {
        return json(400, { error: "Kirim ulang tidak tersedia." });
      }
      await ditz("/resend", { id: order.provider_order_id });
      return json(200, { ok: true });
    }
    return json(400, { error: "Aksi tidak dikenal." });
  } catch (error) {
    console.error("OTP:", error.message);
    return json(error.rejected ? 400 : 500, { error: error.rejected ? error.message : "Layanan NOKOS sedang bermasalah. Coba lagi." });
  }
}
