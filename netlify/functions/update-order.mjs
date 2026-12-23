
import { db, json, isAdmin } from "./_shared.mjs";

const ALLOWED_STATUSES = [
  "Menunggu Pembayaran",
  "Menunggu",
  "Diproses",
  "Akun Sedang Dibuat",
  "Akun Berhasil Dibuat",
  "Menunggu Stok",
  "Berhasil",
  "Ditolak"
];

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      ok: false,
      error: "Metode tidak diizinkan."
    });
  }

  try {
    // Verifikasi sesi perangkat admin.
    if (!(await isAdmin(event))) {
      return json(401, {
        ok: false,
        error: "Sesi admin tidak valid atau sudah berakhir."
      });
    }

    let body;

    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, {
        ok: false,
        error: "Format data tidak valid."
      });
    }

    const id = Number(body.id);
    const status = String(body.status || "").trim();
    const rejectionReason =
      String(body.rejectionReason || "").trim();

    if (!Number.isSafeInteger(id) || id <= 0) {
      return json(400, {
        ok: false,
        error: "ID pesanan tidak valid."
      });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
      return json(400, {
        ok: false,
        error: "Status pesanan tidak valid."
      });
    }

    if (status === "Ditolak" && !rejectionReason) {
      return json(400, {
        ok: false,
        error: "Alasan penolakan wajib diisi."
      });
    }

    if (rejectionReason.length > 500) {
      return json(400, {
        ok: false,
        error: "Alasan penolakan terlalu panjang."
      });
    }

    const supabase = db();

    const { data: existing, error: findError } =
      await supabase
        .from("orders")
        .select("id, order_id, product")
        .eq("id", id)
        .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      return json(404, {
        ok: false,
        error: "Pesanan tidak ditemukan."
      });
    }

    const changes = {
      status,
      rejection_reason:
        status === "Ditolak"
          ? rejectionReason
          : null
    };

    // Nomor dan kode NOKOS dapat diubah admin.
    if (existing.product === "NOKOS") {
      const nokosNumber =
        String(body.nokosNumber ?? "").trim();

      const nokosCode =
        String(body.nokosCode ?? "").trim();

      if (
        nokosNumber.length > 100 ||
        nokosCode.length > 200
      ) {
        return json(400, {
          ok: false,
          error: "Nomor atau kode NOKOS terlalu panjang."
        });
      }

      changes.nokos_number =
        status === "Ditolak"
          ? null
          : nokosNumber || null;

      changes.nokos_code =
        status === "Ditolak"
          ? null
          : nokosCode || null;
    }

    const { data: updated, error: updateError } =
      await supabase
        .from("orders")
        .update(changes)
        .eq("id", id)
        .select(`
          id,
          order_id,
          product,
          status,
          payment_status,
          nokos_number,
          nokos_code,
          rejection_reason
        `)
        .single();

    if (updateError) throw updateError;

    return json(200, {
      ok: true,
      order: updated,
      message: "Perubahan pesanan berhasil disimpan."
    });

  } catch (error) {
    console.error("UPDATE ORDER ERROR:", error);

    return json(500, {
      ok: false,
      error: "Gagal memperbarui pesanan."
    });
  }
}
