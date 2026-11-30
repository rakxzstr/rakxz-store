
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
    const subscription = body.subscription;

    if (
      !subscription ||
      !subscription.endpoint ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      return json(400, {
        error: "Data langganan tidak valid."
      });
    }

    const { error } = await db()
      .from("push_subscriptions")
      .upsert(
        {
          endpoint: subscription.endpoint,
          subscription
        },
        {
          onConflict: "endpoint"
        }
      );

    if (error) throw error;

    return json(200, {
      success: true,
      message: "Langganan notifikasi berhasil disimpan."
    });

  } catch (error) {
    console.error("Save push subscription:", error);

    return json(500, {
      error: "Gagal menyimpan langganan notifikasi."
    });
  }
}
