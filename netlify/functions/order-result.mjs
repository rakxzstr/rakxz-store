
import { db, json } from "./_shared.mjs";

const PAYMENT_CHECK_INTERVAL = 15000;

function getBearerToken(event) {
  const authorization =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return authorization.replace(/^Bearer\s+/i, "").trim();
}

function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
}

async function notifyTelegram(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) return;

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  const message = [
    "<b>RAKXZ STORE — PEMBAYARAN BERHASIL</b>",
    "",
    `<b>ID Order:</b> ${escapeHTML(order.order_id)}`,
    `<b>Produk:</b> ${escapeHTML(order.product)}`,
    `<b>Lisensi:</b> ${escapeHTML(order.license)}`,
    `<b>Total:</b> Rp${Number(order.payment_total || 0).toLocaleString("id-ID")}`,
    "<b>Pembayaran:</b> LUNAS"
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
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

async function getInvoiceStatus(invoiceId) {
  const apiKey = process.env.DIPAYKU_API_KEY;

  if (!apiKey) {
    return null;
  }

  const params = new URLSearchParams({
    apikey: apiKey,
    id: String(invoiceId)
  });

  const response = await fetch(
    "https://www.dipayuk.com/api/status?" + params,
    {
      method: "GET",
      signal: AbortSignal.timeout(12000)
    }
  );

  if (!response.ok) {
    throw new Error(
      `Dipayuk status HTTP ${response.status}`
    );
  }

  const text = await response.text();

  let invoice;

  try {
    invoice = JSON.parse(text);
  } catch {
    throw new Error("Respons status Dipayuk bukan JSON.");
  }

  if (!invoice || typeof invoice !== "object") {
    throw new Error("Respons invoice Dipayuk tidak valid.");
  }

  return invoice;
}

async function refreshPaymentIfNeeded(supabase, order) {
  if (
    order.payment_status !== "pending" ||
    !order.payment_invoice_id
  ) {
    return order;
  }

  const lastChecked = order.payment_last_checked_at
    ? new Date(order.payment_last_checked_at).getTime()
    : 0;

  if (
    Number.isFinite(lastChecked) &&
    Date.now() - lastChecked < PAYMENT_CHECK_INTERVAL
  ) {
    return order;
  }

  // Batasi pemeriksaan berulang ketika banyak request masuk.
  const checkedAt = new Date().toISOString();

  const { error: checkUpdateError } = await supabase
    .from("orders")
    .update({
      payment_last_checked_at: checkedAt
    })
    .eq("id", order.id)
    .eq("payment_status", "pending");

  if (checkUpdateError) {
    console.error(
      "Gagal memperbarui waktu pemeriksaan pembayaran:",
      checkUpdateError.message
    );
  }

  try {
    const invoice = await getInvoiceStatus(
      order.payment_invoice_id
    );

    if (
      String(invoice.id || "") !==
        String(order.payment_invoice_id) ||
      String(invoice.ref || "") !==
        String(order.order_id)
    ) {
      console.error("Identitas invoice Dipayuk tidak cocok.");
      return order;
    }

    if (
      !Number.isSafeInteger(Number(invoice.amount)) ||
      !Number.isSafeInteger(Number(invoice.total)) ||
      Number(invoice.amount) !== Number(order.price) ||
      Number(invoice.total) !== Number(order.payment_total)
    ) {
      console.error("Nominal invoice Dipayuk tidak cocok.");
      return order;
    }

    if (invoice.status === "paid") {
      const changes = {
        payment_status: "paid",
        payment_paid_at:
          invoice.paid_at || new Date().toISOString()
      };

      if (
        order.product === "SYAM" &&
        ["Menunggu", "Menunggu Pembayaran"].includes(order.status)
      ) {
        changes.status = "Akun Sedang Dibuat";
      }

      // Kondisi pending mencegah update ganda dengan webhook.
      const { data: updatedRows, error } = await supabase
        .from("orders")
        .update(changes)
        .eq("id", order.id)
        .eq("payment_status", "pending")
        .select("id");

      if (error) throw error;

      if (updatedRows?.length > 0) {
        await notifyTelegram(order);
      }

      const { data: updatedOrder, error: updatedError } =
        await supabase
          .from("orders")
          .select("*")
          .eq("id", order.id)
          .single();

      if (updatedError) throw updatedError;

      order = updatedOrder;

      if (order.product === "NOKOS") {
        order = await allocateNokos(supabase, order);
      }

      return order;
    }

    if (invoice.status === "expired") {
      const { error } = await supabase
        .from("orders")
        .update({
          payment_status: "expired"
        })
        .eq("id", order.id)
        .eq("payment_status", "pending");

      if (error) throw error;

      const { data: updated, error: updatedError } =
        await supabase
          .from("orders")
          .select("*")
          .eq("id", order.id)
          .single();

      if (updatedError) throw updatedError;

      return updated;
    }

  } catch (error) {
    console.error(
      "Cek status Dipayuk:",
      error.message
    );
  }

  // Jangan mengubah status menjadi lunas jika gateway gagal diperiksa.
  const { data: latest, error: latestError } =
    await supabase
      .from("orders")
      .select("*")
      .eq("id", order.id)
      .single();

  if (latestError) throw latestError;

  return latest;
}

async function allocateNokos(supabase, order) {
  const { data: latest, error: latestError } =
    await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        status,
        nokos_number,
        nokos_code,
        rejection_reason
      `)
      .eq("id", order.id)
      .single();

  if (latestError) throw latestError;

  if (latest.status === "Ditolak") {
    return latest;
  }

  let finalNumber = latest.nokos_number || null;

  if (!finalNumber) {
    const { data: coupon, error: couponError } =
      await supabase.rpc("assign_nokos_coupon", {
        p_order_id: latest.order_id
      });

    if (couponError) throw couponError;

    if (coupon) {
      const { data: updatedRows, error: numberError } =
        await supabase
          .from("orders")
          .update({
            nokos_number: coupon
          })
          .eq("id", latest.id)
          .is("nokos_number", null)
          .neq("status", "Ditolak")
          .select("nokos_number");

      if (numberError) throw numberError;

      if (updatedRows?.length > 0) {
        finalNumber = updatedRows[0].nokos_number;
      } else {
        const { data: current, error: currentError } =
          await supabase
            .from("orders")
            .select(`
              status,
              nokos_number,
              nokos_code,
              rejection_reason
            `)
            .eq("id", latest.id)
            .single();

        if (currentError) throw currentError;

        if (current.status === "Ditolak") {
          return current;
        }

        finalNumber = current.nokos_number || null;
      }
    }
  }

  if (
    ["Menunggu", "Menunggu Pembayaran", "Menunggu Stok"].includes(
      latest.status
    )
  ) {
    const nextStatus = finalNumber
      ? "Diproses"
      : "Menunggu Stok";

    const { error: statusError } = await supabase
      .from("orders")
      .update({
        status: nextStatus
      })
      .eq("id", latest.id)
      .in("status", [
        "Menunggu",
        "Menunggu Pembayaran",
        "Menunggu Stok"
      ]);

    if (statusError) throw statusError;
  }

  const { data: finalOrder, error: finalError } =
    await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        status,
        nokos_number,
        nokos_code,
        rejection_reason
      `)
      .eq("id", latest.id)
      .single();

  if (finalError) throw finalError;

  return finalOrder;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  try {
    const token = getBearerToken(event);

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const body = parseBody(event);

    if (!body) {
      return json(400, {
        error: "Format data tidak valid."
      });
    }

    const clean =
      typeof body.orderId === "string"
        ? body.orderId.trim().toUpperCase()
        : "";

    // Format yang digunakan app.js: RKZ- + 10 angka.
    if (!/^RKZ-\d{10}$/.test(clean)) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid. Silakan login kembali."
      });
    }

    const { data: found, error } = await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        buyer_id,
        product,
        license,
        status,
        username,
        request_password,
        rejection_reason,
        nokos_number,
        nokos_code,
        payment_status,
        payment_total,
        payment_url,
        qris_image,
        payment_expires_at,
        payment_invoice_id,
        payment_last_checked_at,
        price
      `)
      .eq("order_id", clean)
      .eq("buyer_id", authData.user.id)
      .maybeSingle();

    if (error) throw error;

    if (!found) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    let order = await refreshPaymentIfNeeded(
      supabase,
      found
    );

    const paymentStatus = String(
      order.payment_status || "unpaid"
    ).toLowerCase();

    if (paymentStatus !== "paid") {
      return json(200, {
        order: {
          order_id: order.order_id,
          product: order.product,
          status:
            order.status === "Ditolak"
              ? "Ditolak"
              : paymentStatus === "expired"
                ? "Pembayaran Kedaluwarsa"
                : "Menunggu Pembayaran",
          payment_status: paymentStatus,
          payment_total: order.payment_total,
          payment_url: order.payment_url,
          qris_image: order.qris_image,
          payment_expires_at: order.payment_expires_at,
          rejection_reason:
            order.status === "Ditolak"
              ? order.rejection_reason
              : null
        }
      });
    }

    if (order.product === "NOKOS") {
      const latest = await allocateNokos(
        supabase,
        order
      );

      return json(200, {
        order: {
          order_id: order.order_id,
          product: order.product,
          status: latest.status,
          payment_status: "paid",

          nokos_number:
            latest.status === "Ditolak"
              ? null
              : latest.nokos_number || null,

          nokos_code:
            latest.status === "Ditolak"
              ? null
              : latest.nokos_code || null,

          rejection_reason:
            latest.status === "Ditolak"
              ? latest.rejection_reason || order.rejection_reason
              : null
        }
      });
    }

    const completed = [
      "Berhasil",
      "Akun Berhasil Dibuat"
    ].includes(order.status);

       const isRejected = order.status === "Ditolak";

    return json(200, {
      order: {
        order_id: order.order_id,
        product: order.product,
        status: order.status,
        payment_status: "paid",
        rejection_reason: isRejected
          ? order.rejection_reason
          : null,

        ...(!isRejected
          ? {
              username: order.username,
              password: order.request_password
            }
          : {})
      }
    });

  } catch (error) {
    console.error("Order result:", error);

    return json(500, {
      error: "Gagal mengambil hasil pesanan."
    });
  }
}
