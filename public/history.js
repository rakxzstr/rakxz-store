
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

  list.innerHTML = `
    <div class="history-empty">
      Memuat riwayat order...
    </div>
  `;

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

    const orders = Array.isArray(result.orders)
      ? result.orders
      : [];

    if (!orders.length) {
      list.innerHTML = `
        <div class="panel history-empty">
          Belum ada pesanan.
          <br>
          Pesanan kamu akan muncul di sini setelah melakukan pembelian.
        </div>
      `;
      return;
    }

    list.innerHTML = orders.map(order => {
      const status = getStatus(order.status);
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
              order.status === "Ditolak" && order.rejection_reason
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

    list.innerHTML = `
      <div class="panel history-empty">
        ${escapeHTML(error.message)}
      </div>
    `;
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
