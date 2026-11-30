
(() => {
  const POLL_INTERVAL = 5000;
  const SEEN_KEY = "rakxz_notification_seen";

  let busy = false;
  let initialized = false;
  let notifications = [];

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
        <span id="rakxzNotificationCount" class="status">0 Pesanan</span>
      </div>

      <p class="hint">
        Pesanan lama dan pesanan baru akan ditampilkan di sini.
      </p>

      <div id="rakxzNotificationList">
        <p class="muted">Memuat notifikasi...</p>
      </div>

      <button type="button" class="secondary small" id="rakxzClearNotifications">
        Bersihkan Notifikasi
      </button>
    `;

    dashboard.insertBefore(panel, dashboard.firstChild);

    document.getElementById("rakxzClearNotifications")
      .addEventListener("click", () => {
        notifications = [];
        renderNotifications();
      });
  }

  function getSeenOrders() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveSeenOrders(ids) {
    localStorage.setItem(
      SEEN_KEY,
      JSON.stringify([...new Set(ids)].slice(-1000))
    );
  }

  function renderNotifications() {
    const root = document.getElementById("rakxzNotificationList");
    const count = document.getElementById("rakxzNotificationCount");

    if (!root || !count) return;

    count.textContent = `${notifications.length} Pesanan`;
    root.replaceChildren();

    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Belum ada notifikasi pesanan.";
      root.appendChild(empty);
      return;
    }

    notifications.forEach(order => {
      const card = document.createElement("article");
      card.className = "order-card";

      const title = document.createElement("h3");
      title.textContent = "🛒 Pesanan Masuk";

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
        `Status pesanan: ${order.status || "Menunggu"}`;

      const date = document.createElement("p");
      date.className = "hint";
      date.textContent = order.created_at
        ? new Date(order.created_at).toLocaleString("id-ID")
        : "Waktu tidak tersedia";

      card.append(title, id, product, price, status, date);
      root.appendChild(card);
    });
  }

  async function checkNewOrders() {
    const adminKey = localStorage.getItem("rakxz_admin_key");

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
      const seen = getSeenOrders();

      if (!initialized) {
        // TAMPILKAN PESANAN YANG SUDAH ADA
        notifications = orders.slice(0, 20);

        saveSeenOrders([
          ...seen,
          ...orders.map(order => order.order_id).filter(Boolean)
        ]);

        initialized = true;

      } else {
        // DETEKSI PESANAN BARU
        const newOrders = orders.filter(order =>
          order.order_id && !seen.includes(order.order_id)
        );

        if (newOrders.length) {
          notifications = [
            ...newOrders,
            ...notifications
          ].slice(0, 20);

          saveSeenOrders([
            ...seen,
            ...newOrders.map(order => order.order_id)
          ]);
        }
      }

      createPanel();
      renderNotifications();

    } catch (error) {
      console.error("Notifikasi admin:", error);
    } finally {
      busy = false;
    }
  }

  createPanel();
  checkNewOrders();

  setInterval(checkNewOrders, POLL_INTERVAL);
})();
