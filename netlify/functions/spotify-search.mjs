// Spotify catalog search proxy. Credentials stay on the Vercel server.
import { json } from "./_shared.mjs";

let cachedToken = "";
let tokenExpiresAt = 0;

async function getSpotifyToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60000) return cachedToken;

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Spotify belum dikonfigurasi. Tambahkan SPOTIFY_CLIENT_ID dan SPOTIFY_CLIENT_SECRET di Vercel.");
  }

  const credentials = Buffer.from(clientId + ":" + clientSecret).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials",
    cache: "no-store"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    console.error("Spotify token error:", data);
    throw new Error("Gagal terhubung ke Spotify. Periksa kredensial aplikasi.");
  }

  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;
  return cachedToken;
}

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  const query = String(event.queryStringParameters?.q || "").trim().slice(0, 180);
  if (!query) return json(400, { error: "Masukkan judul lagu atau nama penyanyi." });

  try {
    const token = await getSpotifyToken();
    const params = new URLSearchParams({
      q: query,
      type: "track",
      market: "ID",
      limit: "20"
    });
    const response = await fetch("https://api.spotify.com/v1/search?" + params, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("Spotify search error:", data);
      return json(response.status === 429 ? 429 : 502, {
        error: response.status === 429
          ? "Spotify sedang membatasi pencarian. Coba lagi sebentar."
          : "Spotify gagal memproses pencarian."
      });
    }

    const tracks = (data.tracks?.items || []).filter(Boolean).map(track => ({
      id: track.id,
      name: track.name,
      artists: (track.artists || []).map(artist => artist.name),
      album: track.album?.name || "",
      image: track.album?.images?.[0]?.url || track.album?.images?.[1]?.url || "",
      spotifyUrl: track.external_urls?.spotify || "",
      uri: track.uri || "",
      durationMs: track.duration_ms || 0,
      explicit: Boolean(track.explicit)
    }));

    return json(200, { ok: true, query, total: data.tracks?.total || tracks.length, tracks });
  } catch (error) {
    console.error("Spotify search endpoint:", error);
    return json(500, { error: error.message || "Pencarian Spotify gagal." });
  }
}
