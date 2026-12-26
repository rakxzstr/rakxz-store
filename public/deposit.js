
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

let accessToken = "";
let activeDepositId = "";
let pollingTimer = null;
let checkingStatus = false;
let expiryTimer = null;
let activeExpiresAt = null;

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

async function readApiJson(response, endpoint) {
  const raw = await response.text();

  try {
    return JSON.parse(raw);
  } catch {
    console.error("Respons API bukan JSON:", {
      endpoint,
      status: response.status,
      contentType: response.headers.get("content-type"),
      preview: raw.slice(0, 180)
    });

    throw new Error(
      "Server deposit mengirim halaman yang tidak valid (" +
      response.status +
      "). Endpoint: " +
      endpoint +
      ". Muat ulang halaman; jika masih muncul, hubungi admin."
    );
  }
}

function showMessage(message, error = false) {
  $("message").textContent = message;
  $("message").style.color = error ? "#c62828" : "#16803c";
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

  const result = await readApiJson(response, "/api/buyer-dashboard");

  if (!response.ok) {
    throw new Error(result.error || "Gagal memuat saldo.");
  }

  $("walletBalance").textContent = rupiah(result.balance);
}

function parseExpiry(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const numeric = Number(value);
    const milliseconds = numeric < 100000000000 ? numeric * 1000 : numeric;
    return Number.isFinite(milliseconds) ? milliseconds : null;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stopExpiryCountdown() {
  if (expiryTimer) {
    clearInterval(expiryTimer);
    expiryTimer = null;
  }
}

function startExpiryCountdown(value) {
  stopExpiryCountdown();
  activeExpiresAt = parseExpiry(value);
  const timer = $("paymentCountdown");
  if (!timer) return;

  if (!activeExpiresAt) {
    timer.textContent = "Waktu kedaluwarsa tidak tersedia dari Dipayuk.";
    return;
  }

  const update = () => {
    const remaining = Math.max(0, activeExpiresAt - Date.now());
    const totalSeconds = Math.floor(remaining / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = number => String(number).padStart(2, "0");

    timer.textContent = remaining > 0
      ? "Sisa waktu pembayaran: " + pad(hours) + ":" + pad(minutes) + ":" + pad(seconds)
      : "Waktu pembayaran telah habis. Sedang memeriksa status tagihan...";
    
    if (remaining <= 0) stopExpiryCountdown();
  };

  update();
  if (activeExpiresAt > Date.now()) {
    expiryTimer = setInterval(update, 1000);
  }
}

function showPayment(deposit) {
  activeDepositId = deposit.deposit_id;
  startExpiryCountdown(deposit.expires_at || deposit.expiresAt);

  $("paymentBox").style.display = "block";
  $("qrisImage").src = deposit.qris_image || "";
  $("qrisImage").style.display = deposit.qris_image ? "block" : "none";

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

  $("paymentStatus").style.color = "#8a6100";
  const cancelButton = $("cancelDepositButton");
  if (cancelButton) { cancelButton.hidden = false; cancelButton.disabled = false; cancelButton.textContent = "Batalkan Pembayaran"; }
}

function resetDepositForm() {
  activeDepositId = "";
  stopExpiryCountdown();

  $("amount").disabled = false;
  $("depositButton").disabled = false;
  $("depositButton").textContent = "Buat Tagihan Deposit";
  $("paymentBox").style.display = "none";
  const cancelButton = $("cancelDepositButton");
  if (cancelButton) cancelButton.hidden = true;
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

    const result = await readApiJson(response, "/api/create-wallet-deposit");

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

  const result = await readApiJson(response, "/api/wallet-deposit-history");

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

    const result = await readApiJson(response, "/api/wallet-deposit-status");

    if (!response.ok) {
      throw new Error(
        result.error || "Gagal memeriksa deposit."
      );
    }

    if (result.status === "paid") {
      $("paymentStatus").textContent =
        "Pembayaran berhasil diverifikasi. Saldo wallet telah ditambahkan.";

      $("paymentStatus").style.color = "#16803c";

      stopPolling();
      stopExpiryCountdown();
      const cancelButton = $("cancelDepositButton");
      if (cancelButton) cancelButton.hidden = true;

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
      result.status === "failed"
    ) {
      $("paymentStatus").textContent =
        "Tagihan deposit sudah tidak berlaku. Silakan buat deposit baru.";

      $("paymentStatus").style.color = "#c62828";

      stopPolling();
      stopExpiryCountdown();
      const cancelButton = $("cancelDepositButton");
      if (cancelButton) cancelButton.hidden = true;
      activeDepositId = "";

      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Tagihan Deposit";

      return;
    }

    $("paymentStatus").textContent =
      "Menunggu pembayaran. Status diperiksa otomatis.";

    $("paymentStatus").style.color = "#8a6100";

  } catch (error) {
    console.error("Cek deposit:", error);
  } finally {
    checkingStatus = false;
  }
}

function confirmCancelDeposit() {
  const modal = $("cancelDepositDialog");
  if (!modal) return Promise.resolve(false);
  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
  $("keepDepositButton")?.focus();
  return new Promise(resolve => {
    const finish = value => {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      modal.removeEventListener("click", onBackdrop);
      $("keepDepositButton")?.removeEventListener("click", onKeep);
      $("confirmCancelDepositButton")?.removeEventListener("click", onConfirm);
      document.removeEventListener("keydown", onKey);
      resolve(value);
    };
    const onBackdrop = event => { if (event.target === modal) finish(false); };
    const onKeep = () => finish(false);
    const onConfirm = () => finish(true);
    const onKey = event => { if (event.key === "Escape") finish(false); };
    modal.addEventListener("click", onBackdrop);
    $("keepDepositButton")?.addEventListener("click", onKeep);
    $("confirmCancelDepositButton")?.addEventListener("click", onConfirm);
    document.addEventListener("keydown", onKey);
  });
}

async function cancelDeposit() {
  if (!activeDepositId || checkingStatus) return;
  if (!await confirmCancelDeposit()) return;

  const button = $("cancelDepositButton");
  button.disabled = true;
  button.textContent = "Memeriksa tagihan...";
  try {
    const response = await fetch("/api/cancel-wallet-deposit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ depositId: activeDepositId }),
      cache: "no-store"
    });
    const result = await readApiJson(response, "/api/cancel-wallet-deposit");
    if (!response.ok || !result.ok) throw new Error(result.error || "Gagal membatalkan deposit.");

    stopPolling();
    stopExpiryCountdown();
    if (result.status === "paid") {
      $("paymentStatus").textContent = "Tagihan ternyata sudah dibayar. Saldo sedang diperbarui.";
      $("paymentStatus").style.color = "#16803c";
      button.hidden = true;
      await loadBalance();
      if (window.rakxzRefreshBalance) await window.rakxzRefreshBalance();
      showMessage("Pembayaran sudah berhasil, saldo telah diperbarui.");
    } else if (result.status === "expired") {
      $("paymentStatus").textContent = "Tagihan sudah kedaluwarsa.";
      $("paymentStatus").style.color = "#c62828";
      button.hidden = true;
      activeDepositId = "";
      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Tagihan Deposit";
      showMessage("Tagihan sudah kedaluwarsa.");
    } else {
      $("paymentStatus").textContent = "Pembayaran berhasil dibatalkan.";
      $("paymentStatus").style.color = "#c62828";
      button.hidden = true;
      activeDepositId = "";
      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Tagihan Deposit";
      $("qrisImage").style.display = "none";
      showMessage("Tagihan deposit berhasil dibatalkan.");
    }
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
    button.textContent = "Batalkan Pembayaran";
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

// Hentikan pemeriksaan berkala saat pengguna berpindah halaman SPA.
window.addEventListener("rakxz:beforeNavigate", stopPolling);

async function init() {
  try {
    const session = await getSession();
    if (!session) return;

    await loadBalance();

    $("depositForm").addEventListener(
      "submit",
      createDeposit
    );
    $("cancelDepositButton")?.addEventListener("click", cancelDeposit);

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
    window.location.replace("/login");
  }

  if (event === "TOKEN_REFRESHED") {
    getSession();
  }
});

init();
