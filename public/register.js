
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
  window.location.replace("/dashboard.html");
}

// Pendaftaran menggunakan email dan password.
form.addEventListener("submit", async event => {
  event.preventDefault();

  const username = $("regUsername").value.trim().toLowerCase();
  const phone = $("regPhone").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const password = $("regPassword").value;
  const confirmation = $("regConfirmPassword").value;

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    showMessage("Username harus 3-24 karakter dan hanya boleh memakai huruf, angka, atau underscore.");
    return;
  }

  if (!/^[0-9+ -]{8,20}$/.test(phone)) {
    showMessage("Nomor handphone tidak valid.");
    return;
  }

  if (password.length < 8) {
    showMessage("Password minimal 8 karakter.");
    return;
  }

  if (password !== confirmation) {
    showMessage("Konfirmasi password tidak cocok.");
    return;
  }

  button.disabled = true;
  button.textContent = "Membuat akun...";
  showMessage("Sedang membuat akun...", true);

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          phone_number: phone,
          display_name: username
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      showMessage("Pendaftaran berhasil. Mengalihkan ke dashboard...", true);
      window.location.replace("/dashboard.html");
      return;
    }

    showMessage(
      "Akun berhasil dibuat, tetapi sesi login belum tersedia. Periksa pengaturan Confirm email di Supabase."
    );

  } catch (error) {
    console.error("Registration error:", error);
    const errorText = String(error.message || "").toLowerCase();

    if (errorText.includes("duplicate") || errorText.includes("unique")) {
      showMessage("Username tersebut sudah digunakan. Silakan pilih username lain.");
    } else if (errorText.includes("already registered")) {
      showMessage("Email tersebut sudah terdaftar.");
    } else {
      showMessage(error.message || "Pendaftaran gagal. Silakan coba lagi.");
    }

  } finally {
    button.disabled = false;
    button.textContent = "Daftar Akun";
  }
});

// Pendaftaran atau login menggunakan Google.
googleButton.addEventListener("click", async () => {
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
