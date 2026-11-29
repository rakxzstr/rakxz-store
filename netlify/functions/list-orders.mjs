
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
      .order("created_at", { ascending: false });

    if (error) throw error;

    const { data: settings, error: settingsError } =
      await supabase
        .from("store_settings")
        .select("nokos_stock")
        .eq("id", 1)
        .single();

    if (settingsError) throw settingsError;

    const orders = await Promise.all(
      (data || []).map(async order => {
        let proof_url = null;

        if (order.proof_path) {
          const { data: signed } = await supabase
            .storage
            .from("payment-proofs")
            .createSignedUrl(order.proof_path, 3600);

          proof_url = signed?.signedUrl || null;
        }

        return {
          ...order,
          proof_url
        };
      })
    );

    return json(200, {
      orders,
      nokosStock: settings.nokos_stock
    });

  } catch (error) {
    console.error(error);

    return json(500, {
      error: "Gagal mengambil pesanan."
    });
  }
}
