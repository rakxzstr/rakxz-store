
import {
  createClient
} from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SITE_URL = "https://rakxzstore.my.id";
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

// ========================================
// ELEMENT LOGIN
// ========================================

const loginForm = $("loginForm");
const loginMessage = $("loginMessage");
const loginButton = $("loginButton");
const googleButton = $("googleLogin");

const TURNSTILE_SITE_KEY = "0x4AAAAAAGr0XRouB8Y41gqf";
let turnstileWidgetId = null;
window.rakxzTurnstileToken = "";

function renderLoginTurnstile() {
  if (!window.turnstile || turnstileWidgetId !== null) return;

  const container = $("turnstileWidget");
  if (!container) return;

  turnstileWidgetId = window.turnstile.render(container, {
    sitekey: TURNSTILE_SITE_KEY,
    theme: "auto",
    callback: token => {
      window.rakxzTurnstileToken = token;
    },
    "expired-callback": () => {
      window.rakxzTurnstileToken = "";
    },
    "error-callback": () => {
      window.rakxzTurnstileToken = "";
    }
  });
}

window.addEventListener("load", renderLoginTurnstile);
window.addEventListener("rakxz-turnstile-load", renderLoginTurnstile);
if (window.turnstile) renderLoginTurnstile();

// ========================================
// ELEMENT LUPA SANDI
// ========================================

const loginSection = $("loginSection");
const resetPanel = $("resetPanel");

const resetRequestStep = $("resetRequestStep");
const resetVerifyStep = $("resetVerifyStep");

const resetRequestForm = $("resetRequestForm");
const resetVerifyForm = $("resetVerifyForm");

const resetMessage = $("resetMessage");

const sendOtpButton = $("sendOtpButton");
const verifyOtpButton = $("verifyOtpButton");
const resendOtpButton = $("resendOtpButton");

let resetIdentity = "";

const RESEND_OTP_DELAY = 180;
const RESEND_OTP_END_KEY = "rakxz_otp_resend_available_at";
let resendOtpTimer = null;

function updateResendOtpCountdown() {
  if (!resendOtpButton) return false;

  const endAt = Number(sessionStorage.getItem(RESEND_OTP_END_KEY) || 0);
  const remaining = Math.ceil((endAt - Date.now()) / 1000);

  if (remaining > 0) {
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const seconds = String(remaining % 60).padStart(2, "0");
    resendOtpButton.disabled = true;
    resendOtpButton.textContent = `Kirim ulang dalam ${minutes}:${seconds}`;
    return true;
  }

  sessionStorage.removeItem(RESEND_OTP_END_KEY);
  resendOtpButton.disabled = false;
  resendOtpButton.textContent = "Kirim Ulang Kode OTP";
  return false;
}

function startResendOtpCountdown() {
  sessionStorage.setItem(RESEND_OTP_END_KEY, String(Date.now() + RESEND_OTP_DELAY * 1000));
  if (resendOtpTimer) clearInterval(resendOtpTimer);
  updateResendOtpCountdown();

  resendOtpTimer = setInterval(() => {
    if (!updateResendOtpCountdown()) {
      clearInterval(resendOtpTimer);
      resendOtpTimer = null;
    }
  }, 1000);
}

if (updateResendOtpCountdown()) {
  resendOtpTimer = setInterval(() => {
    if (!updateResendOtpCountdown()) {
      clearInterval(resendOtpTimer);
      resendOtpTimer = null;
    }
  }, 1000);
}

// ========================================
// PESAN
// ========================================

function showMessage(message, success = false) {
  if (!loginMessage) return;

  loginMessage.textContent = message;
  loginMessage.style.color = success
    ? "#16803c"
    : "#d83c2e";
}

function showResetMessage(message, success = false) {
  if (!resetMessage) return;

  resetMessage.textContent = message;
  resetMessage.style.color = success
    ? "#16803c"
    : "#d83c2e";
}

// ========================================
// TAMPILAN LUPA SANDI
// ========================================

function showResetPanel() {
  if (!loginSection || !resetPanel) return;

  loginSection.style.display = "none";
  resetPanel.classList.add("active");

  showResetMessage("");
}

function showLoginPanel() {
  if (!loginSection || !resetPanel) return;

  resetPanel.classList.remove("active");
  loginSection.style.display = "block";

  resetRequestStep?.classList.add("active");
  resetVerifyStep?.classList.remove("active");

  resetRequestForm?.reset();
  resetVerifyForm?.reset();

  resetIdentity = "";

  showResetMessage("");
}

function showVerifyStep() {
  resetRequestStep?.classList.remove("active");
  resetVerifyStep?.classList.add("active");
}

function getBuyerDeviceName() {
  const ua=navigator.userAgent||"";
  const platform=navigator.userAgentData?.platform||navigator.platform||"Perangkat";
  const browser=/Edg\//.test(ua)?"Microsoft Edge":/OPR\//.test(ua)?"Opera":/Firefox\//.test(ua)?"Firefox":/Chrome\//.test(ua)?"Chrome":/Safari\//.test(ua)?"Safari":"Browser";
  return (platform+" • "+browser).slice(0,100);
}

// ========================================
// CEK SESI BUYER
// ========================================

const { data: sessionData } =
  await supabase.auth.getSession();

if (sessionData.session) {
  window.location.replace(DASHBOARD_URL);
}

// ========================================
// LOGIN USERNAME / EMAIL
// ========================================

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();

  const identity = $("loginIdentity").value.trim();
  const password = $("loginPassword").value;

  if (!identity || !password) {
    showMessage("Username/email dan password wajib diisi.");
    return;
  }

  const turnstileToken = window.rakxzTurnstileToken || "";
  if (!turnstileToken) {
    showMessage("Silakan selesaikan verifikasi keamanan terlebih dahulu.");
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
        password,
        deviceName: getBuyerDeviceName(),
        turnstileToken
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

    showMessage(
      error.message ||
      "Terjadi kesalahan. Silakan coba lagi."
    );

  } finally {
    if (window.turnstile && turnstileWidgetId !== null) {
      window.rakxzTurnstileToken = "";
      window.turnstile.reset(turnstileWidgetId);
    }
    loginButton.disabled = false;
    loginButton.textContent = "Login";
  }
});

// ========================================
// LOGIN GOOGLE
// ========================================

googleButton?.addEventListener("click", async () => {
  googleButton.disabled = true;

  showMessage("Menghubungkan ke Google...", true);

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: SITE_URL + "/auth-callback"
      }
    });

    if (error) throw error;

  } catch (error) {
    console.error("GOOGLE LOGIN ERROR:", error);

    showMessage(
      error.message || "Login Google gagal."
    );

    googleButton.disabled = false;
  }
});

// ========================================
// BUKA FORM LUPA SANDI
// ========================================

$("forgotLink")?.addEventListener("click", event => {
  event.preventDefault();

  showResetPanel();
});

// ========================================
// KEMBALI KE LOGIN
// ========================================

$("backToLogin")?.addEventListener("click", event => {
  event.preventDefault();

  showLoginPanel();
});

// ========================================
// KIRIM OTP KE EMAIL
// ========================================

async function requestPasswordOtp() {
  const identity = $("resetIdentity").value.trim();

  if (!identity) {
    showResetMessage(
      "Email atau username wajib diisi."
    );
    return false;
  }

  if (identity.length > 254) {
    showResetMessage(
      "Email atau username terlalu panjang."
    );
    return false;
  }

  resetIdentity = identity;

  sendOtpButton.disabled = true;
  resendOtpButton.disabled = true;

  sendOtpButton.textContent = "Mengirim...";

  showResetMessage(
    "Sedang memproses permintaan OTP...",
    true
  );

  try {
    const response = await fetch(
      "/api/password-reset-start",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          identity: resetIdentity
        }),
        cache: "no-store"
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Tidak dapat memproses permintaan."
      );
    }

    showVerifyStep();

    showResetMessage(
      result.message ||
      "Jika akun ditemukan, kode verifikasi akan dikirim ke email terdaftar.",
      true
    );

    startResendOtpCountdown();
    return true;

  } catch (error) {
    console.error(
      "PASSWORD RESET START ERROR:",
      error
    );

    showResetMessage(
      error.message ||
      "Gagal mengirim permintaan OTP."
    );

    return false;

  } finally {
    sendOtpButton.disabled = false;
    updateResendOtpCountdown();

    sendOtpButton.textContent = "Kirim Kode OTP";
  }
}

resetRequestForm?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    await requestPasswordOtp();
  }
);

// ========================================
// KIRIM ULANG OTP
// ========================================

resendOtpButton?.addEventListener("click", async () => {
  await requestPasswordOtp();
});

// ========================================
// VERIFIKASI OTP DAN UBAH PASSWORD
// ========================================

resetVerifyForm?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const otp = $("resetOtp").value.trim();
    const password = $("newPassword").value;
    const confirmPassword =
      $("confirmNewPassword").value;

    if (!resetIdentity) {
      showResetMessage(
        "Silakan mulai kembali proses pemulihan sandi."
      );

      showLoginPanel();
      return;
    }

    if (!/^[0-9]{6,8}$/.test(otp)) {
      showResetMessage(
        "Kode OTP harus terdiri dari 6 sampai 8 angka."
      );
      return;
    }

    if (
      password.length < 8 ||
      password.length > 128
    ) {
      showResetMessage(
        "Password harus terdiri dari 8 sampai 128 karakter."
      );
      return;
    }

    if (password !== confirmPassword) {
      showResetMessage(
        "Konfirmasi password tidak sama."
      );
      return;
    }

    verifyOtpButton.disabled = true;
    resendOtpButton.disabled = true;

    verifyOtpButton.textContent = "Memverifikasi...";

    showResetMessage(
      "Sedang memverifikasi kode OTP...",
      true
    );

    try {
      const response = await fetch(
        "/api/password-reset-verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            identity: resetIdentity,
            token: otp,
            password
          }),
          cache: "no-store"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
          "Verifikasi OTP gagal."
        );
      }

      showResetMessage(
        "Password berhasil diubah. Silakan login menggunakan password baru.",
        true
      );

      resetVerifyForm.reset();

      const identityForLogin = resetIdentity;

      setTimeout(() => {
        showLoginPanel();

        $("loginIdentity").value =
          identityForLogin.includes("@")
            ? identityForLogin
            : "";

        showMessage(
          "Password berhasil diubah. Silakan login kembali.",
          true
        );

      }, 1800);

    } catch (error) {
      console.error(
        "PASSWORD RESET VERIFY ERROR:",
        error
      );

      showResetMessage(
        error.message ||
        "Gagal memverifikasi OTP."
      );

    } finally {
      verifyOtpButton.disabled = false;
      updateResendOtpCountdown();

      verifyOtpButton.textContent =
        "Verifikasi dan Ubah Password";
    }
  }
);
