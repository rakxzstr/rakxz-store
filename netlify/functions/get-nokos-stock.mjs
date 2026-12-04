
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      ok: false,
      error: "Method tidak diizinkan."
    });
  }

  try {
    const supabase = db();

    const { count, error: countError } = await supabase
      .from("nokos_coupons")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "available");

    if (countError) throw countError;

    // PEMBELI HANYA MENERIMA JUMLAH STOK
    if (!(await isAdmin(event))) {
      return json(200, {
        ok: true,
        stock: count || 0
      });
    }

    // ADMIN MENERIMA DAFTAR NOMOR YANG MASIH TERSEDIA
    const items = [];
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("nokos_coupons")
        .select("id, coupon_code")
        .eq("status", "available")
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1);

      if (error) throw error;

      items.push(...(data || []));

      if (!data || data.length < pageSize) break;

      from += pageSize;
    }

    return json(200, {
      ok: true,
      stock: count || 0,
      items
    });

  } catch (error) {
    console.error("get-nokos-stock error:", error);

    return json(500, {
      ok: false,
      error: "Gagal mengambil stok nomor NOKOS."
    });
  }
}
