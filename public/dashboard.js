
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

async function loadDashboard() {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  const session = sessionData?.session;

  if (sessionError || !session) {
    window.location.replace("/login.html");
    return;
  }

  try {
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
      window.location.replace("/login.html");
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || "Gagal memuat dashboard.");
    }

    const name =
      result.user.display_name ||
      result.user.username ||
      "Buyer";

    $("buyerName").textContent = name;
    $("buyerEmail").textContent = result.user.email || "";
    $("walletBalance").textContent = rupiah(result.balance);
    $("topBalance").textContent = rupiah(result.balance);

  } catch (error) {
    console.error(error);
    $("dashboardMessage").textContent =
      error.message || "Gagal memuat data akun.";
  }
}

$("menuToggle").addEventListener("click", () => {
  $("dashboardMenu").classList.toggle("open");
});

$("profileButton").addEventListener("click", () => {
  window.location.href = "/profile.html";
});

$("logoutButton").addEventListener("click", async () => {
  const confirmed = confirm("Yakin ingin logout dari akun ini?");

  if (!confirmed) return;

  await supabase.auth.signOut();
  window.location.replace("/login.html");
});

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || !session) {
    window.location.replace("/login.html");
  }
});

loadDashboard();
