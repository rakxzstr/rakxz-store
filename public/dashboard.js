
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { textSkeleton } from "/skeleton.js";

const $ = id => document.getElementById(id);

const supabase =
  window.rakxzSupabaseClient ||
  createClient(
    window.RAKXZ_SUPABASE_URL,
    window.RAKXZ_SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

window.rakxzSupabaseClient = supabase;

let redirecting = false;

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function goToLogin() {
  if (redirecting) return;

  redirecting = true;
  window.location.replace("/login");
}

function showError(message) {
  const element = $("dashboardMessage");
  if (element) element.textContent = message;
}

function showLoading() {
  const elements = {
    buyerName: "100px",
    buyerEmail: "65%",
    walletBalance: "180px",
    orderCount: "55px",
    storeStatus: "65px",
    storeDescription: "75%"
  };

  Object.entries(elements).forEach(([id, width]) => {
    const element = $(id);
    if (element) element.innerHTML = textSkeleton(width);
  });
}

function addDashboardStyles() {
  if (document.getElementById("dashboard-extra-style")) return;

  const style = document.createElement("style");
  style.id = "dashboard-extra-style";

  style.textContent = `
    .dash-extra-section {
      margin-top: 25px;
    }

    .dash-extra-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }

    .dash-extra-heading h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 950;
      color: #0B1220;
    }

    .dash-extra-heading a {
      color: #2563EB;
      font-size: 12px;
      font-weight: 800;
      text-decoration: none;
    }

    .dash-extra-list {
      display: grid;
      gap: 10px;
    }

    .dash-extra-item {
      min-width: 0;
      padding: 15px;
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 14px;
      box-shadow: 0 5px 17px rgba(15,23,42,.04);
    }

    .dash-extra-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }

    .dash-extra-name {
      min-width: 0;
      font-size: 14px;
      font-weight: 900;
      color: #0B1220;
      overflow-wrap: anywhere;
    }

    .dash-extra-meta {
      margin-top: 7px;
      color: #64748B;
      font-size: 12px;
      overflow-wrap: anywhere;
    }

    .dash-extra-amount {
      margin-top: 9px;
      color: #2563EB;
      font-weight: 950;
      font-size: 14px;
    }

    .dash-extra-status {
      flex-shrink: 0;
      padding: 5px 9px;
      border-radius: 20px;
      background: #EAF2FF;
      color: #1D4ED8;
      font-size: 10px;
      font-weight: 900;
    }

    .dash-extra-empty {
      padding: 20px;
      text-align: center;
      color: #64748B;
      background: #FFFFFF;
      border: 1px dashed #CBD5E1;
      border-radius: 14px;
      font-size: 13px;
    }

    .dash-extra-error {
      color: #DC2626;
      font-size: 12px;
      padding: 10px 2px;
    }
  `;

  document.head.appendChild(style);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}

function createSection(title, linkText, linkUrl, id) {
  const section = createElement("section", "dash-extra-section");
  section.id = id;

  const heading = createElement("div", "dash-extra-heading");
  heading.appendChild(createElement("h2", "", title));

  const link = createElement("a", "", linkText);
  link.href = linkUrl;

  heading.appendChild(link);

  const list = createElement("div", "dash-extra-list");
  list.id = id + "List";

  section.append(heading, list);

  return section;
}

function prepareExtraSections() {
  addDashboardStyles();

  const existing = document.getElementById("dashboardExtraSections");
  if (existing) return;

  const container = createElement("div");
  container.id = "dashboardExtraSections";

  const orderSection = createSection(
    "Pesanan Terbaru",
    "Lihat semua",
    "/history",
    "dashboardRecentOrders"
  );

  const depositSection = createSection(
    "Deposit Terbaru",
    "Lihat semua",
    "/deposit-history",
    "dashboardRecentDeposits"
  );

  container.append(orderSection, depositSection);

  const menuTitle = document.querySelector(".dash-section-title");

  if (menuTitle) {
    menuTitle.parentNode.insertBefore(container, menuTitle);
  } else {
    document.querySelector(".dashboard-wrap")?.appendChild(container);
  }
}

function renderEmpty(listId, message) {
  const list = $(listId);
  if (!list) return;

  list.replaceChildren(
    createElement("div", "dash-extra-empty", message)
  );
}

function renderError(listId, message) {
  const list = $(listId);
  if (!list) return;

  list.replaceChildren(
    createElement("div", "dash-extra-error", message)
  );
}

function renderOrders(orders) {
  const list = $("dashboardRecentOrdersList");
  if (!list) return;

  list.replaceChildren();

  if (!Array.isArray(orders) || orders.length === 0) {
    renderEmpty("dashboardRecentOrdersList", "Belum ada pesanan.");
    return;
  }

  orders.slice(0, 3).forEach(order => {
    const item = createElement("article", "dash-extra-item");
    const top = createElement("div", "dash-extra-top");

    const name = createElement(
      "div",
      "dash-extra-name",
      order.product || "Pesanan"
    );

    const status = createElement(
      "span",
      "dash-extra-status",
      order.status || "Menunggu"
    );

    top.append(name, status);

    item.appendChild(top);

    item.appendChild(
      createElement(
        "div",
        "dash-extra-meta",
        "ID: " + (order.order_id || "-")
      )
    );

    item.appendChild(
      createElement(
        "div",
        "dash-extra-meta",
        formatDate(order.created_at)
      )
    );

    item.appendChild(
      createElement(
        "div",
        "dash-extra-amount",
        rupiah(order.payment_total || order.price)
      )
    );

    list.appendChild(item);
  });
}

function renderDeposits(deposits) {
  const list = $("dashboardRecentDepositsList");
  if (!list) return;

  list.replaceChildren();

  if (!Array.isArray(deposits) || deposits.length === 0) {
    renderEmpty("dashboardRecentDepositsList", "Belum ada transaksi deposit.");
    return;
  }

  deposits.slice(0, 3).forEach(deposit => {
    const item = createElement("article", "dash-extra-item");
    const top = createElement("div", "dash-extra-top");

    const name = createElement(
      "div",
      "dash-extra-name",
      "Deposit Saldo"
    );

    const status = createElement(
      "span",
      "dash-extra-status",
      deposit.status || "Menunggu"
    );

    top.append(name, status);
    item.appendChild(top);

    item.appendChild(
      createElement(
        "div",
        "dash-extra-meta",
        "ID: " + (deposit.deposit_id || "-")
      )
    );

    item.appendChild(
      createElement(
        "div",
        "dash-extra-meta",
        formatDate(deposit.created_at)
      )
    );

    item.appendChild(
      createElement(
        "div",
        "dash-extra-amount",
        rupiah(deposit.amount)
      )
    );

    list.appendChild(item);
  });
}

async function fetchBuyerData(endpoint, token) {
  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`
    },
    cache: "no-store"
  });

  const result = await response.json();

  if (response.status === 401) {
    const error = new Error("Sesi login telah berakhir.");
    error.unauthorized = true;
    throw error;
  }

  if (!response.ok || result.ok !== true) {
    throw new Error(result.error || "Gagal mengambil data.");
  }

  return result;
}

async function loadDashboard() {
  showLoading();
  prepareExtraSections();

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    const session = data?.session;

    if (!session) {
      goToLogin();
      return;
    }

    const token = session.access_token;

    const dashboard = await fetchBuyerData(
      "/api/buyer-dashboard",
      token
    );

    const user = dashboard.user || {};

    $("buyerName").textContent =
      user.display_name ||
      user.username ||
      "Buyer";

    $("buyerEmail").textContent =
      user.email || "";

    $("walletBalance").textContent =
      rupiah(dashboard.balance);

    $("orderCount").textContent =
      Number(dashboard.orderCount || 0).toLocaleString("id-ID");

    const isOpen = dashboard.store?.isOpen === true;

    $("storeStatus").textContent =
      isOpen ? "BUKA" : "TUTUP";

    $("storeDescription").textContent =
      isOpen
        ? "Toko sedang buka. Kamu bisa melakukan pemesanan."
        : "Toko sedang tutup. Kamu tetap bisa melihat produk.";

    $("storeDot").className =
      "dash-store-dot " + (isOpen ? "open" : "closed");

    $("dashboardMessage").textContent = "";

    const [ordersResult, depositsResult] = await Promise.allSettled([
      fetchBuyerData("/api/order-history", token),
      fetchBuyerData("/api/wallet-deposit-history", token)
    ]);

    if (
      ordersResult.status === "rejected" &&
      ordersResult.reason?.unauthorized
    ) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    if (
      depositsResult.status === "rejected" &&
      depositsResult.reason?.unauthorized
    ) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    if (ordersResult.status === "fulfilled") {
      renderOrders(ordersResult.value.orders);
    } else {
      console.error("ORDER SUMMARY ERROR:", ordersResult.reason);
      renderError(
        "dashboardRecentOrdersList",
        "Ringkasan pesanan gagal dimuat."
      );
    }

    if (depositsResult.status === "fulfilled") {
      renderDeposits(depositsResult.value.deposits);
    } else {
      console.error("DEPOSIT SUMMARY ERROR:", depositsResult.reason);
      renderError(
        "dashboardRecentDepositsList",
        "Ringkasan deposit gagal dimuat."
      );
    }

  } catch (error) {
    console.error("DASHBOARD ERROR:", error);

    if (error.unauthorized) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    showError(
      error.message || "Terjadi kesalahan saat memuat dashboard."
    );
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    goToLogin();
  }
});

loadDashboard();
