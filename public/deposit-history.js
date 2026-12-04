
const $ = id => document.getElementById(id);

const supabase = window.supabase.createClient(
  window.RAKXZ_SUPABASE_URL,
  window.RAKXZ_SUPABASE_KEY
);

function rupiah(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function formatDate(value) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function statusInfo(status) {
  const value = String(status || "").toLowerCase();

  if (value === "paid") {
    return { text: "Berhasil", className: "paid" };
  }

  if (value === "pending") {
    return { text: "Menunggu Pembayaran", className: "pending" };
  }

  return { text: status || "Tidak diketahui", className: "failed" };
}

async function loadHistory() {
  const list = $("historyList");
  const button = $("refreshButton");

  list.innerHTML = '<div class="loading">Memuat riwayat deposit...</div>';
  button.disabled = true;
  button.textContent = "Memuat...";

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      location.href = "/login.html";
      return;
    }

    const response = await fetch(
      "/.netlify/functions/wallet-deposit-history",
      {
        headers: {
          Authorization: `Bearer ${data.session.access_token}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Gagal memuat riwayat.");
    }

    const deposits = result.deposits || [];

    if (deposits.length === 0) {
      list.innerHTML = `
        <div class="empty">
          Belum ada riwayat deposit.
        </div>
      `;
      return;
    }

    list.innerHTML = deposits.map(deposit => {
      const status = statusInfo(deposit.status);

      return `
        <div class="item">
          <div class="top">
            <div class="amount">${rupiah(deposit.amount)}</div>
            <span class="status ${status.className}">
              ${status.text}
            </span>
          </div>

          <div class="detail">
            ID: ${deposit.deposit_id}<br>
            Total pembayaran: ${rupiah(deposit.payment_total)}<br>
            Tanggal: ${formatDate(deposit.created_at)}
            ${deposit.paid_at
              ? `<br>Dibayar: ${formatDate(deposit.paid_at)}`
              : ""}
          </div>
        </div>
      `;
    }).join("");

  } catch (error) {
    console.error(error);
    list.innerHTML = `
      <div class="empty">${error.message}</div>
    `;
  } finally {
    button.disabled = false;
    button.textContent = "Muat Ulang";
  }
}

loadHistory();
