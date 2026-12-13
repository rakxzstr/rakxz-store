
import { db, json } from "./_shared.mjs";

const SYAM_COMPLETED_STATUSES = [
  "Berhasil",
  "Akun Berhasil Dibuat"
];

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";

    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const supabase = db();

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const buyerId = authData.user.id;

    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        order_id,
        product,
        license,
        price,
        username,
        request_password,
        nokos_number,
        nokos_code,
        status,
        payment_status,
        payment_total,
        rejection_reason,
        created_at
      `)
      .eq("buyer_id", buyerId)
      .order("created_at", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    const safeOrders = (orders || []).map(order => {
      const product = String(
        order.product || ""
      ).toUpperCase();

      const status = String(
        order.status || ""
      );

      const paymentPaid =
        String(order.payment_status || "").toLowerCase() === "paid";

      const syamCompleted =
        SYAM_COMPLETED_STATUSES.includes(status);

      const isRejected = status === "Ditolak";

      const safeOrder = {
        order_id: order.order_id,
        product: order.product,
        license: order.license,
        price: order.price,
        username: order.username,
        status: order.status,
        payment_status: order.payment_status,
        payment_total: order.payment_total,
        rejection_reason: order.rejection_reason,
        created_at: order.created_at
      };

      // Password SYAM diberikan setelah akun selesai dibuat.
      if (
        product === "SYAM" &&
        paymentPaid &&
        syamCompleted &&
        !isRejected
      ) {
        safeOrder.request_password =
          order.request_password || null;
      }

      // Request VORCELIGHT ditampilkan kepada pemilik order setelah lunas.
      if (
        product === "VORCELIGHT" &&
        paymentPaid &&
        !isRejected
      ) {
        safeOrder.request_password =
          order.request_password || null;
      }

      // Informasi NOKOS hanya diberikan setelah pembayaran lunas.
      if (
        product === "NOKOS" &&
        paymentPaid &&
        !isRejected
      ) {
        safeOrder.nokos_number =
          order.nokos_number || null;

        safeOrder.nokos_code =
          order.nokos_code || null;
      }

      return safeOrder;
    });

    return json(200, {
      ok: true,
      orders: safeOrders
    });

  } catch (error) {
    console.error("ORDER HISTORY ERROR:", error);

    return json(500, {
      error: "Gagal memuat riwayat order."
    });
  }
}
