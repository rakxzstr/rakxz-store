import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = window.rakxzSupabaseClient || createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = n => "Rp" + Number(n).toLocaleString("id-ID");
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? "" });
// Lencana huruf berwarna per platform.
const BADGES = { instagram: ["IG", "#c13584"], tiktok: ["TT", "#111827"], youtube: ["YT", "#dc2626"], facebook: ["FB", "#1877f2"],
  twitter: ["X", "#111827"], telegram: ["TG", "#0284c7"], whatsapp: ["WA", "#16a34a"], shopee: ["SP", "#ea580c"], spotify: ["SF", "#15803d"] };

let platform = "", type = "", services = [], markup = 1000, current = null, orderId = "", request = 0;

async function api(query, body) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { location.href = "/login"; throw new Error("Silakan login dulu."); }
  const response = await fetch("/api/smm" + query, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Gagal memuat.");
  return result;
}

const pressed = (box, value) => [...box.children].forEach(b => b.setAttribute("aria-pressed", b.dataset.value === value));
const button = (className, value, onClick) => {
  const node = el("button", className);
  node.type = "button"; node.dataset.value = value; node.onclick = onClick;
  return node;
};

async function loadPlatforms() {
  $("info").textContent = "Memuat platform…";
  try {
    const { platforms } = await api("?action=platforms");
    $("platforms").replaceChildren(...platforms.map(p => {
      const name = String(p.label ?? p.key);
      const badge = BADGES[Object.keys(BADGES).find(k => (p.key + " " + name).toLowerCase().includes(k))] ||
        [name.slice(0, 2).toUpperCase(), "#2450d6"];
      const node = button("card", p.key, () => pickPlatform(p));
      const mark = el("span", "badge", badge[0]);
      mark.style.setProperty("--c", badge[1]);
      // Ikon resmi dari Google Play; lencana huruf hanya kalau gagal dimuat.
      const icon = el("img", "app-icon");
      icon.alt = ""; icon.src = "/api/ppob?action=logo&game=" + encodeURIComponent(name);
      icon.onerror = () => icon.replaceWith(mark);
      node.append(icon, el("span", "", name));
      return node;
    }));
    $("info").textContent = platforms.length ? "" : "Layanan belum tersedia.";
    if (platforms.length) pickPlatform(platforms[0]);
  } catch (e) { $("info").textContent = e.message; }
}

// Semua layanan platform langsung tampil; tombol jenis hanya untuk menyaring.
async function pickPlatform(p) {
  platform = p.key; type = ""; services = [];
  const mine = ++request;
  pressed($("platforms"), platform);
  const types = (p.types || []).map(t => ({ value: String(t.key ?? t), label: String(t.label ?? t.key ?? t) }));
  $("types").replaceChildren(...[{ value: "", label: "Semua" }, ...types].map(t => {
    const node = button("chip", t.value, () => { type = t.value; pressed($("types"), type); render(); });
    node.textContent = t.label;
    return node;
  }));
  pressed($("types"), "");
  $("typeStep").hidden = false;
  $("search").value = ""; $("services").replaceChildren();
  $("serviceStep").hidden = false; $("info").textContent = "Memuat layanan…";
  const results = await Promise.allSettled(types.map(async t => {
    const data = await api("?" + new URLSearchParams({ action: "services", platform: p.key, type: t.value }));
    markup = data.markup;
    return data.services.map(service => ({ ...service, type: t.value }));
  }));
  if (mine !== request) return;
  services = results.flatMap(r => r.status === "fulfilled" ? r.value : []);
  const failed = results.find(r => r.status === "rejected");
  if (!services.length && failed) { $("info").textContent = failed.reason.message; return; }
  render();
}

function render() {
  const query = $("search").value.trim().toLowerCase();
  const shown = services.filter(s => (!type || s.type === type) && s.name.toLowerCase().includes(query)).sort((a, b) => a.per1000 - b.per1000);
  $("services").replaceChildren(...shown.map(s => {
    const node = button("service", String(s.id), () => open(s));
    const text = el("span", "");
    text.append(el("b", "", s.name),
      el("small", "", `Min ${s.min.toLocaleString("id-ID")} · Maks ${s.max.toLocaleString("id-ID")}${s.refill ? " · Garansi refill" : ""}`));
    const price = el("strong", "", rupiah(Math.ceil(s.per1000)));
    price.append(el("small", "", "per 1000"));
    node.append(text, price);
    return node;
  }));
  $("info").textContent = shown.length ? "Total bayar = harga sesuai jumlah + biaya layanan " + rupiah(markup) + "." : "Layanan tidak ditemukan.";
}

function price() {
  const quantity = Number($("quantity").value);
  const valid = current && Number.isSafeInteger(quantity) && quantity >= current.min && quantity <= current.max;
  const total = valid ? Math.ceil(current.per1000 * quantity / 1000) + markup : 0;
  $("total").textContent = rupiah(total);
  $("pay").disabled = !valid || $("target").value.trim().length < 3;
  return total;
}

function open(service) {
  current = service; orderId = crypto.randomUUID();
  $("itemName").textContent = service.name;
  $("itemLimits").textContent = `Jumlah ${service.min} sampai ${service.max}. Pastikan akun tidak privat.`;
  $("target").value = $("quantity").value = $("message").textContent = "";
  price();
  $("buy").showModal();
}

$("target").oninput = $("quantity").oninput = () => { orderId = crypto.randomUUID(); price(); };
$("pay").onclick = async () => {
  const total = price();
  if (!total) return;
  $("pay").disabled = true; $("message").textContent = "Memproses…";
  try {
    await api("", { id: orderId, platform, type: current.type, serviceId: current.id,
      target: $("target").value.trim(), quantity: Number($("quantity").value), price: total });
    location.href = "/history.html";
  } catch (e) { $("message").textContent = e.message; price(); }
};
$("search").oninput = render;
loadPlatforms();
