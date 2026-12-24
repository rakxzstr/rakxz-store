// NOKOS otomatis via Ditznesia. API key hanya ada di server (env DITZNESIA_API_KEY).
import { db, json } from "./_shared.mjs";

const BASE = "https://www.ditznesia.com/api/dev";
const MARKUP = 1000;
// Server 8 dan 9 punya alur order berbeda, jadi belum didukung.
const SERVERS = ["1", "2", "3", "4", "5", "6", "7", "10"];
const OPERATOR_SERVERS = ["1", "6", "7"];
const COLUMNS = "id,country_name,service_name,number,otp,sms_text,price,status,expires_at,created_at";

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
const serviceKey = s => `${s.produk ?? s.id}|${s.provider ?? ""}`;

async function services(server, country) {
  return list(await ditz("/services", { server, country }))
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
    must(await sb.from("otp_orders")
      .update({ status: "success", otp, sms_text: info.sms_text || null })
      .eq("id", order.id).is("refunded_at", null));
  } else if (order.status === "pending") {
    if (info.status === "canceled") await refund(sb, order.id);
    else if (expired) {
      const result = await ditz("/cancel", { id: order.provider_order_id });
      if (result.status === "canceled") await refund(sb, order.id);
    }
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
            stock: s.count === undefined ? null : Number(s.count) })) });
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

    if (body.action === "order") {
      const server = String(body.server);
      if (!SERVERS.includes(server)) return json(400, { error: "Server tidak tersedia." });
      const countries = list(await ditz("/countries", { server }));
      const country = countries.find(c => String(c.code) === String(body.country));
      if (!country) return json(400, { error: "Negara tidak tersedia." });
      // Harga selalu dihitung ulang di server, tidak percaya angka dari browser.
      const service = (await services(server, country.code)).find(s => serviceKey(s) === String(body.serviceId));
      if (!service) return json(400, { error: "Stok aplikasi ini sedang habis." });
      const cost = Math.ceil(Number(service.price));
      const price = cost + MARKUP;
      if (price !== Number(body.price)) return json(409, { error: "Harga berubah. Pilih ulang aplikasinya." });

      const { error } = await sb.rpc("otp_reserve", {
        p_id: id, p_buyer_id: userId, p_server: server, p_country: country.name,
        p_service: service.service_name, p_cost: cost, p_price: price
      });
      if (error) {
        const known = {
          STORE_CLOSED: "Web sedang tutup.", INSUFFICIENT: "Saldo wallet tidak mencukupi.",
          TOO_MANY: "Maksimal 3 nomor aktif. Selesaikan atau batalkan dulu.", duplicate: "Pesanan ini sudah diproses."
        };
        const code = Object.keys(known).find(k => String(error.message).includes(k));
        if (code) return json(400, { error: known[code] });
        throw error;
      }

      try {
        const params = { server, country: country.code, produk: service.produk ?? service.id };
        if (service.provider !== undefined) params.provider = service.provider;
        if (OPERATOR_SERVERS.includes(server)) params.operator = "any";
        const result = await ditz("/order", params);
        const placed = Array.isArray(result) ? result[0] : result;
        if (!placed?.id || !placed?.number) throw new Error("Respons order tidak lengkap.");
        must(await sb.from("otp_orders").update({
          provider_order_id: String(placed.id), number: String(placed.number), status: "pending",
          expires_at: new Date(Number(placed.expires_at_ms) || Date.now() + 20 * 60000).toISOString()
        }).eq("id", id));
        return json(200, { ok: true });
      } catch (e) {
        console.error("OTP order:", e.message);
        if (e.rejected) {
          await refund(sb, id);
          return json(400, { error: "Nomor gagal dipesan. Saldo sudah dikembalikan." });
        }
        must(await sb.from("otp_orders").update({ status: "review" }).eq("id", id));
        await alertAdmin("NOKOS perlu dicek manual (hasil order tidak pasti): " + id);
        return json(502, { error: "Pesanan sedang dicek admin. Jangan pesan ulang dulu." });
      }
    }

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
