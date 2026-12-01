import { db, json } from "./_shared.mjs";

async function refreshPaymentIfNeeded(supabase, order) {
  if (order.payment_status !== "pending" || !order.payment_invoice_id) return order;
  const last = order.payment_last_checked_at ? new Date(order.payment_last_checked_at).getTime() : 0;
  if (Date.now() - last < 15000) return order;
  await supabase.from("orders").update({ payment_last_checked_at: new Date().toISOString() }).eq("id", order.id);
  const apiKey = process.env.DIPAYKU_API_KEY;
  if (!apiKey) return order;

  try {
    const params = new URLSearchParams({ apikey: apiKey, id: order.payment_invoice_id });
    const response = await fetch("https://www.dipayuk.com/api/status?" + params);
    const invoice = await response.json();
    if (!response.ok || invoice.id !== order.payment_invoice_id || invoice.ref !== order.order_id) return order;
    if (Number(invoice.amount) !== Number(order.price) || Number(invoice.total) !== Number(order.payment_total)) return order;

    if (invoice.status === "paid") {
      const changes = { payment_status: "paid", payment_paid_at: invoice.paid_at || new Date().toISOString() };
      if (order.product === "SYAM" && ["Menunggu", "Menunggu Pembayaran"].includes(order.status)) changes.status = "Akun Sedang Dibuat";
      const { error } = await supabase.from("orders").update(changes).eq("id", order.id);
      if (error) throw error;
      if (order.product === "NOKOS") {
        const { data: coupon, error: couponError } = await supabase.rpc("assign_nokos_coupon", { p_order_id: order.order_id });
        if (couponError) throw couponError;
        const { error: updateError } = await supabase.from("orders").update({ nokos_code: coupon || null, status: coupon ? "Berhasil" : "Menunggu Stok" }).eq("id", order.id);
        if (updateError) throw updateError;
      }
      return { ...order, ...changes, payment_status: "paid" };
    }
    if (invoice.status === "expired") {
      const { error } = await supabase.from("orders").update({ payment_status: "expired" }).eq("id", order.id);
      if (error) throw error;
      return { ...order, payment_status: "expired" };
    }
  } catch (error) {
    console.error("Cek status Dipayuk:", error);
  }
  return order;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
  try {
    const { orderId } = JSON.parse(event.body || "{}");
    const clean = typeof orderId === "string" ? orderId.trim() : "";
    if (!/^RKZ-[A-F0-9]{32}$/.test(clean)) return json(400, { error: "Format ID Order tidak valid." });

    const supabase = db();
    const { data: found, error } = await supabase.from("orders").select(
      "id, order_id, product, status, username, request_password, rejection_reason, nokos_code, payment_status, payment_total, payment_url, qris_image, payment_expires_at, payment_invoice_id, payment_last_checked_at, price"
    ).eq("order_id", clean).maybeSingle();
    if (error) throw error;
    if (!found) return json(404, { error: "Pesanan tidak ditemukan." });

    const order = await refreshPaymentIfNeeded(supabase, found);
    const paymentStatus = order.payment_status || "unpaid";
    if (paymentStatus !== "paid") {
      return json(200, { order: {
        order_id: order.order_id, product: order.product,
        status: order.status === "Ditolak" ? "Ditolak" : paymentStatus === "expired" ? "Pembayaran Kedaluwarsa" : "Menunggu Pembayaran",
        payment_status: paymentStatus, payment_total: order.payment_total,
        payment_url: order.payment_url, qris_image: order.qris_image,
        payment_expires_at: order.payment_expires_at,
        rejection_reason: order.status === "Ditolak" ? order.rejection_reason : null
      }});
    }

    if (order.product === "NOKOS") {
      let { data: latest, error: latestError } = await supabase.from("orders")
        .select("status, nokos_code, rejection_reason").eq("id", order.id).single();
      if (latestError) throw latestError;

      // Coba lagi mengalokasikan kupon jika pembayaran sudah lunas tetapi webhook sebelumnya gagal.
      if (!latest.nokos_code && latest.status !== "Ditolak") {
        const { data: coupon, error: couponError } = await supabase.rpc("assign_nokos_coupon", { p_order_id: order.order_id });
        if (couponError) throw couponError;
        if (coupon) {
          const { error: updateError } = await supabase.from("orders").update({ nokos_code: coupon, status: "Berhasil" }).eq("id", order.id);
          if (updateError) throw updateError;
          latest = { ...latest, nokos_code: coupon, status: "Berhasil" };
        } else if (latest.status !== "Menunggu Stok") {
          const { error: updateError } = await supabase.from("orders").update({ status: "Menunggu Stok" }).eq("id", order.id);
          if (updateError) throw updateError;
          latest = { ...latest, status: "Menunggu Stok" };
        }
      }

      return json(200, { order: {
        order_id: order.order_id, product: order.product, status: latest.status,
        payment_status: "paid", nokos_code: latest.status === "Berhasil" ? latest.nokos_code : null,
        rejection_reason: latest.rejection_reason
      }});
    }

    const completed = ["Berhasil", "Akun Berhasil Dibuat"].includes(order.status);
    return json(200, { order: {
      order_id: order.order_id, product: order.product, status: order.status,
      payment_status: "paid", rejection_reason: order.status === "Ditolak" ? order.rejection_reason : null,
      ...(completed ? { username: order.username, password: order.request_password } : {})
    }});
  } catch (error) {
    console.error("Order result:", error);
    return json(500, { error: "Gagal mengambil hasil pesanan." });
  }
}
