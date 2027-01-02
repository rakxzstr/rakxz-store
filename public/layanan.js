import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = window.rakxzSupabaseClient || createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = n => "Rp" + Number(n).toLocaleString("id-ID");
// Kategori dipilih dari dashboard lewat ?k=.
const KINDS = { tp: "Top Up Game", pd: "Pulsa & Data", ap: "Aplikasi Premium", vc: "Voucher", bl: "Tagihan" };
const NOTES = { tp: "Pilih game", pd: "Pilih operator", ap: "Pilih aplikasi", vc: "Pilih voucher" };
let kind = new URLSearchParams(location.search).get("k"), group = null, items = [], current = null, orderKey = "";
if (!KINDS[kind]) kind = "tp";

const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text || "" });

// Logo: dari penyedia, lalu Google Play (khusus game), lalu inisial.
function logo(name, image) {
  const fallback = () => el("span", "logo", name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase());
  const img = el("img", "logo");
  img.alt = ""; img.loading = "lazy";
  const known = window.RAKXZ_GAME_LOGOS || {};
  const key = Object.keys(known).find(k => name.toLowerCase().includes(k));
  img.src = image || (kind !== "tp" ? "" : key !== undefined ? known[key] : "/api/ppob?action=logo&game=" + encodeURIComponent(name));
  if (!img.getAttribute("src")) return fallback();
  // Game yang ikonnya dicari otomatis dan ternyata tidak ada, disembunyikan dari daftar game.
  const auto = kind === "tp" && !image && key === undefined;
  if (auto) img.loading = "eager";
  img.onerror = () => {
    const tile = img.closest(".card");
    if (auto && group === null && tile) tile.remove();
    else img.replaceWith(fallback());
  };
  return img;
}

function card(name, image, price, onClick, brand) {
  const button = el("button", "card");
  button.type = "button";
  button.append(logo(brand || name, image), el("span", "", name));
  if (price) button.append(el("strong", "", price));
  button.onclick = onClick;
  return button;
}

function render() {
  const query = $("search").value.trim().toLowerCase();
  // Top up game dipilih per game; kategori lain langsung menampilkan semua produk.
  const showGroups = kind === "tp" && group === null && !query;
  $("back").hidden = group === null;
  $("heading").textContent = group ?? (query ? "Hasil pencarian" : NOTES[kind]);
  let cards;
  if (showGroups) {
    const groups = [...new Map(items.map(p => [p.group, p])).values()].sort((a, b) => a.group.localeCompare(b.group));
    cards = groups.map(p => card(p.group, p.image, "", () => { group = p.group; render(); scrollTo(0, 0); }));
  } else {
    const found = items.filter(p => (group === null || p.group === group) && (p.name + " " + p.group).toLowerCase().includes(query))
      .sort((a, b) => (kind === "tp" ? 0 : a.group.localeCompare(b.group)) || a.price - b.price);
    let heading = "";
    cards = found.flatMap(p => {
      const item = card(p.name, p.image, rupiah(p.price), () => open(p), p.group);
      if (kind === "tp" || p.group === heading) return [item];
      heading = p.group;
      return [el("h3", "group-title", heading), item];
    });
  }
  $("grid").replaceChildren(...cards);
  $("info").textContent = cards.length ? "" : "Produk belum tersedia.";
}

async function load() {
  const wanted = kind;
  group = null; items = []; $("grid").replaceChildren(); $("search").value = "";
  $("info").textContent = "Memuat produk…";
  $("search").hidden = wanted === "bl";
  if (wanted === "bl") { $("heading").textContent = ""; $("back").hidden = true; $("info").textContent = "Pembayaran tagihan segera hadir."; return; }
  try {
    const response = await fetch("/api/ppob?action=products&kind=" + wanted);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (wanted !== kind) return;
    // Game tanpa ikon tidak ditampilkan.
    const known = window.RAKXZ_GAME_LOGOS || {};
    items = wanted !== "tp" ? data.products : data.products.filter(p =>
      p.image || known[Object.keys(known).find(k => p.group.toLowerCase().includes(k))] !== "");
    render();
  } catch (e) {
    if (wanted === kind) $("info").textContent = e.message || "Gagal memuat produk.";
  }
}

function open(item) {
  current = item; orderKey = crypto.randomUUID();
  $("itemName").textContent = item.name;
  $("itemPrice").textContent = item.group + " · " + rupiah(item.price);
  $("targetLabel").hidden = !["tp", "pd"].includes(kind);
  $("targetLabel").firstElementChild.textContent = kind === "pd" ? "Nomor HP" : "User ID";
  $("zoneLabel").hidden = !item.needZone;
  $("check").hidden = !(item.checkName && ["tp", "pd"].includes(kind));
  $("target").value = $("zone").value = $("message").textContent = "";
  $("pay").disabled = false;
  $("buy").showModal();
}

async function post(body) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { location.href = "/login"; throw new Error("Silakan login dulu."); }
  const response = await fetch("/api/ppob", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Gagal.");
  return result;
}

const form = () => ({ kind, code: current.code, target: $("target").value.trim(), zone: $("zone").value.trim() });

$("check").onclick = async () => {
  $("message").textContent = "Mengecek…";
  try { const { name } = await post({ action: "check", ...form() }); $("message").textContent = name ? "Nama akun: " + name : "Nama akun tidak ditemukan."; }
  catch (e) { $("message").textContent = e.message; }
};

$("pay").onclick = async () => {
  $("pay").disabled = true; $("message").textContent = "Memproses…";
  try {
    await post({ action: "order", id: orderKey, price: current.price, ...form() });
    location.href = "/history.html";
  } catch (e) { $("message").textContent = e.message; }
};

$("title").textContent = KINDS[kind];
document.title = KINDS[kind] + " — RAKXZ STORE";
$("search").oninput = render;
$("back").onclick = () => { group = null; render(); };
load();
