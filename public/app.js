
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;
let stockTimer = null;
let nokosStockValue = null;

// ==================================================
// SIMPAN DAN PULIHKAN HALAMAN TERAKHIR
// ==================================================

const LAST_PAGE_KEY = "rakxz_last_page";
const LAST_ORDER_KEY = "rakxz_last_order";

const LAST_PAGE_ALLOWED = [
  "homeView",
  "syamView",
  "nokosView",
  "successPanel"
];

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

    checkOrderStatus().then(() => {
      if (orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }
    });

    return;
  }

  const page = LAST_PAGE_ALLOWED.includes(savedPage)
    ? savedPage
    : "homeView";

  show(page === "successPanel" ? "homeView" : page);

  if (page === "nokosView") {
    loadNokosStock();
  }
}

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

const DOWNLOAD_URL =
  "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";

const NOKOS_LICENSE = "Nokos Whatsapp Indonesia";
const SYAM_CUSTOM_DAILY_PRICE = 3000;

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

  saveLastPage(id);

  $("sideMenu")?.classList.add("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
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
// FUNGSI KEMBALI
// ==================================================

function returnToSelectedCategory() {
  if (selected?.product === "NOKOS") {
    show("nokosView");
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
// PANAH KEMBALI POJOK KIRI ATAS
// ==================================================

function installPageBackArrows() {
  if (!$("pageBackArrowStyle")) {
    const style = document.createElement("style");

    style.id = "pageBackArrowStyle";

    style.textContent = `
      .page-back-arrow {
        width: 43px;
        height: 43px;
        display: grid;
        place-items: center;
        margin: 0 0 18px 0;
        padding: 0;
        background: #FFD93D;
        color: #000000;
        border: 2px solid #000000;
        border-radius: 11px;
        font-family: Arial, sans-serif;
        font-size: 29px;
        font-weight: 900;
        line-height: 1;
        cursor: pointer;
        box-shadow: 0 4px 0 #D6B52F;
        transition: .2s;
      }

      .page-back-arrow:hover {
        background: #E63B2E;
        color: #ffffff;
        transform: translateY(-2px);
        box-shadow: 0 6px 0 #A92820;
      }

      .page-back-arrow:active {
        transform: translateY(3px);
        box-shadow: 0 1px 0 #A92820;
      }
    `;

    document.head.appendChild(style);
  }

  [
    "backHome",
    "backNokosHome",
    "backCatalog",
    "backRequest",
    "paymentBack",
    "backRequestPayment"
  ].forEach(id => {
    const oldButton = $(id);

    if (oldButton) {
      oldButton.hidden = true;
      oldButton.style.display = "none";
    }
  });

  const pages = [
    {
      id: "syamView",
      action: () => show("homeView")
    },
    {
      id: "nokosView",
      action: () => show("homeView")
    },
    {
      id: "requestPanel",
      action: () => returnToSelectedCategory()
    },
    {
      id: "paymentPanel",
      action: () => returnFromPayment()
    },
    {
      id: "successPanel",
      action: () => show("paymentPanel")
    }
  ];

  pages.forEach(page => {
    const container = $(page.id);

    if (!container) return;

    if (container.querySelector(".page-back-arrow")) return;

    const button = document.createElement("button");

    button.type = "button";
    button.className = "page-back-arrow";
    button.textContent = "←";
    button.setAttribute("aria-label", "Kembali");

    button.onclick = page.action;

    container.prepend(button);
  });
}

// ==================================================
// MENU
// ==================================================

function toggleMenu() {
  const menu = $("sideMenu");

  if (!menu) return;

  const isHidden = menu.classList.toggle("hidden");

  [
    "menuToggle",
    "syamMenuToggle",
    "nokosMenuToggle"
  ].forEach(id => {
    const button = $(id);

    if (button) {
      button.setAttribute("aria-expanded", String(!isHidden));
    }
  });
}

[
  "menuToggle",
  "syamMenuToggle",
  "nokosMenuToggle"
].forEach(id => {
  if ($(id)) {
    $(id).onclick = toggleMenu;
  }
});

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
  $("openNokos").onclick = async () => {
    hideStoreClosedMessage();
    show("nokosView");
    await loadNokosStock();
  };
}

if ($("backHome")) {
  $("backHome").onclick = () => show("homeView");
}

if ($("backNokosHome")) {
  $("backNokosHome").onclick = () => show("homeView");
}

// ==================================================
// PILIH PRODUK SYAM DAN NOKOS
// ==================================================

function selectProduct(product, license) {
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
  const isNokos = product === "NOKOS";

  const usernameLabel = $("username")?.closest("label");
  const passwordLabel = $("password")?.closest("label");

  if ($("username")) {
    $("username").value = "";
    $("username").required = isSyam;
  }

  if ($("password")) {
    $("password").value = "";
    $("password").required = isSyam;
  }

  if (usernameLabel) {
    usernameLabel.hidden = !isSyam;
  }

  if (passwordLabel) {
    passwordLabel.hidden = !isSyam;
  }

  // NOKOS tidak membutuhkan username dan password.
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

  // SYAM tetap melewati halaman request akun.
  requestData = null;
  show("requestPanel");
}

// HANYA PRODUK SYAM YANG MEMAKAI EVENT INI.
// Tombol NOKOS dikecualikan agar tidak masuk alur SYAM.
document.querySelectorAll(
  ".plan[data-license]:not(#nokosProduct)"
).forEach(button => {
  button.addEventListener("click", () => {
    const license = button.dataset.license;

    if (!license) return;

    selectProduct("SYAM", license);
  });
});

// ==================================================
// MEMBER CUSTOM SYAM
// ==================================================

function updateCustomPrice() {
  const daysInput = $("days");

  if (!daysInput) return;

  const days = Math.max(
    1,
    Math.min(5, Number(daysInput.value) || 1)
  );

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
      "/.netlify/functions/get-nokos-stock",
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

    // Langsung ke pembayaran, tidak melalui request akun.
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

    if (selected.product !== "SYAM") {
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
      alert("Password minimal 4 karakter dan tidak boleh mengandung spasi.");
      return;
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
  const random = crypto.randomUUID()
    .replace(/-/g, "")
    .toUpperCase();

  return "RKZ-" + random;
}

// ==================================================
// PEMBUATAN TAGIHAN DIPAYUK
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

      if (requestData.product === "NOKOS") {
        const stock = await loadNokosStock();

        if (stock === null || stock <= 0) {
          throw new Error(
            "Stok NOKOS habis. Silakan coba lagi nanti."
          );
        }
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

      if (!data.invoiceId) {
        throw new Error("Respons tagihan tidak valid.");
      }

      orderId = newOrderId;

      localStorage.setItem(LAST_ORDER_KEY, orderId);
      localStorage.setItem(LAST_PAGE_KEY, "successPanel");

      const qrImage = data.qrisImage || data.qris_image;
      const paymentTotal = data.total ?? data.payment_total;
      const payUrl = data.payUrl || data.pay_url;

      if ($("paymentDetails")) {
        $("paymentDetails").replaceChildren();

        if (qrImage) {
          const img = document.createElement("img");

          img.src = qrImage;
          img.alt = "QRIS pembayaran";
          img.loading = "lazy";

          img.style.cssText = `
            display:block;
            width:min(100%,280px);
            height:auto;
            margin:12px auto;
            border-radius:12px;
          `;

          $("paymentDetails").appendChild(img);
        }

        if (paymentTotal) {
          const total = document.createElement("p");

          total.textContent =
            "Total pembayaran: " + money(paymentTotal);

          $("paymentDetails").appendChild(total);
        }

        if (!qrImage && payUrl) {
          const link = document.createElement("a");

          link.href = payUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.className = "primary menu-link";
          link.textContent = "Lanjutkan Pembayaran";

          $("paymentDetails").appendChild(link);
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

      stopStatusTimer();

      await checkOrderStatus();

      if (orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }

    } catch (error) {
      console.error("Pembuatan tagihan:", error);

      if (message) {
        message.textContent =
          error.message || "Terjadi kesalahan.";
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
// TAMPILKAN HASIL PESANAN
// ==================================================

function renderOrderResult(order) {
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
    }

    return;
  }

  // ==================================================
  // HASIL NOKOS
  // ==================================================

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

    if (order.nokos_number) {
      const heading = document.createElement("h3");

      heading.textContent =
        order.nokos_code
          ? "Pesanan NOKOS Berhasil"
          : "NOKOS Tersedia";

      const numberLabel = document.createElement("p");

      numberLabel.textContent = "NOKOS";
      numberLabel.style.fontWeight = "700";

      const numberValue = document.createElement("p");

      numberValue.textContent = order.nokos_number;

      numberValue.style.cssText = `
        font-size:20px;
        font-weight:800;
        word-break:break-word;
      `;

      const copyNumber = document.createElement("button");

      copyNumber.type = "button";
      copyNumber.textContent = "Salin NOKOS";
      copyNumber.className = "primary";

      copyNumber.onclick = async () => {
        try {
          await navigator.clipboard.writeText(order.nokos_number);
          copyNumber.textContent = "NOKOS Tersalin ✓";
        } catch {
          alert("Gagal menyalin NOKOS.");
        }
      };

      resultBox.append(
        heading,
        numberLabel,
        numberValue,
        copyNumber
      );

      if (order.nokos_code) {
        const codeLabel = document.createElement("p");

        codeLabel.textContent = "Kode NOKOS";
        codeLabel.style.cssText =
          "font-weight:700;margin-top:18px";

        const codeValue = document.createElement("p");

        codeValue.textContent = order.nokos_code;

        codeValue.style.cssText = `
          font-size:20px;
          font-weight:800;
          word-break:break-word;
        `;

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
          codeLabel,
          codeValue,
          copyCode
        );

      } else {
        const waiting = document.createElement("p");

        waiting.textContent =
          "Kode NOKOS sedang disiapkan admin.";

        resultBox.appendChild(waiting);
      }

    } else {
      const message = document.createElement("p");

      message.textContent =
        order.status === "Menunggu Stok"
          ? "Pembayaran berhasil. Stok NOKOS sedang kosong. Pesanan akan diproses setelah stok tersedia."
          : "Pembayaran sudah terverifikasi. Pesanan NOKOS sedang diproses.";

      resultBox.appendChild(message);
    }

    return;
  }

  // ==================================================
  // HASIL SYAM
  // ==================================================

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
  if (!orderId) return;

  const checkingOrderId = orderId;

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
          orderId: checkingOrderId
        })
      }
    );

    const data = await response.json();

    if (orderId !== checkingOrderId) return;

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    if (!data.order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    renderOrderResult(data.order);

    if (
      data.order.status === "Berhasil" ||
      data.order.status === "Ditolak"
    ) {
      stopStatusTimer();
    }

  } catch (error) {
    console.error("Pengecekan status:", error);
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
      "/.netlify/functions/order-history",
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

// ==================================================
// INISIALISASI
// ==================================================

document.addEventListener("DOMContentLoaded", () => {
  installPageBackArrows();

  restoreLastPage();

  loadNokosStock();

  stopStockTimer();

  stockTimer = setInterval(loadNokosStock, 15000);
});
