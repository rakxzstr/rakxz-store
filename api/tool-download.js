// Meneruskan file hasil tools sebagai unduhan, untuk server asal yang menolak diambil langsung oleh browser.
import http from "node:http";
import https from "node:https";
import net from "node:net";
import dns from "node:dns";
import { db, isAdmin } from "../netlify/functions/_shared.mjs";

const MAX_BYTES = 100 * 1024 * 1024;

// Alamat internal tidak boleh dijangkau lewat server ini.
const blocked = new net.BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]]) {
  blocked.addSubnet(ip, bits, "ipv4");
}
// Untuk IPv6 hanya alamat publik (2000::/3) yang diizinkan.
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

export function isPublic(address) {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return publicV6.check(address, "ipv6");
  return false;
}

function safeLookup(hostname, options, callback) {
  dns.lookup(hostname, { all: true }, (error, list) => {
    if (error) return callback(error);
    if (!list.length || list.some(item => !isPublic(item.address))) return callback(new Error("ALAMAT_DITOLAK"));
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

export function checkUrl(value) {
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port ||
      (net.isIP(host) && !isPublic(host))) throw new Error("ALAMAT_DITOLAK");
  return url;
}

function open(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.get(url, { lookup: safeLookup, timeout: 50000, headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" } }, response => {
      const location = response.headers.location;
      if (response.statusCode >= 300 && response.statusCode < 400 && location) {
        response.resume();
        if (redirects >= 5) return reject(new Error("TERLALU_BANYAK_ALIHAN"));
        try { return resolve(open(checkUrl(new URL(location, url).href), redirects + 1)); }
        catch (error) { return reject(error); }
      }
      resolve(response);
    });
    request.on("timeout", () => request.destroy(new Error("WAKTU_HABIS")));
    request.on("error", reject);
  });
}

const fail = (res, status, error) => res.status(status).json({ error });

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return fail(res, 405, "Method tidak diizinkan.");
  try {
    const supabase = db();
    // Pembeli memakai token login; halaman tools admin memakai sesi perangkat admin.
    if (!(await isAdmin({ headers: req.headers }))) {
      const token = String(req.headers.authorization || "").match(/^Bearer\s+([A-Za-z0-9._-]+)$/i)?.[1];
      if (!token) return fail(res, 401, "Silakan login dulu.");
      const { data: auth, error: authError } = await supabase.auth.getUser(token);
      if (authError || !auth?.user) return fail(res, 401, "Sesi berakhir. Silakan login lagi.");
    }
    const { data: lock, error: lockError } = await supabase.from("emergency_lockdown")
      .select("is_active").eq("id", "global").maybeSingle();
    if (lockError || lock?.is_active === true) return fail(res, 503, "Layanan sedang tidak tersedia.");

    let url;
    const query = new URL(req.url, "https://localhost").searchParams;
    try { url = checkUrl(query.get("url") || ""); } catch { return fail(res, 400, "Alamat file tidak valid."); }

    const source = await open(url);
    const type = String(source.headers["content-type"] || "application/octet-stream");
    const length = Number(source.headers["content-length"] || 0);
    if (source.statusCode !== 200 || /text\/html/i.test(type) || length > MAX_BYTES) {
      source.destroy();
      return fail(res, 502, length > MAX_BYTES ? "File lebih dari 100 MB." : "File tidak bisa diambil. Coba proses ulang.");
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Disposition", "attachment");
    res.setHeader("X-Content-Type-Options", "nosniff");
    let total = 0;
    source.on("data", chunk => {
      total += chunk.length;
      if (total > MAX_BYTES) { source.destroy(); res.destroy(); }
    });
    source.on("error", () => res.destroy());
    source.pipe(res);
  } catch (error) {
    console.error("TOOL DOWNLOAD ERROR:", error.message);
    if (res.headersSent) return res.destroy();
    return fail(res, 502, "Gagal mengunduh file.");
  }
}
