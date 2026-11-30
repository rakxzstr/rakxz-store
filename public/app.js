
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;
let stockTimer = null;
let nokosAvailableStock = null;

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
async function openCategory(view, clickedButton) {
  const isOpen = await checkStoreOpen();

  // Jika pemeriksaan status gagal, tetap izinkan buyer membuka katalog.
  // Server tetap memvalidasi status toko saat pesanan dibuat.
  if (isOpen === null) {
    hideStoreClosedMessage();
    show(view);
    return;
  }

  if (!isOpen) {
    // Buyer tetap dapat membuka dan melihat kategori saat toko tutup.
    // Pemesanan tetap dicegah pada saat memilih produk dan oleh server.
    hideStoreClosedMessage();
    show(view);
    alert("Web sedang tutup. Kamu tetap bisa melihat produk, tetapi belum bisa melakukan pemesanan.");
    return;
  }

  hideStoreClosedMessage();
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
    const isOpen = await checkStoreOpen();

    if (isOpen === null) {
      // Tetap pulihkan halaman kategori meskipun endpoint status sedang bermasalah.
      // Validasi akhir pesanan tetap dilakukan di server.
      hideStoreClosedMessage();
      show(hash === "#syam" ? "syamCatalog" : "nokosCatalog", false);
      return;
    }

    if (!isOpen) {
      // Jangan paksa buyer kembali ke beranda saat membuka tautan kategori.
      hideStoreClosedMessage();
      show(hash === "#syam" ? "syamCatalog" : "nokosCatalog", false);
      return;
    }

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

// STOK NOKOS
function showNokosOutOfStockMessage() {
  const button = $("nokosProduct");
  if (!button) return;

  let message = $("nokosOutOfStockMessage");

  if (!message) {
    message = document.createElement("div");
    message.id = "nokosOutOfStockMessage";
    message.setAttribute("role", "status");
    message.style.marginTop = "12px";
    message.style.padding = "14px";
    message.style.borderRadius = "12px";
    message.style.background = "#fff1f2";
    message.style.border = "1px solid #fecdd3";
    message.style.color = "#9f1239";
    message.style.textAlign = "center";
    message.style.fontWeight = "600";
    message.style.lineHeight = "1.5";
    button.insertAdjacentElement("afterend", message);
  }

  message.textContent =
    "🥺 Yah, stok NOKOS sedang habis! Nomor akan tersedia kembali setelah admin menambahkan stok. Pantau terus RAKXZ STORE, ya! ❤️";
}

function hideNokosOutOfStockMessage() {
  $("nokosOutOfStockMessage")?.remove();
}

function showNokosStock(stock) {
  const button = $("nokosProduct");
  if (!button) return;

  let stockDisplay = $("nokosStockDisplay");

  if (!stockDisplay) {
    stockDisplay = document.createElement("small");
    stockDisplay.id = "nokosStockDisplay";
    button.appendChild(stockDisplay);
  }

  const available = Number(stock);

  if (!Number.isInteger(available) || available < 0) {
    nokosAvailableStock = null;
    stockDisplay.textContent = "Stok sedang diperiksa...";
    button.disabled = false;
    button.classList.remove("disabled");
    return;
  }

  nokosAvailableStock = available;

  if (available === 0) {
    stockDisplay.textContent = "Stok: Habis";
    // Tetap bisa diklik agar pesan stok habis dapat ditampilkan.
    button.disabled = false;
    button.classList.remove("disabled");
    showNokosOutOfStockMessage();
  } else {
    stockDisplay.textContent = "Stok tersedia: " + available;
    button.disabled = false;
    button.classList.remove("disabled");
    hideNokosOutOfStockMessage();
  }
}

async function loadNokosStock() {
  try {
    const res = await fetch(
      "/.netlify/functions/get-nokos-stock",
      { cache: "no-store" }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Gagal mengambil stok.");
    }

    showNokosStock(data.stock);

  } catch (error) {
    nokosAvailableStock = null;
    console.error("Stok NOKOS:", error);
  }
}

loadNokosStock();

stockTimer = setInterval(loadNokosStock, 5000);

// PILIH PRODUK
document.querySelectorAll(".plan[data-license]").forEach(btn => {
  btn.addEventListener("click", async () => {
    if (btn.disabled) return;

    const storeOpen = await checkStoreOpen();

    if (storeOpen !== true) {
      alert(
        storeOpen === false
          ? "Web sedang tutup. Pemesanan belum dapat dilakukan."
          : "Status toko belum dapat diperiksa. Silakan coba lagi."
      );
      return;
    }

    const product =
      btn.dataset.productType === "nokos" ? "NOKOS" : "SYAM";

    if (product === "NOKOS") {
      // Ambil stok terbaru sebelum melanjutkan pembelian.
      await loadNokosStock();

      if (nokosAvailableStock === 0) {
        showNokosOutOfStockMessage();
        return;
      }

      if (nokosAvailableStock === null) {
        alert("Stok NOKOS sedang diperiksa. Silakan coba lagi sebentar.");
        return;
      }

      hideNokosOutOfStockMessage();
    }

    choose(
      btn.dataset.license,
      Number(btn.dataset.price),
      product
    );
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

// PEMBAYARAN QRIS MANUAL
if ($("paymentForm")) {
  $("paymentForm").addEventListener("submit", async e => {
    e.preventDefault();

    if (!selected || !orderId) {
      alert("Silakan pilih produk terlebih dahulu.");
      show("catalog");
      return;
    }

    if (selected.product === "SYAM" && !requestData) {
      alert("Silakan isi request akun terlebih dahulu.");
      show("syamCatalog");
      return;
    }

    const file = $("proof").files[0];

    if (!file) {
      alert("Pilih bukti pembayaran terlebih dahulu.");
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      alert("Ukuran file maksimal 4 MB.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Format file harus JPG, PNG, atau WEBP.");
      return;
    }

    const btn = $("sendOrder");
    btn.disabled = true;
    btn.textContent = "Mengirim...";

    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          resolve(reader.result.split(",")[1]);
        };

        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const payload = {
        orderId,
        product: selected.product,
        license: selected.name,
        price: selected.price,
        proofBase64: base64,
        proofType: file.type
      };

      if (selected.product === "SYAM") {
        payload.username = requestData.username;
        payload.password = requestData.password;
      }

      const res = await fetch("/.netlify/functions/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pesanan.");
      }

      sessionStorage.setItem("rkz_active_order", orderId);

      $("finalOrderId").textContent = orderId;

      if ($("paymentForm")) {
        $("paymentForm").reset();
      }

      show("successPanel");
      startStatusChecking();

      if (selected.product === "NOKOS") {
        loadNokosStock();
      }

    } catch (err) {
      alert(err.message || "Terjadi kesalahan saat mengirim pesanan.");

      if (err.message?.includes("Stok NOKOS")) {
        loadNokosStock();
      }

    } finally {
      btn.disabled = false;
      btn.textContent = "Kirim pesanan";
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

// TAMPILKAN STATUS ORDER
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

  // HASIL NOKOS
  if (order.product === "NOKOS") {
    const heading = document.createElement("h3");

    if (order.status === "Ditolak") {
      heading.textContent = "Pesanan Ditolak";

      const message = document.createElement("p");
      message.textContent = order.rejection_reason
        ? "Alasan penolakan: " + order.rejection_reason
        : "Silakan hubungi admin untuk informasi lebih lanjut.";

      resultBox.append(heading, message);
      return;
    }

    if (order.status === "Berhasil") {
      heading.textContent = "Pesanan NOKOS Berhasil!";

      const number = document.createElement("p");
      number.textContent =
        "Nomor: " + (order.nokos_number || "Menunggu nomor");

      const code = document.createElement("p");
      code.textContent =
        "Kode: " + (order.nokos_code || "Menunggu kode");

      const message = document.createElement("p");
      message.textContent =
        "Informasi Nomor dan Kode diperbarui otomatis.";

      resultBox.append(heading, number, code, message);
    } else {
      heading.textContent = "Pesanan NOKOS";

      const message = document.createElement("p");
      message.textContent =
        "Nomor dan Kode akan ditampilkan setelah pesanan berhasil.";

      resultBox.append(heading, message);
    }

    return;
  }

  // HASIL SYAM
  if (order.status === "Berhasil") {
    const heading = document.createElement("h3");
    heading.textContent = "Pesanan Berhasil!";

    const instruction = document.createElement("p");
    instruction.textContent =
      "Silakan download aplikasi SYAM jika belum memilikinya, lalu login.";

    const username = document.createElement("p");
    username.textContent = "Username: " + (order.username || "");

    const password = document.createElement("p");
    password.textContent = "Password: " + (order.password || "");

    const download = document.createElement("a");
    download.href = DOWNLOAD_URL;
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    download.className = "primary menu-link";
    download.textContent = "DOWNLOAD APLIKASI SYAM";

    resultBox.append(
      heading,
      instruction,
      username,
      password,
      download
    );

  } else if (order.status === "Ditolak") {
    const heading = document.createElement("h3");
    heading.textContent = "Pesanan Ditolak";

    const message = document.createElement("p");
    message.textContent = order.rejection_reason
      ? "Alasan penolakan: " + order.rejection_reason
      : "Silakan hubungi admin untuk informasi lebih lanjut.";

    resultBox.append(heading, message);

  } else {
    const message = document.createElement("p");

    message.textContent = STATUSES.includes(order.status)
      ? "Status pesanan akan diperbarui otomatis."
      : "Pesanan sedang diperiksa. Status akan diperbarui otomatis.";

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
      throw new Error(data.error || "Gagal memeriksa status pesanan.");
    }

    if (!data.order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    renderOrderResult(data.order);

    if (["Berhasil", "Ditolak"].includes(data.order.status)) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

  } catch (error) {
    console.error("Pemeriksaan status pesanan:", error);
  }
}

// MULAI PEMERIKSAAN STATUS PESANAN OTOMATIS
function startStatusChecking() {
  clearInterval(statusTimer);
  statusTimer = null;

  checkOrderStatus();
  statusTimer = setInterval(checkOrderStatus, 5000);
}

// PULIHKAN HALAMAN SAAT WEBSITE DIBUKA
restorePage();
