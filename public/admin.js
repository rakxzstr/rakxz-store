
const $ = id => document.getElementById(id);

// AMBIL SESI LOGIN YANG TERSIMPAN
let adminKey = sessionStorage.getItem("rakxz_admin_key") || "";
let storeIsOpen = true;

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-password": adminKey
  };
}

// ==================================================
// PENGATURAN STATUS TOKO
// ==================================================

async function loadStoreStatus() {
  const button = $("toggleStoreButton");
  const statusText = $("storeStatusText");
  const message = $("storeStatusMessage");

  try {
    const response = await fetch(
      "/.netlify/functions/store-status",
      {
        method: "GET",
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil status toko.");
    }

    storeIsOpen = data.isOpen;

    statusText.textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    button.disabled = false;
    message.textContent = "";

  } catch (error) {
    statusText.textContent = "Status toko gagal dimuat.";
    button.textContent = "Coba Muat Ulang";
    button.disabled = false;
    message.textContent = error.message;
  }
}

// TOMBOL BUKA / TUTUP TOKO
$("toggleStoreButton").addEventListener("click", async () => {
  const button = $("toggleStoreButton");
  const message = $("storeStatusMessage");

  button.disabled = true;
  button.textContent = "Menyimpan...";
  message.textContent = "";

  try {
    const response = await fetch(
      "/.netlify/functions/update-store-status",
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          isOpen: !storeIsOpen
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengubah status toko.");
    }

    storeIsOpen = data.isOpen;

    $("storeStatusText").textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    message.textContent = "Status toko berhasil diperbarui.";

  } catch (error) {
    message.textContent = error.message;
    await loadStoreStatus();

  } finally {
    button.disabled = false;
  }
});

// LOGIN ADMIN
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  adminKey = $("adminPassword").value.trim();

  if (!adminKey) {
    $("loginError").textContent = "Password admin wajib diisi.";
    return;
  }

  await loadOrders(true);
});

// REFRESH
$("refresh").onclick = () => loadOrders(false);

// LOGOUT
$("logout").onclick = () => {
  adminKey = "";
  sessionStorage.removeItem("rakxz_admin_key");

  $("dashboard").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");

  $("adminPassword").value = "";
  $("loginError").textContent = "";
  $("orders").replaceChildren();
  $("count").textContent = "0 pesanan";
  $("nokosStockMessage").textContent = "";

  $("buyerHistorySearch").value = "";
  $("buyerHistoryMessage").textContent = "";
  $("buyerHistoryResults").replaceChildren();
};

// AMBIL DATA PESANAN
async function loadOrders(fromLogin) {
  $("loginError").textContent = "";

  try {
    const response = await fetch(
      "/.netlify/functions/list-orders",
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil pesanan.");
    }

    // SIMPAN SESI SETELAH LOGIN BERHASIL
    if (fromLogin) {
      sessionStorage.setItem("rakxz_admin_key", adminKey);
    }

    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    $("nokosStock").textContent = data.nokosStock ?? 0;

    // AMBIL STATUS TOKO
    await loadStoreStatus();

    render(data.orders || []);

    return true;

  } catch (error) {
    if (fromLogin) {
      adminKey = "";
      sessionStorage.removeItem("rakxz_admin_key");
      $("loginError").textContent = error.message;

      $("dashboard").classList.add("hidden");
      $("loginPanel").classList.remove("hidden");
    } else {
      alert(error.message);
    }

    return false;
  }
}

// TAMBAHKAN KODE KUPON NOKOS
$("nokosStockForm").addEventListener("submit", async e => {
  e.preventDefault();
  const codes = $("nokosCodes").value;
  const button = $("saveNokosStock");
  const message = $("nokosStockMessage");
  if (!codes.trim()) { message.textContent = "Masukkan kode kupon terlebih dahulu."; return; }
  button.disabled = true;
  button.textContent = "Menambahkan...";
  message.textContent = "";
  try {
    const response = await fetch("/.netlify/functions/update-nokos-stock", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ codes })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Gagal menambahkan kode kupon.");
    $("nokosStock").textContent = data.nokosStock;
    $("nokosCodes").value = "";
    message.textContent = `${data.added} kode baru ditambahkan. ${data.delivered ? data.delivered + " pesanan tertunda juga dikirim kuponnya." : ""}`;
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Tambahkan Kode Kupon";
  }
});

// AMANKAN TEKS HTML
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// FORMAT RUPIAH
function money(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

// FORMAT WAKTU
function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("id-ID");
}

// ==================================================
// PENCARIAN RIWAYAT ORDER BUYER
// ==================================================

$("buyerHistoryForm").addEventListener("submit", async e => {
  e.preventDefault();

  const search = $("buyerHistorySearch").value.trim();
  const button = $("buyerHistoryButton");
  const message = $("buyerHistoryMessage");
  const results = $("buyerHistoryResults");

  if (!search) {
    message.textContent = "Masukkan Order ID atau username.";
    return;
  }

  button.disabled = true;
  button.textContent = "Mencari...";
  message.textContent = "";
  results.replaceChildren();

  try {
    const response = await fetch(
      "/.netlify/functions/search-buyer-orders?q=" +
      encodeURIComponent(search),
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal mencari riwayat order."
      );
    }

    const orders = data.orders || [];

    if (!orders.length) {
      message.textContent = "Riwayat order tidak ditemukan.";
      return;
    }

    message.textContent =
      `Ditemukan ${orders.length} riwayat pesanan.`;

    renderBuyerHistory(orders);

  } catch (error) {
    message.textContent = error.message;

  } finally {
    button.disabled = false;
    button.textContent = "Cari Riwayat Order";
  }
});

// TAMPILKAN HASIL PENCARIAN BUYER
function renderBuyerHistory(orders) {
  const root = $("buyerHistoryResults");
  root.replaceChildren();

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";

    const isNokos = order.product === "NOKOS";

    card.innerHTML = `
      <h3>
        ${esc(order.order_id)}
      </h3>

      <p>
        <b>Produk:</b>
        ${esc(order.product)} — ${esc(order.license)}
      </p>

      <p>
        <b>Total:</b>
        ${money(order.price)}
      </p>

      <p><b>Pembayaran:</b> ${esc(order.payment_status || "unpaid")}</p>
      <p><b>Status:</b> <span class="status">${esc(order.status)}</span></p>

      <p>
        <b>Waktu:</b>
        ${esc(formatDate(order.created_at))}
      </p>

      <hr>

      ${
        isNokos
          ? `
            <h3>Informasi NOKOS</h3>

            <p>
              <b>Kode kupon:</b>
              ${esc(order.nokos_code || "Belum tersedia")}
            </p>
          `
          : `
            <h3>Informasi Akun SYAM</h3>

            <p>
              <b>Username:</b>
              ${esc(order.username || "Belum tersedia")}
            </p>

            <p>
              <b>Password:</b>
              ${esc(order.request_password || "Belum tersedia")}
            </p>
          `
      }

      ${
        order.rejection_reason
          ? `
            <p>
              <b>Alasan penolakan:</b>
              ${esc(order.rejection_reason)}
            </p>
          `
          : ""
      }

    `;

    root.appendChild(card);
  });
}

// ==================================================
// TAMPILKAN DAFTAR PESANAN ADMIN
// ==================================================

function render(orders) {
  $("count").textContent = `${orders.length} pesanan`;
  const root = $("orders");
  root.replaceChildren();
  if (!orders.length) { root.innerHTML = '<p class="muted">Belum ada pesanan.</p>'; return; }

  const allowedStatuses = ["Menunggu Pembayaran", "Diproses", "Akun Sedang Dibuat", "Akun Berhasil Dibuat", "Berhasil", "Menunggu Stok", "Ditolak"];
  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";
    const isNokos = order.product === "NOKOS";
    card.innerHTML = `
      <h3>${esc(order.order_id)} <span class="status">· ${esc(order.status)}</span></h3>
      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>
      <p><b>Total:</b> ${money(order.price)}</p>
      <p><b>Status pembayaran:</b> ${esc(order.payment_status || "unpaid")}</p>
      ${order.payment_url ? `<p><a href="${esc(order.payment_url)}" target="_blank" rel="noopener noreferrer">Buka tagihan Dipayuk</a></p>` : ""}
      ${isNokos ? `<hr><h3>Kode kupon NOKOS</h3><p><b>Kode:</b> ${esc(order.nokos_code || "Belum diberikan")}</p>` : `<p><b>Username:</b> ${esc(order.username || "-")}</p><p><b>Password request:</b> ${esc(order.request_password || "-")}</p>`}
      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>
      ${order.rejection_reason ? `<p><b>Alasan penolakan:</b> ${esc(order.rejection_reason)}</p>` : ""}
      <label>Status pesanan
        <select class="order-status">${allowedStatuses.map(st => `<option value="${esc(st)}">${esc(st)}</option>`).join("")}</select>
      </label>
      <div class="rejection-box hidden">
        <label>Alasan penolakan<textarea class="rejection-reason" maxlength="500" placeholder="Masukkan alasan penolakan"></textarea></label>
      </div>
      <button class="secondary small save-order" type="button">Simpan perubahan</button>
    `;
    const select = card.querySelector(".order-status");
    const reasonBox = card.querySelector(".rejection-box");
    const reasonInput = card.querySelector(".rejection-reason");
    const button = card.querySelector(".save-order");
    select.value = allowedStatuses.includes(order.status) ? order.status : "Menunggu Pembayaran";
    reasonInput.value = order.rejection_reason || "";
    const toggleReason = () => reasonBox.classList.toggle("hidden", select.value !== "Ditolak");
    select.addEventListener("change", toggleReason); toggleReason();
    button.onclick = async () => {
      const status = select.value;
      const rejectionReason = reasonInput.value.trim();
      if (status === "Ditolak" && !rejectionReason) { alert("Alasan penolakan wajib diisi."); reasonInput.focus(); return; }
      button.disabled = true; button.textContent = "Menyimpan...";
      try {
        const response = await fetch("/.netlify/functions/update-order", {
          method: "POST", headers: authHeaders(),
          body: JSON.stringify({ id: order.id, status, rejectionReason })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Gagal menyimpan perubahan.");
        alert("Perubahan pesanan berhasil disimpan.");
        await loadOrders(false);
      } catch (error) { alert(error.message); }
      finally { button.disabled = false; button.textContent = "Simpan perubahan"; }
    };
    root.appendChild(card);
  });
}

// PULIHKAN LOGIN SETELAH REFRESH
if (adminKey) {
  loadOrders(true);
}
