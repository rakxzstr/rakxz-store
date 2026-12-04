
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

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function showMessage(message, error = false) {
  $("message").textContent = message;
  $("message").style.color = error ? "#c62828" : "#16803c";
}

async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) {
    window.location.replace("/login.html");
    return null;
  }

  accessToken = data.session.access_token;
  return data.session;
}

async function loadBalance() {
  const response = await fetch(
    "/.netlify/functions/buyer-dashboard",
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

async function createDeposit(event) {
  event.preventDefault();

  const amount = Number($("amount").value);
  const button = $("depositButton");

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

  button.disabled = true;
  button.textContent = "Membuat Tagihan...";
  showMessage("");

  try {
    const response = await fetch(
      "/.netlify/functions/create-wallet-deposit",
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

    activeDepositId = result.depositId;

    $("paymentBox").style.display = "block";
    $("qrisImage").src = result.qrisImage;
    $("paymentTotal").textContent = rupiah(result.total);
    $("payUrl").href = result.payUrl;
    $("depositReference").textContent =
      "ID Deposit: " + result.depositId;

    $("paymentStatus").textContent =
      "Menunggu pembayaran. Saldo bertambah setelah pembayaran diverifikasi.";

    showMessage("Tagihan berhasil dibuat.");

    $("amount").disabled = true;
    button.textContent = "Tagihan Dibuat";

    startPolling();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
    button.textContent = "Buat Tagihan Deposit";
  }
}

async function checkDepositStatus() {
  if (!activeDepositId) return;

  try {
    const response = await fetch(
      "/.netlify/functions/wallet-deposit-status?depositId=" +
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
      throw new Error(result.error || "Gagal memeriksa deposit.");
    }

    if (result.status === "paid") {
      $("paymentStatus").textContent =
        "Pembayaran berhasil diverifikasi. Saldo wallet telah ditambahkan.";

      $("paymentStatus").style.color = "#16803c";

      await loadBalance();

      if (window.rakxzRefreshBalance) {
        await window.rakxzRefreshBalance();
      }

      stopPolling();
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

      $("amount").disabled = false;
      $("depositButton").disabled = false;
      $("depositButton").textContent = "Buat Tagihan Deposit";

      return;
    }

    $("paymentStatus").textContent =
      "Menunggu pembayaran. Status diperiksa otomatis.";

  } catch (error) {
    console.error("Cek deposit:", error);
  }
}

function startPolling() {
  stopPolling();
  checkDepositStatus();
  pollingTimer = setInterval(checkDepositStatus, 5000);
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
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

  } catch (error) {
    showMessage(error.message, true);
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    stopPolling();
    window.location.replace("/login.html");
  }
});

init();
