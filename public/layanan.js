import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = window.rakxzSupabaseClient || createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = n => "Rp" + Number(n).toLocaleString("id-ID");
let items = [], current = null, orderKey = "";

const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text || "" });

// Logo dari penyedia; kalau tidak ada, inisial.
function logo(name, image) {
  const fallback = () => el("span", "logo", name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase());
  if (!image) return fallback();
  const img = el("img", "logo");
  img.alt = ""; img.loading = "lazy"; img.src = image;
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
  $("heading").textContent = query ? "Hasil pencarian" : "Pilih aplikasi";
  let heading = "";
  const cards = items.filter(p => (p.name + " " + p.group).toLowerCase().includes(query))
    .sort((a, b) => a.group.localeCompare(b.group) || a.price - b.price)
    .flatMap(p => {
      const item = card(p.name, p.image, rupiah(p.price), () => open(p), p.group);
      if (p.group === heading) return [item];
      heading = p.group;
      return [el("h3", "group-title", heading), item];
    });
  $("grid").replaceChildren(...cards);
  $("info").textContent = cards.length ? "" : "Produk belum tersedia.";
}

async function load() {
  $("info").textContent = "Memuat produk…";
  try {
    const response = await fetch("/api/ppob?action=products&kind=ap");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    items = data.products;
    render();
  } catch (e) {
    $("info").textContent = e.message || "Gagal memuat produk.";
  }
}

function open(item) {
  current = item; orderKey = crypto.randomUUID();
  $("itemName").textContent = item.name;
  $("itemPrice").textContent = item.group + " · " + rupiah(item.price);
  $("message").textContent = "";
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

$("pay").onclick = async () => {
  $("pay").disabled = true; $("message").textContent = "Memproses…";
  try {
    await post({ action: "order", id: orderKey, price: current.price, kind: "ap", code: current.code });
    location.href = "/history.html";
  } catch (e) { $("message").textContent = e.message; }
};

$("search").oninput = render;
load();
