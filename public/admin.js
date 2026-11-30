
const $ = id => document.getElementById(id);

// SESI LOGIN ADMIN
let adminKey = sessionStorage.getItem("rakxz_admin_key") || "";
let storeIsOpen = true;
let storeStatusLoaded = false;

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-password": adminKey
  };
}

// ==================================================
// STATUS TOKO
// ==================================================

async function loadStoreStatus() {
  const button = $("toggleStoreButton");
  const statusText = $("storeStatusText");
  const message = $("storeStatusMessage");

  button.disabled = true;
  button.textContent = "Memuat...";

  try {
    const response = await fetch(
      "/.netlify/functions/store-status",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil status toko.");
    }

    // Mendukung kedua format respons API
    const currentStatus =
      typeof data.isOpen === "boolean"
        ? data.isOpen
        : data.is_open;

    if (typeof currentStatus !== "boolean") {
      throw new Error("Data status toko tidak valid.");
    }

    storeIsOpen = currentStatus;
    storeStatusLoaded = true;

    statusText.textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    message.textContent = "";
    button.disabled = false;

  } catch (error) {
    storeStatusLoaded = false;

    statusText.textContent = "Status toko gagal dimuat.";
    button.textContent = "Muat Ulang Status";
    message.textContent = error.message;

    // Tombol tetap bisa digunakan untuk mencoba lagi
    button.disabled = false;
  }
}

$("toggleStoreButton").addEventListener("click", async () => {
  const button = $("toggleStoreButton");
  const message = $("storeStatusMessage");

  // Jika status belum diketahui, muat ulang dahulu.
  if (!storeStatusLoaded) {
    await loadStoreStatus();
    return;
  }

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

    if (typeof data.isOpen !== "boolean") {
      throw new Error("Respons status toko tidak valid.");
    }

    storeIsOpen = data.isOpen;
    storeStatusLoaded = true;

    $("storeStatusText").textContent = storeIsOpen
      ? "Status toko: TOKO BUKA"
      : "Status toko: TOKO TUTUP";

    button.textContent = storeIsOpen
      ? "Tutup Toko"
      : "Buka Toko";

    message.textContent = data.message ||
      "Status toko berhasil diperbarui.";

  } catch (error) {
    message.textContent = error.message;
    await loadStoreStatus();

  } finally {
    button.disabled = false;
  }
});

// ==================================================
// LOGIN
// ==================================================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  adminKey = $("adminPassword").value.trim();

  if (!adminKey) {
    $("loginError").textContent = "Password admin wajib diisi.";
    return;
  }

  await loadOrders(true);
});

// ==================================================
// REFRESH
// ==================================================

$("refresh").onclick = () => loadOrders(false);

// ==================================================
// LOGOUT
// ==================================================

$("logout").onclick = () => {
  adminKey = "";
  storeStatusLoaded = false;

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

// ==================================================
// AMBIL PESANAN
// ==================================================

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

    if (fromLogin) {
      sessionStorage.setItem("rakxz_admin_key", adminKey);
    }

    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    $("nokosStock").textContent = data.nokosStock ?? 0;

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

// ==================================================
// TAMBAHKAN NOMOR NOKOS
// ==================================================

$("nokosStockForm").addEventListener("submit", async e => {
  e.preventDefault();

  const numbers = $("nokosNumbers").value.trim();
  const button = $("saveNokosStock");
  const message = $("nokosStockMessage");

  if (!numbers) {
    message.textContent = "Masukkan nomor NOKOS terlebih dahulu.";
    return;
  }

  button.disabled = true;
  button.textContent = "Menambahkan...";
  message.textContent = "";

  try {
    const response = await fetch(
      "/.netlify/functions/update-nokos-stock",
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ numbers })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal menambahkan nomor NOKOS.");
    }

    $("nokosNumbers").value = "";
    $("nokosStock").textContent = data.nokosStock ?? 0;

    message.textContent =
      data.message ||
      `${data.added || 0} nomor berhasil ditambahkan.`;

  } catch (error) {
    message.textContent = error.message;

  } finally {
    button.disabled = false;
    button.textContent = "Tambahkan Nomor";
  }
});

// ==================================================
// FUNGSI BANTUAN
// ==================================================

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("id-ID");
}

function paymentInfo(order) {
  const paymentStatus = order.payment_status || "Belum diketahui";
  const paymentUrl = order.payment_url || order.payment_checkout_url;

  return `
    <div class="payment-info">
      <p><b>Status pembayaran:</b> ${esc(paymentStatus)}</p>

      ${
        order.payment_provider
          ? `<p><b>Payment gateway:</b> ${esc(order.payment_provider)}</p>`
          : ""
      }

      ${
        order.payment_total
          ? `<p><b>Total pembayaran:</b> ${money(order.payment_total)}</p>`
          : ""
      }

      ${
        order.payment_expires_at
          ? `<p><b>Batas pembayaran:</b> ${esc(formatDate(order.payment_expires_at))}</p>`
          : ""
      }

      ${
        paymentUrl
          ? `<p><a href="${esc(paymentUrl)}" target="_blank" rel="noopener noreferrer">Buka halaman pembayaran</a></p>`
          : ""
      }
    </div>
  `;
}

// ==================================================
// PENCARIAN RIWAYAT BUYER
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
      throw new Error(data.error || "Gagal mencari riwayat order.");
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

// TAMPILKAN RIWAYAT BUYER
function renderBuyerHistory(orders) {
  const root = $("buyerHistoryResults");
  root.replaceChildren();

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";

    const isNokos = order.product === "NOKOS";

    card.innerHTML = `
      <h3>${esc(order.order_id)}</h3>

      <p>
        <b>Produk:</b>
        ${esc(order.product)} — ${esc(order.license)}
      </p>

      <p><b>Total:</b> ${money(order.price)}</p>

      <p>
        <b>Status pesanan:</b>
        <span class="status">${esc(order.status)}</span>
      </p>

      ${paymentInfo(order)}

      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>

      <hr>

      ${
        isNokos
          ? `
            <h3>Informasi NOKOS</h3>
            <p><b>Nomor:</b> ${esc(order.nokos_number || "Belum tersedia")}</p>
            <p><b>Kode:</b> ${esc(order.nokos_code || "Belum tersedia")}</p>
          `
          : `
            <h3>Informasi Akun SYAM</h3>
            <p><b>Username:</b> ${esc(order.username || "Belum tersedia")}</p>
            <p><b>Password:</b> ${esc(order.request_password || "Belum tersedia")}</p>
          `
      }

      ${
        order.rejection_reason
          ? `<p><b>Alasan penolakan:</b> ${esc(order.rejection_reason)}</p>`
          : ""
      }
    `;

    root.appendChild(card);
  });
}

// ==================================================
// DAFTAR PESANAN ADMIN
// ==================================================

function render(orders) {
  $("count").textContent = `${orders.length} pesanan`;

  const root = $("orders");
  root.replaceChildren();

  if (!orders.length) {
    root.innerHTML = '<p class="muted">Belum ada pesanan.</p>';
    return;
  }

  const allowedStatuses = [
    "Menunggu",
    "Diproses",
    "Akun Sedang Dibuat",
    "Akun Berhasil Dibuat",
    "Berhasil",
    "Ditolak"
  ];

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";

    const isNokos = order.product === "NOKOS";

    card.innerHTML = `
      <h3>
        ${esc(order.order_id)}
        <span class="status">· ${esc(order.status)}</span>
      </h3>

      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>
      <p><b>Total:</b> ${money(order.price)}</p>

      ${paymentInfo(order)}

      ${
        isNokos
          ? `
            <hr>
            <h3>Informasi NOKOS</h3>

            <p>
              <b>Nomor otomatis:</b>
              ${esc(order.nokos_number || "Belum dialokasikan")}
            </p>

            <label>
              Kode Kupon
              <input
                class="nokos-code"
                type="text"
                maxlength="200"
                value="${esc(order.nokos_code || "")}"
                placeholder="Masukkan kode kupon"
              >
            </label>
          `
          : `
            <hr>
            <h3>Informasi Akun SYAM</h3>
            <p><b>Username:</b> ${esc(order.username)}</p>
            <p><b>Password request:</b> ${esc(order.request_password)}</p>
          `
      }

      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>

      <label>
        Status pesanan
        <select class="order-status">
          ${allowedStatuses.map(status => `
            <option value="${esc(status)}">${esc(status)}</option>
          `).join("")}
        </select>
      </label>

      <div class="rejection-box hidden">
        <label>
          Alasan penolakan
          <textarea
            class="rejection-reason"
            maxlength="500"
            placeholder="Masukkan alasan penolakan."
          ></textarea>
        </label>
        <small>Maksimal 500 karakter.</small>
      </div>

      <button class="secondary small save-order" type="button">
        Simpan perubahan
      </button>
    `;

    const select = card.querySelector(".order-status");
    const rejectionBox = card.querySelector(".rejection-box");
    const reasonInput = card.querySelector(".rejection-reason");
    const button = card.querySelector(".save-order");
    const codeInput = card.querySelector(".nokos-code");

    select.value = allowedStatuses.includes(order.status)
      ? order.status
      : "Menunggu";

    reasonInput.value = order.rejection_reason || "";

    function toggleReason() {
      rejectionBox.classList.toggle(
        "hidden",
        select.value !== "Ditolak"
      );
    }

    select.addEventListener("change", toggleReason);
    toggleReason();

    // SIMPAN PERUBAHAN PESANAN
    button.onclick = async () => {
      const status = select.value;
      const rejectionReason = reasonInput.value.trim();

      if (status === "Ditolak" && !rejectionReason) {
        alert("Alasan penolakan wajib diisi.");
        reasonInput.focus();
        return;
      }

      const payload = {
        id: order.id,
        status,
        rejectionReason
      };

      if (isNokos && codeInput) {
        payload.nokosCode = codeInput.value.trim();
      }

      button.disabled = true;
      button.textContent = "Menyimpan...";

      try {
        const response = await fetch(
          "/.netlify/functions/update-order",
          {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(payload)
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal menyimpan perubahan.");
        }

        alert("Perubahan pesanan berhasil disimpan.");

        await loadOrders(false);

      } catch (error) {
        alert(error.message);

      } finally {
        button.disabled = false;
        button.textContent = "Simpan perubahan";
      }
    };

    root.appendChild(card);
  });
}

// ==================================================
// PULIHKAN LOGIN SETELAH REFRESH
// ==================================================

if (adminKey) {
  loadOrders(true);
}
