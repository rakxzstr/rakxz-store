import { json } from "./_shared.mjs";
export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Metode tidak diizinkan." });
  return json(410, { error: "Layanan ini sudah diganti. Buka menu Top Up & Produk Digital." });
}
