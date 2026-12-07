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

const historyList = $("historyList");
const refreshButton = $("refreshButton");

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function statusInfo(status) {
  const value = String(status || "").toLowerCase();

  if (value === "paid" || value === "success" || value === "berhasil") {
    return { label: "Berhasil", className: "paid" };
  }

  if (value === "pending" || value === "menunggu") {
    return { label: "Menunggu Pembayaran", className: "pending" };
  }

  if (value === "expired" || value === "failed" || value === "cancelled" || value === "ditolak") {
    const labels = {
      expired: "Kedaluwarsa",
      failed: "Gagal",
      cancelled: "Dibatalkan",
      ditolak: "Ditolak"
    };
    return { label: labels[value] || "Gagal", className: "failed" };
  }

  return { label: status || "Tidak diketahui", className: "" };
}

function showState(message, isError = false) {
  historyList.className = "history-empty";
  historyList.textContent = message;
  historyList.style.color = isError ? "#B91C1C" : "";
}

function renderDeposits(deposits) {
  if (!Array.isArray(deposits) || deposits.length === 0) {
    showState("Belum ada riwayat deposit.");
    return;
  }

  historyList.className = "";
  historyList.style.color = "";

  const fragment = document.createDocumentFragment();

  deposits.forEach(deposit => {
    const item = document.createElement("article");
    item.className = "deposit-item";

    const top = document.createElement("div");
    top.className = "deposit-top";

    const amount = document.createElement("div");
    amount.className = "deposit-amount";
    amount.textContent = rupiah(deposit.amount);

    const status = statusInfo(deposit.status);
    const badge = document.createElement("span");
    badge.className = "deposit-status " + status.className;
    badge.textContent = status.label;

    top.append(amount, badge);

    const details = document.createElement("div");
    details.className = "deposit-details";

    const idLine = document.createElement("div");
    const idLabel = document.createElement("strong");
    idLabel.textContent = "ID Deposit: ";
    idLine.append(idLabel, document.createTextNode(deposit.deposit_id || "-"));

    const totalLine = document.createElement("div");
    const totalLabel = document.createElement("strong");
    totalLabel.textContent = "Total pembayaran: ";
    totalLine.append(totalLabel, document.createTextNode(rupiah(deposit.payment_total || deposit.amount)));

    const createdLine = document.createElement("div");
    const createdLabel = document.createElement("strong");
    createdLabel.textContent = "Dibuat: ";
    createdLine.append(createdLabel, document.createTextNode(formatDate(deposit.created_at)));

    details.append(idLine, totalLine, createdLine);

    if (deposit.paid_at) {
      const paidLine = document.createElement("div");
      const paidLabel = document.createElement("strong");
      paidLabel.textContent = "Dibayar: ";
      paidLine.append(paidLabel, document.createTextNode(formatDate(deposit.paid_at)));
      details.append(paidLine);
    }

    item.append(top, details);
    fragment.append(item);
  });

  historyList.replaceChildren(fragment);
}

async function loadHistory() {
  if (refreshButton.disabled) return;

  refreshButton.disabled = true;
  refreshButton.textContent = "Memuat...";
  showState("Memuat riwayat deposit...");

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    const token = data?.session?.access_token;

    if (!token) {
      window.location.replace("/login");
      return;
    }

    const response = await fetch("/api/wallet-deposit-history", {
      method: "GET",
      headers: {
        Authorization: "Bearer " + token
      },
      cache: "no-store"
    });

    const result = await response.json().catch(() => ({}));

    if (response.status === 401) {
      await supabase.auth.signOut();
      window.location.replace("/login");
      return;
    }

    if (!response.ok || result.ok !== true) {
      throw new Error(result.error || "Gagal memuat riwayat deposit.");
    }

    renderDeposits(result.deposits || []);
  } catch (error) {
    console.error("DEPOSIT HISTORY ERROR:", error);
    showState(error.message || "Terjadi kesalahan saat memuat riwayat deposit.", true);
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "Muat Ulang";
  }
}

refreshButton?.addEventListener("click", loadHistory);

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login");
  }
});

loadHistory();
