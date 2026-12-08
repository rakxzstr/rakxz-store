
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getSignature(headers = {}) {
  const key = Object.keys(headers).find(
    name => name.toLowerCase() === "x-dipay-signature"
  );

  return key ? headers[key] : "";
}

function verifySignature(rawBody, signature, apiKey) {
  if (
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    return false;
  }

  const expected = createHmac("sha256", apiKey)
    .update(rawBody)
    .digest();

  const supplied = Buffer.from(signature, "hex");

  return (
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied)
  );
}

function validAmount(value) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount > 0;
}

async function sendPaymentNotification(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) return;

  const lines = [
    "<b>RAKXZ STORE — PEMBAYARAN BERHASIL</b>",
    "",
    `<b>ID Order:</b> ${escapeHTML(order.order_id)}`,
    `<b>Username:</b> ${escapeHTML(order.username || "-")}`,
    `<b>Produk:</b> ${escapeHTML(order.product)}`,
    `<b>Lisensi:</b> ${escapeHTML(order.license)}`,
    `<b>Total:</b> Rp${Number(order.payment_total || 0).toLocaleString("id-ID")}`,
    "<b>Pembayaran:</b> LUNAS"
  ];

  if (order.product === "NOKOS") {
    lines.push(
      "",
      `<b>Nomor NOKOS:</b> ${escapeHTML(order.nokos_number || "Menunggu alokasi stok")}`,
      `<b>Kode NOKOS:</b> ${escapeHTML(order.nokos_code || "Belum diisi admin")}`
    );
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML"
        }),
        signal: AbortSignal.timeout(10000)
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram notification gagal:", result);
    }
  } catch (error) {
    console.error("Telegram notification error:", error.message);
  }
}

async function processWalletDeposit(supabase, data) {
  const { data: deposit, error } = await supabase
    .from("wallet_deposits")
    .select(`
      deposit_id,
      amount,
      payment_total,
      payment_invoice_id,
      status
    `)
    .eq("payment_invoice_id", String(data.id))
    .maybeSingle();

  if (error) throw error;

  // Bukan invoice deposit wallet.
  if (!deposit) return null;

  if (deposit.status === "cancelled" || deposit.status === "expired") {
    return {
      response: json(409, {
        error: "Deposit sudah tidak aktif."
      })
    };
  }

  if (String(deposit.deposit_id) !== String(data.ref)) {
    return {
      response: json(400, {
        error: "Referensi deposit tidak cocok."
      })
    };
  }

  if (
    !validAmount(data.amount) ||
    !validAmount(data.total) ||
    Number(data.amount) !== Number(deposit.amount) ||
    Number(data.total) !== Number(deposit.payment_total)
  ) {
    return {
      response: json(400, {
        error: "Nominal deposit tidak cocok."
      })
    };
  }

  const { data: result, error: applyError } =
    await supabase.rpc("apply_wallet_deposit", {
      p_deposit_id: deposit.deposit_id,
      p_invoice_id: deposit.payment_invoice_id,
      p_paid_at: data.paid_at || new Date().toISOString()
    });

  if (applyError) throw applyError;

  if (!result?.ok) {
    return {
      response: json(409, {
        error: result?.message || "Deposit gagal diproses."
      })
    };
  }

  return {
    response: json(200, {
      ok: true,
      message: result.already_paid
        ? "Deposit sudah pernah diproses."
        : "Deposit berhasil. Saldo wallet telah ditambahkan."
    })
  };
}

async function getOrderById(supabase, id) {
  const { data, error } = await supabase
    .from("orders")
    .select(`
      id,
      order_id,
      product,
      license,
      price,
      username,
      payment_total,
      payment_status,
      payment_invoice_id,
      status,
      nokos_number,
      nokos_code
    `)
    .eq("id", id)
    .single();

  if (error) throw error;

  return data;
}

async function processOrderPayment(supabase, data) {
  const { data: found, error: findError } = await supabase
    .from("orders")
    .select(`
      id,
      order_id,
      product,
      license,
      price,
      username,
      payment_total,
      payment_status,
      payment_invoice_id,
      status,
      nokos_number,
      nokos_code
    `)
    .eq("payment_invoice_id", String(data.id))
    .maybeSingle();

  if (findError) throw findError;

  if (!found || String(found.order_id) !== String(data.ref)) {
    return json(404, {
      error: "Pesanan atau deposit tidak ditemukan."
    });
  }

  if (
    !validAmount(data.amount) ||
    !validAmount(data.total) ||
    Number(data.amount) !== Number(found.price) ||
    Number(data.total) !== Number(found.payment_total)
  ) {
    return json(400, {
      error: "Nominal pembayaran tidak cocok."
    });
  }

  let paymentJustPaid = false;

  if (found.payment_status !== "paid") {
    // Jangan menghidupkan kembali invoice expired atau status lain.
    if (found.payment_status !== "pending") {
      return json(409, {
        error: "Status pembayaran pesanan bukan pending."
      });
    }

    const paymentUpdate = {
      payment_status: "paid",
      payment_paid_at:
        data.paid_at || new Date().toISOString()
    };

    if (
      found.product === "SYAM" &&
      ["Menunggu", "Menunggu Pembayaran"].includes(found.status)
    ) {
      paymentUpdate.status = "Akun Sedang Dibuat";
    }

    const { data: updatedPayment, error: paymentError } =
      await supabase
        .from("orders")
        .update(paymentUpdate)
        .eq("id", found.id)
        .eq("payment_status", "pending")
        .select("id");

    if (paymentError) throw paymentError;

    paymentJustPaid =
      Array.isArray(updatedPayment) &&
      updatedPayment.length > 0;
  }

  // Wajib baca ulang database. Jangan alokasikan NOKOS
  // hanya berdasarkan respons update yang belum tentu berhasil.
  let order = await getOrderById(supabase, found.id);

  if (order.payment_status !== "paid") {
    return json(409, {
      error: "Pembayaran belum tercatat sebagai lunas."
    });
  }

  if (order.product === "NOKOS") {
    const { data: latest, error: latestError } =
      await supabase
        .from("orders")
        .select(`
          id,
          order_id,
          status,
          nokos_number,
          nokos_code
        `)
        .eq("id", order.id)
        .single();

    if (latestError) throw latestError;

    if (latest.status !== "Ditolak" && !latest.nokos_number) {
      // Fungsi database harus menangani penguncian stok dan
      // idempotensi berdasarkan order_id.
      const { data: coupon, error: couponError } =
        await supabase.rpc("assign_nokos_coupon", {
          p_order_id: latest.order_id
        });

      if (couponError) throw couponError;

      if (coupon) {
        const { error: numberError } = await supabase
          .from("orders")
          .update({
            nokos_number: coupon
          })
          .eq("id", latest.id)
          .is("nokos_number", null)
          .neq("status", "Ditolak");

        if (numberError) throw numberError;
      }
    }

    // Perbarui status hanya untuk status antrean.
    const { data: current, error: currentError } =
      await supabase
        .from("orders")
        .select("status, nokos_number")
        .eq("id", order.id)
        .single();

    if (currentError) throw currentError;

    if (
      current.status !== "Ditolak" &&
      ["Menunggu", "Menunggu Pembayaran", "Menunggu Stok"].includes(
        current.status
      )
    ) {
      const nextStatus = current.nokos_number
        ? "Diproses"
        : "Menunggu Stok";

      const { error: statusError } = await supabase
        .from("orders")
        .update({
          status: nextStatus
        })
        .eq("id", order.id)
        .in("status", [
          "Menunggu",
          "Menunggu Pembayaran",
          "Menunggu Stok"
        ]);

      if (statusError) throw statusError;
    }

    order = await getOrderById(supabase, found.id);
  }

  if (paymentJustPaid) {
    await sendPaymentNotification(order);
  }

  return json(200, {
    ok: true,
    message: "Pembayaran berhasil diverifikasi."
  });
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const apiKey = process.env.DIPAYKU_API_KEY;

    if (!apiKey) {
      return json(500, {
        error: "Konfigurasi pembayaran belum lengkap."
      });
    }

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";

    if (!rawBody || rawBody.length > 100000) {
      return json(400, {
        error: "Isi webhook kosong atau terlalu besar."
      });
    }

    const signature = getSignature(event.headers || {});

    if (!verifySignature(rawBody, signature, apiKey)) {
      return json(401, {
        error: "Verifikasi signature gagal."
      });
    }

    let data;

    try {
      data = JSON.parse(rawBody);
    } catch {
      return json(400, {
        error: "Format data webhook tidak valid."
      });
    }

    if (
      data.event !== "invoice.paid" ||
      data.status !== "paid"
    ) {
      return json(200, {
        ok: true,
        ignored: true
      });
    }

    if (
      (typeof data.id !== "string" &&
        typeof data.id !== "number") ||
      !String(data.id).trim() ||
      typeof data.ref !== "string" ||
      !data.ref.trim()
    ) {
      return json(400, {
        error: "Data invoice tidak lengkap."
      });
    }

    const supabase = db();

    // Deposit wallet diproses terlebih dahulu.
    const walletResult = await processWalletDeposit(
      supabase,
      data
    );

    if (walletResult) {
      return walletResult.response;
    }

    // Jika bukan deposit, proses sebagai pesanan SYAM/NOKOS.
    return await processOrderPayment(supabase, data);

  } catch (error) {
    console.error("Dipayuk webhook:", error);

    return json(500, {
      error: "Gagal memproses webhook."
    });
  }
}
