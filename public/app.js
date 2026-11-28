
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let accessCode = null;
let requestData = null;
let statusTimer = null;

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

const DOWNLOAD_URL =
  "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";

// TAMPILKAN PANEL
const show = id => {
  ["catalog", "requestPanel", "paymentPanel", "successPanel"].forEach(x => {
    const el = $(x);
    if (el) el.classList.toggle("hidden", x !== id);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
};

// GENERATE ID ORDER
function generateOrderId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  const random = Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return "RKZ-" + random;
}

// RINGKASAN PESANAN
function addSummaryLine(container, label, value, strong = false) {
  const line = document.createElement("div");
  const title = document.createElement("b");

  title.textContent = label + ": ";

  const content = document.createElement(strong ? "strong" : "span");
  content.textContent = value;

  line.append(title, content);
  container.appendChild(line);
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
    $("selectedInfo").textContent = `${name} — ${money(price)}`;
  }

  show("requestPanel");
}

// MEMBER CUSTOM
if ($("days")) {
  $("days").addEventListener("input", e => {
    const d = Number(e.target.value);

    if ($("customPrice")) {
      $("customPrice").textContent = money(d * 3000);
    }

    if ($("customDays")) {
      $("customDays").textContent = d + " hari";
    }
  });
}

if ($("customChoose")) {
  $("customChoose").addEventListener("click", () => {
    const d = Number($("days").value);

    if (!Number.isInteger(d) || d < 1 || d > 5) {
      alert("Member Custom hanya tersedia 1 sampai 5 hari.");
      return;
    }

    choose(`Member Custom ${d} Hari`, d * 3000);
  });
}

// NAVIGASI
if ($("backCatalog")) {
  $("backCatalog").onclick = () => show("catalog");
}

if ($("backRequest")) {
  $("backRequest").onclick = () => show("requestPanel");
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

    if (!/^\S{4,120}$/.test(password)) {
      alert("Password minimal 4 karakter dan tidak boleh mengandung spasi.");
      $("password").focus();
      return;
    }

    if (!selected) {
      alert("Pilih produk terlebih dahulu.");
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

// NONAKTIFKAN INPUT BUKTI PEMBAYARAN LAMA
if ($("proof")) {
  $("proof").required = false;

  const proofLabel = $("proof").closest("label");

  if (proofLabel) {
    proofLabel.classList.add("hidden");
  } else {
    $("proof").classList.add("hidden");
  }
}

// PEMBUATAN INVOICE DAN PEMBAYARAN NAYSSYAM
if ($("paymentForm")) {
  $("paymentForm").addEventListener("submit", async e => {
    e.preventDefault();

    if (!selected || !requestData || !orderId) {
      alert("Silakan isi ulang request akun.");
      show("requestPanel");
      return;
    }

    const btn = $("sendOrder");

    btn.disabled = true;
    btn.textContent = "Membuat invoice...";

    try {
      const res = await fetch(
        "/.netlify/functions/create-order",
        {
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
            password: requestData.password
          })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal membuat invoice.");
      }

      if (!data.checkoutUrl || !data.accessCode) {
        throw new Error("Data pembayaran dari server tidak lengkap.");
      }

      // SIMPAN DATA UNTUK PENGECEKAN SETELAH KEMBALI
      sessionStorage.setItem("rkz_active_order", data.orderId);
      sessionStorage.setItem("rkz_access_code", data.accessCode);

      orderId = data.orderId;
      accessCode = data.accessCode;

      // BUKA HALAMAN CHECKOUT NAYSSYAM
      window.location.assign(data.checkoutUrl);

    } catch (err) {
      alert(err.message || "Terjadi kesalahan saat membuat invoice.");

      btn.disabled = false;
      btn.textContent = "Bayar Sekarang";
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

// KEMBALI KE KATALOG
if ($("backToCatalog")) {
  $("backToCatalog").onclick = () => {
    clearInterval(statusTimer);
    statusTimer = null;

    sessionStorage.removeItem("rkz_active_order");
    sessionStorage.removeItem("rkz_access_code");

    orderId = null;
    accessCode = null;
    selected = null;
    requestData = null;

    if ($("requestForm")) $("requestForm").reset();
    if ($("paymentForm")) $("paymentForm").reset();

    if ($("days")) $("days").value = 1;
    if ($("customPrice")) $("customPrice").textContent = money(3000);
    if ($("customDays")) $("customDays").textContent = "1 hari";

    if ($("copyOrder")) {
      $("copyOrder").textContent = "Salin ID Order";
    }

    if ($("loginResult")) $("loginResult").remove();
    if ($("liveOrderStatus")) $("liveOrderStatus").remove();

    show("catalog");
  };
}

// TAMPILKAN HASIL PESANAN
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

  const paymentStatus =
    order.payment_status || "Menunggu Pembayaran";

  const accountStatus =
    order.account_status || "Belum Dibuat";

  statusBox.replaceChildren();

  const paymentLine = document.createElement("p");
  paymentLine.textContent = "Status Pembayaran: " + paymentStatus;

  const accountLine = document.createElement("p");
  accountLine.textContent = "Status Pembuatan Akun: " + accountStatus;

  statusBox.append(paymentLine, accountLine);
  resultBox.replaceChildren();

  if (paymentStatus === "Pembayaran Berhasil") {
    const heading = document.createElement("h3");
    heading.textContent = "Pembayaran Berhasil!";

    const instruction = document.createElement("p");
    instruction.textContent =
      "Silakan tunggu proses pembuatan akun. Setelah selesai, download aplikasi SYAM dan login menggunakan data berikut.";

    resultBox.append(heading, instruction);

    if (order.username && order.password) {
      const username = document.createElement("p");
      username.textContent = "Username: " + order.username;

      const password = document.createElement("p");
      password.textContent = "Password: " + order.password;

      resultBox.append(username, password);
    }

    if (accountStatus === "Pembuatan Akun Berhasil") {
      const download = document.createElement("a");
      download.href = DOWNLOAD_URL;
      download.target = "_blank";
      download.rel = "noopener noreferrer";
      download.className = "primary menu-link";
      download.textContent = "DOWNLOAD APLIKASI SYAM";

      resultBox.appendChild(download);
    }

  } else {
    const heading = document.createElement("h3");
    heading.textContent = "Menunggu Pembayaran";

    const message = document.createElement("p");
    message.textContent =
      "Silakan selesaikan pembayaran melalui halaman checkout Nayssyam. Status akan diperbarui otomatis setelah pembayaran dikonfirmasi.";

    resultBox.append(heading, message);
  }
}

// CEK STATUS PESANAN
async function checkOrderStatus() {
  if (!orderId || !accessCode) return;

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
          orderId: checkingOrderId,
          accessCode
        })
      }
    );

    const data = await res.json();

    if (orderId !== checkingOrderId) return;

    if (!res.ok) {
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    renderOrderResult(data.order);

    if (
      data.order.payment_status === "Pembayaran Berhasil" &&
      data.order.account_status === "Pembuatan Akun Berhasil"
    ) {
      clearInterval(statusTimer);
      statusTimer = null;
    }

  } catch (error) {
    console.error("Pemeriksaan status:", error);
  }
}

// CEK OTOMATIS SETIAP 5 DETIK
function startStatusChecking() {
  clearInterval(statusTimer);

  checkOrderStatus();

  statusTimer = setInterval(checkOrderStatus, 5000);
}

// PULIHKAN ORDER SETELAH KEMBALI ATAU REFRESH
function restoreOrder() {
  const savedOrder = sessionStorage.getItem("rkz_active_order");
  const savedAccess = sessionStorage.getItem("rkz_access_code");

  if (!savedOrder || !savedAccess) return;

  orderId = savedOrder;
  accessCode = savedAccess;

  if ($("finalOrderId")) {
    $("finalOrderId").textContent = orderId;
  }

  show("successPanel");
  startStatusChecking();
}

// CARI RIWAYAT ORDER
if ($("historyForm")) {
  $("historyForm").addEventListener("submit", async e => {
    e.preventDefault();

    const order = $("historyOrderId").value.trim();
    const btn = $("checkHistory");
    const result = $("historyResult");

    if (!order) {
      alert("Masukkan ID Order terlebih dahulu.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Memeriksa...";
    result.textContent = "";

    try {
      const res = await fetch(
        "/.netlify/functions/order-history",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          cache: "no-store",
          body: JSON.stringify({ orderId: order })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Pesanan tidak ditemukan.");
      }

      const o = data.order;
      const card = document.createElement("article");
      card.className = "order-card";

      const title = document.createElement("h3");
      title.textContent = o.order_id;

      const payment = document.createElement("p");
      payment.className = "status";
      payment.textContent =
        "Status Pembayaran: " +
        (o.payment_status || o.status || "Belum diketahui");

      const account = document.createElement("p");
      account.textContent =
        "Status Pembuatan Akun: " +
        (o.account_status || "Belum Dibuat");

      card.append(title, payment, account);
      result.replaceChildren(card);

    } catch (err) {
      const message = document.createElement("p");
      message.className = "hint";
      message.textContent = err.message;
      result.replaceChildren(message);

    } finally {
      btn.disabled = false;
      btn.textContent = "Cari Riwayat Order";
    }
  });
}

// PULIHKAN PESANAN
restoreOrder();

// PULIHKAN JUGA SAAT KEMBALI DARI CHECKOUT
window.addEventListener("pageshow", restoreOrder);
