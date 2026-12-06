
async function loadOrderHistory() {
  const searchInput = $("historyOrderId");
  const resultBox = $("historyResult");

  if (!searchInput || !resultBox) return;

  const searchId = searchInput.value.trim().toUpperCase();

  if (!searchId) {
    resultBox.textContent =
      "Masukkan ID Order terlebih dahulu.";
    return;
  }

  resultBox.textContent = "Memeriksa pesanan...";

  try {
    const accessToken = await getBuyerAccessToken();

    const response = await fetch(
      "/api/order-result",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + accessToken
        },
        cache: "no-store",
        body: JSON.stringify({
          orderId: searchId
        })
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      throw new Error("Sesi login berakhir. Silakan login kembali.");
    }

    if (response.status === 404) {
      throw new Error("Pesanan tidak ditemukan atau bukan milik akun ini.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa pesanan.");
    }

    const order = data.order;

    if (!order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    resultBox.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Detail Pesanan";
    resultBox.appendChild(heading);

    const fields = [
      ["ID Order", order.order_id],
      ["Produk", order.product],
      ["Status", order.status],
      [
        "Pembayaran",
        order.payment_status === "paid"
          ? "Berhasil"
          : order.payment_status === "expired"
            ? "Kedaluwarsa"
            : "Menunggu"
      ]
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = `${label}: ${value ?? "-"}`;
      resultBox.appendChild(paragraph);
    });

    if (order.payment_status === "paid") {
      if (order.product === "SYAM" && order.status !== "Ditolak") {
        const accountTitle = document.createElement("h4");
        accountTitle.textContent = "Informasi Akun SYAM";

        const username = document.createElement("p");
        username.textContent =
          "Username: " + (order.username || "-");

        const password = document.createElement("p");
        password.textContent =
          "Password: " + (order.password || "Belum tersedia");

        resultBox.append(
          accountTitle,
          username,
          password
        );
      }

      if (order.product === "NOKOS" && order.status !== "Ditolak") {
        const note = document.createElement("p");
        note.textContent =
          "Detail nomor dan kode NOKOS dapat dilihat pada hasil pesanan.";

        resultBox.appendChild(note);
      }
    }

    if (order.status === "Ditolak") {
      const reason = document.createElement("p");
      reason.textContent =
        "Alasan penolakan: " + (order.rejection_reason || "-");

      resultBox.appendChild(reason);
    }

  } catch (error) {
    resultBox.textContent =
      error.message || "Gagal memuat riwayat pesanan.";
  }
}
