
(() => {
  const POLL_INTERVAL = 5000;
  const SEEN_KEY = "rakxz_notification_seen";

  let initialized = false;
  let busy = false;
  let notifications = [];

  // BUAT PANEL NOTIFIKASI
  function createPanel() {
    if (document.getElementById("rakxzNotificationPanel")) return;

    const dashboard = document.getElementById("dashboard");
    if (!dashboard) return;

    const panel = document.createElement("section");
    panel.id = "rakxzNotificationPanel";
    panel.className = "panel";

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <h2>🔔 Notifikasi Pesanan</h2>
        <span id="rakxzNotificationCount" class="status">0 Baru</span>
      </div>

      <p class="hint">
        Pemberitahuan pesanan baru akan muncul otomatis.
      </p>

      <div id="rakxzNotificationList">
        <p class="muted">Menunggu notifikasi...</p>
      </div>

      <button
        type="button"
        class="secondary small"
        id="rakxzClearNotifications"
      >
        Bersihkan Notifikasi
      </button>
    `;

    dashboard.insertBefore(panel, dashboard.firstChild);

    document
      .getElementById("rakxzClearNotifications")
      .addEventListener("click", () => {
        notifications = [];
        renderNotifications();
      });
  }

  // AMBIL ORDER ID YANG SUDAH PERNAH DILIHAT
  function getSeenOrders() {
    try {
      return JSON.parse(sessionStorage.getItem(SEEN_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveSeenOrders(ids) {
    sessionStorage.setItem(
      SEEN_KEY,
      JSON.stringify(ids.slice(-1000))
    );
  }

  // TAMPILKAN NOTIFIKASI
  function renderNotifications() {
    const root = document.getElementById("rakxzNotificationList");
    const count = document.getElementById("rakxzNotificationCount");

    if (!root || !count) return;

    count.textContent = `${notifications.length} Baru`;

    root.replaceChildren();

    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Belum ada notifikasi baru.";
      root.appendChild(empty);
      return;
    }

    notifications.forEach(order => {
      const card = document.createElement("article");
      card.className = "order-card";

      const title = document.createElement("h3");
      title.textContent = "🛒 Pesanan Baru Masuk!";

      const id = document.createElement("p");
      id.textContent = `Order ID: ${order.order_id}`;

      const product = document.createElement("p");
      product.textContent =
        `Produk: ${order.product || "-"} — ${order.license || "-"}`;

      const price = document.createElement("p");
      price.textContent =
        "Total: Rp" + Number(order.price || 0).toLocaleString("id-ID");

      const status = document.createElement("p");
      status.textContent =
        `Pembayaran: ${order.payment_status || "Menunggu Pembayaran"}`;

      const date = document.createElement("p");
      date.className = "hint";
      date.textContent = order.created_at
        ? new Date(order.created_at).toLocaleString("id-ID")
        : "Waktu tidak tersedia";

      card.append(title, id, product, price, status, date);
      root.appendChild(card);
    });
  }

  // PERIKSA PESANAN BARU
  async function checkNewOrders() {
    const adminKey = sessionStorage.getItem("rakxz_admin_key");

    if (!adminKey || busy) return;

    busy = true;

    try {
      const response = await fetch(
        "/.netlify/functions/list-orders",
        {
          method: "GET",
          headers: {
            "x-admin-password": adminKey
          },
          cache: "no-store"
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal memeriksa pesanan.");
      }

      const orders = data.orders || [];
      const currentIds = orders
        .map(order => order.order_id)
        .filter(Boolean);

      const seen = getSeenOrders();

      // KUNJUNGAN PERTAMA: SIMPAN PESANAN LAMA
      if (!initialized && seen.length === 0) {
        saveSeenOrders(currentIds);
        initialized = true;
        createPanel();
        renderNotifications();
        return;
      }

      // CARI ORDER ID BARU
      const newOrders = orders.filter(order =>
        order.order_id && !seen.includes(order.order_id)
      );

      if (newOrders.length) {
        notifications = [
          ...newOrders.reverse(),
          ...notifications
        ].slice(0, 20);

        renderNotifications();
      }

      saveSeenOrders([
        ...new Set([...seen, ...currentIds])
      ]);

      initialized = true;
      createPanel();

    } catch (error) {
      console.error("Notifikasi admin:", error);

    } finally {
      busy = false;
    }
  }

  // MULAI PEMERIKSAAN OTOMATIS
  createPanel();

  setInterval(() => {
    checkNewOrders();
  }, POLL_INTERVAL);

  checkNewOrders();
})();
