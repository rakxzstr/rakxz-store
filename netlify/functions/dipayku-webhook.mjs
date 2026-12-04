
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

async function sendPaymentNotification(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    console.error("Konfigurasi Telegram belum lengkap.");
    return;
  }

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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram notification gagal:", result);
    }
  } catch (error) {
    console.error("Telegram notification error:", error);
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

  if (!deposit || deposit.deposit_id !== String(data.ref)) {
    return null;
  }

  if (
    Number(data.amount) !== Number(deposit.amount) ||
    Number(data.total) !== Number(deposit.payment_total)
  ) {
    return {
      response: json(400, {
        error: "Nominal deposit tidak cocok."
      })
    };
  }

  const { data: result, error: applyError } = await supabase.rpc(
    "apply_wallet_deposit",
    {
      p_deposit_id: deposit.deposit_id,
      p_invoice_id: deposit.payment_invoice_id,
      p_paid_at: data.paid_at || new Date().toISOString()
    }
  );

  if (applyError) throw applyError;

  if (!result?.ok) {
    return {
      response: json(400, {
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

    const headers = event.headers || {};

    const signature =
      headers["x-dipay-signature"] ||
      headers["X-Dipay-Signature"] ||
      "";

    const expected = createHmac("sha256", apiKey)
      .update(rawBody)
      .digest("hex");

    if (
      typeof signature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(signature)
    ) {
      return json(401, {
        error: "Signature tidak valid."
      });
    }

    if (
      !timingSafeEqual(
        Buffer.from(expected, "hex"),
        Buffer.from(signature, "hex")
      )
    ) {
      return json(401, {
        error: "Verifikasi signature gagal."
      });
    }

    const data = JSON.parse(rawBody);

    if (data.event !== "invoice.paid" || data.status !== "paid") {
      return json(200, {
        ok: true,
        ignored: true
      });
    }

    if (!data.id || !data.ref) {
      return json(400, {
        error: "Data invoice tidak lengkap."
      });
    }

    const supabase = db();

    // Periksa apakah invoice merupakan deposit wallet.
    const walletResult = await processWalletDeposit(supabase, data);

    if (walletResult) {
      return walletResult.response;
    }

    // Jika bukan deposit, lanjutkan proses order SYAM/NOKOS.
    const { data: order, error: findError } = await supabase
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
        status,
        nokos_number,
        nokos_code
      `)
      .eq("payment_invoice_id", String(data.id))
      .maybeSingle();

    if (findError) throw findError;

    if (!order || order.order_id !== data.ref) {
      return json(404, {
        error: "Pesanan atau deposit tidak ditemukan."
      });
    }

    if (
      Number(data.amount) !== Number(order.price) ||
      Number(data.total) !== Number(order.payment_total)
    ) {
      return json(400, {
        error: "Nominal pembayaran tidak cocok."
      });
    }

    let paymentJustPaid = false;

    if (order.payment_status !== "paid") {
      const paymentUpdate = {
        payment_status: "paid",
        payment_paid_at:
          data.paid_at || new Date().toISOString()
      };

      if (
        order.product === "SYAM" &&
        ["Menunggu", "Menunggu Pembayaran"].includes(order.status)
      ) {
        paymentUpdate.status = "Akun Sedang Dibuat";
      }

      const { data: updatedPayment, error: paymentError } =
        await supabase
          .from("orders")
          .update(paymentUpdate)
          .eq("id", order.id)
          .eq("payment_status", "pending")
          .select("id");

      if (paymentError) throw paymentError;

      paymentJustPaid =
        Array.isArray(updatedPayment) &&
        updatedPayment.length > 0;
    }

    // Alokasi nomor NOKOS.
    if (order.product === "NOKOS") {
      const { data: latest, error: latestError } = await supabase
        .from("orders")
        .select(`
          id,
          order_id,
          status,
          nokos_number
        `)
        .eq("id", order.id)
        .single();

      if (latestError) throw latestError;

      if (latest.status === "Ditolak") {
        if (paymentJustPaid) {
          await sendPaymentNotification(order);
        }

        return json(200, {
          ok: true,
          message: "Pembayaran tercatat. Pesanan berstatus Ditolak."
        });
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

          if (updatedRows && updatedRows.length > 0) {
            finalNumber = updatedRows[0].nokos_number;
          } else {
            const { data: current, error: currentError } =
              await supabase
                .from("orders")
                .select("nokos_number, status")
                .eq("id", latest.id)
                .single();

            if (currentError) throw currentError;

            if (current.status === "Ditolak") {
              if (paymentJustPaid) {
                await sendPaymentNotification(order);
              }

              return json(200, {
                ok: true,
                message: "Pesanan sudah ditolak."
              });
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
          .update({ status: nextStatus })
          .eq("id", latest.id)
          .in("status", [
            "Menunggu",
            "Menunggu Pembayaran",
            "Menunggu Stok"
          ]);

        if (statusError) throw statusError;
      }

      order.nokos_number = finalNumber;
    }

    if (paymentJustPaid) {
      await sendPaymentNotification(order);
    }

    return json(200, {
      ok: true,
      message: "Pembayaran berhasil diverifikasi."
    });

  } catch (error) {
    console.error("Dipayuk webhook:", error);

    return json(500, {
      error: "Gagal memproses webhook."
    });
  }
}
