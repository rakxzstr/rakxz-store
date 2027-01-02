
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

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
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

function getStatus(status) {
  const value = String(status || "").toLowerCase();

  if (
    ["berhasil", "akun berhasil dibuat"].includes(value)
  ) {
    return {
      text: status,
      className: "success"
    };
  }

  if (value === "ditolak") {
    return {
      text: status,
      className: "failed"
    };
  }

  return {
    text: status || "Menunggu",
    className: ""
  };
}

async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data?.session) {
    window.location.replace("/login.html");
    return null;
  }

  return data.session;
}

// Pesanan NOKOS yang statusnya masih bisa berubah.
const isLive = order => order.kind === "otp" &&
  (["ordering", "pending"].includes(order.state) ||
    (order.state === "success" && Date.now() < Date.parse(order.expires_at)));

const OTP_CLASS = { success: "success", canceled: "failed" };

let timer;
let loading = false;
let shown = "";

function scheduleRefresh(orders) {
  clearTimeout(timer);
  const delay = orders.some(isLive) ? 5000 : 30000;
  timer = setTimeout(() => loadHistory(true), delay);
}

async function loadHistory(silent = false) {
  if (loading) return;
  // Tab yang tidak terlihat tidak perlu memperbarui.
  if (silent && document.hidden) return;
  loading = true;
  clearTimeout(timer);
  const list = $("historyList");
  const button = $("refreshHistory");

  if (!silent) {
    button.disabled = true;
    button.textContent = "Memuat...";
    shown = "";
    list.innerHTML = `
      <div class="history-empty">
        Memuat riwayat order...
      </div>
    `;
  }

  let orders = [];
  try {
    const session = await getSession();

    if (!session) return;

    // Minta server menanyakan status NOKOS terbaru ke penyedia nomor.
    if (silent && shown.includes('data-live="1"')) {
      await fetchWithSessionRefresh("/api/otp?action=sync", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store"
      }).catch(() => {});
    }

    const response = await fetchWithSessionRefresh(
      "/api/order-history",
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + session.access_token
        },
        cache: "no-store"
      }
    );

    const rawResponse = await response.text();
    let result;
    try {
      result = JSON.parse(rawResponse);
    } catch {
      console.error("ORDER HISTORY API bukan JSON:", response.status, rawResponse.slice(0, 200));
      throw new Error("Server riwayat mengirim respons tidak valid (" + response.status + ").");
    }

    if (response.status === 401) {
      await supabase.auth.signOut();
      window.location.replace("/login.html");
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Gagal memuat riwayat order."
      );
    }

    orders = Array.isArray(result.orders)
      ? result.orders
      : [];

    if (!orders.length) {
      shown = "";
      list.innerHTML = `
        <div class="panel history-empty">
          Belum ada pesanan.
          <br>
          Pesanan kamu akan muncul di sini setelah melakukan pembelian.
        </div>
      `;
      return;
    }

    const html = orders.map(order => {
      const isOtp = order.kind === "otp";
      const status = isOtp
        ? { text: order.status, className: OTP_CLASS[order.state] || "" }
        : getStatus(order.status);
      const isSyam =
        String(order.product).toUpperCase() === "SYAM";

      const isNokos =
        String(order.product).toUpperCase() === "NOKOS";

      const isVorcelight =
        String(order.product).toUpperCase() === "VORCELIGHT";

      const isPaid =
        String(order.payment_status || "").toLowerCase() === "paid";

      let credentials = "";

      if (isSyam) {
        const completed = [
          "Berhasil",
          "Akun Berhasil Dibuat"
        ].includes(order.status);

        credentials = `
          <div class="credential-box">
            <strong>Informasi Akun SYAM</strong><br>
            Username:
            ${escapeHTML(order.username || "-")}
            <br>
            ${
              completed && order.request_password
                ? `
                  Password:
                  ${escapeHTML(order.request_password)}
                `
                : `
                  Password:
                  Akun belum selesai dibuat. Password akan tersedia setelah proses selesai.
                `
            }
          </div>
        `;
      }

      if (isVorcelight) {
        credentials = `
          <div class="credential-box">
            <strong>Request Akun VORCELIGHT</strong><br>
            Username: ${escapeHTML(order.username || "-")}
            <br>
            Password: ${escapeHTML(order.request_password || "Belum tersedia")}
          </div>
        `;
      }

      if (isOtp) {
        credentials = `
          <div class="credential-box">
            <strong>Informasi NOKOS</strong><br>
            Nomor: ${escapeHTML(order.nokos_number || "Belum tersedia")}
            <br>
            Kode OTP: ${escapeHTML(order.nokos_code || "Belum tersedia")}
            ${order.sms_text ? `<br>Isi SMS: ${escapeHTML(order.sms_text)}` : ""}
          </div>
        `;
      } else if (isNokos) {
        credentials = `
          <div class="credential-box">
            <strong>Informasi NOKOS</strong><br>
            Nomor:
            ${escapeHTML(order.nokos_number || (isPaid ? "Menunggu stok" : "Belum tersedia"))}
            <br>
            Kode:
            ${escapeHTML(order.nokos_code || "Belum tersedia")}
          </div>
        `;
      }

      const sub = isOtp
        ? [order.nokos_number, order.nokos_code && "OTP " + order.nokos_code].filter(Boolean).join(" · ") || order.license
        : order.license;

      return `
        <details class="history-card" data-id="${escapeHTML(order.order_id)}"${isLive(order) ? ' data-live="1"' : ""}>
          <summary class="row-sum">
            <span class="row-main">
              <b>${escapeHTML(order.product)}</b>
              <span class="row-sub">${escapeHTML(sub || "-")}</span>
              <span class="row-date">${formatDate(order.created_at)}</span>
            </span>
            <span class="row-end">
              <b>${rupiah(order.payment_total || order.price)}</b>
              <span class="history-status ${status.className}">${escapeHTML(status.text)}</span>
            </span>
          </summary>

          <div class="history-info">
            <strong>ID Order:</strong> ${escapeHTML(order.order_id)}<br>
            <strong>Paket:</strong> ${escapeHTML(order.license)}<br>
            <strong>Harga:</strong> ${rupiah(order.price)}<br>
            <strong>Status Pembayaran:</strong> ${escapeHTML(order.payment_status || "-")}
            ${order.status === "Ditolak" && order.rejection_reason
              ? `<br><strong>Alasan Penolakan:</strong> ${escapeHTML(order.rejection_reason)}` : ""}
          </div>

          ${credentials}
        </details>
      `;
    }).join("");

    // Gambar ulang hanya kalau ada yang berubah, supaya halaman tidak berkedip.
    if (html !== shown) {
      shown = html;
      // Baris yang sedang dibuka tetap terbuka setelah diperbarui.
      const open = new Set([...list.querySelectorAll("details[open]")].map(row => row.dataset.id));
      list.innerHTML = html;
      list.querySelectorAll("details").forEach(row => { row.open = open.has(row.dataset.id); });
    }

  } catch (error) {
    console.error("ORDER HISTORY:", error);

    // Gangguan sesaat saat memperbarui otomatis tidak menghapus daftar yang sudah tampil.
    if (silent && shown) return;
    shown = "";
    list.innerHTML = `
      <div class="panel history-empty">
        ${escapeHTML(error.message)}
      </div>
    `;
  } finally {
    button.disabled = false;
    button.textContent = "Muat Ulang";
    loading = false;
    if (orders.length || !shown.includes('data-live="1"')) scheduleRefresh(orders);
    else timer = setTimeout(() => loadHistory(true), 5000);
  }
}

$("refreshHistory").addEventListener("click", () => loadHistory());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadHistory(Boolean(shown));
});

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadHistory();
