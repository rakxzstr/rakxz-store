import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = v => "Rp" + Number(v || 0).toLocaleString("id-ID");
const STATUS = { ordering: "Diproses", pending: "Menunggu OTP", success: "OTP masuk", canceled: "Dibatalkan, saldo kembali", review: "Sedang dicek admin" };
let timer, syncInProgress = false, skipSyncOnce = false;

async function api(query = "", body) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { location.replace("/login"); throw new Error("Silakan login."); }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let response;
  try { response = await fetch("/api/otp" + query, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body), cache: "no-store", signal: controller.signal
  }); } catch (error) {
    if (error.name === "AbortError") throw new Error("Permintaan saldo/riwayat terlalu lama. Coba muat ulang halaman.");
    throw error;
  } finally { clearTimeout(timeout); }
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
    const result = await api();
    const balance = Number(result.balance);
    const orders = Array.isArray(result.orders) ? result.orders : [];
    $("balance").textContent = rupiah(Number.isFinite(balance) ? balance : 0);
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
    const hasActiveOrders = orders.some(o => ["ordering", "pending"].includes(o.status) ||
      (o.status === "success" && Date.now() < Date.parse(o.expires_at)));
    if (hasActiveOrders) {
      timer = setTimeout(refresh, 5000);
      if (!syncInProgress && !skipSyncOnce) {
        syncInProgress = true;
        api("?action=sync").then(() => { skipSyncOnce = true; refresh(); })
          .catch(error => console.error("OTP sync:", error.message))
          .finally(() => { syncInProgress = false; });
      } else if (skipSyncOnce) { skipSyncOnce = false; }
    } else if (skipSyncOnce) { skipSyncOnce = false; }
  } catch (error) { $("balance").textContent = "Tidak tersedia"; say("Gagal memuat saldo/riwayat: " + error.message); }
}

let countries = [], services = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Isi ulang dropdown sesuai kata kunci; pilihan lama dipertahankan jika masih cocok.
function fill(id, items, empty) {
  const select = $(id), previous = select.value;
  const found = items;
  select.replaceChildren(option("", found.length ? empty : "Tidak ditemukan"),
    ...found.map(item => {
      const node = option(item.value, item.label);
      if (item.price) node.dataset.price = item.price;
      return node;
    }));
  if (found.some(item => item.value === previous)) select.value = previous;
  select.disabled = found.length === 0;
  if (id === "service") $("buy").disabled = !select.value;
}

function reset(id, text) {
  $(id).disabled = true;
  $(id).replaceChildren(option("", text));
  $("buy").disabled = true;
}


$("server").onchange = async () => {
  const server = $("server").value;
  countries = []; services = [];
  reset("country", server ? "Memuat..." : "Pilih server dulu");
  reset("service", "Pilih negara dulu");
  say("");
  if (!server) return;
  const loadingStarted = Date.now();
  try {
    const result = await api("?action=countries&server=" + server);
    await wait(Math.max(0, 500 - (Date.now() - loadingStarted)));
    if (server !== $("server").value) return;
    const rows = Array.isArray(result.countries) ? result.countries : [];
    countries = rows.filter(c => c && c.code != null).map(c => ({ value: String(c.code), label: `${c.flag || ""} ${c.name || c.code}`.trim() }));
    fill("country", countries, "Pilih negara");
    if (!countries.length) { reset("country", "Negara tidak tersedia"); say("Server ini belum menyediakan daftar negara."); }
  } catch (error) { reset("country", "Gagal memuat negara"); say("Gagal memuat negara: " + error.message); }
};

$("country").onchange = async () => {
  const server = $("server").value, country = $("country").value;
  services = [];
  reset("service", country ? "Memuat..." : "Pilih negara dulu");
  say("");
  if (!country) return;
  const loadingStarted = Date.now();
  try {
    const result = await api(`?action=services&server=${server}&country=${encodeURIComponent(country)}`);
    await wait(Math.max(0, 500 - (Date.now() - loadingStarted)));
    if (server !== $("server").value || country !== $("country").value) return;
    const rows = Array.isArray(result.services) ? result.services : [];
    services = rows.filter(s => s && s.id != null).map(s => ({ value: String(s.id), price: s.price,
      label: `${s.name || "Layanan"} — ${rupiah(s.price)}${s.stock == null ? "" : ` (stok ${s.stock})`}` }));
    fill("service", services, "Pilih layanan");
    if (!services.length) say("Stok kosong.");
  } catch (error) { reset("service", "Gagal memuat layanan"); say("Gagal memuat layanan: " + error.message); }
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
