import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = v => "Rp" + Number(v || 0).toLocaleString("id-ID");
const STATUS = { ordering: "Diproses", pending: "Menunggu OTP", success: "OTP masuk", canceled: "Dibatalkan, saldo kembali", review: "Sedang dicek admin" };
let timer;

async function api(query = "", body) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { location.replace("/login"); throw new Error("Silakan login."); }
  const response = await fetch("/api/otp" + query, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body), cache: "no-store"
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Gagal menghubungi server.");
  return result;
}

const say = text => { $("message").textContent = text; };
const option = (value, text) => new Option(text, value);

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(label, name, id) {
  const button = element("button", label, "secondary");
  button.type = "button";
  button.onclick = async () => {
    button.disabled = true;
    try { await api("", { action: name, id }); say(""); }
    catch (error) { say(error.message); }
    refresh();
  };
  return button;
}

async function refresh() {
  clearTimeout(timer);
  try {
    const { balance, orders } = await api();
    $("balance").textContent = rupiah(balance);
    $("orders").replaceChildren(...(orders.length ? orders.map(order => {
      const card = element("article", "", "order-card");
      const live = order.expires_at && Date.now() < Date.parse(order.expires_at);
      card.append(element("h3", order.service_name + " · " + order.country_name));
      if (order.number) card.append(element("p", order.number, "number"));
      if (order.otp) card.append(element("p", order.otp, "code"));
      if (order.sms_text) card.append(element("p", order.sms_text, "hint"));
      card.append(element("p", (STATUS[order.status] || order.status) + " · " + rupiah(order.price), "hint"));
      const actions = element("div", "", "actions");
      if (order.number) {
        const copy = element("button", "Salin nomor", "secondary"); copy.type = "button";
        copy.onclick = () => navigator.clipboard.writeText(order.number);
        actions.append(copy);
      }
      if (order.status === "pending") actions.append(action("Batalkan", "cancel", order.id));
      if (order.status === "success" && live) actions.append(action("Minta OTP lagi", "resend", order.id));
      card.append(actions);
      return card;
    }) : [element("p", "Belum ada pesanan.", "muted")]));
    // Perbarui otomatis selama masih ada nomor yang bisa menerima OTP.
    if (orders.some(o => ["ordering", "pending"].includes(o.status) ||
        (o.status === "success" && Date.now() < Date.parse(o.expires_at)))) timer = setTimeout(refresh, 5000);
  } catch (error) { say(error.message); }
}

let countries = [], services = [];

// Isi ulang dropdown sesuai kata kunci; pilihan lama dipertahankan jika masih cocok.
function fill(id, items, empty) {
  const select = $(id), previous = select.value;
  const query = $(id + "Search").value.trim().toLowerCase();
  const found = items.filter(item => item.label.toLowerCase().includes(query));
  select.replaceChildren(option("", found.length ? empty : "Tidak ditemukan"),
    ...found.map(item => {
      const node = option(item.value, item.label);
      if (item.price) node.dataset.price = item.price;
      return node;
    }));
  if (found.some(item => item.value === previous)) select.value = previous;
  select.disabled = $(id + "Search").disabled = !items.length;
  if (id === "service") $("buy").disabled = !select.value;
}

function reset(id, text) {
  $(id + "Search").value = "";
  $(id + "Search").disabled = $(id).disabled = true;
  $(id).replaceChildren(option("", text));
  $("buy").disabled = true;
}

$("server").append(...["1", "2", "3", "4", "5", "6", "7", "10"].map(n => option(n, "Server " + n)));
$("countrySearch").oninput = () => {
  const before = $("country").value;
  fill("country", countries, "Pilih negara");
  if (before !== $("country").value) reset("service", "Pilih negara dulu");
};
$("serviceSearch").oninput = () => fill("service", services, "Pilih layanan");

$("server").onchange = async () => {
  const server = $("server").value;
  countries = []; services = [];
  reset("country", server ? "Memuat..." : "Pilih server dulu");
  reset("service", "Pilih negara dulu");
  say("");
  if (!server) return;
  try {
    const result = await api("?action=countries&server=" + server);
    if (server !== $("server").value) return;
    countries = result.countries.map(c => ({ value: String(c.code), label: `${c.flag || ""} ${c.name}` }));
    fill("country", countries, "Pilih negara");
  } catch (error) { say(error.message); }
};

$("country").onchange = async () => {
  const server = $("server").value, country = $("country").value;
  services = [];
  reset("service", country ? "Memuat..." : "Pilih negara dulu");
  say("");
  if (!country) return;
  try {
    const result = await api(`?action=services&server=${server}&country=${encodeURIComponent(country)}`);
    if (server !== $("server").value || country !== $("country").value) return;
    services = result.services.map(s => ({ value: s.id, price: s.price,
      label: `${s.name} — ${rupiah(s.price)}${s.stock === null ? "" : ` (stok ${s.stock})`}` }));
    fill("service", services, "Pilih layanan");
    if (!services.length) say("Stok kosong.");
  } catch (error) { say(error.message); }
};
$("service").onchange = () => { $("buy").disabled = !$("service").value; say(""); };

$("buy").onclick = async () => {
  const selected = $("service").selectedOptions[0];
  if (!selected?.value || !confirm(`Beli ${selected.textContent}? Saldo akan dipotong.`)) return;
  $("buy").disabled = true; say("Memesan nomor...");
  try {
    await api("", { action: "order", id: crypto.randomUUID(), server: $("server").value, country: $("country").value,
      serviceId: selected.value, price: Number(selected.dataset.price) });
    say("Nomor berhasil dipesan.");
  } catch (error) { say(error.message); }
  $("buy").disabled = false;
  refresh();
};

refresh();
