
const $ = id => document.getElementById(id);

/* ========================================
   MODAL KHUSUS ADMIN — PENGGANTI POPUP BROWSER
======================================== */
function showAdminDialog({ title = "RAKXZ STORE", message = "", mode = "alert", defaultValue = "" } = {}) {
  return new Promise(resolve => {
    document.getElementById("rkzAdminDialog")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "rkzAdminDialog";
    overlay.style.cssText = [
      "position:fixed","inset:0","z-index:99999","display:grid",
      "place-items:center","padding:18px","background:rgba(7,18,38,.62)",
      "backdrop-filter:blur(7px)","animation:rkzFadeIn .18s ease"
    ].join(";");

    const panel = document.createElement("section");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.style.cssText = [
      "width:min(100%,440px)","padding:25px","border-radius:22px",
      "background:#fff","border:1px solid #dbeafe",
      "box-shadow:0 28px 90px rgba(2,8,23,.30)",
      "font-family:inherit","animation:rkzDialogIn .22s ease"
    ].join(";");

    const heading = document.createElement("div");
    heading.style.cssText = "display:flex;align-items:center;gap:12px;margin-bottom:14px;";
    const icon = document.createElement("div");
    icon.textContent = mode === "confirm" ? "?" : mode === "prompt" ? "✎" : "✓";
    icon.style.cssText = "width:42px;height:42px;display:grid;place-items:center;flex:0 0 42px;border-radius:14px;background:#eaf2ff;color:#2563eb;font-size:22px;font-weight:900;";
    const titleBox = document.createElement("div");
    const brand = document.createElement("div");
    brand.textContent = "RAKXZ STORE";
    brand.style.cssText = "font-size:10px;font-weight:900;letter-spacing:1.8px;color:#2563eb;margin-bottom:3px;";
    const titleText = document.createElement("div");
    titleText.textContent = title;
    titleText.style.cssText = "font-size:18px;font-weight:900;color:#0f172a;line-height:1.25;";
    titleBox.append(brand, titleText);
    heading.append(icon, titleBox);

    const body = document.createElement("div");
    body.textContent = String(message ?? "");
    body.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;color:#475569;font-size:14px;line-height:1.7;margin:12px 0 18px;";

    panel.append(heading, body);

    let field = null;
    if (mode === "prompt") {
      field = document.createElement("input");
      field.type = "text";
      field.value = String(defaultValue ?? "");
      field.autocomplete = "off";
      field.style.cssText = "box-sizing:border-box;width:100%;padding:13px 14px;border:1px solid #cbd5e1;border-radius:12px;font:inherit;font-size:14px;outline:none;margin:0 0 18px;color:#0f172a;background:#fff;";
      field.addEventListener("focus", () => { field.style.borderColor = "#3b82f6"; });
      field.addEventListener("blur", () => { field.style.borderColor = "#cbd5e1"; });
      panel.appendChild(field);
    }

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;";
    const makeButton = (label, primary, callback) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.style.cssText = [
        "min-width:105px","padding:11px 16px","border-radius:12px",
        "font:inherit","font-size:13px","font-weight:850","cursor:pointer",
        "border:1px solid " + (primary ? "#2563eb" : "#dbe3ef"),
        "background:" + (primary ? "#2563eb" : "#f8fafc"),
        "color:" + (primary ? "#fff" : "#334155"),
        "box-shadow:" + (primary ? "0 6px 15px rgba(37,99,235,.2)" : "none")
      ].join(";");
      button.addEventListener("click", callback);
      return button;
    };

    const finish = value => {
      document.removeEventListener("keydown", onKeydown);
      overlay.remove();
      resolve(value);
    };
    const onKeydown = event => {
      if (event.key === "Escape") finish(mode === "alert" ? true : null);
      if (event.key === "Enter" && mode === "prompt" && field) finish(field.value);
    };

    if (mode !== "alert") {
      actions.appendChild(makeButton("Batal", false, () => finish(null)));
    }
    actions.appendChild(makeButton(
      mode === "alert" ? "Mengerti" : mode === "confirm" ? "Ya, lanjutkan" : "Kirim",
      true,
      () => finish(mode === "prompt" ? field.value : true)
    ));
    panel.appendChild(actions);
    overlay.appendChild(panel);
    overlay.addEventListener("click", event => {
      if (event.target === overlay && mode !== "alert") finish(null);
    });
    document.addEventListener("keydown", onKeydown);
    document.body.appendChild(overlay);
    if (field) {
      field.focus();
      field.select();
    } else {
      actions.querySelector("button:last-child")?.focus();
    }
  });
}

const adminAlert = message => showAdminDialog({
  title: "Informasi",
  message,
  mode: "alert"
});
const adminConfirm = message => showAdminDialog({
  title: "Konfirmasi tindakan",
  message,
  mode: "confirm"
});
const adminPrompt = (message, defaultValue = "") => showAdminDialog({
  title: "Masukkan data",
  message,
  mode: "prompt",
  defaultValue
});


// ========================================
// SESI ADMIN BERBASIS TOKEN PERANGKAT
// ========================================

let adminToken =
  localStorage.getItem("rakxz_admin_device_token") || "";

let adminDeviceId =
  localStorage.getItem("rakxz_admin_device_id") || "";

let storeIsOpen = true;

function getDeviceId() {
  let id = localStorage.getItem("rakxz_admin_device_id");

  if (!id) {
    id = crypto.randomUUID
      ? crypto.randomUUID()
      : "rkz-" +
        Date.now().toString(36) +
        "-" +
        Math.random().toString(36).slice(2) +
        Math.random().toString(36).slice(2);

    localStorage.setItem("rakxz_admin_device_id", id);
  }

  adminDeviceId = id;
  return id;
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-device-token": adminToken,
    "x-admin-device-id": adminDeviceId
  };
}

function clearAdminToken() {
  adminToken = "";

  localStorage.removeItem("rakxz_admin_device_token");

  localStorage.removeItem("rakxz_admin_key");
  sessionStorage.removeItem("rakxz_admin_key");
}

function showLogin(message = "") {
  $("dashboard").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");
  $("loginError").textContent = message;
}

function showDashboard() {
  $("loginPanel").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
}

// ========================================
// LOGIN ADMIN
// ========================================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  const password = $("adminPassword").value.trim();
  const button = $("loginForm").querySelector(
    'button[type="submit"]'
  );

  if (!password) {
    $("loginError").textContent = "Password admin wajib diisi.";
    return;
  }

  button.disabled = true;
  button.textContent = "Memeriksa login...";
  $("loginError").textContent = "";

  try {
    const deviceId = getDeviceId();

    const response = await fetch(
      "/api/admin-device-login",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          password,
          deviceId,
          deviceName: "Browser Admin"
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Login admin gagal."
      );
    }

    if (!data.token) {
      throw new Error("Token login tidak diterima.");
    }

    adminToken = data.token;
    adminDeviceId = deviceId;

    localStorage.setItem(
      "rakxz_admin_device_token",
      adminToken
    );

    localStorage.setItem(
      "rakxz_admin_device_id",
      adminDeviceId
    );

    $("adminPassword").value = "";

    const success = await loadOrders();

    if (!success) {
      clearAdminToken();
      showLogin("Login berhasil, tetapi dashboard gagal dimuat.");
    }

  } catch (error) {
    clearAdminToken();
    $("loginError").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Masuk Dashboard";
  }
});

// ========================================
// LOGOUT
// ========================================

$("logout").onclick = () => {
  clearAdminToken();

  $("dashboard").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");

  $("adminPassword").value = "";
  $("loginError").textContent = "";

  $("orders").replaceChildren();
  $("count").textContent = "0 pesanan";

  stopOrderNotificationPolling();

  knownOrderIds = new Set();
  notificationInitialized = false;
  newOrderNotifications = [];

  $("orderNotifications").innerHTML =
    '<p class="muted">Belum ada notifikasi pesanan baru.</p>';

  $("newOrderCount").textContent = "0 baru";

  $("notificationStatus").textContent =
    "Pemantauan pesanan dihentikan.";

  $("nokosStockMessage").textContent = "";
  $("buyerHistorySearch").value = "";
  $("buyerHistoryMessage").textContent = "";
  $("buyerHistoryResults").replaceChildren();

  $("deleteStockMessage").textContent = "";
  $("deleteStockCount").textContent = "0";
  $("nokosStockList").replaceChildren();

  $("adminDeviceList").replaceChildren();
  $("adminDeviceCount").textContent = "0";
  $("adminDeviceMessage").textContent = "";

  $("adminBuyerSearch").value = "";
  $("adminBuyerMessage").textContent = "";
  $("adminBuyerList").innerHTML =
    '<p class="muted">Daftar akun belum dimuat.</p>';
};

// ========================================
// REFRESH DAN NOTIFIKASI PESANAN OTOMATIS
// ========================================

let orderNotificationTimer = null;
let knownOrderIds = new Set();
let notificationInitialized = false;
let newOrderNotifications = [];

function stopOrderNotificationPolling() {
  if (orderNotificationTimer) {
    clearInterval(orderNotificationTimer);
    orderNotificationTimer = null;
  }
}

function initializeOrderNotifications(orders, whatsappOrders = []) {
  if (notificationInitialized) return;

  knownOrderIds = new Set([
    ...orders.map(order => String(order.id)),
    ...whatsappOrders.map(order => "wa:" + String(order.id))
  ]);

  notificationInitialized = true;

  $("notificationStatus").textContent =
    "Pemantauan pesanan aktif setiap 5 detik.";

  startOrderNotificationPolling();
}

function startOrderNotificationPolling() {
  if (orderNotificationTimer || !adminToken || !adminDeviceId) {
    return;
  }

  orderNotificationTimer = setInterval(
    checkNewOrders,
    5000
  );
}

async function checkNewOrders() {
  if (!adminToken || !adminDeviceId) {
    stopOrderNotificationPolling();
    return;
  }

  try {
    const response = await fetch(
      "/api/list-orders",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      stopOrderNotificationPolling();
      clearAdminToken();
      notificationInitialized = false;
      showLogin(
        data.error || "Sesi admin berakhir. Silakan login kembali."
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal memeriksa pesanan baru."
      );
    }

    const orders = data.orders || [];
    const whatsappOrders = data.whatsappOrders || [];
    const incoming = [];

    for (const order of orders) {
      const id = String(order.id);

      if (!knownOrderIds.has(id)) {
        knownOrderIds.add(id);
        incoming.push(order);
      }
    }

    for (const order of whatsappOrders) {
      const id = "wa:" + String(order.id);

      if (!knownOrderIds.has(id)) {
        knownOrderIds.add(id);
        incoming.push({
          ...order,
          product: "SUNTIK SALURAN WHATSAPP",
          payment_status: "paid",
          license: order.service_name || (
            order.service_type === "followers"
              ? "Suntik Pengikut Saluran"
              : "Suntik Reactions Saluran"
          ),
          price: order.total_price,
          is_whatsapp_service: true
        });
      }
    }

    if (incoming.length) {
      incoming.reverse().forEach(order => {
        newOrderNotifications.unshift(order);
      });

      newOrderNotifications =
        newOrderNotifications.slice(0, 30);

      renderOrderNotifications();
    }

    // Selalu render kedua kelompok agar polling tidak menghapus
    // pesanan Suntik Saluran dari panel admin.
    render(orders);
    renderWhatsappServiceOrders(whatsappOrders, data.whatsappOrdersError || "");

    $("notificationStatus").textContent =
      "Pemantauan aktif · Pemeriksaan terakhir " +
      new Date().toLocaleTimeString("id-ID");

  } catch (error) {
    $("notificationStatus").textContent =
      "Pemantauan tertunda: " + error.message;
  }
}

function renderOrderNotifications() {
  const root = $("orderNotifications");
  const count = $("newOrderCount");

  if (!root || !count) return;

  count.textContent =
    newOrderNotifications.length + " baru";

  root.replaceChildren();

  if (!newOrderNotifications.length) {
    root.innerHTML =
      '<p class="muted">Belum ada notifikasi pesanan baru.</p>';
    return;
  }

  newOrderNotifications.forEach(order => {
    const isNokos = order.product === "NOKOS";
    const isWhatsapp = order.is_whatsapp_service === true;

    const card = document.createElement("article");
    card.className = "order-card";

    const heading = document.createElement("h3");
    heading.textContent = isWhatsapp
      ? "📣 Pesanan Suntik Saluran Baru"
      : isNokos
        ? "📱 Pesanan NOKOS Baru"
        : "🛒 Pesanan SYAM Baru";

    const orderId = document.createElement("p");
    orderId.textContent = "Order ID: " + (order.order_id || "-");

    const product = document.createElement("p");
    product.textContent =
      "Produk: " + (order.product || "-") +
      " — " + (order.license || "-");

    const price = document.createElement("p");
    price.textContent = "Harga: " + money(order.price);

    const payment = document.createElement("p");
    payment.textContent =
      "Pembayaran: " + paymentStatus(order.payment_status);

    const time = document.createElement("p");
    time.textContent =
      "Waktu masuk: " + formatDate(order.created_at);

    card.append(
      heading,
      orderId,
      product,
      price,
      payment,
      time
    );

    root.appendChild(card);
  });
}

$("refresh").onclick = () => loadOrders();

// ========================================
// AMBIL DATA PESANAN
// ========================================

async function loadOrders() {
  if (!adminToken || !adminDeviceId) {
    showLogin("Silakan login terlebih dahulu.");
    return false;
  }

  $("loginError").textContent = "";

  try {
    const response = await fetch(
      "/api/list-orders",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        clearAdminToken();
        showLogin(
          data.error ||
          "Sesi admin tidak valid. Silakan login kembali."
        );
        return false;
      }

      throw new Error(
        data.error || "Gagal mengambil pesanan."
      );
    }

    showDashboard();

    await loadNokosStock();
    await loadNokosStockList();
    await loadStoreStatus();
    await loadAdminDevices();

    const whatsappOrders = Array.isArray(data.whatsappOrders) ? data.whatsappOrders : [];
    render(data.orders || []);
    renderWhatsappServiceOrders(whatsappOrders, data.whatsappOrdersError || "");

    const waStatus = $("notificationStatus");
    if (waStatus) {
      waStatus.textContent = data.whatsappOrdersError
        ? "Data Suntik Saluran gagal dimuat: " + data.whatsappOrdersError
        : "Pesanan Suntik Saluran terbaca dari server: " + whatsappOrders.length + " pesanan.";
    }

    initializeOrderNotifications(data.orders || [], whatsappOrders);

    return true;

  } catch (error) {
    await adminAlert(error.message);
    return false;
  }
}

// ========================================
// PENGATURAN STATUS TOKO
// ========================================

async function loadStoreStatus() {
  const button = $("toggleStoreButton");
  const statusText = $("storeStatusText");
  const message = $("storeStatusMessage");

  try {
    const response = await fetch(
      "/api/store-status",
      {
        method: "GET",
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengambil status toko."
      );
    }

    storeIsOpen = data.isOpen === true;

    statusText.textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    button.disabled = false;
    message.textContent = "";

  } catch (error) {
    statusText.textContent = "Status toko gagal dimuat.";
    button.textContent = "Coba Muat Ulang";
    button.disabled = false;
    message.textContent = error.message;
  }
}

$("toggleStoreButton").addEventListener("click", async () => {
  const button = $("toggleStoreButton");
  const message = $("storeStatusMessage");

  button.disabled = true;
  button.textContent = "Menyimpan...";
  message.textContent = "";

  try {
    const response = await fetch(
      "/api/update-store-status",
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          isOpen: !storeIsOpen
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengubah status toko."
      );
    }

    storeIsOpen = data.isOpen === true;

    $("storeStatusText").textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    message.textContent =
      "Status toko berhasil diperbarui.";

  } catch (error) {
    message.textContent = error.message;
    await loadStoreStatus();
  } finally {
    button.disabled = false;
  }
});

// ========================================
// AMBIL JUMLAH STOK NOKOS
// ========================================

async function loadNokosStock() {
  const stockElement = $("nokosStock");

  if (!stockElement) return;

  try {
    const response = await fetch(
      "/api/get-nokos-stock",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengambil stok nomor NOKOS."
      );
    }

    stockElement.textContent = String(data.stock ?? 0);

  } catch (error) {
    stockElement.textContent = "-";
    $("nokosStockMessage").textContent = error.message;
  }
}

// ========================================
// DAFTAR STOK NOKOS
// ========================================

async function loadNokosStockList() {
  const root = $("nokosStockList");
  const count = $("deleteStockCount");
  const message = $("deleteStockMessage");

  if (!root) return;

  root.innerHTML =
    '<p class="muted">Memuat daftar stok...</p>';

  message.textContent = "";

  try {
    const response = await fetch(
      "/api/get-nokos-stock",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengambil daftar stok."
      );
    }

    const items = data.items || [];

    count.textContent = String(
      data.stock ?? items.length
    );

    root.replaceChildren();

    if (!items.length) {
      root.innerHTML =
        '<p class="muted">Stok NOKOS sedang kosong.</p>';
      return;
    }

    items.forEach(item => {
      const card = document.createElement("article");
      card.className = "order-card";

      const row = document.createElement("div");

      row.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;";

      const number = document.createElement("strong");
      number.textContent = item.coupon_code || "-";

      number.style.cssText =
        "overflow-wrap:anywhere;flex:1;min-width:0;";

      const button = document.createElement("button");

      button.type = "button";
      button.className = "secondary small";
      button.textContent = "Hapus";

      button.style.cssText =
        "width:auto;margin:0;flex-shrink:0;";

      button.addEventListener("click", async () => {
        const confirmed = await adminConfirm(
          "Yakin ingin menghapus nomor " +
          (item.coupon_code || "") +
          " dari stok?"
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Menghapus...";

        try {
          const deleteResponse = await fetch(
            "/api/delete-nokos-stock",
            {
              method: "POST",
              headers: authHeaders(),
              body: JSON.stringify({
                id: item.id
              })
            }
          );

          const deleteData = await deleteResponse.json();

          if (!deleteResponse.ok) {
            throw new Error(
              deleteData.error || "Gagal menghapus nomor."
            );
          }

          message.textContent =
            deleteData.message ||
            "Nomor berhasil dihapus.";

          await loadNokosStock();
          await loadNokosStockList();

        } catch (error) {
          message.textContent = error.message;
          button.disabled = false;
          button.textContent = "Hapus";
        }
      });

      row.append(number, button);
      card.appendChild(row);
      root.appendChild(card);
    });

  } catch (error) {
    root.replaceChildren();

    const errorText = document.createElement("p");
    errorText.className = "muted";
    errorText.textContent = error.message;

    root.appendChild(errorText);
    message.textContent = error.message;
  }
}

// ========================================
// REFRESH STOK NOKOS
// ========================================

if ($("refreshNokosStockList")) {
  $("refreshNokosStockList").addEventListener(
    "click",
    async () => {
      const button = $("refreshNokosStockList");

      button.disabled = true;
      button.textContent = "Memuat...";

      await loadNokosStock();
      await loadNokosStockList();

      button.disabled = false;
      button.textContent = "Refresh";
    }
  );
}

// ========================================
// TAMBAHKAN NOMOR NOKOS
// ========================================

$("nokosStockForm").addEventListener("submit", async e => {
  e.preventDefault();

  const textarea = $("nokosCodes");
  const button = $("saveNokosStock");
  const message = $("nokosStockMessage");

  const codes = textarea.value
    .split(/\r?\n/)
    .map(code => code.trim())
    .filter(Boolean);

  if (!codes.length) {
    message.textContent =
      "Masukkan minimal satu nomor NOKOS.";
    return;
  }

  if (codes.length > 500) {
    message.textContent =
      "Maksimal 500 nomor dalam satu kali penambahan.";
    return;
  }

  button.disabled = true;
  button.textContent = "Menambahkan...";
  message.textContent = "";

  try {
    const response = await fetch(
      "/api/update-nokos-stock",
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ codes })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal menambahkan nomor NOKOS."
      );
    }

    textarea.value = "";

    message.textContent =
      data.message ||
      `${data.added || 0} nomor NOKOS berhasil ditambahkan.`;

    await loadNokosStock();
    await loadNokosStockList();

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Tambahkan Nomor NOKOS";
  }
});

// ========================================
// PENGELOLAAN PERANGKAT ADMIN
// ========================================

async function loadAdminDevices() {
  const root = $("adminDeviceList");
  const count = $("adminDeviceCount");
  const message = $("adminDeviceMessage");

  if (!root) return;

  root.innerHTML =
    '<p class="muted">Memuat daftar perangkat...</p>';

  message.textContent = "";

  try {
    const response = await fetch(
      "/api/admin-device-list",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengambil daftar perangkat."
      );
    }

    const devices = data.devices || [];

    count.textContent = String(
      data.activeCount ?? 0
    );

    root.replaceChildren();

    if (!devices.length) {
      root.innerHTML =
        '<p class="muted">Belum ada perangkat terdaftar.</p>';
      return;
    }

    devices.forEach(device => {
      const card = document.createElement("article");
      card.className = "device-card";

      const name = document.createElement("h3");
      name.textContent =
        device.device_name || "Perangkat Admin";

      const status = document.createElement("p");

      status.className =
        "device-status " +
        (device.is_active ? "active" : "inactive");

      status.textContent = device.is_active
        ? "● Aktif"
        : "● Tidak aktif";

      const created = document.createElement("p");
      created.className = "hint";
      created.textContent =
        "Terdaftar: " + formatDate(device.created_at);

      const lastSeen = document.createElement("p");
      lastSeen.className = "hint";
      lastSeen.textContent =
        "Terakhir digunakan: " +
        formatDate(device.last_seen_at);

      card.append(name, status, created, lastSeen);

      const isCurrentDevice =
        device.device_id === adminDeviceId;

      if (isCurrentDevice) {
        const current = document.createElement("p");
        current.className = "hint";
        current.textContent = "Perangkat ini sedang digunakan.";
        card.appendChild(current);
      }

      if (device.is_active && !isCurrentDevice) {
        const revokeButton = document.createElement("button");

        revokeButton.type = "button";
        revokeButton.className = "secondary small";
        revokeButton.textContent = "Cabut Akses Perangkat";

        revokeButton.addEventListener("click", async () => {
          const confirmed = await adminConfirm(
            "Cabut akses perangkat " +
            (device.device_name || "ini") +
            "?"
          );

          if (!confirmed) return;

          revokeButton.disabled = true;
          revokeButton.textContent = "Memproses...";

          try {
            const revokeResponse = await fetch(
              "/api/admin-device-revoke",
              {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                  deviceId: device.device_id
                })
              }
            );

            const revokeData = await revokeResponse.json();

            if (!revokeResponse.ok) {
              throw new Error(
                revokeData.error ||
                "Gagal mencabut akses perangkat."
              );
            }

            message.textContent =
              revokeData.message ||
              "Akses perangkat berhasil dicabut.";

            await loadAdminDevices();

          } catch (error) {
            message.textContent = error.message;
            revokeButton.disabled = false;
            revokeButton.textContent =
              "Cabut Akses Perangkat";
          }
        });

        card.appendChild(revokeButton);
      }

      root.appendChild(card);
    });

  } catch (error) {
    root.replaceChildren();

    const errorText = document.createElement("p");
    errorText.className = "muted";
    errorText.textContent = error.message;

    root.appendChild(errorText);
    message.textContent = error.message;
  }
}

// REFRESH PERANGKAT

if ($("refreshAdminDevices")) {
  $("refreshAdminDevices").addEventListener(
    "click",
    async () => {
      const button = $("refreshAdminDevices");

      button.disabled = true;
      button.textContent = "Memuat...";

      await loadAdminDevices();

      button.disabled = false;
      button.textContent = "Refresh Daftar Perangkat";
    }
  );
}

// ========================================
// AMANKAN TEKS HTML
// ========================================

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ========================================
// FORMAT RUPIAH
// ========================================

function money(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

// ========================================
// FORMAT WAKTU
// ========================================

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID");
}

// ========================================
// FORMAT STATUS PEMBAYARAN
// ========================================

function paymentStatus(value) {
  const statuses = {
    paid: "Lunas",
    pending: "Menunggu Pembayaran",
    expired: "Kedaluwarsa",
    failed: "Gagal"
  };

  return statuses[value] || value || "Tidak diketahui";
}

// ========================================
// MANAJEMEN AKUN BUYER
// ========================================

let adminBuyerSearchTimer = null;

async function loadAdminBuyers(search = "") {
  const root = $("adminBuyerList");
  const message = $("adminBuyerMessage");

  if (!root) return;

  root.innerHTML =
    '<p class="muted">Memuat akun...</p>';

  message.textContent = "";

  try {
    const response = await fetch(
      "/api/admin-buyer-list?q=" +
      encodeURIComponent(search),
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      clearAdminToken();
      stopOrderNotificationPolling();
      showLogin(
        data.error || "Sesi admin tidak valid. Silakan login kembali."
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengambil daftar akun."
      );
    }

    const buyers = data.buyers || [];

    renderAdminBuyers(buyers);

    message.textContent = data.walletWarning
      ? data.walletWarning + " " + (
          search
            ? `Ditemukan ${buyers.length} akun.`
            : `Total akun yang ditampilkan: ${buyers.length}.`
        )
      : search
        ? `Ditemukan ${buyers.length} akun.`
        : `Total akun yang ditampilkan: ${buyers.length}.`;

  } catch (error) {
    root.replaceChildren();

    const errorText = document.createElement("p");
    errorText.className = "muted";
    errorText.textContent = error.message;

    root.appendChild(errorText);
    message.textContent = error.message;
  }
}

// ========================================
// TAMPILKAN DAFTAR AKUN BUYER
// ========================================

function renderAdminBuyers(buyers) {
  const root = $("adminBuyerList");

  root.replaceChildren();

  if (!buyers.length) {
    root.innerHTML =
      '<p class="muted">Akun tidak ditemukan.</p>';
    return;
  }

  buyers.forEach(buyer => {
    const card = document.createElement("article");
    card.className = "buyer-card";

    const username = buyer.username || "Tanpa username";
    const displayName = buyer.display_name || "";
    const email = buyer.email || "-";
    const phone = buyer.phone_number || "-";
    const balance = Number(buyer.balance || 0);

    card.innerHTML = `
      <h3>${esc(username)}</h3>

      ${
        displayName
          ? `<p><b>Nama:</b> ${esc(displayName)}</p>`
          : ""
      }

      <p><b>Email:</b> ${esc(email)}</p>
      <p><b>Nomor HP:</b> ${esc(phone)}</p>

      <p class="buyer-balance">
        Saldo: ${money(balance)}
      </p>

      <div class="buyer-wallet-actions">
        <button
          type="button"
          class="primary small buyer-add-balance"
        >
          + Tambah Saldo
        </button>

        <button
          type="button"
          class="secondary small buyer-subtract-balance"
        >
          − Kurangi Saldo
        </button>

        <button
          type="button"
          class="secondary small buyer-delete-account"
          style="background:#b42318;color:#fff;border-color:#b42318"
        >
          Hapus Akun Permanen
        </button>
      </div>
    `;

    const addButton = card.querySelector(
      ".buyer-add-balance"
    );

    const subtractButton = card.querySelector(
      ".buyer-subtract-balance"
    );

    const deleteButton = card.querySelector(
      ".buyer-delete-account"
    );

    addButton.addEventListener("click", () => {
      adjustBuyerBalance(buyer, "add", addButton);
    });

    subtractButton.addEventListener("click", () => {
      adjustBuyerBalance(buyer, "subtract", subtractButton);
    });

    deleteButton.addEventListener("click", () => {
      deleteBuyerAccount(buyer, deleteButton);
    });

    root.appendChild(card);
  });
}

// ========================================
// HAPUS AKUN BUYER SECARA PERMANEN
// ========================================

async function deleteBuyerAccount(buyer, button) {
  const username = String(buyer.username || "Tanpa username");

  const confirmation = await adminConfirm(
    "PERINGATAN: HAPUS AKUN PERMANEN\n\n" +
    "Akun: " + username + "\n\n" +
    "Data profil, akun login, wallet, transaksi, riwayat pesanan, " +
    "deposit, layanan WhatsApp, Live Chat, dan file terkait akan dihapus permanen.\n\n" +
    "Data yang sudah dihapus tidak dapat dipulihkan.\n\n" +
    "Penghapusan hanya bisa dilakukan jika tidak ada transaksi atau layanan yang masih berjalan.\n\n" +
    "Yakin ingin menghapus akun ini?"
  );

  if (!confirmation) return;

  const typedUsername = await adminPrompt(
    "Ketik username berikut untuk konfirmasi penghapusan permanen:\n\n" +
    username
  );

  if (typedUsername === null) return;

  if (typedUsername.trim() !== username) {
    await adminAlert("Username tidak cocok. Penghapusan dibatalkan.");
    return;
  }

  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = "Menghapus...";

  try {
    const response = await fetch("/api/admin-delete-buyer", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        userId: buyer.user_id,
        username
      })
    });

    const data = await response.json();

    if (response.status === 401) {
      clearAdminToken();
      stopOrderNotificationPolling();
      showLogin(data.error || "Sesi admin tidak valid. Silakan login kembali.");
      return;
    }

    if (!response.ok) {
      throw new Error(data.error || "Gagal menghapus akun buyer.");
    }

    await adminAlert(data.message || "Akun buyer berhasil dihapus permanen.");

    await loadAdminBuyers($("adminBuyerSearch").value.trim());

  } catch (error) {
    await adminAlert(error.message);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

// ========================================
// TAMBAH / KURANGI SALDO BUYER
// ========================================

async function adjustBuyerBalance(buyer, direction, button) {
  const username = buyer.username || "buyer";

  const actionText = direction === "add"
    ? "menambahkan"
    : "mengurangi";

  const amountInput = await adminPrompt(
    `Masukkan nominal untuk ${actionText} saldo ${username}.\n\n` +
    "Masukkan angka saja, tanpa Rp atau titik."
  );

  if (amountInput === null) return;

  const amountText = amountInput.trim();

  if (!/^\d+$/.test(amountText)) {
    await adminAlert("Nominal harus berupa angka bulat.");
    return;
  }

  const amount = Number(amountText);

  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 100000000
  ) {
    await adminAlert("Nominal harus Rp1 sampai Rp100.000.000.");
    return;
  }

  const noteInput = await adminPrompt(
    "Catatan perubahan saldo (opsional):",
    direction === "add"
      ? "Penambahan saldo oleh admin"
      : "Pengurangan saldo oleh admin"
  );

  if (noteInput === null) return;

  const note = noteInput.trim();

  if (note.length > 250) {
    await adminAlert("Catatan maksimal 250 karakter.");
    return;
  }

  const oldBalance = Number(buyer.balance || 0);

  if (direction === "subtract" && amount > oldBalance) {
    await adminAlert(
      "Saldo tidak mencukupi.\n\n" +
      "Saldo saat ini: " + money(oldBalance)
    );
    return;
  }

  const confirmation = await adminConfirm(
    `Konfirmasi perubahan saldo\n\n` +
    `${username}\n` +
    `Aksi: ${direction === "add" ? "Tambah saldo" : "Kurangi saldo"}\n` +
    `Nominal: ${money(amount)}\n` +
    `Saldo sekarang: ${money(oldBalance)}\n` +
    `Saldo setelah perubahan: ${
      money(
        direction === "add"
          ? oldBalance + amount
          : oldBalance - amount
      )
    }\n\n` +
    "Lanjutkan?"
  );

  if (!confirmation) return;

  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Memproses...";

  try {
    const response = await fetch(
      "/api/admin-wallet-adjust",
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          userId: buyer.user_id,
          direction,
          amount,
          note
        })
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      clearAdminToken();
      stopOrderNotificationPolling();
      showLogin(
        data.error || "Sesi admin tidak valid. Silakan login kembali."
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mengubah saldo."
      );
    }

    await adminAlert(
      (data.message || "Saldo berhasil diperbarui.") +
      "\n\n" + (data.username || username) +
      "\nSaldo sebelumnya: " + money(data.previousBalance) +
      "\nSaldo sekarang: " + money(data.balance)
    );

    await loadAdminBuyers(
      $("adminBuyerSearch").value.trim()
    );

  } catch (error) {
    await adminAlert(error.message);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

// ========================================
// FORM PENCARIAN AKUN BUYER
// ========================================

$("adminBuyerSearchForm").addEventListener(
  "submit",
  async e => {
    e.preventDefault();

    const button = $("adminBuyerSearchButton");
    const search = $("adminBuyerSearch").value.trim();

    button.disabled = true;
    button.textContent = "Mencari...";

    await loadAdminBuyers(search);

    button.disabled = false;
    button.textContent = "Cari";
  }
);

/* Muat daftar buyer otomatis saat menu Akun dibuka. */
document.querySelector('[data-admin-view="buyersView"]')?.addEventListener(
  "click",
  () => {
    if (adminToken && adminDeviceId) {
      loadAdminBuyers($("adminBuyerSearch").value.trim());
    }
  }
);

// ========================================
// PENCARIAN RIWAYAT ORDER BUYER
// ========================================

$("buyerHistoryForm").addEventListener("submit", async e => {
  e.preventDefault();

  const search = $("buyerHistorySearch").value.trim();
  const button = $("buyerHistoryButton");
  const message = $("buyerHistoryMessage");
  const results = $("buyerHistoryResults");

  if (!search) {
    message.textContent =
      "Masukkan Order ID atau username.";
    return;
  }

  button.disabled = true;
  button.textContent = "Mencari...";
  message.textContent = "";
  results.replaceChildren();

  try {
    const response = await fetch(
      "/api/search-buyer-orders?q=" +
      encodeURIComponent(search),
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mencari riwayat order."
      );
    }

    const orders = data.orders || [];

    if (!orders.length) {
      message.textContent =
        "Riwayat order tidak ditemukan.";
      return;
    }

    message.textContent =
      `Ditemukan ${orders.length} riwayat pesanan.`;

    renderBuyerHistory(orders);

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Cari Riwayat Order";
  }
});

// ========================================
// TAMPILKAN RIWAYAT BUYER
// ========================================

function renderBuyerHistory(orders) {
  const root = $("buyerHistoryResults");
  root.replaceChildren();

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";
    const isNokos = order.product === "NOKOS";
    const isWhatsApp = order.is_whatsapp_service === true;

    card.innerHTML = `
      <h3>${esc(order.order_id)}</h3>
      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>
      <p><b>Harga:</b> ${money(order.price)}</p>
      <p><b>Status pesanan:</b> <span class="status">${esc(order.status)}</span></p>
      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>
      ${!isWhatsApp ? `
        <p><b>Total pembayaran:</b> ${money(order.payment_total)}</p>
        <p><b>Status pembayaran:</b> ${esc(paymentStatus(order.payment_status))}</p>
        ${order.payment_paid_at ? `<p><b>Waktu pembayaran:</b> ${esc(formatDate(order.payment_paid_at))}</p>` : ""}
      ` : ""}
      <hr>
      ${isWhatsApp ? `
        <h3>Detail Layanan WhatsApp</h3>
        <p><b>Link Saluran:</b> <a href="${esc(order.channel_link)}" target="_blank" rel="noopener noreferrer">${esc(order.channel_link)}</a></p>
        <p><b>Jumlah pesanan:</b> ${Number(order.quantity || 0).toLocaleString("id-ID")}</p>
        <p><b>Request Emoji:</b> ${esc(order.requested_emoji || "-")}</p>
        <p><b>Jumlah awal:</b> ${order.starting_count ?? "Belum diisi"}</p>
        <p><b>Berhasil:</b> ${order.delivered_count ?? 0}</p>
      ` : isNokos ? `
        <h3>Informasi NOKOS</h3>
        <p><b>Nomor:</b> ${esc(order.nokos_number || "Belum tersedia")}</p>
        <p><b>Kode:</b> ${esc(order.nokos_code || "Belum tersedia")}</p>
      ` : `
        <h3>Informasi Akun SYAM</h3>
        <p><b>Username:</b> ${esc(order.username || "Belum tersedia")}</p>
        <p><b>Password:</b> ${esc(order.request_password || "Belum tersedia")}</p>
      `}
      ${order.rejection_reason ? `<p><b>Alasan penolakan:</b> ${esc(order.rejection_reason)}</p>` : ""}
    `;
    root.appendChild(card);
  });
}

function renderWhatsappServiceOrders(orders, queryError = "") {
  const root = $("orders");
  if (!root) return;
  const standardCount = Number.parseInt(($("count")?.textContent || "0").replace(/[^0-9]/g, ""), 10) || 0;
  if (queryError) {
    const warning = document.createElement("p");
    warning.className = "wa-query-error";
    warning.style.cssText = "padding:12px;border:1px solid #FCA5A5;border-radius:10px;background:#FEF2F2;color:#991B1B;";
    warning.textContent = "Pesanan Suntik Saluran gagal dimuat dari database: " + queryError;
    root.appendChild(warning);
  }
  if (orders.length) root.querySelectorAll(".muted").forEach(node => node.remove());
  const heading = document.createElement("h2");
  heading.textContent = "Pesanan SUNTIK SALURAN WHATSAPP (" + orders.length + ")";
  heading.style.marginTop = "24px";
  root.appendChild(heading);

  if (!orders.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = queryError
      ? "Daftar pesanan WhatsApp belum dapat ditampilkan karena terjadi kesalahan database."
      : "Belum ada pesanan Suntik Saluran yang diterima oleh API.";
    root.appendChild(empty);
    return;
  }

  $("count").textContent = (standardCount + orders.length) + " pesanan";

  orders.forEach(order => {
    const isFollowers = order.service_type === "followers";
    const label = isFollowers ? "Suntik Pengikut Saluran" : "Layanan WhatsApp";
    const card = document.createElement("article");
    card.className = "order-card";
    card.innerHTML = `
      <h3>${esc(order.order_id)} <span class="status">· ${esc(order.status || "Pending")}</span></h3>
      <p><b>Layanan:</b> ${label}</p>
      <p><b>Link Saluran:</b> <a href="${esc(order.channel_link)}" target="_blank" rel="noopener noreferrer">${esc(order.channel_link)}</a></p>
      <p><b>Jumlah pesanan:</b> ${Number(order.quantity).toLocaleString("id-ID")}</p>
      <p><b>Harga:</b> ${money(order.total_price)}</p>
      ${order.requested_emoji ? "<p><b>Request Emoji:</b> " + esc(order.requested_emoji) + "</p>" : ""}
      <label>Status pesanan
        <select class="wa-admin-status">
          <option value="Pending">Pending</option>
          <option value="Processing">Processing</option>
          <option value="Berhasil">Berhasil</option>
        </select>
      </label>
      <label>${isFollowers ? "Jumlah awal pengikut" : "Jumlah awal"}
        <input class="wa-start-count" type="number" min="0" step="1" placeholder="Masukkan jumlah awal" value="${order.starting_count ?? ""}">
      </label>
      <label>${isFollowers ? "Jumlah pengikut berhasil" : "Jumlah berhasil"}
        <input class="wa-delivered-count" type="number" min="0" step="1" placeholder="Masukkan jumlah berhasil" value="${order.delivered_count ?? ""}">
      </label>
      <p><b>Dibuat:</b> ${esc(formatDate(order.created_at))}</p>
      <button class="secondary small wa-save-order" type="button">Simpan perubahan</button>
    `;
    const status = card.querySelector(".wa-admin-status");
    const start = card.querySelector(".wa-start-count");
    const delivered = card.querySelector(".wa-delivered-count");
    const button = card.querySelector(".wa-save-order");
    status.value = order.status || "Pending";
    button.addEventListener("click", async () => {
      const validCount = input => input.value === "" || (/^\d+$/.test(input.value) && Number(input.value) <= 1000000000);
      if (!validCount(start) || !validCount(delivered)) {
        await adminAlert("Jumlah statistik harus berupa bilangan bulat nol atau lebih.");
        return;
      }
      button.disabled = true;
      button.textContent = "Menyimpan...";
      try {
        const response = await fetch("/api/update-whatsapp-service-order", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            id: order.id,
            status: status.value,
            startingCount: start.value,
            deliveredCount: delivered.value
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Gagal menyimpan perubahan.");
        await adminAlert(data.message || "Berhasil disimpan.");
        await loadOrders();
      } catch (error) {
        await adminAlert(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Simpan perubahan";
      }
    });
    root.appendChild(card);
  });
}

// ========================================
// STATUS YANG DIDUKUNG BACKEND
// ========================================

const allowedStatuses = [
  "Menunggu Pembayaran",
  "Menunggu",
  "Diproses",
  "Akun Sedang Dibuat",
  "Akun Berhasil Dibuat",
  "Menunggu Stok",
  "Berhasil",
  "Ditolak"
];

// ========================================
// TAMPILKAN PESANAN ADMIN
// ========================================

function render(orders) {
  $("count").textContent =
    `${orders.length} pesanan`;

  const root = $("orders");
  root.replaceChildren();

  if (!orders.length) {
    root.innerHTML =
      '<p class="muted">Belum ada pesanan.</p>';
    return;
  }

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";

    const isNokos = order.product === "NOKOS";
    const isGameTopup = String(order.product || "").startsWith("TOP UP GAME -");
    const currentStatus = order.status || "Menunggu";

    const statusIsAllowed =
      allowedStatuses.includes(currentStatus);

    card.innerHTML = `
      <h3>
        ${esc(order.order_id)}
        <span class="status">· ${esc(currentStatus)}</span>
      </h3>

      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>
      <p><b>Harga:</b> ${money(order.price)}</p>
      <p><b>Status pembayaran:</b> ${esc(paymentStatus(order.payment_status))}</p>
      <p><b>Total pembayaran:</b> ${money(order.payment_total)}</p>

      ${
        isNokos
          ? `
            <hr>
            <h3>Informasi NOKOS</h3>

            <label>
              Nomor
              <input
                class="nokos-number"
                type="text"
                maxlength="100"
                value="${esc(order.nokos_number || "")}"
                placeholder="Nomor otomatis atau ubah manual"
              >
            </label>

            <label>
              Kode
              <input
                class="nokos-code"
                type="text"
                maxlength="200"
                value="${esc(order.nokos_code || "")}"
                placeholder="Masukkan kode secara manual"
              >
            </label>
          `
          : isGameTopup
            ? `
              <hr>
              <h3>Detail Top Up Game</h3>
              <p><b>Game:</b> ${esc(String(order.product || "").replace(/^TOP UP GAME - /, ""))}</p>
              <p><b>Nominal:</b> ${esc(order.license || "-")}</p>
              <p><b>ID Akun Game:</b> ${esc(order.username || "-")}</p>
              <p><b>Metode pembayaran:</b> Saldo Buyer</p>
            `
            : `
              <p><b>Username:</b> ${esc(order.username || "-")}</p>
              <p><b>Password request:</b> ${esc(order.request_password || "-")}</p>
            `
      }

      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>

      <label>
        Status pesanan
        <select class="order-status">
          ${
            statusIsAllowed
              ? ""
              : `<option value="${esc(currentStatus)}" selected disabled>${esc(currentStatus)} (status saat ini)</option>`
          }

          ${allowedStatuses.map(status => `
            <option value="${esc(status)}">${esc(status)}</option>
          `).join("")}
        </select>
      </label>

      <div class="rejection-box hidden">
        <label>
          Alasan penolakan
          <textarea
            class="rejection-reason"
            maxlength="500"
            placeholder="Contoh: Pembayaran tidak sesuai."
          ></textarea>
        </label>
        <small>Maksimal 500 karakter.</small>
      </div>

      <button class="secondary small save-order" type="button">
        Simpan perubahan
      </button>
    `;

    const select = card.querySelector(".order-status");
    const rejectionBox = card.querySelector(".rejection-box");
    const reasonInput = card.querySelector(".rejection-reason");
    const button = card.querySelector(".save-order");

    const numberInput = card.querySelector(".nokos-number");
    const codeInput = card.querySelector(".nokos-code");

    if (statusIsAllowed) {
      select.value = currentStatus;
    }

    reasonInput.value = order.rejection_reason || "";

    function toggleReason() {
      rejectionBox.classList.toggle(
        "hidden",
        select.value !== "Ditolak"
      );
    }

    select.addEventListener("change", toggleReason);
    toggleReason();

    button.onclick = async () => {
      const status = select.value;
      const rejectionReason = reasonInput.value.trim();

      if (!allowedStatuses.includes(status)) {
        await adminAlert("Pilih status pesanan yang valid.");
        select.focus();
        return;
      }

      if (
        status === "Ditolak" &&
        !rejectionReason
      ) {
        await adminAlert("Alasan penolakan wajib diisi.");
        reasonInput.focus();
        return;
      }

      const payload = {
        id: order.id,
        status,
        rejectionReason
      };

      if (isNokos) {
        payload.nokosNumber =
          status === "Ditolak"
            ? ""
            : numberInput.value.trim();

        payload.nokosCode =
          status === "Ditolak"
            ? ""
            : codeInput.value.trim();
      }

      button.disabled = true;
      button.textContent = "Menyimpan...";

      try {
        const response = await fetch(
          "/api/update-order",
          {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(payload)
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Gagal menyimpan perubahan."
          );
        }

        await adminAlert(
          data.message ||
          "Perubahan pesanan berhasil disimpan."
        );

        await loadOrders();

      } catch (error) {
        await adminAlert(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Simpan perubahan";
      }
    };

    root.appendChild(card);
  });
}

// ========================================
// PULIHKAN SESI SETELAH REFRESH
// ========================================

if (adminToken && adminDeviceId) {
  loadOrders();
} else {
  clearAdminToken();
  showLogin();
}
