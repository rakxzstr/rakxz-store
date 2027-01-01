
import { db, json } from "./_shared.mjs";
import { sync } from "./ppob.mjs";
import { sync as syncSmm } from "./_ditznesia.mjs";

const PPOB_STATUS = {
  ordering: "Diproses", processing: "Diproses", success: "Berhasil",
  refunded: "Gagal, saldo kembali", review: "Sedang Dicek Admin"
};
const PPOB_PRODUCT = { tp: "TOP UP GAME", pd: "PULSA & DATA", ap: "APLIKASI PREMIUM", vc: "VOUCHER" };

// Status diperbarui saat riwayat dibuka, lalu dibaca ulang.
async function ppobHistory(supabase, buyerId) {
  const read = () => supabase.from("ppob_orders").select("*").eq("buyer_id", buyerId)
    .order("created_at", { ascending: false }).limit(100);
  let { data, error } = await read();
  if (error) { console.error("ORDER HISTORY PPOB:", error.message); return []; }
  const open = (data || []).filter(o => ["ordering", "processing"].includes(o.status)).slice(0, 5);
  if (open.length) {
    await Promise.all(open.map(o => sync(supabase, o).catch(e => console.error("PPOB sync:", e.message))));
    ({ data } = await read());
  }
  return (data || []).map(o => ({
    order_id: o.order_id,
    product: PPOB_PRODUCT[o.kind],
    license: o.name + (o.sn ? ` · SN: ${o.sn}` : ""),
    price: o.price,
    payment_total: o.price,
    payment_status: o.status === "refunded" ? "refund" : "paid",
    username: [o.target, o.zone].filter(Boolean).join(" / "),
    status: PPOB_STATUS[o.status],
    created_at: o.created_at
  }));
}

const SMM_STATUS = {
  ordering: "Diproses", pending: "Menunggu", processing: "Diproses", in_progress: "Diproses",
  success: "Berhasil", completed: "Selesai", partial: "Sebagian", canceled: "Dibatalkan, saldo kembali",
  failed: "Gagal, saldo kembali", refunded: "Saldo kembali", review: "Sedang Dicek Admin"
};

async function smmHistory(supabase, buyerId) {
  await syncSmm(supabase, buyerId, "smm").catch(e => console.error("SMM sync:", e.message));
  const { data, error } = await supabase.from("ditz_orders").select("*").eq("buyer_id", buyerId)
    .eq("kind", "smm").order("created_at", { ascending: false }).limit(100);
  if (error) { console.error("ORDER HISTORY SMM:", error.message); return []; }
  return (data || []).map(o => ({
    order_id: "SMM-" + o.id.replace(/-/g, "").slice(0, 10).toUpperCase(),
    product: "SUNTIK SOSMED",
    license: `${o.name} · Jumlah ${o.quantity}` + (o.refunded ? ` · Saldo kembali Rp${Number(o.refunded).toLocaleString("id-ID")}` : ""),
    price: o.price,
    payment_total: o.price,
    payment_status: Number(o.refunded) >= Number(o.price) ? "refund" : "paid",
    username: o.target,
    status: SMM_STATUS[o.status] || o.status,
    created_at: o.created_at
  }));
}

const SYAM_COMPLETED_STATUSES = [
  "Berhasil",
  "Akun Berhasil Dibuat"
];

const OTP_STATUS = {
  ordering: "Diproses", pending: "Menunggu OTP", success: "OTP Masuk",
  canceled: "Dibatalkan, saldo kembali", review: "Sedang Dicek Admin"
};

// Pesanan NOKOS otomatis ada di tabel sendiri. ID Order dibuat dari UUID-nya, jadi selalu sama.
function toHistory(o) {
  return {
    kind: "otp",
    order_id: "NKS-" + o.id.replace(/-/g, "").slice(0, 10).toUpperCase(),
    product: "NOKOS",
    license: `${o.service_name} · ${o.country_name} · Server ${o.server}`,
    service_name: o.service_name,
    country_name: o.country_name,
    server: o.server,
    price: o.price,
    payment_total: o.price,
    payment_status: o.status === "canceled" ? "refund" : "paid",
    status: OTP_STATUS[o.status] || o.status,
    state: o.status,
    nokos_number: o.number,
    nokos_code: o.otp,
    sms_text: o.sms_text,
    expires_at: o.expires_at,
    created_at: o.created_at
  };
}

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

    const { data: otpOrders, error: otpError } = await supabase
      .from("otp_orders")
      .select("id,server,country_name,service_name,number,otp,sms_text,price,status,expires_at,created_at")
      .eq("buyer_id", buyerId)
      .order("created_at", { ascending: false })
      .limit(100);

    // Riwayat produk lain tetap tampil walau tabel NOKOS bermasalah.
    if (otpError) console.error("ORDER HISTORY NOKOS:", otpError.message);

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

    const allOrders = safeOrders
      .concat((otpOrders || []).map(toHistory), await ppobHistory(supabase, buyerId), await smmHistory(supabase, buyerId))
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

    return json(200, {
      ok: true,
      orders: allOrders
    });

  } catch (error) {
    console.error("ORDER HISTORY ERROR:", error);

    return json(500, {
      error: "Gagal memuat riwayat order."
    });
  }
}
