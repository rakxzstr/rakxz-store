
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;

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

// NAVIGASI HALAMAN
function show(id, updateHash = true) {
  const home = $("homeView");
  const syam = $("syamView");

  const panels = [
    "requestPanel",
    "paymentPanel",
    "successPanel"
  ];

  if (home) home.classList.toggle("hidden", id !== "catalog");
  if (syam) syam.classList.toggle("hidden", id !== "syamCatalog");

  panels.forEach(panelId => {
    const el = $(panelId);
    if (el) el.classList.toggle("hidden", panelId !== id);
  });

  if (updateHash) {
    const routes = {
      catalog: "#home",
      syamCatalog: "#syam",
      requestPanel: "#request",
      paymentPanel: "#payment",
      successPanel: "#order"
    };

    const hash = routes[id] || "#home";

    if (location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// PULIHKAN HALAMAN SETELAH REFRESH
function restorePage() {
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

  if (hash === "#syam") {
    show("syamCatalog", false);
    return;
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
  const buttons = [$("menuToggle"), $("syamMenuToggle")];

  if (!menu) return;

  menu.classList.toggle("hidden");

  const expanded = !menu.classList.contains("hidden");

  buttons.forEach(button => {
    if (button) {
      button.setAttribute("aria-expanded", String(expanded));
    }
  });
}

if ($("menuToggle")) {
  $("menuToggle").addEventListener("click", toggleMenu);
}

if ($("syamMenuToggle")) {
  $("syamMenuToggle").addEventListener("click", toggleMenu);
}

// TUTUP MENU SAAT KLIK DI LUAR
document.addEventListener("click", e => {
  const menu = $("sideMenu");

  if (!menu || menu.classList.contains("hidden")) return;

  if (
    !menu.contains(e.target) &&
    !$("menuToggle")?.contains(e.target) &&
    !$("syamMenuToggle")?.contains(e.target)
  ) {
    menu.classList.add("hidden");
    
    [$("menuToggle"), $("syamMenuToggle")].forEach(button => {
  if (button) {
    button.setAttribute("aria-expanded", "false");
  }
});
    
  }
});

// NAVIGASI BERANDA DAN SYAM
if ($("openSyam")) {
  $("openSyam").onclick = () => show("syamCatalog");
}

if ($("backHome")) {
  $("backHome").onclick = () => show("catalog");
}

// PILIH PRODUK
document.querySelectorAll(".plan[data-license]").forEach(btn => {
  btn.addEventListener("click", () => {
    choose(btn.dataset.license, Number(btn.dataset.price));
  });
});

function choose(name, price) {
  selected = { name, price };

  if ($("selectedInfo")) {
    $("selectedInfo").textContent =
      `${name} — ${money(price)}`;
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

    choose(`Member Custom ${days} Hari`, days * 3000);
  };
}

// KEMBALI KE SYAM
if ($("backCatalog")) {
  $("backCatalog").onclick = () => show("syamCatalog");
}

if ($("backRequest")) {
  $("backRequest").onclick = () => show("syamCatalog");
}

// KEMBALI KE REQUEST DARI PEMBAYARAN
if ($("paymentBack")) {
  $("paymentBack").onclick = () => show("requestPanel");
}

if ($("backRequestPayment")) {
  $("backRequestPayment").onclick = () => show("requestPanel");
}

// REQUEST AKUN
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

    if (!selected) {
      alert("Pilih produk terlebih dahulu.");
      show("syamCatalog");
      return;
    }

    requestData = { username, password };
    orderId = generateOrderId();

    const summary = $("summary");
    summary.replaceChildren();

    addSummaryLine(summary, "ID Order", orderId);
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

    if (!selected || !requestData || !orderId) {
      alert("Silakan isi ulang request akun.");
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

      const res = await fetch("/.netlify/functions/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          orderId,
          product: "SYAM",
          license: selected.name,
          price: selected.price,
          username: requestData.username,
          password: requestData.password,
          proofBase64: base64,
          proofType: file.type
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pesanan.");
      }

      sessionStorage.setItem("rkz_active_order", orderId);

      $("finalOrderId").textContent = orderId;

      show("successPanel");
      startStatusChecking();

    } catch (err) {
      alert(err.message || "Terjadi kesalahan saat mengirim pesanan.");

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
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    renderOrderResult(data.order);

    if (
      data.order.status === "Berhasil" ||
      data.order.status === "Ditolak"
    ) {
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
    btn.textContent = "Cari Riwayat Order";

    if (status && status !== "Berhasil" && status !== "Ditolak") {
      historyTimer = setInterval(async () => {
        const latestStatus = await checkHistory(order);

        if (
          latestStatus === "Berhasil" ||
          latestStatus === "Ditolak"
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
