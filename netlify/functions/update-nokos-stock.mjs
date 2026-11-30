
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

    if (typeof body.numbers !== "string") {
      return json(400, {
        error: "Daftar nomor NOKOS tidak valid."
      });
    }

    const numbers = [
      ...new Set(
        body.numbers
          .split(/[\n,;]+/)
          .map(number =>
            number.trim().replace(/[\s()-]/g, "")
          )
          .filter(Boolean)
      )
    ];

    if (numbers.length === 0) {
      return json(400, {
        error: "Masukkan minimal satu nomor NOKOS."
      });
    }

    if (numbers.length > 1000) {
      return json(400, {
        error: "Maksimal 1000 nomor dalam satu kali penambahan."
      });
    }

    const invalid = numbers.find(
      number => !/^\+?[0-9]{8,20}$/.test(number)
    );

    if (invalid) {
      return json(400, {
        error: "Format nomor tidak valid: " + invalid
      });
    }

    const supabase = db();

    const rows = numbers.map(phone_number => ({
      phone_number,
      status: "available"
    }));

    // Tambahkan nomor baru tanpa mengaktifkan kembali
    // nomor lama yang sudah pernah diberikan.
    const { data: inserted, error: insertError } =
      await supabase
        .from("nokos_numbers")
        .upsert(rows, {
          onConflict: "phone_number",
          ignoreDuplicates: true
        })
        .select("id");

    if (insertError) {
      throw insertError;
    }

    // Hitung stok nomor yang masih tersedia.
    const { count, error: countError } = await supabase
      .from("nokos_numbers")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (countError) {
      throw countError;
    }

    return json(200, {
      ok: true,
      added: inserted?.length || 0,
      nokosStock: count || 0,
      message: `${inserted?.length || 0} nomor baru berhasil ditambahkan.`
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal menambahkan nomor NOKOS: " +
        (error?.message || "Periksa tabel nokos_numbers dan constraint phone_number.")
    });
  }
}
