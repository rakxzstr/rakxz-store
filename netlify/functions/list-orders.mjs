
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!(await isAdmin(event))) {
    return json(401, {
      error: "Sesi admin tidak valid atau sudah berakhir."
    });
  }

  try {
    const supabase = db();

    // Ambil seluruh pesanan.
    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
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
        payment_provider,
        payment_invoice_id,
        payment_total,
        payment_expires_at,
        payment_paid_at,
        rejection_reason,
        created_at
      `)
      .order("created_at", {
        ascending: false
      });

    if (error) throw error;

    // Pesanan utama tetap ditampilkan meskipun tabel layanan WhatsApp
    // sedang mengalami masalah skema/izin. Kesalahan WA dikirim ke panel
    // agar penyebabnya terlihat, bukan membuat seluruh daftar order gagal.
    let whatsappOrders = [];
    let whatsappOrdersError = null;
    const whatsappResult = await supabase
      .from("whatsapp_service_orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (whatsappResult.error) {
      whatsappOrdersError = whatsappResult.error.message || "Gagal membaca tabel pesanan WhatsApp.";
      console.error("WHATSAPP SERVICE ORDERS QUERY ERROR:", whatsappResult.error);
    } else {
      whatsappOrders = whatsappResult.data || [];
    }

    // Hitung stok NOKOS yang masih tersedia.
    const { count, error: stockError } = await supabase
      .from("nokos_coupons")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (stockError) throw stockError;

    return json(200, {
      orders: data || [],
      whatsappOrders,
      whatsappOrdersError,
      nokosStock: count || 0
    });

  } catch (error) {
    console.error("LIST ORDERS ERROR:", error);

    return json(500, {
      error: "Gagal mengambil pesanan."
    });
  }
}
