
import { db, json, isAdmin } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  if (!isAdmin(event)) {
    return json(401, {
      error: "Password admin salah."
    });
  }

  try {
    const search = String(
      event.queryStringParameters?.q || ""
    ).trim();

    if (!search) {
      return json(400, {
        error: "Masukkan Order ID atau username."
      });
    }

    if (search.length > 150) {
      return json(400, {
        error: "Pencarian terlalu panjang."
      });
    }

    const supabase = db();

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
        proof_path,
        status,
        rejection_reason,
        created_at
      `)
      .or(
        `order_id.eq.${search},username.eq.${search}`
      )
      .order("created_at", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    const orders = await Promise.all(
      (data || []).map(async order => {
        let proof_url = null;

        if (order.proof_path) {
          const { data: signed, error: signedError } =
            await supabase.storage
              .from("payment-proofs")
              .createSignedUrl(
                order.proof_path,
                3600
              );

          if (signedError) {
            console.error("Gagal membuat URL bukti:", signedError);
          }

          proof_url = signed?.signedUrl || null;
        }

        return {
          ...order,
          proof_url
        };
      })
    );

    return json(200, {
      orders
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mencari riwayat pesanan."
    });
  }
}
