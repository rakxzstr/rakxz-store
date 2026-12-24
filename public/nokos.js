import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const $ = id => document.getElementById(id);
const supabase = createClient(window.RAKXZ_SUPABASE_URL, window.RAKXZ_SUPABASE_KEY);
const rupiah = v => "Rp" + Number(v || 0).toLocaleString("id-ID");
const STATUS = { ordering: "Diproses", pending: "Menunggu OTP", success: "OTP masuk", canceled: "Dibatalkan, saldo kembali", review: "Sedang dicek admin" };
let timer;
let countries = [];
let loadId = 0;

const SERVERS = {
  1: "Operator acak", 2: "Banyak varian harga", 3: "Standar", 4: "Bisa batal kapan saja", 5: "Banyak varian harga",
  6: "Pilihan harga", 7: "Pilihan varian", 8: "WhatsApp siap pakai", 9: "1 nomor untuk 2–3 aplikasi", 10: "Ada info persentase OTP masuk"
};
const noCountry = () => ["8", "9"].includes($("server").value);
const multi = () => $("server").value === "9";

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
      card.append(element("p", "Server " + order.server, "hint"));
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
      if (order.status === "pending" && order.server === "8") {
        card.append(element("p", "Masukkan nomor ini di WhatsApp, lanjutkan sampai layar \"Gunakan ponsel lain\", lalu tekan Minta kode (maksimal 5 menit setelah beli).", "hint"));
        actions.append(action("Minta kode", "request-code", order.id));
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

function resetServices(text) {
  loadId++;
  $("service").disabled = $("buy").disabled = true;
  $("service").replaceChildren(option("", text));
}

async function loadServices() {
  resetServices("Memuat...");
  const current = loadId;
  try {
    const { services } = await api(`?action=services&server=${$("server").value}&country=${encodeURIComponent($("country").value)}`);
    if (current !== loadId) return; // pilihan sudah berubah
    const items = services.map(s => {
      const item = option(s.key, `${s.name} — ${rupiah(s.price)}` +
        (s.stock === null ? "" : ` (stok ${s.stock})`) + (s.rate === null ? "" : ` · OTP ${s.rate}%`));
      item.dataset.price = s.price;
      return item;
    });
    $("service").multiple = multi();
    $("service").size = multi() ? 7 : 0;
    $("service").replaceChildren(...(multi() && items.length ? items
      : [option("", items.length ? "Pilih aplikasi" : "Stok kosong"), ...items]));
    $("service").disabled = !items.length;
    say("");
  } catch (error) {
    if (current === loadId) { resetServices("Tidak tersedia"); say(error.message); }
  }
}

function showCountries() {
  const term = $("search").value.trim().toLowerCase();
  const found = countries.filter(c => c.name.toLowerCase().includes(term));
  const selected = $("country").value;
  $("country").replaceChildren(option("", found.length ? `Pilih negara (${found.length})` : "Negara tidak ditemukan"),
    ...found.map(c => option(c.code, `${c.flag || ""} ${c.name}`)));
  $("country").value = found.some(c => String(c.code) === selected) ? selected : "";
  if ($("country").value !== selected) resetServices("Pilih negara dulu");
}

$("server").onchange = async () => {
  const server = $("server").value;
  countries = [];
  $("search").value = "";
  say("");
  $("countryBox").hidden = noCountry();
  $("serverNote").textContent = multi() ? "Tahan untuk memilih 2 sampai 3 aplikasi." : SERVERS[server];
  $("service").multiple = false;
  $("service").size = 0;
  resetServices("Pilih negara dulu");
  if (noCountry()) return loadServices();
  $("country").replaceChildren(option("", "Memuat..."));
  try {
    const result = await api("?action=countries&server=" + server);
    if (server !== $("server").value) return;
    countries = result.countries;
    showCountries();
  } catch (error) {
    if (server === $("server").value) { $("country").replaceChildren(option("", "Tidak tersedia")); say(error.message); }
  }
};
$("search").oninput = showCountries;
$("country").onchange = () => $("country").value ? loadServices() : resetServices("Pilih negara dulu");

const picked = () => [...$("service").selectedOptions].filter(o => o.value);
$("service").onchange = () => {
  const count = picked().length;
  $("buy").disabled = multi() ? count < 2 || count > 3 : count !== 1;
  say("");
};

$("buy").onclick = async () => {
  const items = picked();
  const total = items.reduce((sum, o) => sum + Number(o.dataset.price), 0);
  if (!items.length || !confirm(`Beli ${items.length > 1 ? items.length + " aplikasi" : items[0].textContent}? Saldo dipotong ${rupiah(total)}.`)) return;
  $("buy").disabled = true; say("Memesan nomor...");
  try {
    await api("", { action: "order", id: crypto.randomUUID(), server: $("server").value,
      country: $("country").value, services: items.map(o => o.value), price: total });
    say("Nomor berhasil dipesan.");
  } catch (error) { say(error.message); }
  $("buy").disabled = false;
  refresh();
};

$("server").replaceChildren(...Object.entries(SERVERS).map(([id, note]) => option(id, `Server ${id} — ${note}`)));
refresh();
$("server").onchange();
