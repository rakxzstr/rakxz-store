
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { listSkeleton } from "/skeleton.js";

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

async function loadHistory() {
  const list = $("historyList");
  const button = $("refreshHistory");

  button.disabled = true;
  button.textContent = "Memuat...";

  list.className = "";
  list.innerHTML = listSkeleton(3);

  try {
    const session = await getSession();

    if (!session) return;

    const response = await fetch(
      "/api/order-history",
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + session.access_token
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
        result.error || "Gagal memuat riwayat order."
      );
    }

    const orders = Array.isArray(result.orders)
      ? result.orders
      : [];

    if (!orders.length) {
      list.className = "panel history-empty";
      list.innerHTML = `
        Belum ada pesanan.
        <br>
        Pesanan kamu akan muncul di sini setelah melakukan pembelian.
      `;
      return;
    }

    list.className = "";

    list.innerHTML = orders.map(order => {
      const status = getStatus(order.status);

      const isSyam =
        String(order.product).toUpperCase() === "SYAM";

      const isNokos =
        String(order.product).toUpperCase() === "NOKOS";

      if (order.is_whatsapp_service) {
        const isFollowers = order.service_type === "followers";
        const label = isFollowers ? "Pengikut Saluran" : "Reactions Saluran";
        const initialLabel = isFollowers ? "Jumlah awal pengikut" : "Jumlah awal reaction";
        const deliveredLabel = isFollowers ? "Jumlah berhasil" : "Jumlah reaction berhasil";
        return `
          <article class="history-card">
            <div class="history-top">
              <div class="history-product">SUNTIK SALURAN WHATSAPP</div>
              <span class="history-status ${order.status === "Berhasil" ? "success" : ""}">${escapeHTML(order.status || "Pending")}</span>
            </div>
            <div class="history-info">
              <strong>ID Order:</strong> ${escapeHTML(order.order_id)}<br>
              <strong>Layanan:</strong> ${label}<br>
              <strong>Link Saluran:</strong> <a href="${escapeHTML(order.channel_link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(order.channel_link)}</a><br>
              <strong>Jumlah pesanan:</strong> ${Number(order.quantity).toLocaleString("id-ID")}<br>
              <strong>Harga:</strong> ${rupiah(order.total_price)}<br>
              ${order.requested_emoji ? "<strong>Request Emoji:</strong> " + escapeHTML(order.requested_emoji) + "<br>" : ""}
              <strong>${initialLabel}:</strong> ${order.starting_count == null ? "Belum diisi admin" : Number(order.starting_count).toLocaleString("id-ID")}<br>
              <strong>${deliveredLabel}:</strong> ${order.delivered_count == null ? "Belum diisi admin" : Number(order.delivered_count).toLocaleString("id-ID")}<br>
              <strong>Tanggal:</strong> ${formatDate(order.created_at)}
            </div>
          </article>
        `;
      }

      const isPaid =
        String(order.payment_status || "").toLowerCase() === "paid";

      const isRejected =
        String(order.status || "").toLowerCase() === "ditolak";

      let credentials = "";

      if (isSyam) {
        const canShowPassword =
          isPaid && !isRejected;

        credentials = `
          <div class="credential-box">
            <strong>Informasi Akun SYAM</strong><br>
            Username:
            ${escapeHTML(order.username || "-")}
            <br>
            Password:
            ${
              canShowPassword && order.request_password
                ? escapeHTML(order.request_password)
                : canShowPassword
                  ? "Belum tersedia"
                  : "Tidak tersedia"
            }
          </div>
        `;
      }

      if (isNokos) {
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

      return `
        <article class="history-card">
          <div class="history-top">
            <div class="history-product">
              ${escapeHTML(order.product)}
            </div>

            <span class="history-status ${status.className}">
              ${escapeHTML(status.text)}
            </span>
          </div>

          <div class="history-info">
            <strong>ID Order:</strong>
            ${escapeHTML(order.order_id)}
            <br>

            <strong>Paket:</strong>
            ${escapeHTML(order.license)}
            <br>

            <strong>Harga:</strong>
            ${rupiah(order.price)}
            <br>

            <strong>Total Pembayaran:</strong>
            ${rupiah(order.payment_total || order.price)}
            <br>

            <strong>Status Pembayaran:</strong>
            ${escapeHTML(order.payment_status || "-")}
            <br>

            <strong>Tanggal:</strong>
            ${formatDate(order.created_at)}

            ${
              isRejected && order.rejection_reason
                ? `
                  <br>
                  <strong>Alasan Penolakan:</strong>
                  ${escapeHTML(order.rejection_reason)}
                `
                : ""
            }
          </div>

          ${credentials}
        </article>
      `;
    }).join("");

  } catch (error) {
    console.error("ORDER HISTORY:", error);

    list.className = "panel history-empty";
    list.innerHTML = escapeHTML(error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Muat Ulang";
  }
}

$("refreshHistory").addEventListener("click", loadHistory);

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadHistory();
