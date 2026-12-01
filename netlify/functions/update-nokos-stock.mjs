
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
    const body = JSON.parse(event.body || "{}");

    if (!Array.isArray(body.codes)) {
      return json(400, {
        error: "Daftar nomor NOKOS tidak valid."
      });
    }

    const inputCodes = body.codes
      .filter(code => typeof code === "string")
      .map(code => code.trim())
      .filter(Boolean);

    if (!inputCodes.length) {
      return json(400, {
        error: "Masukkan minimal satu nomor NOKOS."
      });
    }

    if (inputCodes.length > 500) {
      return json(400, {
        error: "Maksimal 500 nomor NOKOS dalam satu kali penambahan."
      });
    }

    const invalid = inputCodes.find(code => code.length > 200);

    if (invalid) {
      return json(400, {
        error: "Setiap nomor NOKOS maksimal 200 karakter."
      });
    }

    // Hilangkan nomor duplikat dalam input.
    const uniqueCodes = [...new Set(inputCodes)];

    const supabase = db();

    // Periksa nomor yang sudah tersimpan.
    const { data: existing, error: lookupError } = await supabase
      .from("nokos_coupons")
      .select("coupon_code")
      .in("coupon_code", uniqueCodes);

    if (lookupError) throw lookupError;

    const existingSet = new Set(
      (existing || []).map(row => row.coupon_code)
    );

    const newCodes = uniqueCodes.filter(
      code => !existingSet.has(code)
    );

    if (!newCodes.length) {
      return json(409, {
        error: "Semua nomor NOKOS yang dimasukkan sudah ada di database."
      });
    }

    // Tambahkan nomor baru sebagai stok tersedia.
    const rows = newCodes.map(coupon_code => ({
      coupon_code,
      status: "available",
      order_id: null
    }));

    const { data: inserted, error: insertError } = await supabase
      .from("nokos_coupons")
      .insert(rows)
      .select("id");

    if (insertError) throw insertError;

    // Hitung stok tersedia setelah penambahan.
    const { count, error: countError } = await supabase
      .from("nokos_coupons")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (countError) throw countError;

    const added = inserted?.length || 0;

    return json(200, {
      ok: true,
      added,
      stock: count || 0,
      message: `${added} nomor NOKOS berhasil ditambahkan.`
    });

  } catch (error) {
    console.error("update-nokos-stock error:", error);

    return json(500, {
      error: "Gagal menambahkan nomor NOKOS. Periksa log fungsi Netlify untuk detailnya."
    });
  }
}
