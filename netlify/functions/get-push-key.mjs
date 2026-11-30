
import { json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  const publicKey = process.env.VAPID_PUBLIC_KEY;

  if (!publicKey) {
    return json(500, {
      error: "Public Key VAPID belum dikonfigurasi."
    });
  }

  return json(200, {
    publicKey
  });
}
