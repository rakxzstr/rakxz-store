
const $ = id => document.getElementById(id);

let adminKey = "";

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-password": adminKey
  };
}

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

  $("dashboard").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");

  $("adminPassword").value = "";
  $("loginError").textContent = "";
  $("orders").innerHTML = "";
  $("count").textContent = "0 pesanan";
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

    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    render(data.orders || []);

  } catch (error) {
    if (fromLogin) {
      $("loginError").textContent = error.message;
    } else {
      alert(error.message);
    }
  }
}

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

// TAMPILKAN PESANAN
function render(orders) {
  $("count").textContent = `${orders.length} pesanan`;

  const root = $("orders");
  root.innerHTML = "";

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

    card.innerHTML = `
      <h3>
        ${esc(order.order_id)}
        <span class="status">· ${esc(order.status)}</span>
      </h3>

      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>

      <p><b>Total:</b> Rp${Number(order.price).toLocaleString("id-ID")}</p>

      <p><b>Username:</b> ${esc(order.username)}</p>

      <p><b>Password request:</b> ${esc(order.request_password)}</p>

      <p><b>Waktu:</b> ${new Date(order.created_at).toLocaleString("id-ID')}</p>

      ${
        order.proof_url
          ? `
            <a href="${esc(order.proof_url)}" target="_blank" rel="noopener noreferrer">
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

      <button class="secondary small" type="button">
        Simpan status
      </button>
    `;

    const select = card.querySelector(".order-status");
    const rejectionBox = card.querySelector(".rejection-box");
    const reasonInput = card.querySelector(".rejection-reason");
    const button = card.querySelector("button");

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

    // SIMPAN STATUS
    button.onclick = async () => {
      const status = select.value;
      const rejectionReason = reasonInput.value.trim();

      if (status === "Ditolak" && !rejectionReason) {
        alert("Alasan penolakan wajib diisi.");
        reasonInput.focus();
        return;
      }

      button.disabled = true;
      button.textContent = "Menyimpan...";

      try {
        const response = await fetch(
          "/.netlify/functions/update-order",
          {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({
              id: order.id,
              status,
              rejectionReason
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal menyimpan status.");
        }

        await loadOrders(false);

      } catch (error) {
        alert(error.message);

      } finally {
        button.disabled = false;
        button.textContent = "Simpan status";
      }
    };

    root.appendChild(card);
  });
}
