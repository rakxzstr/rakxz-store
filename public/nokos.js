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

// Sisa waktu nomor, dihitung dari batas waktu yang tersimpan di server.
function tick() {
  document.querySelectorAll(".countdown").forEach(node => {
    const left = Math.max(0, Math.ceil((Number(node.dataset.expires) - Date.now()) / 1000));
    const pad = value => String(value).padStart(2, "0");
    node.textContent = left ? `Sisa waktu ${pad(Math.floor(left / 60))}:${pad(left % 60)}` : "Waktu habis";
  });
}
setInterval(tick, 1000);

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
      card.append(element("p", "Server " + order.server, "hint"));
      if (order.number) card.append(element("p", order.number, "number"));
      if (order.otp) card.append(element("p", order.otp, "code"));
      if (order.sms_text) card.append(element("p", order.sms_text, "hint"));
      card.append(element("p", (STATUS[order.status] || order.status) + " · " + rupiah(order.price), "hint"));
      if (order.expires_at && ["pending", "success"].includes(order.status)) {
        const countdown = element("p", "", "countdown");
        countdown.dataset.expires = Date.parse(order.expires_at);
        card.append(countdown);
      }
      const actions = element("div", "", "actions");
      if (order.number) {
        const copy = element("button", "Salin nomor", "secondary"); copy.type = "button";
        copy.onclick = () => navigator.clipboard.writeText(order.number);
        actions.append(copy);
      }
      if (order.status === "pending" && order.server === "8") {
        card.append(element("p", "Masukkan nomor ini di WhatsApp sampai muncul layar \"Gunakan ponsel lain\", lalu tekan Minta kode (maksimal 5 menit setelah beli).", "hint"));
        actions.append(action("Minta kode", "request-code", order.id));
      }
      if (order.status === "pending") actions.append(action("Batalkan", "cancel", order.id));
      if (order.status === "success" && live) actions.append(action("Minta OTP lagi", "resend", order.id));
      card.append(actions);
      return card;
    }) : [element("p", "Belum ada pesanan.", "muted")]));
    tick();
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

const SERVERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const noCountry = () => ["8", "9"].includes($("server").value);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const clean = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Satu kolom: ketuk untuk membuka daftar, ketik untuk mencari.
function combo(id, onChange) {
  const input = $(id), panel = $(id + "List");
  let items = [], chosen = [], max = 1, cursor = -1;
  const summary = () => chosen.map(item => item.label).join(", ");

  function close() {
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.value = summary();
  }
  function choose(item) {
    if (max === 1) chosen = [item];
    else if (chosen.includes(item)) chosen = chosen.filter(x => x !== item);
    else if (chosen.length < max) chosen = [...chosen, item];
    if (max === 1) { close(); input.blur(); } else { input.value = ""; render(); }
    onChange(chosen);
  }
  function render() {
    const term = clean(input.value.trim());
    const found = items.filter(item => clean(item.label).includes(term));
    cursor = -1;
    panel.replaceChildren(...found.slice(0, 150).map(item => {
      const button = element("button", item.label);
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(chosen.includes(item)));
      button.onclick = () => choose(item);
      return button;
    }));
    if (!found.length) panel.append(element("p", "Tidak ditemukan"));
    else if (found.length > 150) panel.append(element("p", "Ketik untuk mempersempit pencarian."));
  }
  function open() {
    if (input.disabled || !panel.hidden) return;
    input.value = "";
    render();
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  input.onfocus = input.onclick = open;
  input.oninput = () => { if (panel.hidden) { panel.hidden = false; input.setAttribute("aria-expanded", "true"); } render(); };
  input.onkeydown = event => {
    const buttons = [...panel.querySelectorAll("button")];
    if (event.key === "Escape" || event.key === "Tab") return close();
    if (event.key === "Enter") { event.preventDefault(); (buttons[cursor] || buttons[0])?.click(); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
      const all = [...panel.querySelectorAll("button")];
      if (!all.length) return;
      cursor = (cursor + (event.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
      all.forEach((button, i) => button.classList.toggle("cursor", i === cursor));
      all[cursor].scrollIntoView({ block: "nearest" });
    }
  };
  document.addEventListener("click", event => {
    // Tombol yang baru dirender ulang sudah lepas dari DOM; itu bukan klik di luar.
    if (event.target.isConnected && !$(id + "Box").contains(event.target)) close();
  });

  return {
    set(next, placeholder, limit = 1) {
      items = next; chosen = []; max = limit; close();
      input.placeholder = placeholder;
      input.disabled = !next.length;
    },
    value: () => chosen
  };
}

let loadId = 0;
const country = combo("country", chosen => loadServices(chosen[0].value));
const service = combo("service", chosen => {
  $("buy").disabled = $("server").value === "9" ? chosen.length < 2 : chosen.length !== 1;
  say("");
});
const resetService = text => { service.set([], text); $("buy").disabled = true; };

async function loadServices(countryCode) {
  const current = ++loadId;
  const server = $("server").value;
  resetService("Memuat...");
  say("");
  const started = Date.now();
  try {
    const result = await api(`?action=services&server=${server}&country=${encodeURIComponent(countryCode)}`);
    await wait(Math.max(0, 500 - (Date.now() - started)));
    if (current !== loadId) return; // pilihan sudah berubah
    const rows = (result.services || []).map(s => ({ value: String(s.id), price: Number(s.price),
      label: `${s.name || "Layanan"} — ${rupiah(s.price)}${s.stock == null ? "" : ` (stok ${s.stock})`}` }));
    service.set(rows, rows.length ? "Ketuk untuk pilih atau cari layanan" : "Stok kosong", server === "9" ? 3 : 1);
  } catch (error) {
    if (current === loadId) { resetService("Gagal memuat layanan"); say("Gagal memuat layanan: " + error.message); }
  }
}

$("server").onchange = async () => {
  const current = ++loadId;
  const server = $("server").value;
  $("serverNote").textContent = server === "9" ? "Pilih 2 sampai 3 layanan untuk satu nomor." : "";
  $("countryBox").hidden = noCountry();
  country.set([], server ? "Memuat..." : "Pilih server dulu");
  resetService("Pilih negara dulu");
  say("");
  if (!server) return;
  if (noCountry()) return loadServices("");
  const started = Date.now();
  try {
    const result = await api("?action=countries&server=" + server);
    await wait(Math.max(0, 500 - (Date.now() - started)));
    if (current !== loadId) return;
    const rows = (result.countries || []).filter(c => c && c.code != null)
      .map(c => ({ value: String(c.code), label: `${c.flag || ""} ${c.name || c.code}`.trim() }));
    country.set(rows, rows.length ? "Ketuk untuk pilih atau cari negara" : "Negara tidak tersedia");
  } catch (error) {
    if (current === loadId) { country.set([], "Gagal memuat negara"); say("Gagal memuat negara: " + error.message); }
  }
};

function showReceipt({ id, server, countryLabel, picked, total }) {
  const overlay = document.createElement("div");
  overlay.className = "rk-overlay";
  document.body.append(overlay);
  const close = () => { overlay.remove(); document.body.style.overflow = ""; $("orders")?.scrollIntoView({ behavior: "smooth" }); };
  document.body.style.overflow = "hidden";
  window.rakxzReceipt(overlay, {
    title: "Nomor Berhasil Dipesan",
    subtitle: "Nomor dan kode OTP tampil di Nomor Saya.",
    total: rupiah(total),
    status: "Menunggu OTP",
    tone: "wait",
    orderId: id,
    rows: [
      ["ID Order", id.slice(0, 8).toUpperCase()],
      ["Layanan", picked.map(item => item.label.split(" · ")[0]).join(", ")],
      ["Server", "Server " + server],
      ["Negara", countryLabel],
      ["Tanggal", new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })],
      ["Pembayaran", "Saldo wallet"]
    ],
    note: "Kalau OTP belum masuk, pesanan bisa dibatalkan dari Nomor Saya.",
    actions: [{ label: "Lihat Nomor Saya", main: true, onClick: close }]
  });
}

$("buy").onclick = async () => {
  const picked = service.value();
  const total = picked.reduce((sum, item) => sum + item.price, 0);
  if (!picked.length || !confirm(`Beli ${picked.map(item => item.label).join(", ")}? Saldo dipotong ${rupiah(total)}.`)) return;
  $("buy").disabled = true; say("Memesan nomor...");
  const id = crypto.randomUUID(), server = $("server").value;
  const countryLabel = country.value()[0]?.label || "";
  try {
    await api("", { action: "order", id, server,
      country: country.value()[0]?.value || "", services: picked.map(item => item.value), price: total });
    say("Nomor berhasil dipesan.");
    showReceipt({ id, server, countryLabel, picked, total });
  } catch (error) { say(error.message); }
  $("buy").disabled = false;
  refresh();
};

$("server").append(...SERVERS.map(id => option(id, `Server ${id}`)));
country.set([], "Pilih server dulu");
resetService("Pilih negara dulu");
refresh();
