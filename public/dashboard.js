
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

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

async function fetchWithSessionRefresh(url, options = {}) {
  let response = await fetch(url, options);
  if (response.status !== 401) return response;

  // Perbarui access token sekali sebelum menganggap sesi buyer berakhir.
  const { data, error } = await supabase.auth.refreshSession();
  if (error || !data?.session?.access_token) return response;

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", "Bearer " + data.session.access_token);
  return fetch(url, { ...options, headers });
}

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

let redirecting = false;

function goToLogin() {
  if (redirecting) return;

  redirecting = true;
  window.location.replace("/login");
}

function showError(message) {
  $("dashboardMessage").textContent = message;
}

async function loadDashboard() {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    const session = data?.session;

    if (!session) {
      goToLogin();
      return;
    }

    const response = await fetchWithSessionRefresh(
      "/api/buyer-dashboard",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000)
      }
    );

    const result = await response.json();

    if (response.status === 401) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    if (!response.ok || !result.ok) {
      throw new Error(
        result.error || "Gagal memuat dashboard."
      );
    }

    const user = result.user || {};

    $("buyerName").textContent =
      user.display_name ||
      user.username ||
      "Pengguna";

    $("buyerEmail").textContent =
      user.email || "";

    $("walletBalance").textContent =
      rupiah(result.balance);

    $("orderCount").textContent =
      Number(result.orderCount || 0).toLocaleString("id-ID");

    const isOpen = result.store?.isOpen === true;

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

    $("buyerEmail").textContent = "Data akun belum berhasil dimuat.";
    $("walletBalance").textContent = "Gagal dimuat";
    $("orderCount").textContent = "—";
    $("storeStatus").textContent = "—";
    $("storeDescription").textContent = "Status toko tidak dapat dimuat.";
    showError(
      error.name === "TimeoutError"
        ? "Server terlalu lama merespons. Muat ulang halaman beberapa saat lagi."
        : (error.message || "Terjadi kesalahan saat memuat dashboard.")
    );
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    goToLogin();
  }
});

loadDashboard();
