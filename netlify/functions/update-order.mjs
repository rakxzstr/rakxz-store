
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!isAdmin(event)) {
    return json(401, {
      error: "Akses admin ditolak."
    });
  }

  try {
    const {
      id,
      status,
      rejectionReason,
      nokosNumber,
      nokosCode
    } = JSON.parse(event.body || "{}");

    if (!Number.isInteger(id) || id <= 0) {
      return json(400, {
        error: "ID pesanan tidak valid."
      });
    }

    const allowedStatuses = [
      "Menunggu",
      "Diproses",
      "Akun Sedang Dibuat",
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Ditolak"
    ];

    if (!allowedStatuses.includes(status)) {
      return json(400, {
        error: "Status pesanan tidak valid."
      });
    }

    const reason =
      typeof rejectionReason === "string"
        ? rejectionReason.trim()
        : "";

    if (status === "Ditolak" && !reason) {
      return json(400, {
        error: "Alasan penolakan wajib diisi."
      });
    }

    if (reason.length > 500) {
      return json(400, {
        error: "Alasan maksimal 500 karakter."
      });
    }

    const { data: existing, error: findError } = await db()
      .from("orders")
      .select("id, product")
      .eq("id", id)
      .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      return json(404, {
        error: "Pesanan tidak ditemukan."
      });
    }

    const updateData = {
      status,
      rejection_reason:
        status === "Ditolak" ? reason : null
    };

    if (existing.product === "NOKOS") {
      if (
        nokosNumber !== undefined &&
        (
          typeof nokosNumber !== "string" ||
          nokosNumber.length > 100
        )
      ) {
        return json(400, {
          error: "Nomor NOKOS tidak valid."
        });
      }

      if (
        nokosCode !== undefined &&
        (
          typeof nokosCode !== "string" ||
          nokosCode.length > 200
        )
      ) {
        return json(400, {
          error: "Kode NOKOS tidak valid."
        });
      }

      if (nokosNumber !== undefined) {
        updateData.nokos_number = nokosNumber.trim();
      }

      if (nokosCode !== undefined) {
        updateData.nokos_code = nokosCode.trim();
      }
    }

    const { error } = await db()
      .from("orders")
      .update(updateData)
      .eq("id", id);

    if (error) throw error;

    return json(200, {
      ok: true
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal memperbarui pesanan."
    });
  }
}
