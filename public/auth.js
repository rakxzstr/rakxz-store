
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SITE_URL = "https://rakxzstore.web.id";
const DASHBOARD_URL = SITE_URL + "/dashboard";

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

// Jika buyer sudah login.
const { data: sessionData } = await supabase.auth.getSession();

if (sessionData.session) {
  window.location.replace(DASHBOARD_URL);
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
        password
      }),
      cache: "no-store"
    });

    const result = await response.json();

    if (!response.ok) {
      showMessage(result.error || "Login gagal.");
      return;
    }

    if (
      !result.session?.access_token ||
      !result.session?.refresh_token
    ) {
      throw new Error("Data sesi login tidak lengkap.");
    }

    const { error } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token
    });

    if (error) throw error;

    showMessage("Login berhasil. Mengalihkan...", true);

    window.location.replace(DASHBOARD_URL);

  } catch (error) {
    console.error("LOGIN ERROR:", error);
    showMessage(error.message || "Terjadi kesalahan. Silakan coba lagi.");
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Login";
  }
});

// Login menggunakan Google.
googleButton?.addEventListener("click", async () => {
  googleButton.disabled = true;
  showMessage("Menghubungkan ke Google...", true);

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: DASHBOARD_URL
      }
    });

    if (error) throw error;

  } catch (error) {
    console.error("GOOGLE LOGIN ERROR:", error);
    showMessage(error.message || "Login Google gagal.");
    googleButton.disabled = false;
  }
});
