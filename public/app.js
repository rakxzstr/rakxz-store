
const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let accessCode = null;

const show = id => {
  ["catalog", "requestPanel", "paymentPanel", "successPanel"].forEach(x =>
    $(x).classList.toggle("hidden", x !== id)
  );
  window.scrollTo({ top: 0, behavior: "smooth" });
};

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

document.querySelectorAll(".plan[data-license]").forEach(btn => {
  btn.addEventListener("click", () =>
    choose(btn.dataset.license, Number(btn.dataset.price))
  );
});

function choose(name, price) {
  selected = { name, price };
  $("selectedInfo").textContent = `${name} — ${money(price)}`;
  show("requestPanel");
}

$("days").addEventListener("input", e => {
  const d = Number(e.target.value);
  $("customPrice").textContent = money(d * 3000);
  $("customDays").textContent = d + " hari";
});

$("customChoose").addEventListener("click", () => {
  const d = Number($("days").value);
  choose(`Member Custom ${d} Hari`, d * 3000);
});

$("backCatalog").onclick = () => show("catalog");
$("backRequest").onclick = () => show("requestPanel");

// REQUEST FORM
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

  requestData = { username, password };

  orderId = "RKZ-" +
    Date.now().toString(36).toUpperCase() + "-" +
    Math.random().toString(36).slice(2, 6).toUpperCase();

  $("summary").innerHTML =
    `<b>ID Order:</b> ${orderId}<br>` +
    `<b>Produk:</b> SYAM<br>` +
    `<b>Lisensi:</b> ${selected.name}<br>` +
    `<b>Total:</b> <strong>${money(selected.price)}</strong>`;

  show("paymentPanel");
});

// PAYMENT FORM
$("paymentForm").addEventListener("submit", async e => {
  e.preventDefault();

  const file = $("proof").files[0];

  if (!file) return alert("Pilih bukti pembayaran terlebih dahulu.");
  if (file.size > 4 * 1024 * 1024) return alert("Ukuran file maksimal 4 MB.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return alert("Format file harus JPG, PNG, atau WEBP.");
  }

  const btn = $("sendOrder");
  btn.disabled = true;
  btn.textContent = "Mengirim...";

  try {
    const base64 = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result.split(",")[1]);
      r.onerror = reject;
      r.readAsDataURL(file);
    });

    const res = await fetch("/.netlify/functions/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

    if (!res.ok) throw new Error(data.error || "Gagal mengirim pesanan.");

    if (!data.accessCode) {
      throw new Error("Kode akses tidak diterima. Hubungi admin sebelum mengulangi pesanan.");
    }

    accessCode = data.accessCode;
    $("finalOrderId").textContent = orderId;

    let box = $("accessCodeBox");

    if (!box) {
      box = document.createElement("div");
      box.id = "accessCodeBox";
      box.className = "order-summary";
      $("finalOrderId").insertAdjacentElement("afterend", box);
    }

    box.innerHTML = `
      <b>Kode Akses Riwayat:</b>
      <p id="buyerAccessCode" style="word-break:break-all"></p>
      <button type="button" class="secondary small" id="copyAccessCode">Salin Kode Akses</button>
      <p class="hint">Simpan kode ini. Jangan bagikan kepada orang lain.</p>
    `;

    $("buyerAccessCode").textContent = accessCode;

    $("copyAccessCode").onclick = async () => {
      await navigator.clipboard.writeText(accessCode);
      $("copyAccessCode").textContent = "Tersalin ✓";
    };

    show("successPanel");

  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Kirim pesanan";
  }
});

// COPY ORDER ID
$("copyOrder").onclick = async () => {
  await navigator.clipboard.writeText(orderId);
  $("copyOrder").textContent = "Tersalin ✓";
};

// BUYER ORDER HISTORY
$("historyForm").addEventListener("submit", async e => {
  e.preventDefault();

  const order = $("historyOrderId").value.trim();
  const code = $("historyAccessCode").value.trim();
  const btn = $("checkHistory");
  const result = $("historyResult");

  if (!order || !code) {
    return alert("Isi ID Order dan kode akses.");
  }

  btn.disabled = true;
  btn.textContent = "Memeriksa...";
  result.textContent = "";

  try {
    const res = await fetch("/.netlify/functions/order-history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: order,
        accessCode: code
      })
    });

    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Pesanan tidak ditemukan.");

    const o = data.order;
    const card = document.createElement("article");
    card.className = "order-card";

    const title = document.createElement("h3");
    title.textContent = o.order_id;

    const status = document.createElement("p");
    status.className = "status";
    status.textContent = "Status: " + o.status;

    const details = document.createElement("p");
    details.textContent =
      "Produk: " + o.product + " — " + o.license;

    const price = document.createElement("p");
    price.textContent = "Total: " + money(o.price);

    const date = document.createElement("p");
    date.textContent =
      "Waktu: " + new Date(o.created_at).toLocaleString("id-ID");

    card.append(title, status, details, price, date);
    result.replaceChildren(card);

  } catch (err) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = err.message;
    result.replaceChildren(message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Cek Pesanan";
  }
});
