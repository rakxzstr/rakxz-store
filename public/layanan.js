import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = window.rakxzSupabaseClient || createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = n => "Rp" + Number(n).toLocaleString("id-ID");
const KINDS = {
  tp: ["Game", '<path d="M7 8h10a4 4 0 0 1 4 5l-1 4a2 2 0 0 1-3.4 1L14 16h-4l-2.6 2A2 2 0 0 1 4 17l-1-4a4 4 0 0 1 4-5ZM8 11v4M6 13h4M16 12h.01M18 14h.01"/>'],
  pd: ["Pulsa & Data", '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>'],
  ap: ["Premium", '<path d="m3 7 5 4 4-7 4 7 5-4-2 12H5Z"/>'],
  vc: ["Voucher", '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4ZM14 7v10"/>'],
  bl: ["Tagihan", '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6M9 16h3"/>']
};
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
  img.src = image || (kind !== "tp" ? "" : key ? known[key] : "/api/ppob?action=logo&game=" + encodeURIComponent(name));
  if (!img.getAttribute("src")) return fallback();
  img.onerror = () => img.replaceWith(fallback());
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
  const showGroups = group === null && !query;
  $("back").hidden = group === null;
  $("heading").textContent = group ?? (query ? "Hasil pencarian" : NOTES[kind]);
  let cards;
  if (showGroups) {
    const groups = [...new Map(items.map(p => [p.group, p])).values()].sort((a, b) => a.group.localeCompare(b.group));
    cards = groups.map(p => card(p.group, p.image, "", () => { group = p.group; render(); scrollTo(0, 0); }));
  } else {
    cards = items.filter(p => (group === null || p.group === group) && (p.name + " " + p.group).toLowerCase().includes(query))
      .sort((a, b) => a.price - b.price).slice(0, 200)
      .map(p => card(p.name, p.image, rupiah(p.price), () => open(p), p.group));
  }
  $("grid").replaceChildren(...cards);
  $("info").textContent = cards.length ? "" : "Produk belum tersedia.";
}

async function load() {
  const wanted = kind;
  group = null; items = []; $("grid").replaceChildren(); $("search").value = "";
  $("info").textContent = "Memuat produk…";
  [...$("tabs").children].forEach(b => b.setAttribute("aria-pressed", b.dataset.kind === wanted));
  $("search").hidden = wanted === "bl";
  if (wanted === "bl") { $("heading").textContent = "Tagihan"; $("back").hidden = true; $("info").textContent = "Pembayaran tagihan segera hadir."; return; }
  try {
    const response = await fetch("/api/ppob?action=products&kind=" + wanted);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (wanted !== kind) return;
    items = data.products; render();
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

for (const [key, [label, icon]] of Object.entries(KINDS)) {
  const button = el("button", "");
  button.type = "button"; button.dataset.kind = key;
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + "</svg>";
  button.append(label);
  button.onclick = () => { kind = key; load(); };
  $("tabs").append(button);
}
$("search").oninput = render;
$("back").onclick = () => { group = null; render(); };
load();
