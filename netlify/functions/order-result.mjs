
import { db, json } from "./_shared.mjs";

async function refreshPaymentIfNeeded(supabase, order) {
  if (
    order.payment_status !== "pending" ||
    !order.payment_invoice_id
  ) {
    return order;
  }

  const last = order.payment_last_checked_at
    ? new Date(order.payment_last_checked_at).getTime()
    : 0;

  if (Date.now() - last < 15000) return order;

  await supabase
    .from("orders")
    .update({
      payment_last_checked_at: new Date().toISOString()
    })
    .eq("id", order.id);

  const apiKey = process.env.DIPAYKU_API_KEY;
  if (!apiKey) return order;

  try {
    const params = new URLSearchParams({
      apikey: apiKey,
      id: order.payment_invoice_id
    });

    const response = await fetch(
      "https://www.dipayuk.com/api/status?" + params
    );

    const invoice = await response.json();

    if (
      !response.ok ||
      invoice.id !== order.payment_invoice_id ||
      invoice.ref !== order.order_id
    ) {
      return order;
    }

    if (
      Number(invoice.amount) !== Number(order.price) ||
      Number(invoice.total) !== Number(order.payment_total)
    ) {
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

      const { error } = await supabase
        .from("orders")
        .update(changes)
        .eq("id", order.id)
        .eq("payment_status", "pending");

      if (error) throw error;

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
    console.error("Cek status Dipayuk:", error);
  }

  return order;
}

async function allocateNokos(supabase, order) {
  const { data: latest, error: latestError } = await supabase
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

  // Pesanan ditolak tidak boleh dialokasikan kembali.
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

      if (updatedRows && updatedRows.length > 0) {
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

  // Status Berhasil hanya boleh ditentukan admin.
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
    const { orderId } = JSON.parse(event.body || "{}");

    const clean =
      typeof orderId === "string" ? orderId.trim() : "";

    if (!/^RKZ-[A-F0-9]{32}$/.test(clean)) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    const supabase = db();

    const { data: found, error } = await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        product,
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
      .maybeSingle();

    if (error) throw error;

    if (!found) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    let order = await refreshPaymentIfNeeded(supabase, found);

    const paymentStatus = order.payment_status || "unpaid";

    if (paymentStatus !== "paid") {
      return json(200, {
        order: {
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
      const latest = await allocateNokos(supabase, order);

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

    return json(200, {
      order: {
        order_id: order.order_id,
        product: order.product,
        status: order.status,
        payment_status: "paid",
        rejection_reason:
          order.status === "Ditolak"
            ? order.rejection_reason
            : null,
        ...(completed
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
