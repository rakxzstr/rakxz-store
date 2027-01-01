// Produk otomatis via Ditznesia: tp = game, pd = pulsa/data, ap = premium, vc = voucher.
// Tagihan (bl) belum dipasang: nominal tagihannya harus diverifikasi dulu agar saldo tidak salah potong.
import { randomUUID, randomInt } from "node:crypto";
import { db, json } from "./_shared.mjs";
import { sendReceipt } from "./_receipt.mjs";
import { gameLogo } from "./_gamelogo.mjs";

const BASE = "https://www.ditznesia.com/api/dev";
const MARKUP = 1000;
const KINDS = ["tp", "pd", "ap", "vc"];
const LABEL = { tp: "TOP UP GAME", pd: "PULSA & DATA", ap: "APLIKASI PREMIUM", vc: "VOUCHER" };

async function ditz(path, params = {}) {
  const key = process.env.DITZNESIA_API_KEY;
  if (!key) throw Object.assign(new Error("DITZNESIA_API_KEY belum diatur."), { rejected: true });
  const url = new URL(BASE + path);
  Object.entries({ ...params, apikey: key }).forEach(([k, v]) => url.searchParams.set(k, v));
  const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    // rejected = provider pasti menolak; selain itu hasilnya tidak diketahui.
    throw Object.assign(new Error(body?.detail || "Provider HTTP " + response.status),
      { rejected: [400, 401, 403, 404].includes(response.status) });
  }
  return body;
}

const list = b => Array.isArray(b) ? b : (b.data || b.products || b.games || b.orders || []);
const must = ({ data, error }) => { if (error) throw error; return data; };
const available = p => !/(off|empty|habis|gangguan|nonaktif|inactive|false)/i.test(String(p.status ?? "")) &&
  !(p.stock !== undefined && p.stock !== null && Number(p.stock) <= 0);

async function products(kind) {
  const raw = list(await (kind === "tp" ? ditz("/tp-products") : ditz("/ap-products", { k: kind })));
  return raw.filter(p => p.code && Number(p.price) > 0 && available(p)).map(p => ({
    code: String(p.code),
    name: String(p.name ?? p.product_name ?? p.code),
    group: String(p.game ?? p.brand ?? p.category ?? p.provider ?? "Lainnya"),
    image: /^https:\/\//.test(p.image ?? p.logo ?? p.icon ?? "") ? (p.image ?? p.logo ?? p.icon) : "",
    cost: Math.ceil(Number(p.price)),
    price: Math.ceil(Number(p.price)) + MARKUP,
    needZone: Boolean(p.need_zone),
    checkName: Boolean(p.check_name ?? p.validate)
  }));
}

async function providerState(order) {
  if (order.kind === "tp") {
    return list(await ditz("/tp-orders", { limit: 100 })).find(o => String(o.id) === order.provider_order_id);
  }
  const body = await ditz("/ap-status", { k: order.kind, id: order.provider_order_id });
  return body.status ? body : body.data;
}

async function sync(sb, order) {
  if (order.status === "ordering" && Date.now() - Date.parse(order.created_at) > 120000) {
    must(await sb.from("ppob_orders").update({ status: "review" }).eq("id", order.id).eq("status", "ordering"));
    await sendReceipt("PERLU DICEK MANUAL", [["ID Order", order.order_id], ["Produk", order.name]]);
    return;
  }
  if (order.status !== "processing" || !order.provider_order_id) return;
  const info = await providerState(order);
  const status = String(info?.status || "").toLowerCase();
  if (status === "refunded") {
    must(await sb.rpc("ppob_refund", { p_id: order.id }));
    return;
  }
  if (status !== "success") return;
  const sn = info.data == null ? "" : typeof info.data === "string" ? info.data : JSON.stringify(info.data);
  must(await sb.from("ppob_orders").update({ status: "success", sn }).eq("id", order.id).eq("status", "processing"));
  // Diklaim dulu supaya struk tidak terkirim dua kali.
  const claimed = must(await sb.from("ppob_orders").update({ receipt_sent_at: new Date().toISOString() })
    .eq("id", order.id).eq("status", "success").is("receipt_sent_at", null).select("id"));
  if (!claimed?.length) return;
  const sent = await sendReceipt("ORDER BERHASIL", [
    ["ID Order", order.order_id], ["Kategori", LABEL[order.kind]], ["Produk", order.name],
    ["Tujuan", [order.target, order.zone].filter(Boolean).join(" / ") || "-"],
    ["Total", "Rp" + Number(order.price).toLocaleString("id-ID")], ["Pembayaran", "Saldo wallet (LUNAS)"]
  ]);
  if (!sent) must(await sb.from("ppob_orders").update({ receipt_sent_at: null }).eq("id", order.id));
}

const ERRORS = { STORE_CLOSED: "Web sedang tutup.", INSUFFICIENT: "Saldo wallet tidak mencukupi.", duplicate: "Pesanan ini sudah diproses." };

async function placeOrder(sb, userId, body) {
  const id = String(body.id || "");
  const kind = String(body.kind || "");
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) || !KINDS.includes(kind)) {
    return json(400, { error: "Data pesanan tidak valid." });
  }
  const item = (await products(kind)).find(p => p.code === String(body.code));
  if (!item) return json(400, { error: "Produk sedang tidak tersedia." });
  // Harga selalu dihitung ulang di server.
  if (item.price !== Number(body.price)) return json(409, { error: "Harga berubah. Muat ulang halaman." });
  const needTarget = kind === "tp" || kind === "pd";
  const target = needTarget ? String(body.target || "").trim() : "";
  const zone = item.needZone ? String(body.zone || "").trim() : "";
  if (needTarget && !/^[\w.#@+-]{3,60}$/.test(target)) return json(400, { error: "Nomor / ID tujuan tidak valid." });
  if (item.needZone && !/^[\w-]{1,20}$/.test(zone)) return json(400, { error: "Zone ID wajib diisi." });

  const orderId = "RKZ-" + String(randomInt(0, 1e10)).padStart(10, "0");
  const { error } = await sb.rpc("ppob_reserve", {
    p_id: id, p_order_id: orderId, p_buyer_id: userId, p_kind: kind, p_code: item.code, p_name: item.name,
    p_category: item.group, p_target: target, p_zone: zone, p_cost: item.cost, p_price: item.price
  });
  if (error) {
    const code = Object.keys(ERRORS).find(k => String(error.message).includes(k));
    if (code) return json(400, { error: ERRORS[code] });
    throw error;
  }

  try {
    const params = kind === "tp" ? { code: item.code, target, zone }
      : kind === "pd" ? { k: kind, code: item.code, target }
      : kind === "ap" ? { k: kind, code: item.code, qty: 1 }
      : { k: kind, code: item.code };
    const result = await ditz(kind === "tp" ? "/tp-order" : "/ap-order", params);
    const providerId = result.id ?? result.data?.id;
    if (!providerId) throw new Error("Respons order tidak lengkap.");
    must(await sb.from("ppob_orders").update({ provider_order_id: String(providerId), status: "processing" }).eq("id", id));
    return json(200, { ok: true, orderId });
  } catch (e) {
    console.error("PPOB order:", e.message);
    if (e.rejected) {
      must(await sb.rpc("ppob_refund", { p_id: id }));
      return json(400, { error: "Pesanan ditolak penyedia. Saldo sudah dikembalikan." });
    }
    must(await sb.from("ppob_orders").update({ status: "review" }).eq("id", id).eq("status", "ordering"));
    await sendReceipt("PERLU DICEK MANUAL", [["ID Order", orderId], ["Produk", item.name]]);
    return json(502, { error: "Pesanan sedang dicek admin. Jangan pesan ulang dulu." });
  }
}

export async function handler(event) {
  try {
    const q = event.queryStringParameters || {};
    // Webhook tidak punya tanda tangan, jadi isinya tidak dipercaya: hanya pemicu cek status ke provider.
    if (q.action === "webhook") {
      if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
      const providerId = String(JSON.parse(event.body || "{}").order_id ?? "");
      if (!providerId) return json(200, { ok: true });
      const sb = db();
      const rows = must(await sb.from("ppob_orders").select("*").eq("provider_order_id", providerId).eq("status", "processing"));
      for (const order of rows || []) await sync(sb, order);
      return json(200, { ok: true });
    }
    // Ikon game untuk <img src>; disimpan di CDN supaya Google Play jarang dipanggil.
    if (event.httpMethod === "GET" && q.action === "logo") {
      const name = String(q.game || "").trim().slice(0, 60);
      const image = name ? await gameLogo(name).catch(() => "") : "";
      return { statusCode: image ? 302 : 404, body: "", headers: {
        ...(image ? { Location: image } : {}),
        "Cache-Control": image ? "public, s-maxage=604800, max-age=86400" : "public, max-age=600"
      } };
    }
    if (event.httpMethod === "GET" && q.action === "products") {
      if (!KINDS.includes(q.kind)) return json(400, { error: "Kategori tidak tersedia." });
      return json(200, { products: (await products(q.kind)).map(({ cost, ...p }) => p) });
    }

    const token = String(event.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });
    const sb = db();
    const { data: auth, error: authError } = await sb.auth.getUser(token);
    if (authError || !auth?.user) return json(401, { error: "Sesi login tidak valid." });

    if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
    const body = JSON.parse(event.body || "{}");
    if (body.action === "order") return await placeOrder(sb, auth.user.id, body);
    if (body.action === "check") {
      if (!["tp", "pd"].includes(body.kind)) return json(400, { error: "Tidak tersedia." });
      const params = { code: String(body.code || ""), target: String(body.target || "") };
      const info = body.kind === "tp"
        ? await ditz("/tp-check", { ...params, zone: String(body.zone || "") })
        : await ditz("/ap-validate", { ...params, k: body.kind });
      return json(200, { name: String(info.name ?? info.nickname ?? info.username ?? info.data?.name ?? "") });
    }
    return json(400, { error: "Aksi tidak dikenal." });
  } catch (error) {
    console.error("PPOB:", error.message);
    return json(error.rejected ? 400 : 500, { error: error.rejected ? error.message : "Layanan sedang bermasalah. Coba lagi." });
  }
}

export { sync };
