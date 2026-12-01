
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;
let stockTimer = null;
let nokosStockValue = null;

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

const DOWNLOAD_URL =
  "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";

const STATUSES = [
  "Menunggu",
  "Diproses",
  "Akun Sedang Dibuat",
  "Akun Berhasil Dibuat",
  "Berhasil",
  "Ditolak"
];

// ==================================================
// PEMERIKSAAN STATUS TOKO
// ==================================================

async function checkStoreOpen() {
  try {
    const response = await fetch(
      "/.netlify/functions/store-status",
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

// TAMPILKAN PESAN TOKO TUTUP DEKAT KATEGORI
function showStoreClosedMessage(clickedButton) {
  hideStoreClosedMessage();

  if (!clickedButton) return;

  const message = document.createElement("p");
  message.id = "storeClosedMessage";
  message.textContent = "Web sedang tutup";

  message.style.fontSize = "20px";
  message.style.fontWeight = "bold";
  message.style.color = "#d32f2f";
  message.style.textAlign = "center";
  message.style.margin = "12px 0";
  message.style.padding = "10px";
  message.style.background = "#fff0f0";
  message.style.borderRadius = "8px";
  message.style.width = "100%";
  message.style.boxSizing = "border-box";

  clickedButton.insertAdjacentElement("afterend", message);
}

// HAPUS PESAN TOKO TUTUP
function hideStoreClosedMessage() {
  $("storeClosedMessage")?.remove();
}

// BUKA KATEGORI JIKA TOKO BUKA
function openCategory(view) {
  hideStoreClosedMessage();
  // Kategori tetap dapat dibuka; server akan menolak pembuatan tagihan jika toko tutup.
  show(view);
}

// ==================================================
// NAVIGASI HALAMAN
// ==================================================

function show(id, updateHash = true) {
  const views = {
    catalog: $("homeView"),
    syamCatalog: $("syamView"),
    nokosCatalog: $("nokosView")
  };

  Object.entries(views).forEach(([key, el]) => {
    if (el) el.classList.toggle("hidden", key !== id);
  });

  const panels = [
    "requestPanel",
    "paymentPanel",
    "successPanel"
  ];

  panels.forEach(panelId => {
    const el = $(panelId);
    if (el) el.classList.toggle("hidden", panelId !== id);
  });

  if (updateHash) {
    const routes = {
      catalog: "#home",
      syamCatalog: "#syam",
      nokosCatalog: "#nokos",
      requestPanel: "#request",
      paymentPanel: "#payment",
      successPanel: "#order"
    };

    const hash = routes[id] || "#home";

    if (location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
  }

  if (id === "nokosCatalog") {
    loadNokosStock();
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// ==================================================
// PULIHKAN HALAMAN SETELAH REFRESH
// ==================================================

async function restorePage() {
  const hash = location.hash;

  if (hash === "#order") {
    const savedOrder = sessionStorage.getItem("rkz_active_order");

    if (savedOrder) {
      orderId = savedOrder;
      $("finalOrderId").textContent = orderId;
      show("successPanel", false);
      startStatusChecking();
      return;
    }
  }

  if (hash === "#syam" || hash === "#nokos") {
    hideStoreClosedMessage();
    if (hash === "#syam") {
      show("syamCatalog", false);
      return;
    }

    if (hash === "#nokos") {
      show("nokosCatalog", false);
      return;
    }
  }

  show("catalog", false);
}

// GENERATE ID ORDER
function generateOrderId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  const random = Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return "RKZ-" + random;
}

// RINGKASAN ORDER
function addSummaryLine(container, label, value, strong = false) {
  const line = document.createElement("div");
  const title = document.createElement("b");

  title.textContent = label + ": ";

  const content = document.createElement(strong ? "strong" : "span");
  content.textContent = value;

  line.append(title, content);
  container.appendChild(line);
}

// MENU HAMBURGER
function toggleMenu() {
  const menu = $("sideMenu");

  const buttons = [
    $("menuToggle"),
    $("syamMenuToggle"),
    $("nokosMenuToggle")
  ];

  if (!menu) return;

  menu.classList.toggle("hidden");

  const expanded = !menu.classList.contains("hidden");

  buttons.forEach(button => {
    if (button) {
      button.setAttribute("aria-expanded", String(expanded));
    }
  });
}

[
  "menuToggle",
  "syamMenuToggle",
  "nokosMenuToggle"
].forEach(id => {
  if ($(id)) {
    $(id).addEventListener("click", toggleMenu);
  }
});

// TUTUP MENU SAAT KLIK DI LUAR
document.addEventListener("click", e => {
  const menu = $("sideMenu");

  if (!menu || menu.classList.contains("hidden")) return;

  const buttons = [
    $("menuToggle"),
    $("syamMenuToggle"),
    $("nokosMenuToggle")
  ];

  const clickedButton = buttons.some(button =>
    button?.contains(e.target)
  );

  if (!menu.contains(e.target) && !clickedButton) {
    menu.classList.add("hidden");

    buttons.forEach(button => {
      if (button) {
        button.setAttribute("aria-expanded", "false");
      }
    });
  }
});

// NAVIGASI KATEGORI
if ($("openSyam")) {
  $("openSyam").onclick = () =>
    openCategory("syamCatalog", $("openSyam"));
}

if ($("openNokos")) {
  $("openNokos").onclick = () =>
    openCategory("nokosCatalog", $("openNokos"));
}

if ($("backHome")) {
  $("backHome").onclick = () => show("catalog");
}

if ($("backNokosHome")) {
  $("backNokosHome").onclick = () => show("catalog");
}

// STOK KODE KUPON NOKOS
function showNokosOutOfStockMessage() {
  const button = $("nokosProduct");
  if (!button) return;
  let bar = $("nokosOutOfStockMessage");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "nokosOutOfStockMessage";
    bar.style.cssText = "margin-top:12px;padding:13px 15px;border-radius:12px;background:linear-gradient(135deg,#fff1f0,#ffe1dc);border:1px solid #ffc5bd;color:#a52b20;font-weight:700;text-align:center;box-shadow:0 5px 16px rgba(165,43,32,.08)";
    bar.textContent = "Stok nokos habis, tunggu admin mengisi stok kembali";
    button.insertAdjacentElement("afterend", bar);
  }
}

function hideNokosOutOfStockMessage() {
  $("nokosOutOfStockMessage")?.remove();
}

function showNokosStock(stock) {
  const button = $("nokosProduct");
  if (!button) return;
  const available = Number(stock);
  nokosStockValue = Number.isInteger(available) && available >= 0 ? available : null;
  let stockDisplay = $("nokosStockDisplay");
  if (!stockDisplay) {
    stockDisplay = document.createElement("small");
    stockDisplay.id = "nokosStockDisplay";
    button.appendChild(stockDisplay);
  }
  button.disabled = false;
  button.classList.remove("disabled");
  if (nokosStockValue === null) {
    stockDisplay.textContent = "Stok sedang diperiksa...";
  } else if (nokosStockValue === 0) {
    stockDisplay.textContent = "STOK NOKOS HABIS";
    showNokosOutOfStockMessage();
  } else {
    stockDisplay.textContent = "Stok tersedia: " + nokosStockValue;
    hideNokosOutOfStockMessage();
  }
}

async function loadNokosStock() {
  try {
    const res = await fetch("/.netlify/functions/get-nokos-stock", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal mengambil stok.");
    showNokosStock(data.stock);
  } catch (error) {
    console.error("Stok NOKOS:", error);
    nokosStockValue = null;
  }
}

loadNokosStock();
stockTimer = setInterval(loadNokosStock, 5000);

// PILIH PRODUK
document.querySelectorAll(".plan[data-license]").forEach(btn => {
  btn.addEventListener("click", async () => {
    const product = btn.dataset.productType === "nokos" ? "NOKOS" : "SYAM";
    if (product === "NOKOS") {
      if (nokosStockValue === null) await loadNokosStock();
      if (nokosStockValue === 0) {
        showNokosOutOfStockMessage();
        return;
      }
      if (nokosStockValue === null) {
        alert("Stok NOKOS sedang diperiksa. Silakan coba lagi sebentar.");
        return;
      }
    }
    choose(btn.dataset.license, Number(btn.dataset.price), product);
  });
});

function choose(name, price, product = "SYAM") {
  selected = {
    name,
    price,
    product
  };

  orderId = generateOrderId();
  requestData = null;

  if ($("selectedInfo")) {
    $("selectedInfo").textContent =
      `${name} — ${money(price)}`;
  }

  // NOKOS LANGSUNG KE PEMBAYARAN
  if (product === "NOKOS") {
    const summary = $("summary");

    if (summary) {
      summary.replaceChildren();

      addSummaryLine(summary, "Produk", "NOKOS");
      addSummaryLine(summary, "Lisensi", name);
      addSummaryLine(summary, "Total", money(price), true);
    }

    show("paymentPanel");
    return;
  }

  show("requestPanel");
}

// MEMBER CUSTOM
if ($("days")) {
  $("days").addEventListener("input", e => {
    const days = Number(e.target.value);

    if ($("customPrice")) {
      $("customPrice").textContent = money(days * 3000);
    }

    if ($("customDays")) {
      $("customDays").textContent = days + " hari";
    }
  });
}

if ($("customChoose")) {
  $("customChoose").onclick = () => {
    const days = Number($("days").value);

    if (days < 1 || days > 5) {
      alert("Pilih jumlah hari 1 sampai 5.");
      return;
    }

    choose(`Member Custom ${days} Hari`, days * 3000, "SYAM");
  };
}

// KEMBALI KE KATALOG
if ($("backCatalog")) {
  $("backCatalog").onclick = () => show("syamCatalog");
}

if ($("backRequest")) {
  $("backRequest").onclick = () => {
    show(selected?.product === "NOKOS" ? "nokosCatalog" : "syamCatalog");
  };
}

if ($("paymentBack")) {
  $("paymentBack").onclick = () => {
    show(selected?.product === "NOKOS" ? "nokosCatalog" : "requestPanel");
  };
}

if ($("backRequestPayment")) {
  $("backRequestPayment").onclick = () => {
    show(selected?.product === "NOKOS" ? "nokosCatalog" : "requestPanel");
  };
}

// FORM REQUEST SYAM
if ($("requestForm")) {
  $("requestForm").addEventListener("submit", e => {
    e.preventDefault();

    const username = $("username").value.trim();
    const password = $("password").value;

    if (!username || /\s/.test(username)) {
      alert("Username tidak boleh mengandung spasi.");
      $("username").focus();
      return;
    }

    if (!/^\S{4,}$/.test(password)) {
      alert("Password minimal 4 karakter dan tidak boleh mengandung spasi.");
      $("password").focus();
      return;
    }

    if (!selected || selected.product !== "SYAM") {
      alert("Pilih produk SYAM terlebih dahulu.");
      show("syamCatalog");
      return;
    }

    requestData = {
      username,
      password
    };

    const summary = $("summary");
    summary.replaceChildren();

    addSummaryLine(summary, "Produk", "SYAM");
    addSummaryLine(summary, "Lisensi", selected.name);
    addSummaryLine(summary, "Total", money(selected.price), true);

    show("paymentPanel");
  });
}

// PEMBAYARAN OTOMATIS DIPAYUK
if ($("paymentForm")) {
  $("paymentForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!selected || !orderId) { alert("Silakan pilih produk terlebih dahulu."); show("catalog"); return; }
    if (selected.product === "SYAM" && !requestData) { alert("Silakan isi request akun terlebih dahulu."); show("syamCatalog"); return; }

    const button = $("sendOrder");
    const message = $("paymentMessage");
    button.disabled = true;
    button.textContent = "Membuat tagihan...";
    message.textContent = "Menghubungkan ke Dipayuk...";

    try {
      const payload = {
        orderId,
        product: selected.product,
        license: selected.name
      };
      if (selected.product === "SYAM") {
        payload.username = requestData.username;
        payload.password = requestData.password;
      }

      const response = await fetch("/.netlify/functions/create-syam-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal membuat tagihan Dipayuk.");

      sessionStorage.setItem("rkz_active_order", orderId);
      $("finalOrderId").textContent = orderId;
      $("paymentDetails")?.replaceChildren();
      $("orderPageHeading").textContent = "Menunggu Pembayaran";
      show("successPanel");
      startStatusChecking();

    } catch (error) {
      message.textContent = error.message || "Terjadi kesalahan saat membuat tagihan.";
      if (error.message?.toLowerCase().includes("stok nokos")) loadNokosStock();
      button.disabled = false;
      button.textContent = "Buat Tagihan Dipayuk";
    }
  });
}

// SALIN ID ORDER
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

// KEMBALI KE KATALOG SETELAH ORDER
if ($("backToCatalog")) {
  $("backToCatalog").onclick = () => {
    clearInterval(statusTimer);
    statusTimer = null;

    sessionStorage.removeItem("rkz_active_order");

    orderId = null;
    selected = null;
    requestData = null;

    $("requestForm")?.reset();
    $("paymentForm")?.reset();

    if ($("days")) $("days").value = 1;
    if ($("customPrice")) $("customPrice").textContent = money(3000);
    if ($("customDays")) $("customDays").textContent = "1 hari";

    if ($("copyOrder")) {
      $("copyOrder").textContent = "Salin ID Order";
    }

    $("loginResult")?.remove();
    $("liveOrderStatus")?.remove();

    show("catalog");
    loadNokosStock();
  };
}

// TAMPILKAN STATUS ORDER DAN TAGIHAN DIPAYUK
function renderOrderResult(order) {
  let statusBox = $("liveOrderStatus");
  let resultBox = $("loginResult");
  if (!statusBox) {
    statusBox = document.createElement("div");
    statusBox.id = "liveOrderStatus";
    statusBox.className = "order-summary";
    $("successPanel").appendChild(statusBox);
  }
  if (!resultBox) {
    resultBox = document.createElement("div");
    resultBox.id = "loginResult";
    resultBox.className = "order-summary";
    $("successPanel").appendChild(resultBox);
  }

  statusBox.textContent = "Status Pesanan: " + order.status;
  resultBox.replaceChildren();
  const details = $("paymentDetails");
  if (details) details.replaceChildren();

  if (order.payment_status !== "paid") {
    $("orderPageHeading").textContent = order.payment_status === "expired" ? "Pembayaran Kedaluwarsa" : "Menunggu Pembayaran";
    const heading = document.createElement("h3");
    heading.textContent = order.payment_status === "expired" ? "Tagihan sudah kedaluwarsa" : "Selesaikan pembayaran melalui Dipayuk";
    const note = document.createElement("p");
    note.textContent = order.payment_status === "expired"
      ? "Silakan kembali ke toko dan buat pesanan baru."
      : "Status tidak akan berubah menjadi berhasil sebelum Dipayuk mengonfirmasi pembayaran.";
    resultBox.append(heading, note);

    if (details && order.payment_status !== "expired") {
      if (order.qris_image) {
        const img = document.createElement("img");
        img.src = order.qris_image;
        img.alt = "QRIS pembayaran Dipayuk";
        img.loading = "lazy";
        img.style.cssText = "display:block;width:min(100%,280px);height:auto;margin:12px auto;border-radius:12px";
        details.appendChild(img);
      }
      if (order.payment_total) {
        const total = document.createElement("p");
        total.textContent = "Total pembayaran: " + money(order.payment_total);
        details.appendChild(total);
      }
      if (order.payment_url) {
        const link = document.createElement("a");
        link.href = order.payment_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.className = "primary menu-link";
        link.textContent = "BUKA PEMBAYARAN DIPAYUK";
        details.appendChild(link);
      }
      const refresh = document.createElement("button");
      refresh.type = "button";
      refresh.className = "secondary";
      refresh.textContent = "Periksa Status Pembayaran";
      refresh.onclick = checkOrderStatus;
      details.appendChild(refresh);
    }
    return;
  }

  if (order.product === "NOKOS") {
    if (order.status === "Berhasil" && order.nokos_code) {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";
      const heading = document.createElement("h3");
      heading.textContent = "Kode kupon NOKOS kamu";
      const code = document.createElement("p");
      code.textContent = order.nokos_code;
      code.style.cssText = "font-size:20px;font-weight:800;word-break:break-word";
      const note = document.createElement("p");
      note.textContent = "Kode kupon sudah diberikan. Simpan kode ini dengan baik.";
      resultBox.append(heading, code, note);
    } else if (order.status === "Ditolak") {
      $("orderPageHeading").textContent = "Pesanan Ditolak";
      const message = document.createElement("p");
      message.textContent = order.rejection_reason || "Silakan hubungi admin.";
      resultBox.appendChild(message);
    } else {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";
      const message = document.createElement("p");
      message.textContent = "Pembayaran sudah terverifikasi. Kode kupon sedang menunggu stok admin.";
      resultBox.appendChild(message);
    }
    return;
  }

  $("orderPageHeading").textContent = order.status === "Ditolak" ? "Pesanan Ditolak" : "Pembayaran Berhasil";
  if (order.status === "Ditolak") {
    const heading = document.createElement("h3");
    heading.textContent = "Pesanan Ditolak";
    const message = document.createElement("p");
    message.textContent = order.rejection_reason || "Silakan hubungi admin.";
    resultBox.append(heading, message);
    return;
  }

  if (["Akun Sedang Dibuat", "Akun Berhasil Dibuat", "Berhasil", "Diproses"].includes(order.status)) {
    const heading = document.createElement("h3");
    heading.textContent = order.status;
    const instruction = document.createElement("p");
    instruction.textContent = "Download aplikasi jika belum mendownload, lalu silahkan login ke aplikasi";
    const download = document.createElement("a");
    download.href = DOWNLOAD_URL;
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    download.className = "primary menu-link";
    download.textContent = "DOWNLOAD APLIKASI SYAM";
    resultBox.append(heading, instruction, download);

    if (["Akun Berhasil Dibuat", "Berhasil"].includes(order.status)) {
      const username = document.createElement("p");
      username.textContent = "Username: " + (order.username || "");
      const password = document.createElement("p");
      password.textContent = "Password: " + (order.password || "");
      resultBox.append(username, password);
    }
  } else {
    const message = document.createElement("p");
    message.textContent = "Pembayaran terverifikasi. Status pengerjaan akan diperbarui admin.";
    resultBox.appendChild(message);
  }
}

// CEK STATUS PESANAN
async function checkOrderStatus() {
  if (!orderId) return;

  const checkingOrderId = orderId;

  try {
    const res = await fetch("/.netlify/functions/order-result", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      cache: "no-store",
      body: JSON.stringify({
        orderId: checkingOrderId
      })
    });

    const data = await res.json();

    if (orderId !== checkingOrderId) return;

    if (!res.ok) {
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    renderOrderResult(data.order);

    // SYAM BERHENTI SAAT STATUS AKHIR.
    // NOKOS TETAP DIPERIKSA AGAR NOMOR/KODE BISA DIPERBARUI.
    if (
      data.order.product !== "NOKOS" &&
      (
        ["Berhasil", "Akun Berhasil Dibuat", "Ditolak", "Pembayaran Kedaluwarsa"].includes(data.order.status)
      )
    ) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

    if (data.order.product === "NOKOS" && ["Ditolak", "Berhasil", "Pembayaran Kedaluwarsa"].includes(data.order.status)) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

  } catch (error) {
    console.error("Pemeriksaan status:", error);
  }
}

// OTOMATIS SETIAP 5 DETIK
function startStatusChecking() {
  clearInterval(statusTimer);

  checkOrderStatus();

  statusTimer = setInterval(checkOrderStatus, 5000);
}

// CARI RIWAYAT ORDER
async function checkHistory(order) {
  const result = $("historyResult");

  try {
    const res = await fetch("/.netlify/functions/order-history", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      cache: "no-store",
      body: JSON.stringify({
        orderId: order
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Pesanan tidak ditemukan.");
    }

    const o = data.order;
    const card = document.createElement("article");
    card.className = "order-card";

    const title = document.createElement("h3");
    title.textContent = o.order_id;

    const status = document.createElement("p");
    status.className = "status";
    status.textContent = "Status Order: " + o.status;

    card.append(title, status);

    if (o.status === "Ditolak" && o.rejection_reason) {
      const reason = document.createElement("p");
      reason.textContent = "Alasan penolakan: " + o.rejection_reason;
      card.appendChild(reason);
    }

    result.replaceChildren(card);

    return o.status;

  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = error.message;

    result.replaceChildren(message);

    return null;
  }
}

// FORM PENCARIAN RIWAYAT
if ($("historyForm")) {
  $("historyForm").addEventListener("submit", async e => {
    e.preventDefault();

    clearInterval(historyTimer);
    historyTimer = null;

    const order = $("historyOrderId").value.trim();
    const btn = $("checkHistory");

    if (!order) {
      alert("Masukkan ID Order terlebih dahulu.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Memeriksa...";

    const status = await checkHistory(order);

    btn.disabled = false;
    btn.textContent = "Cari";

    if (status && status !== "Berhasil" && status !== "Ditolak") {
      historyTimer = setInterval(async () => {
        const latestStatus = await checkHistory(order);

        if (
          latestStatus === "Berhasil" ||
          latestStatus === "Ditolak" ||
          latestStatus === "Pembayaran Kedaluwarsa"
        ) {
          clearInterval(historyTimer);
          historyTimer = null;
        }
      }, 5000);
    }
  });
}

// PULIHKAN HALAMAN
restorePage();
