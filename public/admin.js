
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

// FORMAT RUPIAH
function money(value) {
  return "Rp" + Number(value || 0).toLocaleString("id-ID");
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

  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "order-card";

    const paymentStatus =
      order.payment_status || "Menunggu Pembayaran";

    const accountStatus =
      order.account_status || "Belum Dibuat";

    card.innerHTML = `
      <h3>${esc(order.order_id)}</h3>

      <p><b>Produk:</b> ${esc(order.product)} — ${esc(order.license)}</p>

      <p><b>Total:</b> ${money(order.price)}</p>

      <p><b>Username:</b> ${esc(order.username)}</p>

      <p><b>Password request:</b> ${esc(order.request_password)}</p>

      <p><b>Status pembayaran:</b>
        <span class="status">${esc(paymentStatus)}</span>
      </p>

      <p><b>ID Invoice:</b> ${esc(order.payment_invoice_id || "-")}</p>

      <p><b>Kedaluwarsa:</b>
        ${order.payment_expires_at
          ? esc(new Date(order.payment_expires_at).toLocaleString("id-ID"))
          : "-"}
      </p>

      <p><b>Status pembuatan akun:</b></p>

      <label>
        Atur status akun
        <select class="account-status">
          <option value="Belum Dibuat">Belum Dibuat</option>
          <option value="Sedang Dibuat">Sedang Dibuat</option>
          <option value="Pembuatan Akun Berhasil">Pembuatan Akun Berhasil</option>
        </select>
      </label>

      <p><b>Waktu pesanan:</b>
        ${esc(new Date(order.created_at).toLocaleString("id-ID"))}
      </p>

      <button class="secondary small save-status" type="button">
        Simpan Status Akun
      </button>
    `;

    const select = card.querySelector(".account-status");
    const button = card.querySelector(".save-status");

    select.value = accountStatus;

    button.onclick = async () => {
      if (
        paymentStatus !== "Pembayaran Berhasil" &&
        select.value !== "Belum Dibuat"
      ) {
        alert("Status akun hanya bisa diproses setelah pembayaran berhasil.");
        select.value = accountStatus;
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
              accountStatus: select.value
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Gagal menyimpan status akun."
          );
        }

        await loadOrders(false);

      } catch (error) {
        alert(error.message);
        button.disabled = false;
        button.textContent = "Simpan Status Akun";
      }
    };

    root.appendChild(card);
  });
}
