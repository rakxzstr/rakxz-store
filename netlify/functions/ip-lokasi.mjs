import { json } from "./_shared.mjs";

// Perkiraan daerah dari alamat IP (diisi Vercel). Tidak disimpan.
export async function handler(event) {
  const headers = event.headers || {};
  let city = String(headers["x-vercel-ip-city"] || "");
  try { city = decodeURIComponent(city); } catch {}
  return json(200, {
    country: String(headers["x-vercel-ip-country"] || ""),
    region: String(headers["x-vercel-ip-country-region"] || ""),
    city
  });
}
