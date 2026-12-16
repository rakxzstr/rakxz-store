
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

const form = $("registerForm");
const message = $("registerMessage");
const button = $("registerButton");
const googleButton = $("googleRegister");

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#16803c" : "#d83c2e";
}

// Jika sudah login, arahkan ke dashboard.
const { data: sessionData } = await supabase.auth.getSession();

if (sessionData.session) {
  window.location.replace((() => { const next = new URLSearchParams(location.search).get("next"); return next === "/catatnokos" ? next : "/dashboard"; })());
}

// Pendaftaran email dan password melalui backend.
form.addEventListener("submit", async event => {
  event.preventDefault();

  const username = $("regUsername").value.trim().toLowerCase();
  const phone = $("regPhone").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const password = $("regPassword").value;
  const confirmation = $("regConfirmPassword").value;

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    showMessage(
      "Username harus 3-24 karakter dan hanya boleh memakai huruf, angka, atau underscore."
    );
    return;
  }

  if (!/^[0-9+ -]{8,20}$/.test(phone)) {
    showMessage("Nomor handphone tidak valid.");
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    showMessage("Format email tidak valid.");
    return;
  }

  if (password.length < 8 || password.length > 128) {
    showMessage("Password harus terdiri dari 8-128 karakter.");
    return;
  }

  if (password !== confirmation) {
    showMessage("Konfirmasi password tidak cocok.");
    return;
  }

  const turnstileToken = window.buyerRegisterTurnstileToken || "";
  if (!turnstileToken) return showMessage("Selesaikan verifikasi keamanan terlebih dahulu.");

  button.disabled = true;
  button.textContent = "Membuat akun...";
  showMessage("Sedang membuat akun...", true);

  try {
    const response = await fetch(
      "/api/buyer-register",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          username,
          phone,
          email,
          password,
          turnstileToken
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Pendaftaran gagal. Silakan coba lagi."
      );
    }

    if (result.session?.access_token && result.session?.refresh_token) {
      const { error } = await supabase.auth.setSession({
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token
      });

      if (error) throw error;

      showMessage(
        "Pendaftaran berhasil. Mengalihkan ke dashboard...",
        true
      );

      window.location.replace(new URLSearchParams(location.search).get("next") === "/catatnokos" ? "/catatnokos" : "/dashboard.html");
      return;
    }

    showMessage(
      "Akun berhasil dibuat, tetapi sesi login belum tersedia. Periksa pengaturan Confirm email di Supabase."
    );

  } catch (error) {
    window.buyerRegisterTurnstileToken = "";
    if (window.turnstile) window.turnstile.reset();
    console.error("Registration error:", error);

    showMessage(
      error.message || "Pendaftaran gagal. Silakan coba lagi."
    );

  } finally {
    button.disabled = false;
    button.textContent = "Daftar Akun";
  }
});

// Pendaftaran atau login menggunakan Google.
// Alur Google tetap dipertahankan.
googleButton.addEventListener("click", async () => {
  googleButton.disabled = true;
  showMessage("Menghubungkan ke Google...", true);

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + (new URLSearchParams(location.search).get("next") === "/catatnokos" ? "/catatnokos" : "/dashboard.html")
      }
    });

    if (error) throw error;

  } catch (error) {
    showMessage(error.message || "Gagal menghubungkan ke Google.");
    googleButton.disabled = false;
  }
});
