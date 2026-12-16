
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
  window.location.replace("/dashboard.html");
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
      })
    });

    const result = await response.json();

    if (!response.ok) {
      showMessage(result.error || "Login gagal.");
      return;
    }

    const { error } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token
    });

    if (error) throw error;

    showMessage("Login berhasil. Mengalihkan...", true);

    window.location.replace("/dashboard.html");

  } catch (error) {
    console.error(error);
    showMessage("Terjadi kesalahan. Silakan coba lagi.");
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Login";
  }
});

// Kirim email pemulihan password.
const forgotPasswordButton = $("forgotPassword");
forgotPasswordButton?.addEventListener("click", async event => {
  event.preventDefault();

  const identity = $("loginIdentity")?.value.trim() || "";
  let email = identity.includes("@") ? identity : "";

  if (!email) {
    email = window.prompt("Masukkan email yang terdaftar pada akun RAKXZ STORE:") || "";
  }

  email = email.trim().toLowerCase();
  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)) {
    showMessage("Masukkan alamat email terdaftar yang valid.");
    return;
  }

  forgotPasswordButton.style.pointerEvents = "none";
  showMessage("Sedang mengirim tautan pemulihan...", true);

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password.html"
    });
    if (error) throw error;
    showMessage("Jika email terdaftar, tautan untuk mengatur ulang sandi akan dikirim. Periksa kotak masuk dan folder spam.", true);
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);
    showMessage("Gagal mengirim tautan pemulihan. Periksa konfigurasi email atau coba lagi.");
  } finally {
    forgotPasswordButton.style.pointerEvents = "";
  }
});

// Login menggunakan Google.
googleButton?.addEventListener("click", async () => {
  googleButton.disabled = true;
  showMessage("Menghubungkan ke Google...", true);

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + "/dashboard.html"
    }
  });

  if (error) {
    showMessage(error.message);
    googleButton.disabled = false;
  }
});
