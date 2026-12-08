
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

function goToLogin() {
  if (redirecting) return;

  redirecting = true;
  window.location.replace("/login");
}

function showError(message) {
  const element = $("dashboardMessage");

  if (element) {
    element.textContent = message;
  }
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

    if (element) {
      element.innerHTML = textSkeleton(width);
    }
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
    throw new Error(
      result.error || "Gagal mengambil data dashboard."
    );
  }

  return result;
}

async function loadDashboard() {
  showLoading();

  try {
    const { data, error } =
      await supabase.auth.getSession();

    if (error) throw error;

    const session = data?.session;

    if (!session) {
      goToLogin();
      return;
    }

    const dashboard = await fetchBuyerData(
      "/api/buyer-dashboard",
      session.access_token
    );

    const user = dashboard.user || {};

    $("buyerName").textContent =
      user.display_name ||
      user.username ||
      "Pengguna";

    $("buyerEmail").textContent =
      user.email || "";

    $("walletBalance").textContent =
      rupiah(dashboard.balance);

    $("orderCount").textContent =
      Number(dashboard.orderCount || 0)
        .toLocaleString("id-ID");

    const isOpen =
      dashboard.store?.isOpen === true;

    $("storeStatus").textContent =
      isOpen ? "BUKA" : "TUTUP";

    $("storeDescription").textContent =
      isOpen
        ? "Toko sedang buka. Kamu bisa melakukan pemesanan."
        : "Toko sedang tutup. Kamu tetap bisa melihat produk.";

    $("storeDot").className =
      "dash-store-dot " + (isOpen ? "open" : "closed");

    $("dashboardMessage").textContent = "";

  } catch (error) {
    console.error("DASHBOARD ERROR:", error);

    if (error.unauthorized) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    showError(
      error.message ||
      "Terjadi kesalahan saat memuat dashboard."
    );
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    goToLogin();
  }
});

loadDashboard();
