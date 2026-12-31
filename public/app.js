const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;
let stockTimer = null;
let nokosStockValue = null;
let buyerSupabaseClient = null;

function getBuyerSupabaseClient() {
  const client = window.rakxzSupabaseClient;

  if (!client || !client.auth) {
    throw new Error(
      "Koneksi akun tidak ditemukan. Silakan muat ulang halaman."
    );
  }

  return client;
}

async function getBuyerAccessToken() {
  const client = getBuyerSupabaseClient();
  const { data, error } = await client.auth.getSession();

  if (error) throw new Error("Gagal memeriksa sesi login pengguna.");

  const token = data?.session?.access_token;

  if (!token) {
    throw new Error("Silakan login terlebih dahulu sebelum membeli.");
  }

  return token;
}

// ==================================================
// SIMPAN DAN PULIHKAN HALAMAN TERAKHIR
// ==================================================

const LAST_PAGE_KEY = "rakxz_last_page";
const LAST_ORDER_KEY = "rakxz_last_order";

const LAST_AWAY_KEY = "rakxz_last_away_at";
const SESSION_TIMEOUT = 30 * 60 * 1000;

const LAST_PAGE_ALLOWED = [
  "homeView",
  "apkBugView",
  "syamView",
  "villainCrashView",
  "villainCrashRequestView",
  "vorcelightView",
  "nokosTipsView",
  "successPanel"
];

function recordAwayTime() {
  if (document.visibilityState === "hidden") {
    localStorage.setItem(LAST_AWAY_KEY, String(Date.now()));
  }
}

function resetSessionIfExpired() {
  const awayAt = Number(localStorage.getItem(LAST_AWAY_KEY));

  if (!awayAt || !Number.isFinite(awayAt)) {
    return false;
  }

  const awayDuration = Date.now() - awayAt;

  if (
    awayDuration >= 0 &&
    awayDuration < SESSION_TIMEOUT
  ) {
    localStorage.removeItem(LAST_AWAY_KEY);
    return false;
  }

  localStorage.removeItem(LAST_PAGE_KEY);
  localStorage.removeItem(LAST_ORDER_KEY);
  localStorage.removeItem(LAST_AWAY_KEY);

  orderId = null;
  selected = null;
  requestData = null;

  stopStatusTimer();
  stopHistoryTimer();

  return true;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    recordAwayTime();
    return;
  }

  if (resetSessionIfExpired()) {
    show("homeView");
  }
});

window.addEventListener("pagehide", () => {
  localStorage.setItem(LAST_AWAY_KEY, String(Date.now()));
});

window.addEventListener("pageshow", () => {
  if (resetSessionIfExpired()) {
    show("homeView");
  }
});

function saveLastPage(id) {
  if (!LAST_PAGE_ALLOWED.includes(id)) return;

  localStorage.setItem(LAST_PAGE_KEY, id);

  if (id !== "successPanel") {
    localStorage.removeItem(LAST_ORDER_KEY);
  }
}

function restoreLastPage() {
  const savedPage = localStorage.getItem(LAST_PAGE_KEY);
  const savedOrder = localStorage.getItem(LAST_ORDER_KEY);

  if (savedPage === "successPanel" && savedOrder) {
    orderId = savedOrder;

    show("successPanel");

    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent = "Memuat Pembayaran...";
    }

    if ($("paymentDetails")) {
      $("paymentDetails").replaceChildren();
    }

    if ($("finalOrderId")) {
      $("finalOrderId").hidden = true;
    }

    if ($("copyOrder")) {
      $("copyOrder").hidden = true;
    }

    checkOrderStatus().then(shouldContinue => {
      if (shouldContinue && orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }
    });

    return;
  }

  const page = LAST_PAGE_ALLOWED.includes(savedPage)
    ? savedPage
    : "homeView";

  show(page === "successPanel" ? "homeView" : page);

  if (page === "nokosView" || page === "nokosTipsView") {
    loadNokosStock();
  }
}

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

const DOWNLOAD_URL =
  "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";

const NOKOS_LICENSE = "Nokos Whatsapp Indonesia";
const SYAM_CUSTOM_DAILY_PRICE = 2000;
const ADMIN_WHATSAPP_NUMBER = "6283839008764";
const ADMIN_TELEGRAM_USERNAME = "rakxzstr";
const VORCELIGHT_PRICES = {
  "Member 30 Hari": { price: 10000, original: 20000 },
  "FULL UP PERMANEN": { price: 20000, original: 30000 }
};

function buildAdminWhatsAppUrl(lines) {
  return "https://wa.me/" + ADMIN_WHATSAPP_NUMBER +
    "?text=" + encodeURIComponent(lines.join("\n"));
}

function buildAdminTelegramUrl(lines) {
  return "https://t.me/" + ADMIN_TELEGRAM_USERNAME +
    "?text=" + encodeURIComponent(lines.join("\n"));
}

function getSyamPrice(license) {
  const fixedPrices = {
    "Member 7 Hari": 15000,
    "Member 14 Hari": 20000,
    "Member 30 Hari": 25000,
    "FULL UP (PERMANENT)": 40000
  };

  if (fixedPrices[license]) return fixedPrices[license];

  const customMatch = String(license).match(/Member Custom (\d+) Hari/i);
  return customMatch ? Number(customMatch[1]) * SYAM_CUSTOM_DAILY_PRICE : 0;
}

function openSyamWhatsAppPayment(license) {
  const price = getSyamPrice(license);
  selected = { product: "SYAM", license };
  if ($("syamWhatsappEyebrow")) $("syamWhatsappEyebrow").textContent = "PEMBAYARAN SYAM";
  if ($("syamWhatsappIntro")) {
    $("syamWhatsappIntro").textContent =
      "Kamu memilih " + license + ". Isi username dan password yang ingin digunakan untuk akun SYAM.";
  }
  if ($("syamAccountUsername")) $("syamAccountUsername").value = "";
  if ($("syamAccountPassword")) $("syamAccountPassword").value = "";
  if ($("syamAccountRequestMessage")) $("syamAccountRequestMessage").textContent = "";
  if ($("syamWhatsAppButton")) $("syamWhatsAppButton").href = "#";
  if ($("syamTelegramButton")) $("syamTelegramButton").href = "#";
  show("syamWhatsappView");
}

function prepareSyamAccountChat(event, platform) {
  if (selected?.product !== "SYAM") return;
  const form = $("syamAccountRequestForm");
  const usernameInput = $("syamAccountUsername");
  const passwordInput = $("syamAccountPassword");
  const username = usernameInput?.value.trim() || "";
  const password = passwordInput?.value || "";
  const message = $("syamAccountRequestMessage");
  if (!form || !form.reportValidity()) {
    event.preventDefault();
    return;
  }
  if (!username || !password) {
    event.preventDefault();
    if (message) message.textContent = "Lengkapi username dan password akun terlebih dahulu.";
    return;
  }
  const paymentMessage = [
    "Halo Admin RAKXZ STORE, saya ingin request pembuatan akun:",
    "Produk: SYAM",
    "Username: " + username,
    "Password akun: " + password,
    "Lisensi: " + selected.license,
    "Harga: " + money(getSyamPrice(selected.license)),
    "Mohon konfirmasi pembayaran dan proses pembuatan akun."
  ];
  const button = $("syamWhatsAppButton");
  const telegram = $("syamTelegramButton");
  if (button) button.href = buildAdminWhatsAppUrl(paymentMessage);
  if (telegram) telegram.href = buildAdminTelegramUrl(paymentMessage);
  if (message) message.textContent = "Data siap dikirim ke admin melalui " + platform + ".";
}

$("syamWhatsAppButton")?.addEventListener("click", event => prepareSyamAccountChat(event, "WhatsApp"));
$("syamTelegramButton")?.addEventListener("click", event => prepareSyamAccountChat(event, "Telegram"));

let villainCrashSelectedLicense = null;

function openVillainCrashWhatsAppPayment(license, price) {
  villainCrashSelectedLicense = { license, price };
  selected = { product: "VILLAIN CRASH", license };
  if ($("villainCrashUsername")) $("villainCrashUsername").value = "";
  if ($("villainCrashPassword")) $("villainCrashPassword").value = "";
  if ($("villainCrashRequestMessage")) $("villainCrashRequestMessage").textContent = "";
  if ($("villainCrashRequestSummary")) {
    $("villainCrashRequestSummary").textContent =
      "VILLAIN CRASH • " + license + " • " + money(price);
  }
  show("villainCrashRequestView");
}

function submitVillainCrashRequest(event) {
  event.preventDefault();
  const chosen = villainCrashSelectedLicense;
  const username = $("villainCrashUsername")?.value.trim() || "";
  const password = $("villainCrashPassword")?.value || "";
  const message = $("villainCrashRequestMessage");
  if (!chosen) {
    if (message) message.textContent = "Silakan pilih lisensi terlebih dahulu.";
    return;
  }
  if (!username) {
    if (message) message.textContent = "Masukkan username yang ingin digunakan.";
    $("villainCrashUsername")?.focus();
    return;
  }
  if (!password) {
    if (message) message.textContent = "Masukkan password yang ingin digunakan.";
    $("villainCrashPassword")?.focus();
    return;
  }

  const formattedPrice = money(chosen.price);
  if ($("syamWhatsappEyebrow")) $("syamWhatsappEyebrow").textContent = "PEMBAYARAN VILLAIN CRASH";
  if ($("syamWhatsappIntro")) {
    $("syamWhatsappIntro").textContent =
      "Periksa detail request akun di bawah, lalu lanjutkan ke WhatsApp untuk konfirmasi dan instruksi pembayaran.";
  }
  if ($("syamWhatsappInfoTitle")) $("syamWhatsappInfoTitle").textContent = "Request akun VILLAIN CRASH";
  if ($("syamWhatsappInfoText")) {
    $("syamWhatsappInfoText").textContent =
      "Username: " + username + " • Lisensi: " + chosen.license + " • Harga: " + formattedPrice +
      ". Admin akan memproses pembuatan akun setelah pembayaran dikonfirmasi.";
  }
  const paymentMessage = [
    "Halo Admin RAKXZ STORE, saya ingin request pembuatan akun:",
    "Kategori: APK BUG",
    "Produk: VILLAIN CRASH",
    "Username: " + username,
    "Password akun: " + password,
    "Lisensi: " + chosen.license,
    "Harga: " + formattedPrice,
    "Mohon konfirmasi pembayaran dan proses pembuatan akun."
  ];
  const button = $("syamWhatsAppButton");
  if (button) button.href = buildAdminWhatsAppUrl(paymentMessage);
  const telegram = $("syamTelegramButton");
  if (telegram) telegram.href = buildAdminTelegramUrl(paymentMessage);
  show("syamWhatsappView");
}

$("villainCrashRequestForm")?.addEventListener("submit", submitVillainCrashRequest);
$("backVillainCrashRequest")?.addEventListener("click", () => show("villainCrashView"));

function updateVillainCrashCustomPrice() {
  const input = $("villainCrashDays");
  if (!input) return null;
  const days = Math.max(1, Math.min(30, Number(input.value) || 1));
  input.value = String(days);
  const price = days * 2000;
  if ($("villainCrashCustomPrice")) $("villainCrashCustomPrice").textContent = money(price);
  if ($("villainCrashCustomDays")) $("villainCrashCustomDays").textContent = days + " hari";
  return { days, price };
}

$("villainCrashDays")?.addEventListener("input", updateVillainCrashCustomPrice);
$("villainCrashDays")?.addEventListener("change", updateVillainCrashCustomPrice);
$("villainCrashCustomChoose")?.addEventListener("click", () => {
  const custom = updateVillainCrashCustomPrice();
  if (!custom) return;
  openVillainCrashWhatsAppPayment("MEMBER CUSTOM " + custom.days + " HARI", custom.price);
});
document.querySelectorAll(".villain-crash-plan[data-villain-license]").forEach(button => {
  button.addEventListener("click", () => {
    openVillainCrashWhatsAppPayment(button.dataset.villainLicense, Number(button.dataset.price));
  });
});
updateVillainCrashCustomPrice();

function openNokosWhatsAppPayment(stock = null) {
  selected = { product: "NOKOS", license: NOKOS_LICENSE };

  const notice = $("nokosWhatsappStockNotice");
  if (notice) {
    notice.classList.toggle("show", stock !== null && stock <= 0);
    notice.classList.toggle("hidden", stock === null || stock > 0);
    if (stock > 0) {
      notice.textContent = "Stok tersedia: " + stock + " nomor.";
    } else if (stock === 0) {
      notice.textContent = "Stok NOKOS sedang habis. Kamu tetap bisa menghubungi admin untuk konfirmasi.";
    }
  }

  const paymentMessage = [
    "Halo Admin RAKXZ STORE, saya ingin membeli:",
    "Produk: NOKOS WhatsApp Indonesia",
    "Harga tertera: Rp5.000",
    "Mohon konfirmasi ketersediaan stok dan instruksi pembayaran."
  ];
  const button = $("nokosWhatsAppButton");
  if (button) button.href = buildAdminWhatsAppUrl(paymentMessage);
  const telegram = $("nokosTelegramButton");
  if (telegram) telegram.href = buildAdminTelegramUrl(paymentMessage);

  show("nokosWhatsappView");
}

const STATUSES = [
  "Menunggu Pembayaran",
  "Menunggu",
  "Menunggu Stok",
  "Diproses",
  "Akun Sedang Dibuat",
  "Akun Berhasil Dibuat",
  "Berhasil",
  "Ditolak"
];

// ==================================================
// STATUS TOKO
// ==================================================

async function checkStoreOpen() {
  try {
    const response = await fetch(
      "/api/store-status",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa status toko.");
    }

    return data.isOpen === true;

  } catch (error) {
    console.error("Status toko:", error);
    alert("Gagal memeriksa status toko. Silakan coba lagi.");
    return null;
  }
}

function showStoreClosedMessage(clickedButton) {
  hideStoreClosedMessage();

  if (!clickedButton) return;

  const message = document.createElement("p");
  message.id = "storeClosedMessage";
  message.textContent = "Web sedang tutup";

  message.style.cssText = `
    font-size:20px;
    font-weight:bold;
    color:#d32f2f;
    text-align:center;
    margin:12px 0;
    padding:10px;
    background:#fff0f0;
    border-radius:8px;
    width:100%;
    box-sizing:border-box;
  `;

  clickedButton.insertAdjacentElement("afterend", message);
}

function hideStoreClosedMessage() {
  $("storeClosedMessage")?.remove();
}

// ==================================================
// NAVIGASI
// ==================================================

function show(id) {
  // Daftar produk sekarang ada di beranda.
  if (id === "homeView") {
    localStorage.setItem(LAST_PAGE_KEY, "homeView");
    location.replace("/dashboard");
    return;
  }
  if (id === "successPanel") $("successPanel")?.classList.remove("has-receipt");
  const views = [
    "homeView",
    "apkBugView",
    "syamView",
    "villainCrashView",
    "villainCrashRequestView",
    "vorcelightView",
    "vorcelightPaymentView",
    "nokosView",
    "nokosTipsView",
    "gameCatalogView",
    "gameTopupView",
    "gameTopupPaymentView",
    "whatsappServiceView",
    "requestPanel",
    "paymentPanel",
    "successPanel",
    "syamWhatsappView",
    "nokosWhatsappView"
  ];

  views.forEach(view => {
    const element = $(view);

    if (element) {
      element.classList.toggle("hidden", view !== id);
    }
  });

  saveLastPage(id);

  $("sideMenu")?.classList.add("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

window.rakxzHandleGlobalBack = () => {
  const visibleView = [
    "homeView","apkBugView","syamView","villainCrashView","villainCrashRequestView",
    "vorcelightView","vorcelightPaymentView","nokosView","nokosTipsView",
    "requestPanel","paymentPanel","successPanel","syamWhatsappView","nokosWhatsappView",
    "gameCatalogView","gameTopupView","gameTopupPaymentView","whatsappServiceView"
  ].find(id => $(id) && !$(id).classList.contains("hidden"));
  const targets = {
    apkBugView: "homeView",
    syamView: "apkBugView",
    villainCrashView: "apkBugView",
    villainCrashRequestView: "villainCrashView",
    vorcelightView: "apkBugView",
    vorcelightPaymentView: "vorcelightView",
    nokosView: "homeView",
    nokosTipsView: "nokosWhatsappView",
    requestPanel: selected?.product === "VORCELIGHT" ? "vorcelightView" : "syamView",
    paymentPanel: "requestPanel",
    successPanel: "homeView",
    syamWhatsappView: selected?.product === "VILLAIN CRASH" ? "villainCrashRequestView" : "syamView",
    nokosWhatsappView: "homeView",
    gameCatalogView: "homeView",
    gameTopupView: "gameCatalogView",
    gameTopupPaymentView: "gameTopupView",
    whatsappServiceView: "homeView"
  };
  if (!visibleView || visibleView === "homeView") return false;
  show(targets[visibleView] || "homeView");
  return true;
};

function stopStatusTimer() {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
}

function stopHistoryTimer() {
  if (historyTimer) {
    clearInterval(historyTimer);
    historyTimer = null;
  }
}

function stopStockTimer() {
  if (stockTimer) {
    clearInterval(stockTimer);
    stockTimer = null;
  }
}

// ==================================================
// FUNGSI KEMBALI
// ==================================================

function returnToSelectedCategory() {
  if (selected?.product === "NOKOS") {
    show("nokosWhatsappView");
  } else if (selected?.product === "VORCELIGHT") {
    show("vorcelightView");
  } else {
    show("syamView");
  }
}

function returnFromPayment() {
  if (selected?.product === "NOKOS") {
    show("nokosView");
  } else {
    show("requestPanel");
  }
}

// ==================================================
// PANAH KEMBALI
// ==================================================

function installPageBackArrows() {
  [
    "backGameHome",
    "backGameCatalog",
    "backApkBugHome",
    "backHome",
    "backVorcelight",
    "backSyamWhatsapp",
    "backNokosWhatsapp",
    "backWaServices",
    "backNokosHome",
    "backNokosTips",
    "backCatalog",
    "backRequest",
    "paymentBack",
    "backRequestPayment"
  ].forEach(id => {
    const button = $(id);

    if (button) {
      button.hidden = true;
      button.style.display = "none";
    }
  });
}

// ==================================================
// KATEGORI
// ==================================================

if ($("openSyam")) {
  $("openSyam").onclick = () => {
    hideStoreClosedMessage();
    show("apkBugView");
  };
}

if ($("backApkBugHome")) $("backApkBugHome").onclick = () => show("homeView");
if ($("chooseSyam")) $("chooseSyam").onclick = () => show("syamView");
if ($("chooseVorcelight")) $("chooseVorcelight").onclick = () => show("vorcelightView");
if ($("chooseVillainCrash")) $("chooseVillainCrash").onclick = () => show("villainCrashView");
if ($("backVillainCrash")) $("backVillainCrash").onclick = () => show("apkBugView");
if ($("backVorcelight")) $("backVorcelight").onclick = () => show("apkBugView");

if ($("openNokos")) {
  $("openNokos").onclick = async () => {
    location.href = "/nokos";
  };
}

if ($("backHome")) {
  $("backHome").onclick = () => show("apkBugView");
}

if ($("backNokosHome")) {
  $("backNokosHome").onclick = () => show("homeView");
}

if ($("backSyamWhatsapp")) {
  $("backSyamWhatsapp").onclick = () => {
    show(selected?.product === "VILLAIN CRASH" ? "villainCrashRequestView" :
      selected?.product === "VORCELIGHT" ? "vorcelightView" : "syamView");
    if ($("syamWhatsappEyebrow")) $("syamWhatsappEyebrow").textContent =
      selected?.product === "VILLAIN CRASH" ? "PEMBAYARAN VILLAIN CRASH" : "PEMBAYARAN SYAM";
  };
}

if ($("backNokosWhatsapp")) {
  $("backNokosWhatsapp").onclick = () => show("homeView");
}

// ==================================================
// HALAMAN TIPS NOKOS
// ==================================================

if ($("openNokosTips")) {
  $("openNokosTips").onclick = () => {
    show("nokosTipsView");
  };
}

if ($("backNokosTips")) {
  $("backNokosTips").onclick = () => {
    show("nokosWhatsappView");
  };
}

// ==================================================
// PILIH PRODUK SYAM DAN NOKOS
// ==================================================

function selectProduct(product, license) {
  if (product === "SYAM") {
    openSyamWhatsAppPayment(license);
    return;
  }

  selected = {
    product,
    license
  };

  if ($("summary")) {
    $("summary").textContent =
      product + " — " + license;
  }

  if ($("selectedInfo")) {
    $("selectedInfo").textContent =
      "Produk dipilih: " + product + " — " + license;
  }

  const isSyam = product === "SYAM";
  const isVorcelight = product === "VORCELIGHT";
  const isNokos = product === "NOKOS";
  const needsRequest = isSyam || isVorcelight;

  const usernameLabel = $("username")?.closest("label");
  const passwordLabel = $("password")?.closest("label");

  if ($("username")) {
    $("username").value = "";
    $("username").required = needsRequest;
  }

  if ($("password")) {
    $("password").value = "";
    $("password").required = needsRequest;
  }

  if (usernameLabel) {
    usernameLabel.hidden = !needsRequest;
  }

  if (passwordLabel) {
    passwordLabel.hidden = !needsRequest;
  }

  if (isNokos) {
    requestData = {
      product: "NOKOS",
      license: license,
      username: "",
      password: ""
    };

    show("paymentPanel");
    return;
  }

  requestData = null;
  show("requestPanel");
}

// ==================================================
// PILIHAN PAKET SYAM
// ==================================================

document.querySelectorAll(
  '.plan[data-license]:not(#nokosProduct):not([data-product="VORCELIGHT"])'
).forEach(button => {
  button.addEventListener("click", () => {
    const license = button.dataset.license;
    if (!license) return;
    selectProduct("SYAM", license);
  });
});

function formatOrderDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  }).format(date);
}

function renderVorcelightReceipt(order) {
  const details = $("paymentDetails");
  if (!details) return;
  const status = order.status || "Akun Sedang Dibuat";
  const rejected = status === "Ditolak";
  const orderCode = order.order_id || order.orderId || "";
  window.rakxzReceipt(details, {
    tone: rejected ? "bad" : /berhasil|selesai/i.test(status) ? "ok" : "wait",
    title: rejected ? "Pesanan Ditolak" : "Pembayaran Berhasil",
    subtitle: rejected ? order.rejection_reason || "Silakan hubungi admin." : "Status pesanan diperbarui otomatis.",
    total: money(order.price ?? order.total ?? order.payment_total ?? 0),
    status,
    orderId: orderCode,
    rows: [
      ["ID Order", orderCode || "—"],
      ["Produk", "VORCELIGHT"],
      ["Lisensi", order.license],
      ["Tanggal", formatOrderDate(order.created_at || order.createdAt)],
      ["Pembayaran", "Saldo wallet"],
      ["Username", order.username || "—"],
      ["Password", order.request_password || order.password || "—"]
    ],
    note: rejected ? "" : "Unduh aplikasinya kalau belum ada. Tunggu status pesanan berhasil, lalu login dengan akun yang di-request.",
    actions: [
      ...(rejected ? [] : [{ label: "Download Vorcelight", main: true, external: true,
        href: "https://www.mediafire.com/folder/mroab30gysaur/Vorcelight+terbaru" }]),
      { label: "Riwayat Order", href: "/history.html" }
    ]
  });
}

function openVorcelightPayment(license) {
  const pricing = VORCELIGHT_PRICES[license];
  if (!pricing) return;
  selected = { product: "VORCELIGHT", license };
  const summary = $("vorcelightCheckoutSummary");
  if (summary) {
    summary.replaceChildren();
    const lines = [
      ["Produk", "VORCELIGHT"],
      ["Lisensi", license],
      ["Harga asli", money(pricing.original)],
      ["Harga promo", money(pricing.price)]
    ];
    lines.forEach(([label, value]) => {
      const row = document.createElement("p");
      row.style.cssText = "display:flex;justify-content:space-between;gap:12px;margin:7px 0;font-size:13px";
      const a = document.createElement("span"); a.textContent = label;
      const b = document.createElement("strong"); b.textContent = value;
      row.append(a,b); summary.appendChild(row);
    });
  }
  const paymentMessage = [
    "Halo Admin RAKXZ STORE, saya ingin membeli VORCELIGHT.",
    "Lisensi: " + license,
    "Username yang diminta: " + (requestData?.username || "-"),
    "Password yang diminta: " + (requestData?.password || "-"),
    "Harga asli: " + money(pricing.original),
    "Harga promo: " + money(pricing.price),
    "Metode pembayaran: konfirmasi melalui chat admin.",
    "Mohon panduan pembayaran dan proses aktivasi."
  ];
  const whatsapp = $("vorcelightPayWhatsapp");
  if (whatsapp) whatsapp.href = buildAdminWhatsAppUrl(paymentMessage);
  const telegram = $("vorcelightPayTelegram");
  if (telegram) telegram.href = buildAdminTelegramUrl(paymentMessage);
  if ($("vorcelightPurchaseMessage")) $("vorcelightPurchaseMessage").textContent = "";
  show("vorcelightPaymentView");
}

async function purchaseVorcelightWallet() {
  const license = selected?.license;
  const pricing = VORCELIGHT_PRICES[license];
  const button = $("vorcelightPayWallet");
  const message = $("vorcelightPurchaseMessage");
  if (!license || !pricing || !button) return;
  const originalText = button.innerHTML;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = "Memproses pembayaran...";
  if (message) message.textContent = "Memeriksa saldo dan membuat pesanan...";
  try {
    const token = await getBuyerAccessToken();
    const newOrderId = generateOrderId();
    const response = await fetch("/api/create-vorcelight-wallet-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token
      },
      body: JSON.stringify({
        orderId: newOrderId,
        license,
        username: requestData?.username || "",
        requestPassword: requestData?.password || ""
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Pembelian VORCELIGHT gagal diproses.");
    }
    orderId = result.orderId;
    localStorage.setItem(LAST_ORDER_KEY, orderId);
    localStorage.setItem(LAST_PAGE_KEY, "successPanel");
    show("successPanel");
    if ($("orderPageHeading")) $("orderPageHeading").textContent = "Pembayaran Berhasil";
    if ($("finalOrderId")) $("finalOrderId").hidden = true;
    if ($("copyOrder")) $("copyOrder").hidden = true;
    renderVorcelightReceipt({
      orderId: result.orderId,
      product: "VORCELIGHT",
      license: result.license || license,
      total: result.total,
      price: result.total,
      status: result.status || "Akun Sedang Dibuat",
      createdAt: result.createdAt,
      username: requestData?.username,
      request_password: requestData?.password
    });
    window.dispatchEvent(new CustomEvent("rakxz:balance-updated", { detail: { balance: result.balance } }));
    stopStatusTimer();
    const shouldContinue = await checkOrderStatus();
    if (shouldContinue && orderId && !statusTimer) {
      statusTimer = setInterval(checkOrderStatus, 5000);
    }
  } catch (error) {
    console.error("Pembelian wallet VORCELIGHT:", error);
    if (message) message.textContent = error.message || "Pembelian VORCELIGHT gagal.";
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.innerHTML = originalText;
  }
}

document.querySelectorAll('.plan[data-product="VORCELIGHT"][data-license]').forEach(button => {
  button.addEventListener("click", () => selectProduct("VORCELIGHT", button.dataset.license));
});
$("vorcelightPayWallet")?.addEventListener("click", purchaseVorcelightWallet);

// ==================================================
// MEMBER CUSTOM SYAM
// ==================================================

function updateCustomPrice() {
  const daysInput = $("days");

  if (!daysInput) return;

  // Batas Custom Member: 1 sampai 30 hari.
  daysInput.min = "1";
  daysInput.max = "30";

  const days = Math.max(
    1,
    Math.min(30, Number(daysInput.value) || 1)
  );

  daysInput.value = String(days);

  const price = days * SYAM_CUSTOM_DAILY_PRICE;

  if ($("customPrice")) {
    $("customPrice").textContent = money(price);
  }

  if ($("customDays")) {
    $("customDays").textContent = days + " hari";
  }

  return {
    days,
    price
  };
}

if ($("days")) {
  $("days").addEventListener("input", updateCustomPrice);
  $("days").addEventListener("change", updateCustomPrice);
}

if ($("customChoose")) {
  $("customChoose").onclick = () => {
    const custom = updateCustomPrice();

    if (!custom) return;

    selectProduct(
      "SYAM",
      "Member Custom " + custom.days + " Hari"
    );
  };
}

updateCustomPrice();

// ==================================================
// STOK NOKOS
// ==================================================

function updateNokosStockDisplay(stock) {
  const productButton = $("nokosProduct");
  const notice = $("nokosStockNotice");

  let stockDisplay = $("nokosStockDisplay");

  if (!stockDisplay && productButton) {
    stockDisplay = document.createElement("p");
    stockDisplay.id = "nokosStockDisplay";
    stockDisplay.className = "muted";

    stockDisplay.style.cssText = `
      font-size:12px;
      margin:12px 0 0;
      text-align:center;
    `;

    productButton.insertAdjacentElement(
      "afterend",
      stockDisplay
    );
  }

  if (stockDisplay) {
    stockDisplay.textContent =
      stock > 0
        ? "Stok NOKOS: " + stock
        : "";

    stockDisplay.classList.toggle("hidden", stock <= 0);
  }

  if (productButton) {
    productButton.disabled = stock <= 0;

    productButton.classList.toggle(
      "disabled",
      stock <= 0
    );

    productButton.setAttribute(
      "aria-disabled",
      String(stock <= 0)
    );
  }

  if (notice) {
    notice.classList.toggle("show", stock <= 0);
    notice.classList.toggle("hidden", stock > 0);
  }
}

async function loadNokosStock() {
  try {
    const response = await fetch(
      "/api/get-nokos-stock",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil stok NOKOS.");
    }

    const stock = Number(data.stock ?? data.available ?? 0);

    nokosStockValue = Number.isFinite(stock)
      ? Math.max(0, stock)
      : 0;

    updateNokosStockDisplay(nokosStockValue);

    return nokosStockValue;

  } catch (error) {
    console.error("Stok NOKOS:", error);
    return null;
  }
}

function showNokosOutOfStock() {
  const notice = $("nokosStockNotice");

  if (notice) {
    notice.classList.remove("hidden");
    notice.classList.add("show");
    return;
  }

  let message = $("nokosOutOfStockMessage");

  if (!message) {
    message = document.createElement("div");
    message.id = "nokosOutOfStockMessage";
    message.className = "nokos-stock-notice show";

    const heading = document.createElement("b");
    heading.textContent = "NOKOS";

    const detail = document.createElement("span");
    detail.textContent =
      "Stok sedang habis. Silakan cek kembali nanti.";

    message.append(heading, detail);

    $("nokosProduct")?.insertAdjacentElement(
      "afterend",
      message
    );
  }

  message.classList.remove("hidden");
  message.classList.add("show");
}

// ==================================================
// PILIH NOKOS
// ==================================================

if ($("nokosProduct")) {
  $("nokosProduct").onclick = async () => {
    const stock = await loadNokosStock();

    if (stock === null || stock <= 0) {
      showNokosOutOfStock();
      return;
    }

    selectProduct("NOKOS", NOKOS_LICENSE);
  };
}

// ==================================================
// KEMBALI KE KATEGORI DAN PEMBAYARAN
// ==================================================

if ($("backCatalog")) {
  $("backCatalog").onclick = returnToSelectedCategory;
}

if ($("backRequest")) {
  $("backRequest").onclick = returnToSelectedCategory;
}

if ($("paymentBack")) {
  $("paymentBack").onclick = returnFromPayment;
}

if ($("backRequestPayment")) {
  $("backRequestPayment").onclick = returnFromPayment;
}

// ==================================================
// FORM REQUEST SYAM
// ==================================================

if ($("requestForm")) {
  $("requestForm").onsubmit = event => {
    event.preventDefault();

    if (!selected) {
      alert("Silakan pilih produk terlebih dahulu.");
      return;
    }

    if (!["SYAM", "VORCELIGHT"].includes(selected.product)) {
      alert("Produk ini tidak membutuhkan request akun.");
      return;
    }

    requestData = {
      product: selected.product,
      license: selected.license,
      username: $("username")?.value.trim() || "",
      password: $("password")?.value || ""
    };

    if (!requestData.username || !requestData.password) {
      alert("Username dan password wajib diisi.");
      return;
    }

    if (/\s/.test(requestData.username)) {
      alert("Username tidak boleh mengandung spasi.");
      return;
    }

    if (
      requestData.password.length < 4 ||
      /\s/.test(requestData.password)
    ) {
      alert("Password minimal 6 karakter dan tidak boleh mengandung spasi.");
      return;
    }

    if ($("summary")) {
      $("summary").textContent =
        selected.product + " — " + selected.license;
    }

    if (selected.product === "VORCELIGHT") {
      openVorcelightPayment(selected.license);
    } else {
      show("paymentPanel");
    }
  };
}

// ==================================================
// ID ORDER - MAKSIMAL 14 KARAKTER
// ==================================================

function generateOrderId() {
  const bytes = new Uint8Array(8);

  crypto.getRandomValues(bytes);

  let random = 0n;

  for (const byte of bytes) {
    random = (random << 8n) | BigInt(byte);
  }

  const number = (random % 10000000000n)
    .toString()
    .padStart(10, "0");

  return "RKZ-" + number;
}

// ==================================================
// PEMBELIAN MENGGUNAKAN SALDO WALLET
// ==================================================

if ($("paymentForm")) {
  $("paymentForm").onsubmit = async event => {
    event.preventDefault();

    if (!requestData) {
      alert("Data pesanan tidak ditemukan. Silakan pilih produk kembali.");
      return;
    }

    const button = $("sendOrder");
    const message = $("paymentMessage");

    if (button) {
      button.disabled = true;
      button.textContent = "Memproses Pembelian...";
    }

    if (message) {
      message.textContent = "Memeriksa akun dan saldo...";
    }

    try {
      const isOpen = await checkStoreOpen();

      if (isOpen === null) {
        throw new Error("Gagal memeriksa status toko.");
      }

      if (!isOpen) {
        throw new Error("Web sedang tutup. Silakan coba lagi nanti.");
      }

      if (requestData.product === "NOKOS") {
        const stock = await loadNokosStock();

        if (stock === null || stock <= 0) {
          throw new Error(
            "Stok NOKOS habis, tunggu admin mengisi stok kembali."
          );
        }
      }

      const accessToken = await getBuyerAccessToken();
      const newOrderId = generateOrderId();

      const response = await fetch(
        "/api/create-syam-invoice",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            ...requestData,
            orderId: newOrderId
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.ok) {
        const error = new Error(data.error || "Gagal memproses pembelian.");
        error.insufficientBalance =
          String(data.error || "").toLowerCase().includes("saldo");
        throw error;
      }

      if (!data.orderId || data.paymentMethod !== "wallet") {
        throw new Error("Respons pembelian tidak valid.");
      }

      orderId = data.orderId;

      localStorage.setItem(LAST_ORDER_KEY, orderId);
      localStorage.setItem(LAST_PAGE_KEY, "successPanel");

      if ($("paymentDetails")) {
        $("paymentDetails").replaceChildren();

        const paymentInfo = document.createElement("p");
        paymentInfo.textContent =
          "Pembayaran berhasil menggunakan saldo.";

        const balanceInfo = document.createElement("p");
        balanceInfo.textContent =
          "Sisa saldo: " + money(data.balance);

        $("paymentDetails").append(paymentInfo, balanceInfo);

        if (data.nokosNumber) {
          const numberInfo = document.createElement("p");
          numberInfo.textContent = "Nomor NOKOS berhasil dialokasikan.";
          $("paymentDetails").appendChild(numberInfo);
        }
      }

      show("successPanel");

      if ($("orderPageHeading")) {
        $("orderPageHeading").textContent = "Pembelian Berhasil";
      }

      if ($("finalOrderId")) {
        $("finalOrderId").hidden = true;
      }

      if ($("copyOrder")) {
        $("copyOrder").hidden = true;
      }

      if (message) {
        message.textContent = "";
      }

      stopStatusTimer();

      const shouldContinue = await checkOrderStatus();

      if (shouldContinue && orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }

    } catch (error) {
      console.error("Pembelian wallet:", error);

      if (message) {
        message.replaceChildren();

        const errorText = document.createElement("span");
        errorText.textContent = error.message || "Terjadi kesalahan.";
        message.appendChild(errorText);

        if (error.insufficientBalance) {
          const depositLink = document.createElement("a");
          depositLink.href = "/deposit.html";
          depositLink.textContent = "Deposit saldo sekarang";
          depositLink.className = "primary menu-link";
          depositLink.style.display = "inline-block";
          depositLink.style.marginTop = "10px";
          message.appendChild(document.createElement("br"));
          message.appendChild(depositLink);
        }
      } else {
        alert(error.message || "Terjadi kesalahan.");
      }

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Bayar dengan Saldo";
      }
    }
  };
}

// ==================================================
// SALIN ID ORDER
// ==================================================

if ($("copyOrder")) {
  $("copyOrder").onclick = async () => {
    if (!orderId) return;

    try {
      await navigator.clipboard.writeText(orderId);

      $("copyOrder").textContent = "Tersalin ✓";

    } catch {
      alert("Gagal menyalin ID Order.");
    }
  };
}

// ==================================================
// DESAIN HASIL NOKOS
// ==================================================

function installNokosResultStyle() {
  if ($("nokosResultStyle")) return;

  const style = document.createElement("style");

  style.id = "nokosResultStyle";

  style.textContent = `
    .nokos-result-card {
      width:100%;
      box-sizing:border-box;
      padding:18px;
      margin-top:16px;
      background:#ffffff;
      border:1px solid #eadfca;
      border-radius:18px;
      box-shadow:0 5px 18px rgba(0,0,0,.06);
    }

    .nokos-result-title {
      font-size:17px;
      font-weight:800;
      margin:0 0 16px;
      color:#252525;
    }

    .nokos-field {
      padding:14px;
      background:#fffaf0;
      border:1px solid #f0e3c7;
      border-radius:12px;
      margin-top:11px;
      min-width:0;
    }

    .nokos-field-label {
      display:block;
      font-size:11px;
      font-weight:800;
      letter-spacing:1px;
      color:#8b795b;
      margin-bottom:9px;
    }

    .nokos-field-row {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      min-width:0;
    }

    .nokos-field-value {
      font-size:19px;
      font-weight:800;
      color:#222222;
      word-break:break-word;
      overflow-wrap:anywhere;
      line-height:1.5;
      min-width:0;
      flex:1;
    }

    .nokos-waiting {
      color:#b18425;
      font-size:14px;
      font-weight:700;
    }

    .nokos-copy-button {
      width:auto !important;
      min-width:52px;
      flex-shrink:0;
      margin:0 !important;
      padding:6px 9px !important;
      border:none;
      border-radius:7px;
      background:#252525;
      color:#ffffff;
      font-size:11px !important;
      font-weight:700;
      cursor:pointer;
    }

    .nokos-copy-button:hover {
      background:#444444;
    }

    .nokos-result-note {
      margin-top:20px;
      font-size:19px;
      font-weight:900;
      line-height:1.6;
      color:#000000;
      text-align:center;
    }
  `;

  document.head.appendChild(style);
}

// ==================================================
// SALIN NOMOR DAN KODE NOKOS
// ==================================================

async function copyNokosText(value, button) {
  if (!value) return;

  try {
    await navigator.clipboard.writeText(value);

    button.textContent = "Tersalin ✓";

    setTimeout(() => {
      button.textContent = "Salin";
    }, 1800);

  } catch {
    alert("Gagal menyalin. Silakan salin secara manual.");
  }
}

// ==================================================
// TAMPILKAN HASIL NOKOS
// ==================================================

function renderNokosResult(order, resultBox) {
  installNokosResultStyle();

  const number = String(order.nokos_number || "").trim();
  const code = String(order.nokos_code || "").trim();

  const card = document.createElement("div");
  card.className = "nokos-result-card";

  const heading = document.createElement("h3");
  heading.className = "nokos-result-title";
  heading.textContent = "DETAIL NOKOS";
  card.appendChild(heading);

  function createField(label, value, waiting = false) {
    const field = document.createElement("div");
    field.className = "nokos-field";

    const title = document.createElement("span");
    title.className = "nokos-field-label";
    title.textContent = label;

    const row = document.createElement("div");
    row.className = "nokos-field-row";

    const text = document.createElement("div");
    text.className = "nokos-field-value";
    text.textContent = value;

    if (waiting) text.classList.add("nokos-waiting");
    row.appendChild(text);

    if (!waiting && value) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nokos-copy-button";
      button.textContent = "Salin";
      button.onclick = () => copyNokosText(value, button);
      row.appendChild(button);
    }

    field.append(title, row);
    return field;
  }

  card.appendChild(
    createField("NOMOR", number || "Menunggu nomor", !number)
  );

  card.appendChild(
    createField("KODE", code || "Menunggu kode", !code)
  );

  const deviceMessage = document.createElement("p");
  deviceMessage.className = "nokos-result-note";
  deviceMessage.textContent = "Kirim kode melalui perangkat";
  card.appendChild(deviceMessage);

  resultBox.appendChild(card);
}

// ==================================================
// TAMPILKAN HASIL PESANAN
// ==================================================

function renderOrderResult(order) {
  $("successPanel")?.classList.remove("has-receipt");
  let statusBox = $("liveOrderStatus");
  let resultBox = $("loginResult");

  if (!statusBox) {
    statusBox = document.createElement("div");

    statusBox.id = "liveOrderStatus";
    statusBox.className = "order-summary";

    $("successPanel")?.appendChild(statusBox);
  }

  if (!resultBox) {
    resultBox = document.createElement("div");

    resultBox.id = "loginResult";
    resultBox.className = "order-summary";

    $("successPanel")?.appendChild(resultBox);
  }

  if (!statusBox || !resultBox) return;

  statusBox.hidden = false;
  statusBox.textContent =
    "Status Pesanan: " + order.status;

  resultBox.replaceChildren();

  const details = $("paymentDetails");

  const paymentVerified = order.payment_status === "paid";

  if (paymentVerified && details) {
    details.replaceChildren();
  }

  if ($("finalOrderId")) {
    $("finalOrderId").hidden = !paymentVerified;

    if (paymentVerified) {
      $("finalOrderId").textContent =
        "ID Order: " + order.order_id;
    }
  }

  if ($("copyOrder")) {
    $("copyOrder").hidden = !paymentVerified;
  }

  if (!paymentVerified) {
    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent =
        order.payment_status === "expired"
          ? "Pembayaran Kedaluwarsa"
          : "Menunggu Pembayaran";
    }

    const note = document.createElement("p");

    note.textContent =
      order.payment_status === "expired"
        ? "Silakan kembali ke toko dan buat pesanan baru."
        : "Status pembayaran akan diperbarui otomatis.";

    resultBox.appendChild(note);

    if (details && order.payment_status !== "expired") {
      details.replaceChildren();

      if (order.qris_image) {
        const img = document.createElement("img");

        img.src = order.qris_image;
        img.alt = "QRIS pembayaran";
        img.loading = "lazy";

        img.style.cssText = `
          display:block;
          width:min(100%,280px);
          height:auto;
          margin:12px auto;
          border-radius:12px;
        `;

        details.appendChild(img);
      }

      if (order.payment_total) {
        const total = document.createElement("p");

        total.textContent =
          "Total pembayaran: " + money(order.payment_total);

        details.appendChild(total);
      }
    }

    if (order.payment_status === "expired") {
      localStorage.removeItem(LAST_ORDER_KEY);
      localStorage.setItem(LAST_PAGE_KEY, "successPanel");
      stopStatusTimer();
    }

    return;
  }

  // HASIL VORCELIGHT
  if (order.product === "VORCELIGHT") {
    statusBox.hidden = true;
    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent =
        order.status === "Ditolak" ? "Pesanan Ditolak" : "Pembayaran Berhasil";
    }
    renderVorcelightReceipt(order);
    if (order.status === "Ditolak") {
      const reason = document.createElement("p");
      reason.textContent = order.rejection_reason || "Silakan hubungi admin.";
      resultBox.appendChild(reason);
    }
    return;
  }

  statusBox.hidden = false;

  // HASIL NOKOS

  if (order.product === "NOKOS") {
    if (order.status === "Ditolak") {
      if ($("orderPageHeading")) {
        $("orderPageHeading").textContent = "Pesanan Ditolak";
      }

      const message = document.createElement("p");

      message.textContent =
        order.rejection_reason || "Silakan hubungi admin.";

      resultBox.appendChild(message);

      return;
    }

    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";
    }

    renderNokosResult(order, resultBox);

    return;
  }

  // HASIL SYAM

  if ($("orderPageHeading")) {
    $("orderPageHeading").textContent =
      order.status === "Ditolak"
        ? "Pesanan Ditolak"
        : "Pembayaran Berhasil";
  }

  if (order.status === "Ditolak") {
    const heading = document.createElement("h3");

    heading.textContent = "Pesanan Ditolak";

    const message = document.createElement("p");

    message.textContent =
      order.rejection_reason || "Silakan hubungi admin.";

    resultBox.append(heading, message);

    return;
  }

  if (
    [
      "Akun Sedang Dibuat",
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Diproses"
    ].includes(order.status)
  ) {
    const heading = document.createElement("h3");

    heading.textContent = order.status;

    const instruction = document.createElement("p");

    instruction.textContent =
      "Download aplikasi jika belum mendownload, lalu silakan login ke aplikasi.";

    const download = document.createElement("a");

    download.href = DOWNLOAD_URL;
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    download.className = "primary menu-link";
    download.textContent = "DOWNLOAD APLIKASI SYAM";

    resultBox.append(
      heading,
      instruction,
      download
    );

    if (
      ["Akun Berhasil Dibuat", "Berhasil"].includes(order.status)
    ) {
      const username = document.createElement("p");

      username.textContent =
        "Username: " + (order.username || "");

      const password = document.createElement("p");

      password.textContent =
        "Password: " + (order.password || "");

      resultBox.append(username, password);
    }

  } else {
    const message = document.createElement("p");

    message.textContent =
      "Pembayaran terverifikasi. Status pengerjaan akan diperbarui admin.";

    resultBox.appendChild(message);
  }
}

// ==================================================
// CEK STATUS PESANAN
// ==================================================

async function checkOrderStatus() {
  if (!orderId) return false;

  const checkingOrderId = orderId;

  try {  
const accessToken = await getBuyerAccessToken();

const response = await fetch(
  "/api/order-result",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${accessToken}`
    },
    cache: "no-store",
    body: JSON.stringify({
      orderId: checkingOrderId
    })
  }
);

    const data = await response.json();

    if (orderId !== checkingOrderId) return false;

    if (response.status === 401) {
      throw new Error("Sesi login berakhir. Silakan login kembali.");
    }

    if (response.status === 404) {
      throw new Error("Pesanan tidak ditemukan atau bukan milik akun ini.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    if (!data.order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    const order = data.order;

    renderOrderResult(order);

    if (order.payment_status === "expired") {
      stopStatusTimer();
      return false;
    }

    if (order.payment_status !== "paid") {
      return true;
    }

    if (order.product === "NOKOS") {
      const codeAvailable =
        String(order.nokos_code || "").trim() !== "";

      const rejected = order.status === "Ditolak";

      if (codeAvailable || rejected) {
        stopStatusTimer();
        return false;
      }

      return true;
    }

    const syamFinished = [
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Ditolak"
    ].includes(order.status);

    if (syamFinished) {
      stopStatusTimer();
      return false;
    }

    return true;

  } catch (error) {
    console.error("Pengecekan status:", error);

    if ($("paymentMessage")) {
      $("paymentMessage").textContent = error.message;
    }

    return true;
  }
}

// ==================================================
// RIWAYAT PESANAN BUYER
// ==================================================

async function loadOrderHistory() {
  const searchInput = $("historyOrderId");
  const resultBox = $("historyResult");

  if (!searchInput || !resultBox) return;

  const searchId = searchInput.value.trim();

  if (!searchId) {
    resultBox.textContent =
      "Masukkan ID Order terlebih dahulu.";

    return;
  }

  resultBox.textContent = "Memeriksa pesanan...";

  try {
    const response = await fetch(
      "/api/order-history",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        cache: "no-store",
        body: JSON.stringify({
          orderId: searchId
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Pesanan tidak ditemukan.");
    }

    const order = data.order;

    if (!order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    resultBox.replaceChildren();

    const heading = document.createElement("h3");

    heading.textContent = "Detail Pesanan";

    resultBox.appendChild(heading);

    const fields = [
      ["ID Order", order.order_id],
      ["Produk", order.product],
      ["Lisensi", order.license],
      ["Harga", order.price],
      ["Total Pembayaran", order.payment_total],
      ["Status", order.status],
      [
        "Pembayaran",
        order.payment_status === "paid"
          ? "Berhasil"
          : order.payment_status === "expired"
            ? "Kedaluwarsa"
            : "Menunggu"
      ]
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement("p");

      paragraph.textContent =
        `${label}: ${value ?? "-"}`;

      resultBox.appendChild(paragraph);
    });

    // NOMOR DAN KODE NOKOS SENGAJA TIDAK DITAMPILKAN DI RIWAYAT.

    if (order.status === "Ditolak") {
      const reason = document.createElement("p");

      reason.textContent =
        "Alasan penolakan: " + (order.rejection_reason || "-");

      resultBox.appendChild(reason);
    }

  } catch (error) {
    resultBox.textContent =
      error.message || "Gagal memuat riwayat pesanan.";
  }
}

if ($("historySearch")) {
  $("historySearch").onclick = loadOrderHistory;
}

if ($("historyOrderId")) {
  $("historyOrderId").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      loadOrderHistory();
    }
  });
}


/* ==================================================
   TOP UP GAME + SUNTIK SALURAN
   Semua pesanan diproses manual oleh admin.
================================================== */
const GAME_ORDER = [
  ["aov", "Arena of Valor"],
  ["blood", "Blood Strike"],
  ["codm", "Call of Duty Mobile"],
  ["delta", "Delta Force"],
  ["fc", "FC Mobile"],
  ["ff", "Free Fire"],
  ["hok", "Honor of Kings"],
  ["ml", "Mobile Legends: Bang Bang"],
  ["pubg", "PUBG Mobile"]
];
let gameCatalog = [];
let activeGame = null;
let selectedGameItem = null;

function gameLogoFor(name) {
  const logos = window.RAKXZ_GAME_LOGOS || {};
  const key = name === "Mobile Legends: Bang Bang" ? "mobile legend"
    : name === "Call of Duty Mobile" ? "call of duty"
    : name === "PUBG Mobile" ? "pubg"
    : String(name).toLowerCase();
  return logos[key] || "";
}

// Delegasi klik katalog agar kartu game tetap responsif pada browser mobile/WebView.
document.addEventListener("click", event => {
  const card = event.target.closest("#gameCatalogGrid .game-card[data-game-key]");
  if (!card) return;
  event.preventDefault();
  const key = card.dataset.gameKey;
  const name = card.dataset.gameName;
  if (key && name) openGameProduct(key, name);
});

async function loadGameCatalog() {
  const grid = $("gameCatalogGrid");
  if (!grid) return;
  grid.innerHTML = '<p class="muted">Memuat katalog game...</p>';
  try {
    const response = await fetch("/api/get-game-topup-catalog", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Katalog game gagal dimuat.");
    gameCatalog = data.items || [];
    grid.replaceChildren();
    GAME_ORDER.forEach(([key, name]) => {
      if (!gameCatalog.some(item => item.game_key === key)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "game-card";
      const logo = document.createElement("img");
      logo.alt = "";
      logo.loading = "lazy";
      logo.src = gameLogoFor(name);
      logo.onerror = () => { logo.hidden = true; };
      logo.style.cssText = "width:54px;height:54px;object-fit:cover;border-radius:12px";
      const label = document.createElement("strong");
      label.textContent = name;
      label.style.cssText = "font-size:10px;text-align:center;line-height:1.25";
      button.append(logo, label);
      button.dataset.gameKey = key;
      button.dataset.gameName = name;
      button.setAttribute("aria-label", "Pilih " + name);
      // Handler langsung pada kartu sebagai fallback untuk WebView Android.
      button.addEventListener("click", () => {
        openGameProduct(key, name);
      });
      grid.appendChild(button);
    });
    if (!grid.children.length) grid.innerHTML = '<p class="muted">Belum ada nominal game yang tersedia.</p>';
  } catch (error) {
    grid.textContent = error.message || "Gagal memuat katalog game.";
  }
}

function gameProductCategory(item) {
  const value = String(item.item_name || "").toLowerCase();
  if (/member|membership|weekly|monthly|mingguan|bulanan|battle pass|\bbp\b|\bpass\b|subscription|level up pass/.test(value)) return "Membership & Pass";
  if (/diamond|voucher|\bcp\b|token|coin|\bgold\b|point|\buc\b|gem|crystal|shell|star/.test(value)) return "Mata Uang Game";
  return "Item Spesial";
}

function gameCurrencyTabName(key) {
  const names = {
    aov: "Voucher",
    blood: "Gold",
    codm: "CP",
    delta: "Delta Coins",
    fc: "FC Points",
    ff: "Diamond",
    hok: "Token",
    ml: "Diamond",
    pubg: "UC"
  };
  return names[key] || "Mata Uang";
}

function openGameProduct(key, name) {
  // Pindahkan tampilan terlebih dahulu agar navigasi tidak tertahan
  // jika ada elemen katalog yang gagal diinisialisasi.
  activeGame = { key, name };
  selectedGameItem = null;
  show("gameTopupView");
  $("selectedGameName").textContent = name;
  $("selectedGameLogo").src = gameLogoFor(name);
  $("selectedGameLogo").alt = name;
  $("gameAccountId").value = "";
  $("gameZoneId").value = "";
  $("gameZoneField").hidden = key !== "ml";
  $("gamePurchaseMessage").textContent = "";
  $("gameSelectedPack").textContent = "Pilih nominal top up.";

  const items = gameCatalog.filter(item => item.game_key === key);
  const categories = [...new Set(items.map(gameProductCategory))];
  const tabs = $("gameProductTabs");
  const grid = $("gamePriceGrid");
  tabs.replaceChildren();

  function renderItems(category) {
    selectedGameItem = null;
    $("gameSelectedPack").textContent = "Pilih nominal top up.";
    $("gamePurchaseMessage").textContent = "";
    grid.replaceChildren();

    const visibleItems = category === "Semua Nominal"
      ? items
      : items.filter(item => gameProductCategory(item) === category);

    visibleItems.forEach(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "game-price-item";
      const nameEl = document.createElement("span");
      nameEl.textContent = item.item_name;
      const priceEl = document.createElement("strong");
      priceEl.textContent = money(item.price);
      button.append(nameEl, priceEl);
      button.addEventListener("click", () => {
        selectedGameItem = item;
        grid.querySelectorAll(".game-price-item").forEach(el => {
          el.classList.remove("selected");
          el.setAttribute("aria-pressed", "false");
        });
        button.classList.add("selected");
        button.setAttribute("aria-pressed", "true");
        $("gameSelectedPack").textContent = item.item_name + " · " + money(item.price);
        $("gamePurchaseMessage").textContent = "";
        openGameCheckout();
      });
      grid.appendChild(button);
    });
  }

  const tabItems = [
    { category: "Semua Nominal", label: "Semua Nominal" },
    ...categories.map(category => ({
      category,
      label: category === "Mata Uang Game" ? gameCurrencyTabName(key) : category
    }))
  ];
  tabItems.forEach(({ category, label }, index) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "game-product-tab" + (index === 0 ? " active" : "");
    tab.textContent = label;
    tab.setAttribute("aria-pressed", index === 0 ? "true" : "false");
    tab.addEventListener("click", () => {
      tabs.querySelectorAll(".game-product-tab").forEach(el => {
        el.classList.remove("active");
        el.setAttribute("aria-pressed", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-pressed", "true");
      renderItems(category);
    });
    tabs.appendChild(tab);
  });

  renderItems("Semua Nominal");
}

function renderManualOrderReceipt(order, productLabel, accountId) {
  const details = $("paymentDetails");
  if (!details) return;
  window.rakxzReceipt(details, {
    title: "Pesanan Berhasil Dibuat",
    subtitle: "Pembayaran sudah diterima.",
    total: money(order.total || 0),
    status: order.status || "Menunggu diproses",
    tone: "wait",
    orderId: order.orderId,
    rows: [
      ["ID Order", order.orderId],
      ["Produk", productLabel],
      ["ID Akun Game", accountId],
      ["Nominal", order.itemName],
      ["Tanggal", formatOrderDate(order.createdAt || new Date().toISOString())],
      ["Pembayaran", "Saldo wallet"],
      ["Sisa saldo", order.balance === undefined ? "" : money(order.balance)]
    ],
    note: "Pesanan akan diproses manual oleh admin.",
    actions: [{ label: "Riwayat Order", href: "/history.html", main: true }]
  });
}

let pendingGameOrderId = null;
let pendingGameAccountId = "";

function openGameCheckout() {
  if (!activeGame || !selectedGameItem) return;
  const accountId = $("gameAccountId").value.trim();
  const zoneId = $("gameZoneId").value.trim();
  const message = $("gamePurchaseMessage");
  if (accountId.length < 3) {
    message.textContent = "Masukkan ID akun game terlebih dahulu.";
    $("gameAccountId").focus();
    return;
  }
  if (activeGame.key === "ml" && !zoneId) {
    message.textContent = "Zone ID wajib diisi untuk Mobile Legends.";
    $("gameZoneId").focus();
    return;
  }
  pendingGameAccountId = activeGame.key === "ml"
    ? accountId + " (Zone ID: " + zoneId + ")"
    : accountId;
  if (pendingGameAccountId.length > 80) {
    message.textContent = "ID akun terlalu panjang.";
    return;
  }

  pendingGameOrderId = generateOrderId();
  window.rakxzReceipt($("gameCheckoutReceipt"), {
    mark: false,
    title: "Konfirmasi Pembayaran",
    subtitle: "Periksa kembali pesanan sebelum membayar.",
    kind: "Rincian pesanan",
    totalLabel: "Total pembayaran",
    total: money(selectedGameItem.price),
    status: "Menunggu Pembayaran",
    tone: "wait",
    rows: [
      ["ID Order", pendingGameOrderId],
      ["Produk", "TOP UP GAME — " + activeGame.name],
      ["ID Akun Game", pendingGameAccountId],
      ["Nominal", selectedGameItem.item_name],
      ["Pembayaran", "Saldo wallet"]
    ],
    note: "Saldo akan dipotong setelah tombol Bayar ditekan."
  });
  $("gameCheckoutMessage").textContent = "";
  $("gameCheckoutPayButton").disabled = false;
  $("gameCheckoutPayButton").textContent = "Bayar";
  show("gameTopupPaymentView");
}

async function purchaseGameTopup() {
  const button = $("gameCheckoutPayButton");
  const message = $("gameCheckoutMessage");
  if (!activeGame || !selectedGameItem || !pendingGameOrderId || !pendingGameAccountId) return;
  const original = button.textContent;
  button.disabled = true;
  button.textContent = "Memproses...";
  message.textContent = "Memeriksa saldo dan membuat pesanan...";
  try {
    const token = await getBuyerAccessToken();
    const response = await fetch("/api/create-game-topup-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({
        orderId: pendingGameOrderId,
        gameKey: activeGame.key,
        itemName: selectedGameItem.item_name,
        gameAccountId: pendingGameAccountId
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "Pesanan Top Up Game gagal dibuat.");
    orderId = result.orderId;
    const accountId = pendingGameAccountId;
    pendingGameOrderId = null;
    pendingGameAccountId = "";
    localStorage.setItem(LAST_ORDER_KEY, orderId);
    localStorage.setItem(LAST_PAGE_KEY, "successPanel");
    show("successPanel");
    if ($("orderPageHeading")) $("orderPageHeading").textContent = "Pesanan Berhasil Dibuat";
    if ($("finalOrderId")) $("finalOrderId").hidden = true;
    if ($("copyOrder")) $("copyOrder").hidden = true;
    renderManualOrderReceipt(result, "TOP UP GAME — " + result.gameName, accountId);
    window.dispatchEvent(new CustomEvent("rakxz:balance-updated", { detail: { balance: result.balance } }));
    message.textContent = "";
  } catch (error) {
    message.textContent = error.message || "Gagal membuat pesanan.";
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

function updateWaServicePrice() {
  const quantity = Number($("waQuantity")?.value || 0);
  const valid = Number.isInteger(quantity) && quantity >= 10 && quantity <= 20000;
  const total = valid ? quantity * 75 : 0;
  if ($("waTotalPrice")) $("waTotalPrice").textContent = money(total);
  if ($("waBuyButton")) $("waBuyButton").disabled = !valid;
  if ($("waValidationMessage")) $("waValidationMessage").textContent =
    quantity && !valid ? "Jumlah minimal 10 dan maksimal 20.000." : "";
  return valid ? { quantity, total } : null;
}

async function submitWaServiceOrder(event) {
  event.preventDefault();
  const form = $("waServiceForm");
  const button = $("waBuyButton");
  const link = $("waChannelLink").value.trim();
  const pricing = updateWaServicePrice();
  if (!pricing) return;
  let parsed;
  try { parsed = new URL(link); } catch {}
  if (!parsed || !["http:", "https:"].includes(parsed.protocol) ||
      parsed.hostname.replace(/^www\./, "") !== "whatsapp.com" ||
      !parsed.pathname.startsWith("/channel/")) {
    $("waValidationMessage").textContent = "Masukkan link Saluran WhatsApp yang valid.";
    return;
  }
  const original = button.textContent;
  button.disabled = true;
  button.textContent = "Memproses...";
  $("waValidationMessage").textContent = "Memeriksa saldo wallet...";
  try {
    const token = await getBuyerAccessToken();
    const response = await fetch("/api/create-whatsapp-service-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ channelLink: link, quantity: pricing.quantity })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "Pesanan Suntik Saluran gagal dibuat.");
    $("waOrderSuccess").classList.remove("hidden");
    window.rakxzReceipt($("waOrderSuccess"), {
      title: "Order Berhasil",
      subtitle: "Pembayaran sudah diterima.",
      total: money(result.total || pricing.total),
      status: "Menunggu diproses",
      tone: "wait",
      orderId: result.orderId,
      rows: [
        ["ID Order", result.orderId || "-"],
        ["Layanan", "Suntik Pengikut Saluran"],
        ["Jumlah", pricing.quantity.toLocaleString("id-ID")],
        ["Link saluran", link],
        ["Tanggal", formatOrderDate(new Date().toISOString())],
        ["Pembayaran", "Saldo wallet"],
        ["Sisa saldo", result.balance === undefined ? "" : money(result.balance)]
      ],
      note: "Admin akan memproses pesanan ini secara manual.",
      actions: [
        { label: "Riwayat Order", href: "/history.html", main: true },
        { label: "Pesan lagi", onClick: () => $("openWaServices").click() }
      ]
    });
    form.classList.add("hidden");
    $("waValidationMessage").textContent = "Pesanan berhasil dibuat. Admin akan memprosesnya secara manual.";
    window.dispatchEvent(new CustomEvent("rakxz:balance-updated", { detail: { balance: result.balance } }));
  } catch (error) {
    $("waValidationMessage").textContent = error.message || "Gagal membuat pesanan.";
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

$("openGameTopup")?.addEventListener("click", async () => {
  hideStoreClosedMessage();
  show("gameCatalogView");
  await loadGameCatalog();
});
$("openWaServices")?.addEventListener("click", () => {
  hideStoreClosedMessage();
  $("waOrderSuccess")?.classList.add("hidden");
  $("waServiceForm")?.classList.remove("hidden");
  if ($("waChannelLink")) $("waChannelLink").value = "";
  if ($("waQuantity")) $("waQuantity").value = "";
  if ($("waTotalPrice")) $("waTotalPrice").textContent = "Rp0";
  if ($("waBuyButton")) $("waBuyButton").disabled = true;
  if ($("waValidationMessage")) $("waValidationMessage").textContent = "";
  show("whatsappServiceView");
});
$("backGameHome")?.addEventListener("click", () => show("homeView"));
$("backGameCatalog")?.addEventListener("click", () => show("gameCatalogView"));
$("backWaServices")?.addEventListener("click", () => show("homeView"));
$("gameCheckoutPayButton")?.addEventListener("click", purchaseGameTopup);
$("backGameCheckout")?.addEventListener("click", () => show("gameTopupView"));
$("waQuantity")?.addEventListener("input", updateWaServicePrice);
$("waServiceForm")?.addEventListener("submit", submitWaServiceOrder);
$("waShowFollowerExample")?.addEventListener("click", () => $("waFollowerExampleDialog")?.showModal());
document.querySelectorAll("[data-close-wa-dialog]").forEach(button => {
  button.addEventListener("click", () => $(button.dataset.closeWaDialog)?.close());
});


// ==================================================
// INISIALISASI
// ==================================================

document.addEventListener("DOMContentLoaded", () => {
  installPageBackArrows();

  // Dibuka dari ikon di beranda: langsung ke kategori yang dipilih.
  const category = {
    apk: "openSyam",
    suntik: "openWaServices",
    game: "openGameTopup"
  }[new URLSearchParams(location.search).get("p")];

  if (category) {
    localStorage.removeItem(LAST_AWAY_KEY);
    $(category).click();
    return;
  }

  const sessionExpired = resetSessionIfExpired();

  if (sessionExpired) {
    show("homeView");
  } else {
    restoreLastPage();
  }
});
      
