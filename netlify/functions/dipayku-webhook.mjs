
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, json } from "./_shared.mjs";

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

    const expectedBuffer = Buffer.from(expected, "hex");
    const signatureBuffer = Buffer.from(signature, "hex");

    if (!timingSafeEqual(expectedBuffer, signatureBuffer)) {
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

    const { data: order, error: findError } = await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        product,
        price,
        payment_total,
        payment_status,
        status,
        nokos_number,
        nokos_code
      `)
      .eq("payment_invoice_id", data.id)
      .maybeSingle();

    if (findError) throw findError;

    if (!order || order.order_id !== data.ref) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    // Cocokkan nominal dengan data pesanan.
    if (
      Number(data.amount) !== Number(order.price) ||
      Number(data.total) !== Number(order.payment_total)
    ) {
      return json(400, {
        error: "Nominal pembayaran tidak cocok."
      });
    }

    // Simpan status pembayaran terverifikasi.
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

    const { error: paymentError } = await supabase
      .from("orders")
      .update(paymentUpdate)
      .eq("id", order.id);

    if (paymentError) throw paymentError;

    // Alokasi nomor NOKOS.
    if (order.product === "NOKOS") {
      let finalNumber = order.nokos_number || null;

      // Jika admin sudah mengisi nomor secara manual,
      // jangan mengambil stok otomatis lagi.
      if (!finalNumber) {
        const { data: coupon, error: couponError } =
          await supabase.rpc("assign_nokos_coupon", {
            p_order_id: order.order_id
          });

        if (couponError) throw couponError;

        if (coupon) {
          // Hanya isi jika kolom nomor masih kosong.
          // Ini mencegah nomor manual admin tertimpa.
          const { data: updatedRows, error: numberError } =
            await supabase
              .from("orders")
              .update({
                nokos_number: coupon
              })
              .eq("id", order.id)
              .is("nokos_number", null)
              .select("nokos_number");

          if (numberError) throw numberError;

          if (updatedRows && updatedRows.length > 0) {
            finalNumber = updatedRows[0].nokos_number;
          } else {
            // Ada kemungkinan admin mengisi nomor
            // bersamaan dengan proses webhook.
            const { data: latestOrder, error: latestError } =
              await supabase
                .from("orders")
                .select("nokos_number")
                .eq("id", order.id)
                .single();

            if (latestError) throw latestError;

            finalNumber = latestOrder.nokos_number || null;
          }
        }
      }

      // Jangan menimpa status yang sudah diatur admin.
      if (
        ["Menunggu", "Menunggu Pembayaran", "Menunggu Stok"].includes(
          order.status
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
          .eq("id", order.id);

        if (statusError) throw statusError;
      }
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
