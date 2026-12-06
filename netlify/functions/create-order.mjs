import { json } from "./_shared.mjs";
export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method tidak diizinkan." });
  return json(410, { error: "Pembayaran manual sudah dinonaktifkan. Gunakan tagihan Dipayuk." });
}
