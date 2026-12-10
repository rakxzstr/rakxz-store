// Nexa Spotify metadata search proxy. Audio extraction/download URLs are intentionally not exposed.
import { json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  const query = String(event.queryStringParameters?.q || "").trim().slice(0, 180);
  if (!query) {
    return json(400, { error: "Masukkan judul lagu atau nama penyanyi." });
  }

  try {
    const endpoint = new URL("https://api.nexadev.my.id/api/spotifyplay");
    endpoint.searchParams.set("q", query);

    const response = await fetch(endpoint.toString(), {
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok || payload?.status !== true) {
      console.error("Nexa Spotify search error:", payload);
      return json(response.status === 429 ? 429 : 502, {
        error: "Pencarian musik dari penyedia sedang gagal. Coba lagi nanti."
      });
    }

    const sourceItems = Array.isArray(payload.data)
      ? payload.data
      : payload.data && typeof payload.data === "object"
        ? [payload.data]
        : [];

    const tracks = sourceItems.map(item => ({
      title: String(item?.title || ""),
      artist: String(item?.artist || ""),
      album: String(item?.album || ""),
      duration: String(item?.duration || ""),
      year: item?.year ? String(item.year) : "",
      cover: String(item?.cover || ""),
      spotify_url: String(item?.spotify_url || "")
    })).filter(item => item.title && item.spotify_url);

    return json(200, { ok: true, query, total: tracks.length, tracks });
  } catch (error) {
    console.error("Nexa Spotify proxy:", error);
    return json(502, {
      error: "Tidak dapat terhubung ke layanan pencarian musik. Coba lagi nanti."
    });
  }
}
