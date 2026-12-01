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

function show(id) {
  const views = [
    "homeView",
    "syamView",
    "nokosView",
    "requestPanel",
    "paymentPanel",
    "successPanel"
  ];

  views.forEach(view => {
    const element = $(view);
    if (element) {
      element.classList.toggle("hidden", view !== id);
    }
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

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
// MENU
// ==================================================

if ($("menuToggle")) {
  $("menuToggle").onclick = () => {
    $("sideMenu")?.classList.toggle("hidden");
  };
}

if ($("syamMenuToggle")) {
  $("syamMenuToggle").onclick = () => {
    $("sideMenu")?.classList.toggle("hidden");
  };
}

if ($("nokosMenuToggle")) {
  $("nokosMenuToggle").onclick = () => {
    $("sideMenu")?.classList.toggle("hidden");
  };
}

// ==================================================
// KATEGORI
// ==================================================

if ($("openSyam")) {
  $("openSyam").onclick = () => {
    hideStoreClosedMessage();
    show("syamView");
  };
}

if ($("openNokos")) {
  $("openNokos").onclick = () => {
    hideStoreClosedMessage();
    show("nokosView");
    loadNokosStock();
  };
}

if ($("backHome")) {
  $("backHome").onclick = () => show("homeView");
}

if ($("backNokosHome")) {
  $("backNokosHome").onclick = () => show("homeView");
}

// ==================================================
// STOK NOKOS
// ==================================================

async function loadNokosStock() {
  try {
    const response = await fetch(
      "/.netlify/functions/get-nokos-stock",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil stok NOKOS.");
    }

    const stock = Number(data.stock ?? data.available ?? 0);
    nokosStockValue = Number.isFinite(stock) ? stock : 0;

    let stockDisplay = $("nokosStockDisplay");

    if (!stockDisplay && $("nokosProduct")) {
      stockDisplay = document.createElement("p");
      stockDisplay.id = "nokosStockDisplay";
      stockDisplay.className = "muted";
      $("nokosProduct").insertAdjacentElement("afterend", stockDisplay);
    }

    if (stockDisplay) {
      stockDisplay.textContent =
        nokosStockValue > 0
          ? "Stok Nomor NOKOS: " + nokosStockValue
          : "Stok Nomor NOKOS: Habis";
    }

    const productButton = $("nokosProduct");

    if (productButton) {
      productButton.disabled = nokosStockValue <= 0;
      productButton.classList.toggle("disabled", nokosStockValue <= 0);
    }

  } catch (error) {
    console.error("Stok NOKOS:", error);
  }
}

function showNokosOutOfStock() {
  let message = $("nokosOutOfStockMessage");

  if (!message) {
    message = document.createElement("div");
    message.id = "nokosOutOfStockMessage";
    message.className = "order-summary";
    message.style.cssText =
      "text-align:center;padding:18px;margin-top:12px";

    const heading = document.createElement("h3");
    heading.textContent = "Stok NOKOS Habis";

    const detail = document.createElement("p");
    detail.textContent =
      "Maaf, nomor NOKOS sedang tidak tersedia. Silakan coba lagi nanti.";

    message.append(heading, detail);

    $("nokosProduct")?.insertAdjacentElement("afterend", message);
  }

  message.classList.remove("hidden");
}

// ==================================================
// PILIH PRODUK
// ==================================================

function selectProduct(product, license) {
  selected = {
    product,
    license
  };

  if ($("requestPanel")) {
    show("requestPanel");
  }

  if ($("summary")) {
    $("summary").textContent =
      product + " — " + license;
  }

  if ($("username")) {
    $("username").value = "";
  }

  if ($("password")) {
    $("password").value = "";
  }
}

if ($("nokosProduct")) {
  $("nokosProduct").onclick = async () => {
    await loadNokosStock();

    if (!nokosStockValue || nokosStockValue <= 0) {
      showNokosOutOfStock();
      return;
    }

    $("nokosOutOfStockMessage")?.classList.add("hidden");
    selectProduct("NOKOS", "Nomor WhatsApp Indonesia");
  };
}

// ==================================================
// TOMBOL KEMBALI
// ==================================================

if ($("backCatalog")) {
  $("backCatalog").onclick = () => show("homeView");
}

if ($("backRequest")) {
  $("backRequest").onclick = () => {
    if (selected?.product === "NOKOS") {
      show("nokosView");
    } else {
      show("syamView");
    }
  };
}

if ($("paymentBack")) {
  $("paymentBack").onclick = () => show("requestPanel");
}

if ($("backRequestPayment")) {
  $("backRequestPayment").onclick = () => show("requestPanel");
}

// ==================================================
// FORM PESANAN
// ==================================================

if ($("requestForm")) {
  $("requestForm").onsubmit = event => {
    event.preventDefault();

    if (!selected) {
      alert("Silakan pilih produk terlebih dahulu.");
      return;
    }

    requestData = {
      product: selected.product,
      license: selected.license,
      username: $("username")?.value.trim() || "",
      password: $("password")?.value || ""
    };

    if (selected.product === "SYAM") {
      if (!requestData.username || !requestData.password) {
        alert("Username dan password wajib diisi.");
        return;
      }
    }

    if ($("summary")) {
      $("summary").textContent =
        selected.product + " — " + selected.license;
    }

    show("paymentPanel");
  };
}

// ==================================================
// ID ORDER
// ==================================================

function generateOrderId() {
  const random = crypto.randomUUID().replace(/-/g, "").toUpperCase();
  return "RKZ-" + random;
}

// ==================================================
// PEMBUATAN TAGIHAN DIPAYUK
// ==================================================

if ($("paymentForm")) {
  $("paymentForm").onsubmit = async event => {
    event.preventDefault();

    if (!requestData) {
      alert("Data pesanan tidak ditemukan.");
      return;
    }

    const button = $("sendOrder");
    const message = $("paymentMessage");

    if (button) {
      button.disabled = true;
      button.textContent = "Membuat tagihan...";
    }

    if (message) {
      message.textContent = "Sedang membuat tagihan pembayaran...";
    }

    try {
      const isOpen = await checkStoreOpen();

      if (isOpen === null) {
        throw new Error("Gagal memeriksa status toko.");
      }

      if (!isOpen) {
        throw new Error("Web sedang tutup. Silakan coba lagi nanti.");
      }

      const newOrderId = generateOrderId();

      const response = await fetch(
        "/.netlify/functions/create-syam-invoice",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ...requestData,
            orderId: newOrderId
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal membuat tagihan.");
      }

      orderId = newOrderId;

      if ($("paymentDetails")) {
        $("paymentDetails").replaceChildren();

        if (data.qris_image) {
          const img = document.createElement("img");
          img.src = data.qris_image;
          img.alt = "QRIS pembayaran Dipayuk";
          img.loading = "lazy";
          img.style.cssText =
            "display:block;width:min(100%,280px);height:auto;margin:12px auto;border-radius:12px";

          $("paymentDetails").appendChild(img);
        }

        if (data.payment_total) {
          const total = document.createElement("p");
          total.textContent =
            "Total pembayaran: " + money(data.payment_total);

          $("paymentDetails").appendChild(total);
        }
      }

      show("successPanel");

      if ($("orderPageHeading")) {
        $("orderPageHeading").textContent = "Menunggu Pembayaran";
      }

      if ($("finalOrderId")) {
        $("finalOrderId").hidden = true;
      }

      if ($("copyOrder")) {
        $("copyOrder").hidden = true;
      }

      if ($("paymentDetails") && !data.qris_image && data.pay_url) {
        const link = document.createElement("a");
        link.href = data.pay_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.className = "primary menu-link";
        link.textContent = "Lanjutkan Pembayaran";

        $("paymentDetails").appendChild(link);
      }

      stopStatusTimer();

      await checkOrderStatus();

      statusTimer = setInterval(checkOrderStatus, 5000);

    } catch (error) {
      console.error("Pembuatan tagihan:", error);

      if (message) {
        message.textContent = error.message || "Terjadi kesalahan.";
      } else {
        alert(error.message || "Terjadi kesalahan.");
      }

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Lanjutkan Pembayaran";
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
// TAMPILKAN STATUS ORDER
// ==================================================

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

  const orderIdElement = $("finalOrderId");
  const copyOrderButton = $("copyOrder");
  const paymentVerified = order.payment_status === "paid";

  if (orderIdElement) orderIdElement.hidden = !paymentVerified;
  if (copyOrderButton) copyOrderButton.hidden = !paymentVerified;

  if (paymentVerified && orderIdElement) {
    orderIdElement.textContent = "ID Order: " + order.order_id;
  }

  if (order.payment_status !== "paid") {
    $("orderPageHeading").textContent =
      order.payment_status === "expired"
        ? "Pembayaran Kedaluwarsa"
        : "Menunggu Pembayaran";

    const heading = document.createElement("h3");
    heading.textContent =
      order.payment_status === "expired"
        ? "Tagihan sudah kedaluwarsa"
        : "Selesaikan pembayaran melalui Dipayuk";

    const note = document.createElement("p");
    note.textContent =
      order.payment_status === "expired"
        ? "Silakan kembali ke toko dan buat pesanan baru."
        : "Status tidak akan berubah menjadi berhasil sebelum Dipayuk mengonfirmasi pembayaran.";

    resultBox.append(heading, note);

    if (details && order.payment_status !== "expired") {
      if (order.qris_image) {
        const img = document.createElement("img");
        img.src = order.qris_image;
        img.alt = "QRIS pembayaran Dipayuk";
        img.loading = "lazy";
        img.style.cssText =
          "display:block;width:min(100%,280px);height:auto;margin:12px auto;border-radius:12px";

        details.appendChild(img);
      }

      if (order.payment_total) {
        const total = document.createElement("p");
        total.textContent =
          "Total pembayaran: " + money(order.payment_total);

        details.appendChild(total);
      }
    }

    return;
  }

  // ==================================================
  // HASIL NOKOS
  // ==================================================

  if (order.product === "NOKOS") {
    if (
      order.status === "Berhasil" &&
      order.nokos_number &&
      order.nokos_code
    ) {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";

      const heading = document.createElement("h3");
      heading.textContent = "Pesanan NOKOS Berhasil";

      const numberLabel = document.createElement("p");
      numberLabel.textContent = "Nomor NOKOS";
      numberLabel.style.fontWeight = "700";

      const numberValue = document.createElement("p");
      numberValue.textContent = order.nokos_number;
      numberValue.style.cssText =
        "font-size:20px;font-weight:800;word-break:break-word";

      const copyNumber = document.createElement("button");
      copyNumber.type = "button";
      copyNumber.textContent = "Salin Nomor";
      copyNumber.className = "primary";

      copyNumber.onclick = async () => {
        try {
          await navigator.clipboard.writeText(order.nokos_number);
          copyNumber.textContent = "Nomor Tersalin ✓";

        } catch {
          alert("Gagal menyalin nomor NOKOS.");
        }
      };

      const codeLabel = document.createElement("p");
      codeLabel.textContent = "Kode NOKOS";
      codeLabel.style.cssText = "font-weight:700;margin-top:18px";

      const codeValue = document.createElement("p");
      codeValue.textContent = order.nokos_code;
      codeValue.style.cssText =
        "font-size:20px;font-weight:800;word-break:break-word";

      const copyCode = document.createElement("button");
      copyCode.type = "button";
      copyCode.textContent = "Salin Kode";
      copyCode.className = "primary";

      copyCode.onclick = async () => {
        try {
          await navigator.clipboard.writeText(order.nokos_code);
          copyCode.textContent = "Kode Tersalin ✓";

        } catch {
          alert("Gagal menyalin kode NOKOS.");
        }
      };

      resultBox.append(
        heading,
        numberLabel,
        numberValue,
        copyNumber,
        codeLabel,
        codeValue,
        copyCode
      );

    } else if (order.status === "Ditolak") {
      $("orderPageHeading").textContent = "Pesanan Ditolak";

      const message = document.createElement("p");
      message.textContent =
        order.rejection_reason || "Silakan hubungi admin.";

      resultBox.appendChild(message);

    } else {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";

      const message = document.createElement("p");

      if (order.nokos_number && !order.nokos_code) {
        message.textContent =
          "Nomor NOKOS sudah tersedia. Kode sedang disiapkan admin.";
      } else {
        message.textContent =
          "Pembayaran sudah terverifikasi. Pesanan NOKOS sedang diproses.";
      }

      resultBox.appendChild(message);
    }

    return;
  }

  // ==================================================
  // HASIL SYAM
  // ==================================================

  $("orderPageHeading").textContent =
    order.status === "Ditolak"
      ? "Pesanan Ditolak"
      : "Pembayaran Berhasil";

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
      "Download aplikasi jika belum mendownload, lalu silahkan login ke aplikasi";

    const download = document.createElement("a");
    download.href = DOWNLOAD_URL;
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    download.className = "primary menu-link";
    download.textContent = "DOWNLOAD APLIKASI SYAM";

    resultBox.append(heading, instruction, download);

    if (
      ["Akun Berhasil Dibuat", "Berhasil"].includes(order.status)
    ) {
      const username = document.createElement("p");
      username.textContent = "Username: " + (order.username || "");

      const password = document.createElement("p");
      password.textContent = "Password: " + (order.password || "");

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
  if (!orderId) return;

  const checkingOrderId = orderId;

  try {
    const res = await fetch(
      "/.netlify/functions/order-result",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        cache: "no-store",
        body: JSON.stringify({
          orderId: checkingOrderId
        })
      }
    );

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
        data.order.status === "Berhasil" ||
        data.order.status === "Ditolak"
      )
    ) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

    if (
      data.order.product === "NOKOS" &&
      data.order.status === "Ditolak"
    ) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

  } catch (error) {
    console.error("Pengecekan status:", error);
  }
}

// ==================================================
// RIWAYAT PESANAN
// ==================================================

async function loadOrderHistory() {
  const searchInput = $("historyOrderId");
  const resultBox = $("historyResult");

  if (!searchInput || !resultBox) return;

  const searchId = searchInput.value.trim();

  if (!searchId) {
    resultBox.textContent = "Masukkan ID Order terlebih dahulu.";
    return;
  }

  resultBox.textContent = "Memeriksa pesanan...";

  try {
    const response = await fetch(
      "/.netlify/functions/order-result",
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

    resultBox.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Detail Pesanan";

    const product = document.createElement("p");
    product.textContent = "Produk: " + (order.product || "-");

    const status = document.createElement("p");
    status.textContent = "Status: " + (order.status || "-");

    resultBox.append(heading, product, status);

    if (order.payment_status === "paid") {
      const payment = document.createElement("p");
      payment.textContent = "Pembayaran: Berhasil";
      resultBox.appendChild(payment);
    }

    if (order.product === "NOKOS" && order.status === "Berhasil") {
      const number = document.createElement("p");
      number.textContent =
        "Nomor NOKOS: " + (order.nokos_number || "-");

      const code = document.createElement("p");
      code.textContent =
        "Kode NOKOS: " + (order.nokos_code || "-");

      resultBox.append(number, code);
    }

    if (order.product === "SYAM" && order.status === "Berhasil") {
      const username = document.createElement("p");
      username.textContent =
        "Username: " + (order.username || "");

      const password = document.createElement("p");
      password.textContent =
        "Password: " + (order.password || "");

      resultBox.append(username, password);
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

// ==================================================
// INISIALISASI
// ==================================================

document.addEventListener("DOMContentLoaded", () => {
  loadNokosStock();

  if ($("nokosView")) {
    stockTimer = setInterval(loadNokosStock, 15000);
  }
});
