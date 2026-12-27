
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

async function fetchWithSessionRefresh(url, options = {}) {
  let response = await fetch(url, options);
  if (response.status !== 401) return response;

  // Perbarui access token sekali sebelum menganggap sesi buyer berakhir.
  const { data, error } = await supabase.auth.refreshSession();
  if (error || !data?.session?.access_token) return response;

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", "Bearer " + data.session.access_token);
  return fetch(url, { ...options, headers });
}

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function statusInfo(status) {
  const value = String(status || "").toLowerCase();

  if (value === "paid") {
    return {
      text: "Berhasil",
      className: "paid"
    };
  }

  if (value === "pending") {
    return {
      text: "Menunggu Pembayaran",
      className: "pending"
    };
  }

  if (value === "cancelled") {
    return {
      text: "Dibatalkan",
      className: "expired"
    };
  }

  if (value === "expired") {
    return {
      text: "Kedaluwarsa",
      className: "failed"
    };
  }

  if (value === "failed") {
    return {
      text: "Gagal",
      className: "failed"
    };
  }

  return {
    text: status || "Tidak diketahui",
    className: "failed"
  };
}

async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data?.session) {
    window.location.replace("/login.html");
    return null;
  }

  return data.session.access_token;
}

async function loadHistory() {
  const list = $("historyList");
  const button = $("refreshButton");

  list.innerHTML =
    '<div class="history-empty">Memuat riwayat deposit...</div>';

  button.disabled = true;
  button.textContent = "Memuat...";

  try {
    const accessToken = await getAccessToken();

    if (!accessToken) return;

    const response = await fetchWithSessionRefresh(
      "/api/wallet-deposit-history",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        cache: "no-store"
      }
    );

    const result = await response.json();

    if (response.status === 401) {
      await supabase.auth.signOut();
      window.location.replace("/login.html");
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Gagal memuat riwayat deposit."
      );
    }

    const deposits = Array.isArray(result.deposits)
      ? result.deposits
      : [];

    if (deposits.length === 0) {
      list.innerHTML = `
        <div class="history-empty">
          Belum ada riwayat deposit.
        </div>
      `;
      return;
    }

    list.innerHTML = deposits.map(deposit => {
      const status = statusInfo(deposit.status);

      return `
        <article class="deposit-item">
          <div class="deposit-top">
            <div class="deposit-amount">
              ${rupiah(deposit.amount)}
            </div>

            <span class="deposit-status ${status.className}">
              ${escapeHTML(status.text)}
            </span>
          </div>

          <div class="deposit-details">
            <strong>ID Deposit:</strong>
            ${escapeHTML(deposit.deposit_id || "-")}
            <br>

            <strong>Total Pembayaran:</strong>
            ${rupiah(deposit.payment_total)}
            <br>

            <strong>Metode Pembayaran:</strong>
            Dipayuk
            <br>

            <strong>Tanggal Deposit:</strong>
            ${formatDate(deposit.created_at)}

            ${
              deposit.paid_at
                ? `
                  <br>
                  <strong>Waktu Pembayaran:</strong>
                  ${formatDate(deposit.paid_at)}
                `
                : ""
            }
          </div>
        </article>
      `;
    }).join("");

  } catch (error) {
    console.error("Riwayat deposit:", error);

    list.innerHTML = `
      <div class="history-empty">
        ${escapeHTML(error.message)}
      </div>
    `;
  } finally {
    button.disabled = false;
    button.textContent = "Muat Ulang";
  }
}

$("refreshButton").addEventListener("click", loadHistory);

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadHistory();
