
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

const loginForm = $("loginForm");
const loginMessage = $("loginMessage");
const loginButton = $("loginButton");
const googleButton = $("googleLogin");

function showMessage(message, success = false) {
  if (!loginMessage) return;

  loginMessage.textContent = message;
  loginMessage.style.color = success ? "#16803c" : "#d83c2e";
}

// Jika buyer sudah login, langsung ke dashboard.
const { data: sessionData } = await supabase.auth.getSession();

if (sessionData.session) {
  window.location.replace((() => { const next = new URLSearchParams(location.search).get("next"); return next === "/catatnokos" ? next : "/dashboard"; })());
}

// Login username/email dan password.
loginForm?.addEventListener("submit", async event => {
  event.preventDefault();

  const identity = $("loginIdentity").value.trim();
  const password = $("loginPassword").value;

  if (!identity || !password) {
    showMessage("Username/email dan password wajib diisi.");
    return;
  }

  const turnstileToken = window.buyerLoginTurnstileToken || "";
  if (!turnstileToken) return showMessage("Selesaikan verifikasi keamanan terlebih dahulu.");

  loginButton.disabled = true;
  loginButton.textContent = "Memeriksa...";
  showMessage("Sedang memproses login...", true);

  try {
    const response = await fetch("/api/buyer-login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        identity,
        password,
        turnstileToken
      })
    });

    const result = await response.json();

    if (!response.ok) {
      showMessage(result.error || "Login gagal.");
      window.buyerLoginTurnstileToken = "";
      if (window.turnstile) window.turnstile.reset();
      return;
    }

    const { error } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token
    });

    if (error) throw error;

    showMessage("Login berhasil. Mengalihkan...", true);

    window.location.replace("/dashboard");

  } catch (error) {
    console.error(error);
    showMessage("Terjadi kesalahan. Silakan coba lagi.");
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Login";
  }
});

// Tautan lupa sandi menuju halaman pemulihan yang dilindungi Turnstile.
// Login menggunakan Google.
googleButton?.addEventListener("click", async () => {
  googleButton.disabled = true;
  showMessage("Menghubungkan ke Google...", true);

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + (new URLSearchParams(location.search).get("next") === "/catatnokos" ? "/catatnokos" : "/dashboard")
    }
  });

  if (error) {
    showMessage(error.message);
    googleButton.disabled = false;
  }
});
