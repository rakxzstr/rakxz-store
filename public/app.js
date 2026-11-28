
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

// TAMPILKAN PANEL ORDER
const show = id => {
  ["catalog", "requestPanel", "paymentPanel", "successPanel"].forEach(x => {
    const el = $(x);
    if (el) el.classList.toggle("hidden", x !== id);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
};

// GENERATE ID ORDER ACAK
function generateOrderId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  const random = Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return "RKZ-" + random;
}

// PILIH PRODUK
document.querySelectorAll(".plan[data-license]").forEach(btn => {
  btn.addEventListener("click", () => {
    choose(btn.dataset.license, Number(btn.dataset.price));
  });
});

function choose(name, price) {
  selected = { name, price };

  if ($("selectedInfo")) {
    $("selectedInfo").textContent = `${name} — ${money(price)}`;
  }

  show("requestPanel");
}

// MEMBER CUSTOM
if ($("days")) {
  $("days").addEventListener("input", e => {
    const d = Number(e.target.value);

    if ($("customPrice")) {
      $("customPrice").textContent = money(d * 3000);
    }

    if ($("customDays")) {
      $("customDays").textContent = d + " hari";
    }
  });
}

if ($("customChoose")) {
  $("customChoose").addEventListener("click", () => {
    const d = Number($("days").value);
    choose(`Member Custom ${d} Hari`, d * 3000);
  });
}

// NAVIGASI FORM
if ($("backCatalog")) {
  $("backCatalog").onclick = () => show("catalog");
}

if ($("backRequest")) {
  $("backRequest").onclick = () => show("requestPanel");
}

// REQUEST AKUN
if ($("requestForm")) {
  $("requestForm").addEventListener("submit", e => {
    e.preventDefault();

    const username = $("username").value.trim();
    const password = $("password").value;

    if (!username || /\s/.test(username)) {
      alert("Username tidak boleh mengandung spasi.");
      $("username").focus();
      return;
    }

    if (!/^\S{4,}$/.test(password)) {
      alert("Password minimal 4 karakter dan tidak boleh mengandung spasi.");
      $("password").focus();
      return;
    }

    if (!selected) {
      alert("Pilih produk terlebih dahulu.");
      return;
    }

    requestData = { username, password };
    orderId = generateOrderId();

    $("summary").innerHTML =
      `<b>ID Order:</b> ${orderId}<br>` +
      `<b>Produk:</b> SYAM<br>` +
      `<b>Lisensi:</b> ${selected.name}<br>` +
      `<b>Total:</b> <strong>${money(selected.price)}</strong>`;

    show("paymentPanel");
  });
}

// PEMBAYARAN
if ($("paymentForm")) {
  $("paymentForm").addEventListener("submit", async e => {
    e.preventDefault();

    const file = $("proof").files[0];

    if (!file) {
      return alert("Pilih bukti pembayaran terlebih dahulu.");
    }

    if (file.size > 4 * 1024 * 1024) {
      return alert("Ukuran file maksimal 4 MB.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return alert("Format file harus JPG, PNG, atau WEBP.");
    }

    const btn = $("sendOrder");
    btn.disabled = true;
    btn.textContent = "Mengirim...";

    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          resolve(reader.result.split(",")[1]);
        };

        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch("/.netlify/functions/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          orderId,
          product: "SYAM",
          license: selected.name,
          price: selected.price,
          username: requestData.username,
          password: requestData.password,
          proofBase64: base64,
          proofType: file.type
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pesanan.");
      }

      $("finalOrderId").textContent = orderId;
      show("successPanel");

    } catch (err) {
      alert(err.message || "Terjadi kesalahan saat mengirim pesanan.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Kirim pesanan";
    }
  });
}

// SALIN ID ORDER
if ($("copyOrder")) {
  $("copyOrder").onclick = async () => {
    if (!orderId) return;

    try {
      await navigator.clipboard.writeText(orderId);
      $("copyOrder").textContent = "Tersalin ✓";
    } catch {
      alert("Gagal menyalin ID Order.");
    }
  };
}

// CARI RIWAYAT ORDER MENGGUNAKAN ID
if ($("historyForm")) {
  $("historyForm").addEventListener("submit", async e => {
    e.preventDefault();

    const order = $("historyOrderId").value.trim();
    const btn = $("checkHistory");
    const result = $("historyResult");

    if (!order) {
      return alert("Masukkan ID Order terlebih dahulu.");
    }

    btn.disabled = true;
    btn.textContent = "Memeriksa...";
    result.textContent = "";

    try {
      const res = await fetch("/.netlify/functions/order-history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ orderId: order })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Pesanan tidak ditemukan.");
      }

      const o = data.order;
      const card = document.createElement("article");
      card.className = "order-card";

      const title = document.createElement("h3");
      title.textContent = o.order_id;

      const status = document.createElement("p");
      status.className = "status";
      status.textContent = "Status Order: " + o.status;

      card.append(title, status);

      // DOWNLOAD HANYA MUNCUL JIKA STATUS BERHASIL
      if (o.status === "Berhasil") {
        const instruction = document.createElement("p");
        instruction.textContent =
          "SILAHKAN DOWNLOAD APLIKASI NYA DI BAWAH JIKA BELUM DOWNLOAD, LALU LOGIN.";

        const download = document.createElement("a");
        download.href =
          "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";
        download.target = "_blank";
        download.rel = "noopener noreferrer";
        download.className = "primary";
        download.textContent = "DOWNLOAD APLIKASI SYAM";

        card.append(instruction, download);
      }

      result.replaceChildren(card);

    } catch (err) {
      const message = document.createElement("p");
      message.className = "hint";
      message.textContent = err.message;
      result.replaceChildren(message);

    } finally {
      btn.disabled = false;
      btn.textContent = "Cari Riwayat Order";
    }
  });
}
