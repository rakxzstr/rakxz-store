
const $ = id => document.getElementById(id);

(function initAdminClock(){
  const timeEl = $("adminClockTime");
  const dateEl = $("adminClockDate");
  const locationEl = $("adminLocationStatus");
  const ipEl = $("adminIpStatus");

  if (!timeEl || !dateEl) return;

  // Gunakan zona waktu perangkat sebagai fallback awal.
  let timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
  let zoneLabel = "Zona waktu perangkat";

  function updateClock() {
    const now = new Date();
    try {
      timeEl.textContent = new Intl.DateTimeFormat("id-ID", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(now);
      dateEl.textContent = new Intl.DateTimeFormat("id-ID", {
        timeZone,
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
      }).format(now);
      if (locationEl) locationEl.textContent = zoneLabel;
    } catch {
      timeZone = "Asia/Jakarta";
      zoneLabel = "Menggunakan WIB";
    }
  }

  updateClock();
  setInterval(updateClock, 1000);

  // GPS hanya dipakai untuk mencari zona waktu, bukan menyimpan koordinat.
  if (!navigator.geolocation) {
    zoneLabel = "GPS tidak didukung browser · memakai zona waktu perangkat";
    updateClock();
  } else {
    navigator.geolocation.getCurrentPosition(
      async position => {
        if (locationEl) locationEl.textContent = "Lokasi diizinkan · menentukan zona waktu...";
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const response = await fetch(
            "https://timeapi.io/api/timezone/coordinate?latitude=" +
            encodeURIComponent(lat) +
            "&longitude=" +
            encodeURIComponent(lon)
          );
          if (!response.ok) throw new Error("Zona waktu tidak tersedia");
          const data = await response.json();
          if (!data.timeZone) throw new Error("Zona waktu tidak ditemukan");
          timeZone = data.timeZone;
          zoneLabel = "Zona waktu GPS: " + timeZone;
        } catch {
          zoneLabel = "GPS aktif · memakai zona waktu perangkat";
        }
        updateClock();
      },
      () => {
        zoneLabel = "Izin lokasi ditolak · memakai zona waktu perangkat";
        updateClock();
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }

  // IP publik berasal dari jaringan/ISP; lokasi IP hanya perkiraan.
  if (ipEl) {
    fetch("https://ipapi.co/json/", { cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error("IP tidak tersedia");
        return response.json();
      })
      .then(data => {
        if (data.error) throw new Error("IP tidak tersedia");
        const area = [data.city, data.region, data.country_name].filter(Boolean).join(", ");
        ipEl.textContent = "IP publik: " + (data.ip || "Tidak diketahui") +
          (area ? " · Perkiraan: " + area : "");
      })
      .catch(() => {
        ipEl.textContent = "IP publik/lokasi jaringan tidak tersedia";
      });
  }
})();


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

function getAdminDeviceName() {
  const ua = navigator.userAgent || "";
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  let os = "Sistem operasi tidak diketahui";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua) || /iOS/i.test(platform)) os = "iOS";
  else if (/Windows/i.test(platform) || /Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac/i.test(platform) || /Mac OS/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(platform) || /Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\//i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung Internet";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Google Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  const deviceType = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? "Mobile" : "Desktop";
  return (browser + " · " + os + " · " + deviceType).slice(0, 100);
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

  // Hapus sistem login password lama.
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
  loadUserCount();
}

// Total user diperbarui tiap 10 detik selama dashboard utama terlihat.
async function loadUserCount() {
  if (document.hidden || !adminToken ||
      $("dashboard").classList.contains("hidden") ||
      !$("dashboardView").classList.contains("active")) return;
  try {
    const response = await fetch("/api/admin-user-count", { headers: authHeaders(), cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    $("userCountValue").textContent = Number(result.total).toLocaleString("id-ID");
    $("userCountInfo").textContent = "Diperbarui " + new Date().toLocaleTimeString("id-ID") + " · otomatis tiap 10 detik";
  } catch (error) {
    $("userCountInfo").textContent = "Gagal memperbarui. Dicoba lagi sebentar lagi.";
  }
}
setInterval(loadUserCount, 10000);
document.addEventListener("visibilitychange", loadUserCount);

// ========================================
// ANIMASI WELCOME SETELAH LOGIN ADMIN VALID
// ========================================
async function showAdminWelcomeThenDashboard() {
  await window.rakxzAdminLocation;
  return new Promise(resolve => {
    const overlay = $("adminWelcome");
    const percent = $("adminWelcomePercent");
    const status = $("adminWelcomeStatus");
    const particleHost = $("adminWelcomeParticles");

    if (!overlay || !percent || !status || !particleHost) {
      showDashboard();
      resolve();
      return;
    }

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 12; i++) {
      const particle = document.createElement("span");
      particle.className = "aw-particle";
      particle.style.left = Math.random() * 100 + "%";
      particle.style.top = Math.random() * 100 + "%";
      particle.style.setProperty("--d", (3 + Math.random() * 3) + "s");
      particle.style.setProperty("--delay", (-Math.random() * 6) + "s");
      particle.style.setProperty("--x", (Math.random() * 90 - 45) + "px");
      particle.style.setProperty("--o", 0.3 + Math.random() * 0.6);
      fragment.appendChild(particle);
    }
    particleHost.appendChild(fragment);

    overlay.classList.remove("leaving");
    overlay.classList.add("active");
    overlay.setAttribute("aria-hidden", "false");

    // Total 7 detik: 6200 ms progres + 150 ms jeda + 650 ms transisi keluar.
    const duration = 6200;
    const startedAt = performance.now();
    const messages = [
      [0, "ESTABLISHING CONNECTION..."],
      [1450, "LOADING ADMIN INTERFACE..."],
      [3000, "SYNCHRONIZING SYSTEM..."],
      [4550, "OPTIMIZING EXPERIENCE..."],
      [5900, "SYSTEM READY"]
    ];
    let lastPercent = -1;
    let lastMessage = "";

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function animate(now) {
      const elapsed = Math.min(now - startedAt, duration);
      const rawProgress = elapsed / duration;
      const progress = easeInOutCubic(rawProgress);
      const value = Math.round(progress * 100);

      if (value !== lastPercent) {
        percent.textContent = String(value).padStart(2, "0") + "%";
        lastPercent = value;
      }

      let message = messages[0][1];
      for (const item of messages) if (elapsed >= item[0]) message = item[1];
      if (message !== lastMessage) {
        status.textContent = message;
        lastMessage = message;
      }

      if (rawProgress < 1) {
        requestAnimationFrame(animate);
        return;
      }

      percent.textContent = "100%";
      status.textContent = "SYSTEM READY";

      setTimeout(() => {
        // Siapkan dashboard utama di belakang overlay agar halaman login tidak berkedip.
        showDashboard();
        overlay.classList.add("leaving");
        setTimeout(() => {
          overlay.classList.remove("active", "leaving");
          overlay.setAttribute("aria-hidden", "true");
          particleHost.replaceChildren();
          resolve();
        }, 650);
      }, 150);
    }

    requestAnimationFrame(animate);
  });
}

// Modal verifikasi kode Telegram berbentuk card, bukan prompt browser.
function showTelegramCodeModal() {
  return new Promise(resolve => {
    const styleId = "telegram-code-modal-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        .tg-code-overlay{position:fixed;inset:0;z-index:1000000;display:grid;place-items:center;padding:20px;background:rgba(3,10,25,.72);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);animation:tgFade .18s ease}
        .tg-code-card{width:min(420px,100%);padding:26px;border:1px solid rgba(56,189,248,.25);border-radius:22px;background:linear-gradient(145deg,#102b4b,#07162f);color:#f8fbff;box-shadow:0 24px 80px rgba(0,0,0,.45);font-family:inherit}
        .tg-code-icon{width:48px;height:48px;display:grid;place-items:center;border-radius:15px;background:rgba(56,189,248,.14);color:#7dd3fc;font-size:23px;margin-bottom:17px}
        .tg-code-card h2{margin:0 0 8px;font-size:21px;font-weight:850}
        .tg-code-card p{margin:0 0 18px;color:#a9bfd8;font-size:13px;line-height:1.6}
        .tg-code-card label{display:block;margin-bottom:8px;color:#dcecff;font-size:12px;font-weight:750}
        .tg-code-input{box-sizing:border-box;width:100%;height:54px;border:1px solid #315477;border-radius:13px;background:#061326;color:#fff;text-align:center;font-size:25px;font-weight:850;letter-spacing:9px;outline:none}
        .tg-code-input:focus{border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,.14)}
        .tg-code-error{min-height:18px;margin:8px 0 12px;color:#fca5a5;font-size:12px}
        .tg-code-actions{display:flex;gap:10px}
        .tg-code-actions button{flex:1;min-height:44px;border:0;border-radius:12px;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
        .tg-code-cancel{background:#1b3552;color:#dbeafe}
        .tg-code-submit{background:linear-gradient(135deg,#0284c7,#2563eb);color:white}
        .tg-code-submit:disabled{opacity:.55;cursor:wait}
        @keyframes tgFade{from{opacity:0}to{opacity:1}}
        @media(max-width:420px){.tg-code-card{padding:22px;border-radius:18px}}
      `;
      document.head.appendChild(style);
    }

    const overlay = document.createElement("div");
    overlay.className = "tg-code-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "tgCodeTitle");
    overlay.innerHTML = `
      <section class="tg-code-card">
        <div class="tg-code-icon" aria-hidden="true">✉</div>
        <h2 id="tgCodeTitle">Verifikasi Telegram</h2>
        <p>Kode 6 digit telah dikirim ke Telegram admin. Masukkan kode untuk melanjutkan login.</p>
        <form class="tg-code-form">
          <label for="tgCodeInput">KODE VERIFIKASI</label>
          <input class="tg-code-input" id="tgCodeInput" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="••••••" required>
          <div class="tg-code-error" aria-live="polite"></div>
          <div class="tg-code-actions">
            <button class="tg-code-cancel" type="button">Batal</button>
            <button class="tg-code-submit" type="submit">Verifikasi</button>
          </div>
        </form>
      </section>
    `;
    document.body.appendChild(overlay);

    const form = overlay.querySelector(".tg-code-form");
    const input = overlay.querySelector(".tg-code-input");
    const error = overlay.querySelector(".tg-code-error");
    const submit = overlay.querySelector(".tg-code-submit");
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      document.removeEventListener("keydown", onKeydown);
      overlay.remove();
      resolve(value);
    };
    const onKeydown = event => {
      if (event.key === "Escape") finish(null);
    };

    input.addEventListener("input", () => {
      input.value = input.value.replace(/\\D/g, "").slice(0, 6);
      error.textContent = "";
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const code = input.value.trim();
      if (!/^[0-9]{6}$/.test(code)) {
        error.textContent = "Masukkan tepat 6 digit angka.";
        input.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = "Memproses...";
      finish(code);
    });
    overlay.querySelector(".tg-code-cancel").addEventListener("click", () => finish(null));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) finish(null);
    });
    document.addEventListener("keydown", onKeydown);
    input.focus();
  });
}

// ========================================
// LOGIN ADMIN
// ========================================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const password=$("adminPassword").value;
  const method=$("adminLoginMethod").value;
  const button=$("loginForm").querySelector('button[type="submit"]');
  if(!password){$("loginError").textContent="Password admin wajib diisi.";return;}
  button.disabled=true;button.textContent="Memeriksa password...";$("loginError").textContent="";
  try{
    const deviceId=getDeviceId();
    const response=await fetch("/api/admin-device-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password,deviceId,deviceName:getAdminDeviceName(),method})});
    let data=await response.json();
    if(response.status===202&&data.telegramCodeRequired){
      const code=await showTelegramCodeModal();
      if(code===null)throw new Error("Verifikasi dibatalkan.");
      button.textContent="Memverifikasi kode...";
      const verifyResponse=await fetch("/api/admin-device-login-verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:data.requestId,requestSecret:data.requestSecret,code})});
      data=await verifyResponse.json();
      if(!verifyResponse.ok)throw new Error(data.error||"Kode verifikasi gagal.");
    }else if(response.status===202&&data.approvalRequired){
      $("loginError").textContent=data.message||"Menunggu persetujuan admin...";
      const started=Date.now();let approved=false;
      while(Date.now()-started<180000){
        await new Promise(resolve=>setTimeout(resolve,3000));
        const statusResponse=await fetch("/api/admin-device-login-status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:data.requestId,requestSecret:data.requestSecret})});
        const statusData=await statusResponse.json();
        if(statusData.status==="rejected"||!statusResponse.ok)throw new Error(statusData.error||"Permintaan login ditolak.");
        if(statusData.status==="approved"&&statusData.token){data=statusData;approved=true;break;}
        $("loginError").textContent=statusData.message||"Menunggu persetujuan admin yang sedang login...";
      }
      if(!approved)throw new Error("Waktu menunggu persetujuan habis. Silakan login kembali.");
    }else if(!response.ok){throw new Error(data.error||"Login admin gagal.");}
    if(!data.token)throw new Error("Token login tidak diterima.");
    adminToken=data.token;adminDeviceId=deviceId;
    localStorage.setItem("rakxz_admin_device_token",adminToken);
    localStorage.setItem("rakxz_admin_device_id",adminDeviceId);
    $("adminPassword").value="";
    const success=await loadOrders(false);
    if(!success){clearAdminToken();showLogin("Login berhasil, tetapi dashboard gagal dimuat.");}
    else { await showAdminWelcomeThenDashboard(); }
  }catch(error){clearAdminToken();$("loginError").textContent=error.message;}
  finally{button.disabled=false;button.textContent="Masuk Dashboard";}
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

function initializeOrderNotifications(orders) {
  if (notificationInitialized) return;

  // Tampilkan pesanan baru-baru ini saat admin pertama kali membuka dashboard.
  // Sebelumnya semua order yang sudah ada langsung dianggap sudah dibaca.
  const recentCutoff = Date.now() - 24 * 60 * 60 * 1000;
  const recentOrders = orders.filter(order => {
    const createdAt = new Date(order.created_at).getTime();
    return Number.isFinite(createdAt) && createdAt >= recentCutoff;
  });

  knownOrderIds = new Set(
    orders.map(order => String(order.id))
  );

  newOrderNotifications = recentOrders.slice(0, 30);
  renderOrderNotifications();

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
    const incoming = [];

    for (const order of orders) {
      const id = String(order.id);

      if (!knownOrderIds.has(id)) {
        knownOrderIds.add(id);
        incoming.push(order);
      }
    }

    if (incoming.length) {
      incoming.reverse().forEach(order => {
        newOrderNotifications.unshift(order);
      });

      newOrderNotifications =
        newOrderNotifications.slice(0, 30);

      renderOrderNotifications();

      // Perbarui daftar pesanan utama.
      render(orders);
    }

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

    const card = document.createElement("article");
    card.className = "order-card";

    const heading = document.createElement("h3");
    heading.textContent = order.product === "VORCELIGHT"
      ? "⚡ Pesanan VORCELIGHT Baru"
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

$("refresh").onclick = () => loadOrders(false);

// ========================================
// AMBIL DATA PESANAN
// ========================================

async function loadOrders(showPanel = true) {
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

    // Saat login baru, dashboard disiapkan di belakang animasi.
    // Saat pemulihan sesi/refresh, panel langsung ditampilkan seperti biasa.
    if (showPanel) showDashboard();
    render(data.orders || []);
    initializeOrderNotifications(data.orders || []);

    // Muat data pendukung bersamaan agar tidak membuat panel utama menunggu.
    Promise.allSettled([
      loadNokosStock(),
      loadNokosStockList(),
      loadStoreStatus(),
      loadAdminDevices(),
      loadWhatsappServiceOrders()
    ]);

    return true;

  } catch (error) {
    alert(error.message);
    return false;
  }
}


/* ========================================
   PESANAN SUNTIK SALURAN WHATSAPP
======================================== */
async function loadWhatsappServiceOrders() {
  const root = $("whatsappServiceAdminOrders");
  const message = $("whatsappServiceAdminMessage");
  if (!root || !adminToken) return;
  message.textContent = "Memuat pesanan Suntik Saluran...";
  try {
    const response = await fetch("/api/list-whatsapp-service-orders", {
      method: "GET", headers: authHeaders(), cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Gagal memuat pesanan Suntik Saluran.");
    root.replaceChildren();
    const orders = data.orders || [];
    if (!orders.length) {
      message.textContent = "Belum ada pesanan Suntik Saluran.";
      return;
    }
    message.textContent = orders.length + " pesanan Suntik Saluran.";
    orders.forEach(order => {
      const card = document.createElement("article");
      card.className = "order-card";
      const heading = document.createElement("h3");
      heading.textContent = "Pesanan Suntik Saluran · " + order.order_id;
      const details = document.createElement("p");
      details.textContent = "Buyer ID: " + order.buyer_id;
      const link = document.createElement("p");
      link.textContent = "Link: " + order.channel_link;
      link.style.overflowWrap = "anywhere";
      const quantity = document.createElement("p");
      quantity.textContent = "Jumlah: " + Number(order.quantity).toLocaleString("id-ID");
      const total = document.createElement("p");
      total.textContent = "Total: " + money(order.total_price);
      const created = document.createElement("p");
      created.textContent = "Waktu: " + formatDate(order.created_at);
      const statusLabel = document.createElement("label");
      statusLabel.textContent = "Status pesanan";
      const status = document.createElement("select");
      ["Pending","Processing","Berhasil"].forEach(value => {
        const option = document.createElement("option");
        option.value = value; option.textContent = value; status.appendChild(option);
      });
      status.value = order.status;
      const startLabel = document.createElement("label");
      startLabel.textContent = "Jumlah awal (opsional)";
      const start = document.createElement("input");
      start.type = "number"; start.min = "0"; start.value = order.starting_count ?? "";
      const deliveredLabel = document.createElement("label");
      deliveredLabel.textContent = "Jumlah berhasil (opsional)";
      const delivered = document.createElement("input");
      delivered.type = "number"; delivered.min = "0"; delivered.value = order.delivered_count ?? "";
      const save = document.createElement("button");
      save.type = "button"; save.className = "secondary small"; save.textContent = "Simpan perubahan";
      save.addEventListener("click", async () => {
        save.disabled = true; save.textContent = "Menyimpan...";
        try {
          const update = await fetch("/api/update-whatsapp-service-order", {
            method: "POST", headers: authHeaders(),
            body: JSON.stringify({ id: order.id, status: status.value, startingCount: start.value, deliveredCount: delivered.value })
          });
          const result = await update.json();
          if (!update.ok || !result.ok) throw new Error(result.error || "Gagal memperbarui pesanan.");
          message.textContent = "Pesanan " + order.order_id + " berhasil diperbarui.";
          await loadWhatsappServiceOrders();
        } catch (error) {
          message.textContent = error.message;
          save.disabled = false; save.textContent = "Simpan perubahan";
        }
      });
      card.append(heading, details, link, quantity, total, created, statusLabel, status, startLabel, start, deliveredLabel, delivered, save);
      const deleteService = document.createElement("button");
      deleteService.type = "button";
      deleteService.className = "danger small";
      deleteService.textContent = "Hapus Pesanan";
      deleteService.addEventListener("click", async () => {
        const typed = prompt("Ketik HAPUS untuk menghapus pesanan " + order.order_id + ":");
        if (typed !== "HAPUS") {
          if (typed !== null) alert("Konfirmasi tidak cocok.");
          return;
        }
        if (!confirm("Hapus pesanan Suntik Saluran ini secara permanen?")) return;
        deleteService.disabled = true;
        deleteService.textContent = "Menghapus...";
        try {
          const response = await fetch("/api/admin-delete-order", {
            method: "POST", headers: authHeaders(),
            body: JSON.stringify({ id: order.id, type: "whatsapp" })
          });
          const result = await response.json();
          if (!response.ok || !result.ok) throw new Error(result.error || "Gagal menghapus pesanan.");
          await loadWhatsappServiceOrders();
        } catch (error) {
          alert(error.message);
          deleteService.disabled = false;
          deleteService.textContent = "Hapus Pesanan";
        }
      });
      card.append(deleteService);
      root.appendChild(card);
    });
  } catch (error) {
    message.textContent = error.message || "Gagal memuat pesanan Suntik Saluran.";
  }
}
$("refreshWhatsappServiceOrders")?.addEventListener("click", loadWhatsappServiceOrders);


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
        const confirmed = confirm(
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

      const ipAddress = document.createElement("p");
      ipAddress.className = "hint";
      ipAddress.textContent = "Alamat IP: " + (device.ip_address || "Tidak tersedia");

      const location = document.createElement("p");
      location.className = "hint";
      const area = [device.city, device.province, device.postal_code, device.country]
        .filter(value => value && String(value).trim())
        .join(", ");
      location.textContent = "Lokasi IP (perkiraan): " + (area || "Belum dapat ditentukan");

      card.append(name, status, created, lastSeen, ipAddress, location);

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
          const confirmed = confirm(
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


/* PERSETUJUAN PERANGKAT ADMIN KE-4 */
async function loadAdminApprovals() {
  const root=$("adminApprovalList"), message=$("adminApprovalMessage");
  if(!root)return;
  root.innerHTML='<p class="muted">Memuat permintaan...</p>';message.textContent="";
  try{
    const response=await fetch("/api/admin-device-login-approval",{headers:authHeaders(),cache:"no-store"});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Gagal memuat permintaan.");
    root.replaceChildren();
    if(!(data.requests||[]).length){root.innerHTML='<p class="muted">Tidak ada permintaan login yang menunggu.</p>';return;}
    data.requests.forEach(request=>{
      const card=document.createElement("article");card.className="device-card";
      const heading=document.createElement("h3");heading.textContent=request.device_name||"Perangkat Admin";
      const detail=document.createElement("p");detail.textContent="Metode: Persetujuan admin | IP: "+(request.ip_address||"Tidak tersedia");
      const country=document.createElement("p");country.className="hint";country.textContent="Lokasi IP (perkiraan): "+[request.city,request.province,request.postal_code,request.country].filter(Boolean).join(", ")+" | Waktu: "+formatDate(request.requested_at);
      const buttons=document.createElement("div");buttons.className="actions";
      [["Setujui","approve"],["Tolak","reject"]].forEach(([label,decision])=>{
        const btn=document.createElement("button");btn.type="button";btn.className="secondary small";btn.textContent=label;
        btn.onclick=async()=>{
          if(decision==="reject"&&!confirm("Tolak permintaan login perangkat ini?"))return;
          if(decision==="approve"&&!confirm("Setujui permintaan login ini agar perangkat dapat mengakses panel admin?"))return;
          btn.disabled=true;
          try{
            const resultResponse=await fetch("/api/admin-device-login-approval",{method:"POST",headers:authHeaders(),body:JSON.stringify({requestId:request.request_id,decision})});
            const result=await resultResponse.json();if(!resultResponse.ok)throw new Error(result.error||"Gagal memproses permintaan.");
            message.textContent=result.message||"Permintaan diproses.";await loadAdminApprovals();await loadAdminDevices();
          }catch(error){message.textContent=error.message;btn.disabled=false;}
        };buttons.appendChild(btn);
      });
      card.append(heading,detail,country,buttons);root.appendChild(card);
    });
  }catch(error){root.replaceChildren();message.textContent=error.message;}
}
$("refreshAdminApprovals")?.addEventListener("click",loadAdminApprovals);

// REFRESH PERANGKAT
if ($("refreshAdminDevices")) {
  $("refreshAdminDevices").addEventListener(
    "click",
    async () => {
      const button = $("refreshAdminDevices");

      button.disabled = true;
      button.textContent = "Memuat...";

      await loadAdminDevices();
      await loadAdminApprovals();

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
  // Nilai kosong/null/0 bukan tanggal valid; jangan tampilkan epoch 1970.
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    value === 0 ||
    value === "0"
  ) {
    return "Belum ada data";
  }

  let date;

  // Timestamp numerik 10 digit = detik; 13 digit = milidetik.
  if (typeof value === "number" || /^\d{10,13}$/.test(String(value))) {
    const numeric = Number(value);
    date = new Date(String(Math.trunc(numeric)).length <= 10 ? numeric * 1000 : numeric);
  } else {
    date = new Date(value);
  }

  if (!Number.isFinite(date.getTime()) || date.getTime() <= 0) {
    return "Belum ada data";
  }

  return date.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "short",
    timeStyle: "medium"
  });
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

    card.innerHTML = `
      <h3>${esc(order.order_id)}</h3>

      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>
      <p><b>Harga:</b> ${money(order.price)}</p>
      <p><b>Total pembayaran:</b> ${money(order.payment_total)}</p>
      <p><b>Status pembayaran:</b> ${esc(paymentStatus(order.payment_status))}</p>
      <p><b>Status pesanan:</b> <span class="status">${esc(order.status)}</span></p>
      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>

      ${
        order.payment_paid_at
          ? `<p><b>Waktu pembayaran:</b> ${esc(formatDate(order.payment_paid_at))}</p>`
          : ""
      }

      <hr>

      ${
        isNokos
          ? `
            <h3>Informasi NOKOS</h3>
            <p><b>Nomor:</b> ${esc(order.nokos_number || "Belum tersedia")}</p>
            <p><b>Kode:</b> ${esc(order.nokos_code || "Belum tersedia")}</p>
          `
          : `
            <h3>Informasi Akun SYAM</h3>
            <p><b>Username:</b> ${esc(order.username || "Belum tersedia")}</p>
            <p><b>Password:</b> ${esc(order.request_password || "Belum tersedia")}</p>
          `
      }

      ${
        order.rejection_reason
          ? `<p><b>Alasan penolakan:</b> ${esc(order.rejection_reason)}</p>`
          : ""
      }
    `;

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

      <div class="order-actions">
        <button class="secondary small save-order" type="button">Simpan perubahan</button>
        <button class="danger small delete-order" type="button">Hapus Pesanan</button>
      </div>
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
        alert("Pilih status pesanan yang valid.");
        select.focus();
        return;
      }

      if (
        status === "Ditolak" &&
        !rejectionReason
      ) {
        alert("Alasan penolakan wajib diisi.");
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

        alert(
          data.message ||
          "Perubahan pesanan berhasil disimpan."
        );

        await loadOrders();

      } catch (error) {
        alert(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Simpan perubahan";
      }
    };


    const deleteButton = card.querySelector(".delete-order");
    deleteButton.addEventListener("click", async () => {
      const confirmation = prompt("Untuk menghapus pesanan " + order.order_id + ", ketik HAPUS:");
      if (confirmation !== "HAPUS") {
        if (confirmation !== null) alert("Konfirmasi tidak cocok. Pesanan tidak dihapus.");
        return;
      }
      if (!confirm("Hapus pesanan " + order.order_id + " secara permanen? Tindakan ini tidak dapat dibatalkan.")) return;
      deleteButton.disabled = true;
      deleteButton.textContent = "Menghapus...";
      try {
        const response = await fetch("/api/admin-delete-order", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ id: order.id, type: "order" })
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "Gagal menghapus pesanan.");
        alert(result.message || "Pesanan berhasil dihapus.");
        await loadOrders();
      } catch (error) {
        alert(error.message);
        deleteButton.disabled = false;
        deleteButton.textContent = "Hapus Pesanan";
      }
    });

    root.appendChild(card);
  });
}

// ========================================

/* DETAIL AKUN BUYER */
function buyerDetailDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}
function showBuyerDetailModal(buyer) {
  let overlay = document.getElementById("buyerDetailOverlay");
  if (!overlay) {
    overlay = document.createElement("div"); overlay.id = "buyerDetailOverlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:999999;display:grid;place-items:center;padding:16px;background:rgba(2,8,23,.78);backdrop-filter:blur(5px)";
    overlay.innerHTML = '<section style="width:min(900px,100%);max-height:90vh;overflow:auto;background:#071b35;color:#eaf4ff;border:1px solid #2874b9;border-radius:18px;padding:20px;box-shadow:0 24px 70px #0009"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 id="buyerDetailTitle" style="margin:0">Detail Akun Buyer</h2><button type="button" id="buyerDetailClose" class="secondary small">Tutup</button></div><p id="buyerDetailStatus" class="hint">Memuat detail akun...</p><div id="buyerDetailContent"></div></section>';
    document.body.appendChild(overlay);
    overlay.addEventListener("click", event => { if (event.target === overlay) overlay.remove(); });
    overlay.querySelector("#buyerDetailClose").addEventListener("click", () => overlay.remove());
  }
  overlay.querySelector("#buyerDetailTitle").textContent = "Detail Akun · @" + (buyer.username || "-");
  const status = overlay.querySelector("#buyerDetailStatus"), content = overlay.querySelector("#buyerDetailContent");
  status.textContent = "Memuat riwayat login, order, dan deposit..."; content.replaceChildren();
  const section = (title, rows, fields, empty) => {
    const wrap = document.createElement("section"); wrap.style.cssText = "margin-top:18px;padding:14px;border:1px solid #285078;border-radius:12px;background:#0b2545";
    const heading = document.createElement("h3"); heading.textContent = title; heading.style.margin = "0 0 10px"; wrap.appendChild(heading);
    if (!rows.length) { const p=document.createElement("p"); p.className="hint"; p.textContent=empty; wrap.appendChild(p); }
    rows.forEach(row => { const item=document.createElement("article"); item.style.cssText="padding:10px 0;border-top:1px solid #294765;display:grid;gap:4px";
      fields(row).forEach(value => { const p=document.createElement("p"); p.style.cssText="margin:0;font-size:13px;overflow-wrap:anywhere"; p.textContent=value; item.appendChild(p); }); wrap.appendChild(item); });
    content.appendChild(wrap);
  };
  fetch("/api/admin-buyer-detail?userId="+encodeURIComponent(buyer.user_id), { headers: authHeaders(), cache: "no-store" })
    .then(async response => { const data=await response.json(); if(!response.ok) throw new Error(data.error || "Gagal memuat detail."); return data; })
    .then(data => {
      status.textContent = "Informasi akun dan riwayat aktivitas buyer."; 
      const profile = data.profile || buyer;
      section("Informasi Akun", [profile], row => ["Nama: "+(row.display_name||"-"), "Email: "+(row.email||"-"), "Nomor HP: "+(row.phone_number||"-"), "Username: "+(row.username||"-"), "Password: Tidak dapat ditampilkan. Password akun disimpan secara aman oleh sistem autentikasi."], "Informasi akun tidak ditemukan.");
      section("Riwayat Login & Nama Perangkat", data.logins || [], row => ["Waktu: "+buyerDetailDate(row.logged_in_at), "Perangkat: "+(row.device_name||"Tidak diketahui"), "IP: "+(row.ip_address||"-"), "Lokasi: "+([row.city,row.province,row.country].filter(Boolean).join(", ")||"-")], "Belum ada riwayat login.");
      section("Riwayat Order", data.orders || [], row => ["Order ID: "+(row.order_id||"-"), "Produk: "+([row.product,row.license].filter(Boolean).join(" · ")||"-"), "Total: "+money(row.payment_total ?? row.price ?? 0), "Status: "+(row.status||"-")+" · Pembayaran: "+(row.payment_status||"-"), "Tanggal: "+buyerDetailDate(row.created_at)], "Belum ada riwayat order.");
      section("Riwayat Deposit", data.deposits || [], row => ["ID Deposit: "+(row.deposit_id||"-"), "Nominal: "+money(row.amount||0)+" · Total bayar: "+money(row.payment_total||0), "Status: "+(row.status||"-"), "Tanggal: "+buyerDetailDate(row.created_at), "Dibayar: "+buyerDetailDate(row.paid_at)], "Belum ada riwayat deposit.");
    }).catch(error => { status.textContent = error.message; });
}
function showBuyerDeleteModal(buyer, onDeleted) {
  const old = document.getElementById("buyerDeleteOverlay");
  if (old) old.remove();
  const overlay = document.createElement("div");
  overlay.id = "buyerDeleteOverlay";
  overlay.style.cssText = "position:fixed;inset:0;z-index:1000000;display:grid;place-items:center;padding:16px;background:rgba(2,8,23,.78);backdrop-filter:blur(5px)";
  overlay.innerHTML = '<section style="width:min(460px,100%);background:#071b35;color:#eaf4ff;border:1px solid #2874b9;border-radius:18px;padding:22px;box-shadow:0 24px 70px #0009"><h2 style="margin:0 0 8px">Hapus Akun Buyer</h2><p style="color:#bfd5eb;margin:0 0 14px">Akun <strong id="buyerDeleteName"></strong> akan dihapus permanen beserta data terkait. Tindakan ini tidak dapat dibatalkan.</p><label style="display:block;margin:0 0 6px">Ketik username untuk konfirmasi</label><input id="buyerDeleteUsername" type="text" autocomplete="off" style="width:100%;box-sizing:border-box;margin-bottom:12px"><p id="buyerDeleteStatus" role="status" style="min-height:20px;color:#bfd5eb;font-size:13px"></p><div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap"><button type="button" id="buyerDeleteCancel" class="secondary">Batal</button><button type="button" id="buyerDeleteSubmit" class="primary" disabled>Hapus Permanen</button></div></section>';
  document.body.appendChild(overlay);
  const expected = String(buyer.username || "");
  const input = overlay.querySelector("#buyerDeleteUsername");
  const submit = overlay.querySelector("#buyerDeleteSubmit");
  const status = overlay.querySelector("#buyerDeleteStatus");
  overlay.querySelector("#buyerDeleteName").textContent = "@" + (expected || "tanpa-username");
  const close = () => overlay.remove();
  overlay.querySelector("#buyerDeleteCancel").addEventListener("click", close);
  overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
  input.addEventListener("input", () => { submit.disabled = input.value.trim() !== expected || !expected; });
  submit.addEventListener("click", async () => {
    if (input.value.trim() !== expected || !expected) return;
    submit.disabled = true; input.disabled = true;
    overlay.querySelector("#buyerDeleteCancel").disabled = true;
    status.textContent = "Menghapus akun dan memeriksa transaksi...";
    try {
      const response = await fetch("/api/admin-delete-buyer", { method: "POST", headers: authHeaders(), body: JSON.stringify({ userId: buyer.user_id, username: expected }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Gagal menghapus akun buyer.");
      status.textContent = result.message || "Akun buyer berhasil dihapus.";
      status.style.color = "#86efac";
      if (typeof onDeleted === "function") onDeleted();
      setTimeout(close, 900);
    } catch (error) {
      status.textContent = error.message || "Terjadi kesalahan saat menghapus akun.";
      status.style.color = "#fca5a5";
      input.disabled = false;
      overlay.querySelector("#buyerDeleteCancel").disabled = false;
      submit.disabled = input.value.trim() !== expected;
    }
  });
  input.focus();
}
/* AKUN BUYER: pencarian, lokasi IP, saldo, dan penghapusan */
async function loadBuyerAccounts(query = "") {
  const root=$("buyerAccountsResults"), msg=$("buyerAccountsMessage");
  if(!root) return;
  root.innerHTML='<p class="muted">Memuat akun buyer...</p>'; msg.textContent="";
  try {
    const response=await fetch("/api/admin-buyer-list?q="+encodeURIComponent(query),{headers:authHeaders(),cache:"no-store"});
    const data=await response.json(); if(!response.ok) throw new Error(data.error||"Gagal memuat akun buyer.");
    root.replaceChildren(); if(data.walletWarning) msg.textContent=data.walletWarning;
    if(!(data.buyers||[]).length){msg.textContent="Akun buyer tidak ditemukan.";return;}
    data.buyers.forEach(buyer=>{
      const card=document.createElement("article");card.className="buyer-card";
      const title=document.createElement("h3");title.textContent="@"+(buyer.username||"tanpa-username");
      const info=document.createElement("p");info.textContent=[buyer.display_name,buyer.email,buyer.phone_number].filter(Boolean).join(" • ");
      const balance=document.createElement("p");balance.textContent="Saldo: "+money(buyer.balance);
      const location=document.createElement("p");location.className="hint";location.textContent="IP: "+(buyer.last_login_ip||"-")+" | Kota: "+(buyer.last_login_city||"-")+" | Provinsi: "+(buyer.last_login_region||"-")+" | Kode pos: "+(buyer.last_login_postal_code||"-");
      const last=document.createElement("p");last.className="hint";last.textContent="Login terakhir: "+formatDate(buyer.last_login_at);
      const actions=document.createElement("div");actions.className="actions";
      const detail=document.createElement("button");detail.type="button";detail.className="secondary small";detail.textContent="Detail Akun";detail.onclick=()=>showBuyerDetailModal(buyer);actions.appendChild(detail);
      [["Tambah Saldo","add"],["Kurangi Saldo","subtract"]].forEach(([label,direction])=>{
        const btn=document.createElement("button");btn.type="button";btn.className="secondary small";btn.textContent=label;
        btn.onclick=async()=>{
          const raw=prompt(label+" untuk @"+buyer.username+". Nominal rupiah:");
          if(raw===null)return;const amount=Number(raw.replace(/[^0-9]/g,""));
          if(!Number.isSafeInteger(amount)||amount<1){alert("Nominal tidak valid.");return;}
          const note=prompt("Catatan perubahan saldo (opsional):")||"";btn.disabled=true;
          try{const res=await fetch("/api/admin-wallet-adjust",{method:"POST",headers:authHeaders(),body:JSON.stringify({userId:buyer.user_id,direction,amount,note})});const result=await res.json();if(!res.ok)throw new Error(result.error||"Gagal mengubah saldo.");alert(result.message+" Saldo sekarang "+money(result.balance));await loadBuyerAccounts($("buyerAccountsSearch").value.trim());}
          catch(err){alert(err.message);}finally{btn.disabled=false;}
        };actions.appendChild(btn);
      });
      const del=document.createElement("button");del.type="button";del.className="secondary small";del.textContent="Hapus Akun Buyer";
      del.addEventListener("click",()=>showBuyerDeleteModal(buyer,()=>{
        card.remove();
        const remaining=root.querySelectorAll(".buyer-card").length;
        if(!remaining) msg.textContent="Akun buyer berhasil dihapus. Tidak ada akun lain yang sedang ditampilkan."; 
        else msg.textContent="Akun @"+(buyer.username||"-")+" berhasil dihapus.";
        // Muat ulang seluruh daftar agar pencarian lama tidak memunculkan pesan akun tidak ditemukan.
        const search=$("buyerAccountsSearch"); if(search) search.value="";
        loadBuyerAccounts("");
      }));
      actions.appendChild(del);
      card.append(title,info,balance,location,last,actions);root.appendChild(card);
    });
  }catch(error){root.replaceChildren();msg.textContent=error.message;}
}
$("buyerAccountsForm")?.addEventListener("submit",e=>{e.preventDefault();loadBuyerAccounts($("buyerAccountsSearch").value.trim());});
$("buyerAccountsRefresh")?.addEventListener("click",()=>{$("buyerAccountsSearch").value="";loadBuyerAccounts("");});

// PULIHKAN SESI SETELAH REFRESH
// ========================================

if (adminToken && adminDeviceId) {
  // Gunakan sesi tersimpan untuk menampilkan kerangka panel langsung.
  // Jika server menolak token, loadOrders() akan mengembalikan ke login.
  showDashboard();
  loadOrders();
} else {
  clearAdminToken();
  showLogin();
}
