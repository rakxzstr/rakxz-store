
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabase = createClient(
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

const $ = id => document.getElementById(id);

const rupiah = value =>
  "Rp" + Number(value || 0).toLocaleString("id-ID");

let redirecting = false;

function goToLogin() {
  if (redirecting) return;

  redirecting = true;
  window.location.replace("/login.html");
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

    const response = await fetch(
      "/.netlify/functions/buyer-dashboard",
      {
        headers: {
          Authorization: "Bearer " + session.access_token
        }
      }
    );

    const result = await response.json();

    if (response.status === 401) {
      await supabase.auth.signOut();
      goToLogin();
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Gagal memuat dashboard."
      );
    }

    const name =
      result.user?.display_name ||
      result.user?.username ||
      "Buyer";

    $("buyerName").textContent = name;
    $("buyerEmail").textContent = result.user?.email || "";
    $("walletBalance").textContent = rupiah(result.balance);
    $("topBalance").textContent = rupiah(result.balance);

  } catch (error) {
    console.error("DASHBOARD ERROR:", error);

    $("dashboardMessage").textContent =
      error.message || "Gagal memuat data akun.";
  }
}

$("menuToggle")?.addEventListener("click", () => {
  $("dashboardMenu")?.classList.toggle("open");
});

$("profileButton")?.addEventListener("click", () => {
  window.location.href = "/profile.html";
});

$("logoutButton")?.addEventListener("click", async () => {
  const confirmed = confirm(
    "Yakin ingin logout dari akun ini?"
  );

  if (!confirmed) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    alert("Logout gagal. Silakan coba lagi.");
    return;
  }

  goToLogin();
});

// Hanya redirect saat sesi benar-benar berakhir.
supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    goToLogin();
  }
});

loadDashboard();
