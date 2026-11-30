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

  if ($("nokosNumbers")) {
    $("nokosNumbers").value = "";
  }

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

    if (fromLogin) {
      sessionStorage.setItem("rakxz_admin_key", adminKey);
    }

    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    if ($("nokosStock")) {
      $("nokosStock").value = data.nokosStock ?? data.stock ?? 0;
    }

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
// TAMBAH NOMOR NOKOS
// ==================================================

if ($("nokosStockForm")) {
  $("nokosStockForm").addEventListener("submit", async e => {
    e.preventDefault();

    const input = $("nokosNumbers");
    const button = $("saveNokosStock");
    const message = $("nokosStockMessage");

    if (!input) {
      message.textContent =
        "Kolom nokosNumbers tidak ditemukan di admin.html.";
      return;
    }

    const numbersText = input.value.trim();

    if (!numbersText) {
      message.textContent = "Masukkan nomor NOKOS terlebih dahulu.";
      input.focus();
      return;
    }

    // Terima satu nomor per baris, atau dipisahkan koma/titik koma.
    const numbers = numbersText
      .split(/[\r\n,;]+/)
      .map(number => number.trim())
      .filter(Boolean);

    const uniqueNumbers = [...new Set(numbers)];

    if (uniqueNumbers.length !== numbers.length) {
      message.textContent =
        "Ada nomor duplikat. Hapus nomor yang sama terlebih dahulu.";
      return;
    }

    if (uniqueNumbers.length > 1000) {
      message.textContent =
        "Maksimal 1000 nomor dalam satu kali penambahan.";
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
          body: JSON.stringify({
            numbers: uniqueNumbers.join("\n")
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Gagal menambahkan nomor NOKOS."
        );
      }

      const currentStock = data.nokosStock ?? data.stock;

      if ($("nokosStock")) {
        $("nokosStock").value = currentStock ?? 0;
      }

      input.value = "";

      const addedCount = Number.isFinite(Number(data.added))
        ? Number(data.added)
        : uniqueNumbers.length;

      message.textContent = currentStock !== undefined
        ? `Berhasil menambahkan ${addedCount} nomor NOKOS. Stok tersedia sekarang: ${currentStock} nomor.`
        : `Berhasil menambahkan ${addedCount} nomor NOKOS.`;

    } catch (error) {
      message.textContent = error.message;

    } finally {
      button.disabled = false;
      button.textContent = "Simpan Stok";
    }
  });
}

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
      <h3>${esc(order.order_id)}</h3>

      <p>
        <b>Produk:</b>
        ${esc(order.product)} — ${esc(order.license)}
      </p>

      <p><b>Total:</b> ${money(order.price)}</p>

      <p>
        <b>Status:</b>
        <span class="status">${esc(order.status)}</span>
      </p>

      <p>
        <b>Waktu:</b>
        ${esc(formatDate(order.created_at))}
      </p>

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
          ? `
            <p>
              <b>Alasan penolakan:</b>
              ${esc(order.rejection_reason)}
            </p>
          `
          : ""
      }

      <hr>

      <h3>Bukti Transfer</h3>

      ${
        order.proof_url
          ? `
            <a
              href="${esc(order.proof_url)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Lihat Bukti Transfer
            </a>

            <img
              src="${esc(order.proof_url)}"
              alt="Bukti transfer"
              loading="lazy"
            >
          `
          : `
            <p class="muted">
              Bukti transfer tidak tersedia.
            </p>
          `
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

      ${
        isNokos
          ? `
            <hr>

            <h3>Informasi NOKOS</h3>

            <label>
              Nomor
              <input
                class="nokos-number"
                type="text"
                maxlength="100"
                value="${esc(order.nokos_number || "")}"
                placeholder="Masukkan nomor NOKOS"
              >
            </label>

            <label>
              Kode
              <input
                class="nokos-code"
                type="text"
                maxlength="200"
                value="${esc(order.nokos_code || "")}"
                placeholder="Masukkan kode"
              >
            </label>
          `
          : `
            <p><b>Username:</b> ${esc(order.username)}</p>
            <p><b>Password request:</b> ${esc(order.request_password)}</p>
          `
      }

      <p><b>Waktu:</b> ${esc(formatDate(order.created_at))}</p>

      ${
        order.proof_url
          ? `
            <a
              href="${esc(order.proof_url)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Lihat bukti pembayaran
            </a>

            <img
              src="${esc(order.proof_url)}"
              alt="Bukti pembayaran"
              loading="lazy"
            >
          `
          : '<p class="muted">Bukti pembayaran tidak tersedia.</p>'
      }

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
            placeholder="Contoh: Bukti pembayaran tidak sesuai."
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

    const numberInput = card.querySelector(".nokos-number");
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

      if (isNokos) {
        payload.nokosNumber = numberInput.value.trim();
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
          throw new Error(
            data.error || "Gagal menyimpan perubahan."
          );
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

// PULIHKAN LOGIN SETELAH REFRESH
if (adminKey) {
  loadOrders(true);
}