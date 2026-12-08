import {
  createClient
} from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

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

let accessToken = "";
let activeDepositId = "";
let pollingTimer = null;
let countdownTimer = null;
let checkingStatus = false;
let expiresAtTimestamp = null;

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function showMessage(message, error = false) {
  $("message").textContent = message;
  $("message").style.color = error ? "#dc2626" : "#15803d";
}

async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) {
    window.location.replace("/login");
    return null;
  }

  accessToken = data.session.access_token;
  return data.session;
}

async function loadBalance() {
  const response = await fetch(
    "/api/buyer-dashboard",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      cache: "no-store"
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Gagal memuat saldo.");
  }

  $("walletBalance").textContent = rupiah(result.balance);
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(
    0,
    Math.floor(milliseconds / 1000)
  );

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0")
  ].join(":");
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function setExpiredPaymentView(message = "Waktu pembayaran telah habis.") {
  const paymentBox = $("paymentBox");
  paymentBox.classList.add("expired-state");

  $("qrisImage").style.display = "none";
  $("paymentTotal").style.display = "none";
  $("depositReference").style.display = "none";
  $("paymentStatus").style.display = "none";
  $("cancelDepositButton").style.display = "none";

  $("paymentCountdown").textContent = "00:00:00";
  $("countdownHint").textContent = message;
  $("countdownBox").classList.add("expired");
}

function updateCountdown() {
  const box = $("countdownBox");
  const display = $("paymentCountdown");
  const hint = $("countdownHint");

  if (!expiresAtTimestamp) {
    display.textContent = "--:--:--";
    hint.textContent = "Batas waktu tidak tersedia dari server pembayaran.";
    box.classList.remove("expired");
    return;
  }

  const remaining = expiresAtTimestamp - Date.now();

  if (remaining <= 0) {
    display.textContent = "00:00:00";
    setExpiredPaymentView(
      "Waktu pembayaran telah habis. Menunggu konfirmasi status dari QiosPay."
    );
    stopCountdown();
    return;
  }

  display.textContent = formatCountdown(remaining);
  hint.textContent = "Selesaikan pembayaran sebelum waktu habis.";
  box.classList.remove("expired");
}

function startCountdown(value) {
  stopCountdown();

  const parsed = value ? new Date(value) : null;

  expiresAtTimestamp =
    parsed && Number.isFinite(parsed.getTime())
      ? parsed.getTime()
      : null;

  updateCountdown();

  if (expiresAtTimestamp && expiresAtTimestamp > Date.now()) {
    countdownTimer = setInterval(updateCountdown, 1000);
  }
}

function showPayment(deposit) {
  activeDepositId = deposit.deposit_id;

  $("paymentBox").style.display = "block";
  $("paymentBox").classList.remove("expired-state");
  $("qrisImage").style.display = "block";
  $("paymentTotal").style.display = "block";
  $("depositReference").style.display = "block";
  $("paymentStatus").style.display = "block";
  $("cancelDepositButton").style.display = "block";
  $("cancelDepositButton").disabled = false;
  $("cancelDepositButton").textContent = "Batalkan Deposit";

  $("qrisImage").src = deposit.qris_image || "";
  $("qrisImage").style.display =
    deposit.qris_image ? "block" : "none";

  $("paymentTotal").textContent = rupiah(
    deposit.payment_total ?? deposit.total
  );

  $("depositReference").textContent =
    "ID Deposit: " + deposit.deposit_id;

  $("amount").disabled = true;
  $("depositButton").disabled = true;
  $("depositButton").textContent = "Tagihan Sedang Aktif";

  $("paymentStatus").textContent =
    "Menunggu pembayaran. Status diperiksa otomatis.";

  $("paymentStatus").style.color = "#1e40af";

  startCountdown(deposit.expires_at || deposit.expiresAt || null);
}

function resetDepositForm() {
  activeDepositId = "";
  stopCountdown();
  expiresAtTimestamp = null;

  $("amount").disabled = false;
  $("depositButton").disabled = false;
  $("depositButton").textContent = "Buat Tagihan Deposit";
  $("paymentBox").style.display = "none";
  $("cancelDepositButton").style.display = "none";
}

async function createDeposit(event) {
  event.preventDefault();

  const amount = Number($("amount").value);

  if (
    !Number.isSafeInteger(amount) ||
    amount < 1000 ||
    amount > 10000000
  ) {
    showMessage(
      "Nominal deposit minimal Rp1.000 dan maksimal Rp10.000.000.",
      true
    );
    return;
  }

  const button = $("depositButton");

  button.disabled = true;
  button.textContent = "Membuat Tagihan...";
  showMessage("");

  try {
    const response = await fetch(
      "/api/create-wallet-deposit",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ amount })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Gagal membuat tagihan.");
    }

    showPayment({
      deposit_id: result.depositId,
      amount: result.amount,
      payment_total: result.total,
      payment_url: result.payUrl,
      qris_image: result.qrisImage,
      expires_at: result.expiresAt
    });

    showMessage("Tagihan berhasil dibuat.");

    startPolling();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
    button.textContent = "Buat Tagihan Deposit";
  }
}

async function restorePendingDeposit() {
  const response = await fetch(
    "/api/wallet-deposit-history",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      cache: "no-store"
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error || "Gagal memeriksa deposit sebelumnya."
    );
  }

  const deposits = Array.isArray(result.deposits)
    ? result.deposits
    : [];

  const pending = deposits.find(deposit =>
    deposit.status === "pending"
  );

  if (!pending) return false;

  showPayment(pending);

  $("paymentStatus").textContent =
    "Deposit sebelumnya ditemukan. Menunggu pembayaran dan status diperiksa otomatis.";

  showMessage("Deposit sebelumnya berhasil dipulihkan.");

  startPolling();

  return true;
}

async function checkDepositStatus() {
  if (!activeDepositId || checkingStatus) return;

  checkingStatus = true;

  try {
    const response = await fetch(
      "/api/wallet-deposit-status?depositId=" +
        encodeURIComponent(activeDepositId),
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        cache: "no-store"
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Gagal memeriksa deposit."
      );
    }

    // Perbarui batas waktu jika server mengirimkan nilai terbaru.
    if (result.expiresAt) {
      const newExpiry = new Date(result.expiresAt).getTime();

      if (
        Number.isFinite(newExpiry) &&
        newExpiry !== expiresAtTimestamp
      ) {
        startCountdown(result.expiresAt);
      }
    }

    if (result.status === "paid") {
      $("paymentStatus").textContent =
        "Pembayaran berhasil diverifikasi. Saldo telah ditambahkan.";

      $("paymentStatus").style.color = "#15803d";
      $("cancelDepositButton").style.display = "none";

      stopPolling();
      stopCountdown();

      await loadBalance();

      if (window.rakxzRefreshBalance) {
        await window.rakxzRefreshBalance();
      }

      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Deposit Baru";

      showMessage("Saldo berhasil ditambahkan.");

      activeDepositId = "";

      return;
    }

    if (
      result.status === "expired" ||
      result.status === "cancelled" ||
      result.status === "failed"
    ) {
      setExpiredPaymentView(
        result.status === "cancelled"
          ? "Deposit telah dibatalkan. Silakan buat deposit baru jika diperlukan."
          : "Tagihan sudah kedaluwarsa. Silakan buat deposit baru."
      );

      stopPolling();
      stopCountdown();

      activeDepositId = "";

      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Tagihan Deposit";

      return;
    }

    $("paymentStatus").textContent =
      "Menunggu pembayaran. Status diperiksa otomatis.";

    $("paymentStatus").style.color = "#1e40af";

  } catch (error) {
    console.error("Cek deposit:", error);
  } finally {
    checkingStatus = false;
  }
}

function startPolling() {
  stopPolling();

  checkDepositStatus();

  pollingTimer = setInterval(
    checkDepositStatus,
    15000
  );
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
}


function askCancelConfirmation() {
  const overlay = $("cancelConfirmOverlay");
  const keepButton = $("keepDepositButton");
  const confirmButton = $("confirmCancelDepositButton");

  return new Promise(resolve => {
    const close = value => {
      overlay.classList.remove("show");
      keepButton.removeEventListener("click", onKeep);
      confirmButton.removeEventListener("click", onConfirm);
      overlay.removeEventListener("click", onBackdrop);
      resolve(value);
    };
    const onKeep = () => close(false);
    const onConfirm = () => close(true);
    const onBackdrop = event => {
      if (event.target === overlay) close(false);
    };

    keepButton.addEventListener("click", onKeep);
    confirmButton.addEventListener("click", onConfirm);
    overlay.addEventListener("click", onBackdrop);
    overlay.classList.add("show");
  });
}

async function cancelDeposit() {
  if (!activeDepositId || checkingStatus) return;

  const confirmed = await askCancelConfirmation();
  if (!confirmed) return;

  const button = $("cancelDepositButton");
  button.disabled = true;
  button.textContent = "Membatalkan...";

  try {
    const response = await fetch("/api/cancel-wallet-deposit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ depositId: activeDepositId })
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Deposit gagal dibatalkan.");
    }

    if (result.status === "paid") {
      $("paymentStatus").textContent =
        "Pembayaran sudah terdeteksi berhasil. Saldo sedang diperbarui.";
      $("paymentStatus").style.color = "#15803d";
      button.style.display = "none";
      await loadBalance();
      stopPolling();
      stopCountdown();
      activeDepositId = "";
      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Deposit Baru";
      showMessage("Pembayaran sudah berhasil, deposit tidak dibatalkan.");
      return;
    }

    stopPolling();
    stopCountdown();
    activeDepositId = "";
    setExpiredPaymentView("Deposit berhasil dibatalkan.");
    $("amount").disabled = false;
    $("depositButton").disabled = false;
    $("depositButton").textContent = "Buat Tagihan Deposit";
    showMessage("Deposit berhasil dibatalkan.");
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
    button.textContent = "Batalkan Deposit";
  }
}

async function init() {
  try {
    const session = await getSession();
    if (!session) return;

    await loadBalance();

    $("depositForm").addEventListener(
      "submit",
      createDeposit
    );
    $("cancelDepositButton").addEventListener("click", cancelDeposit);

    const restored = await restorePendingDeposit();

    if (!restored) {
      showMessage("Silakan masukkan nominal deposit.");
    }

  } catch (error) {
    showMessage(error.message, true);
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    stopPolling();
    stopCountdown();
    window.location.replace("/login");
  }

  if (event === "TOKEN_REFRESHED") {
    getSession();
  }
});

init();
