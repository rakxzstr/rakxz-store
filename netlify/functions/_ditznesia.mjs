// Suntik Sosmed (tabel ditz_orders). API key hanya ada di server.
import { db, json } from "./_shared.mjs";
import { sendReceipt } from "./_receipt.mjs";

const BASE = "https://www.ditznesia.com/api/dev";
export const MARKUP = 1000;
export const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function ditz(path, params = {}) {
  const key = process.env.DITZNESIA_API_KEY;
  if (!key) throw Object.assign(new Error("DITZNESIA_API_KEY belum diatur."), { rejected: true });
  const url = new URL(BASE + path);
  Object.entries({ ...params, apikey: key }).forEach(([k, v]) => url.searchParams.set(k, v));
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const detail = String(body?.detail || "Provider HTTP " + response.status);
    // rejected = provider pasti menolak; selain itu hasilnya tidak diketahui.
    throw Object.assign(new Error(detail), {
      rejected: [400, 401, 403, 404].includes(response.status) ||
        (response.status === 503 && /maintenance/i.test(detail))
    });
  }
  return body;
}

// Daftar bisa dibungkus dengan nama yang berbeda tergantung endpoint.
export const list = b => Array.isArray(b) ? b : (b?.data || b?.services || b?.platforms || b?.orders || []);
const must = ({ data, error }) => { if (error) throw error; return data; };

async function alertAdmin(text) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!token || !chat) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text }), signal: AbortSignal.timeout(5000)
  }).catch(() => {});
}

const refund = async (sb, id, amount = null, status = "refunded") =>
  must(await sb.rpc("ditz_refund", { p_id: id, p_amount: amount, p_status: status }));

// Samakan status pesanan aktif dengan provider, sekaligus refund yang gagal.
export async function sync(sb, userId, kind) {
  const active = must(await sb.from("ditz_orders").select("*").eq("buyer_id", userId).eq("kind", kind)
    .is("refunded_at", null).not("status", "in", "(success,completed,review)"));
  for (const order of active) {
    if (!order.provider_order_id && Date.now() - Date.parse(order.created_at) > 120000) {
      must(await sb.from("ditz_orders").update({ status: "review" }).eq("id", order.id).eq("status", "ordering"));
      await alertAdmin("Pesanan perlu dicek manual: " + order.id);
    }
  }
  if (!active.some(o => o.provider_order_id)) return;
  const remote = list(await ditz("/smm-orders", { limit: 100 }));
  for (const order of active) {
    const info = remote.find(r => String(r.id) === order.provider_order_id);
    if (!info) continue;
    const status = String(info.status || "").toLowerCase();
    if (["canceled", "failed"].includes(status)) await refund(sb, order.id, null, status);
    else if (["partial", "refunded"].includes(status)) {
      const remains = Number(info.remains);
      if (kind === "smm" && info.remains != null && remains > 0 && remains < order.quantity) {
        // Sisa yang tidak terkirim dikembalikan; biaya layanan Rp1.000 tidak.
        await refund(sb, order.id, Math.floor((order.price - MARKUP) * remains / order.quantity), status);
      } else if (status === "refunded") await refund(sb, order.id, null, status);
      else {
        must(await sb.from("ditz_orders").update({ status: "review" }).eq("id", order.id));
        await alertAdmin("Pesanan partial perlu dicek manual: " + order.id);
      }
    } else if (status) {
      const changed = must(await sb.from("ditz_orders").update({
        status, result: info.data ? String(info.data).slice(0, 500) : order.result
      }).eq("id", order.id).eq("status", order.status).is("refunded_at", null).select("id"));
      if (changed?.length && ["success", "completed"].includes(status)) {
        await sendReceipt("ORDER BERHASIL", [
          ["ID Order", "SMM-" + order.id.replace(/-/g, "").slice(0, 10).toUpperCase()],
          ["Produk", "SUNTIK SOSMED — " + order.name],
          ["Tujuan", order.target],
          ["Jumlah", order.quantity],
          ["Total", "Rp" + Number(order.price).toLocaleString("id-ID")],
          ["Pembayaran", "Saldo wallet (LUNAS)"]
        ]);
      }
    }
  }
}

const RESERVE_ERRORS = {
  STORE_CLOSED: "Web sedang tutup.",
  INSUFFICIENT: "Saldo wallet tidak mencukupi. Silakan deposit terlebih dahulu.",
  duplicate: "Pesanan ini sudah diproses. Cek daftar pesanan."
};

// Potong saldo dulu, baru pesan ke provider. Gagal pasti = refund; tidak pasti = dicek admin.
export async function placeOrder(sb, order, path, params) {
  const { error } = await sb.rpc("ditz_reserve", {
    p_id: order.id, p_buyer_id: order.userId, p_kind: order.kind, p_name: order.name,
    p_target: order.target, p_quantity: order.quantity, p_price: order.price
  });
  if (error) {
    const code = Object.keys(RESERVE_ERRORS).find(k => String(error.message).includes(k));
    if (code) return json(400, { error: RESERVE_ERRORS[code] });
    throw error;
  }
  try {
    const result = await ditz(path, params);
    if (!result?.id) throw new Error("Respons order tidak lengkap.");
    must(await sb.from("ditz_orders").update({
      provider_order_id: String(result.id), status: String(result.status || "pending").toLowerCase()
    }).eq("id", order.id));
    await alertAdmin(`RAKXZ STORE — PESANAN BARU\n${order.name}\nTujuan: ${order.target}\nJumlah: ${order.quantity}\nTotal: Rp${order.price.toLocaleString("id-ID")}`);
    return json(200, { ok: true });
  } catch (e) {
    console.error("Ditznesia order:", e.message);
    if (e.rejected) {
      await refund(sb, order.id, null, "failed");
      return json(400, { error: "Pesanan ditolak penyedia. Saldo sudah dikembalikan." });
    }
    must(await sb.from("ditz_orders").update({ status: "review" }).eq("id", order.id).eq("status", "ordering"));
    await alertAdmin("Hasil order tidak pasti, cek manual: " + order.id);
    return json(502, { error: "Pesanan sedang dicek admin. Jangan pesan ulang dulu." });
  }
}

// Kerangka endpoint: wajib login, daftar pesanan sendiri, lalu aksi khusus layanan.
export function createHandler(kind, { get, post }) {
  return async event => {
    try {
      const token = String(event.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
      if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
      const sb = db();
      const { data: auth, error } = await sb.auth.getUser(token);
      if (error || !auth?.user) return json(401, { error: "Sesi login tidak valid." });
      const userId = auth.user.id;
      const q = event.queryStringParameters || {};

      if (event.httpMethod === "GET") {
        if (q.action === "orders") {
          await sync(sb, userId, kind).catch(e => console.error("Ditznesia sync:", e.message));
          return json(200, { orders: must(await sb.from("ditz_orders")
            .select("id,name,target,quantity,price,status,result,refunded,created_at")
            .eq("buyer_id", userId).eq("kind", kind).order("created_at", { ascending: false }).limit(10)) });
        }
        return await get(q);
      }
      if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
      const body = JSON.parse(event.body || "{}");
      return await post(body, { sb, userId });
    } catch (error) {
      console.error("Ditznesia:", error.message);
      return json(error.rejected ? 400 : 500, { error: error.rejected ? error.message : "Layanan sedang bermasalah. Coba lagi." });
    }
  };
}
