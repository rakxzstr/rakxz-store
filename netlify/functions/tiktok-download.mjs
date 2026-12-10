import { db, json } from "./_shared.mjs";

const TIKTOK_HOST = /(^|\.)tiktok\.com$/i;
const RAPIDAPI_DEFAULT_HOST = "ssstktok-tiktok-downloader.p.rapidapi.com";

function validTikTokUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    if (
      !/^https?:$/.test(parsed.protocol) ||
      !TIKTOK_HOST.test(parsed.hostname) ||
      parsed.username ||
      parsed.password
    ) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function safeMediaUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:") return null;
    if (host !== "ssstktok.com" && !host.endsWith(".ssstktok.com")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Metode tidak diizinkan." });
  }

  try {
    const authorization =
      event.headers?.authorization ||
      event.headers?.Authorization ||
      "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return json(401, { error: "Silakan login terlebih dahulu." });
    }

    const supabase = db();
    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, { error: "Sesi login tidak valid." });
    }

    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "Format data tidak valid." });
    }

    const videoUrl = validTikTokUrl(body.url);
    const format = String(body.format || "mp4").toLowerCase();

    if (!videoUrl) {
      return json(400, { error: "Masukkan tautan TikTok publik yang valid." });
    }
    if (!["mp4", "mp3"].includes(format)) {
      return json(400, { error: "Format unduhan tidak didukung." });
    }

    const apiKey = process.env.RAPIDAPI_KEY;
    const apiHost = String(process.env.RAPIDAPI_HOST || RAPIDAPI_DEFAULT_HOST)
      .trim()
      .toLowerCase();

    if (!apiKey) {
      return json(503, {
        error: "API downloader belum dikonfigurasi. Admin perlu mengatur RAPIDAPI_KEY di Vercel."
      });
    }

    if (!/^[a-z0-9.-]+$/.test(apiHost)) {
      return json(503, { error: "Konfigurasi host RapidAPI tidak valid." });
    }

    let upstream;
    try {
      upstream = await fetch("https://" + apiHost + "/processTikTok", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "X-RapidAPI-Key": apiKey,
          "X-RapidAPI-Host": apiHost
        },
        body: JSON.stringify({ url: videoUrl }),
        cache: "no-store",
        signal: AbortSignal.timeout(30000)
      });
    } catch (error) {
      console.error("RapidAPI request failed:", error);
      return json(502, { error: "Tidak dapat menghubungi layanan downloader. Coba lagi nanti." });
    }

    let raw;
    try {
      raw = await upstream.json();
    } catch {
      return json(502, { error: "Respons API downloader tidak dapat dibaca." });
    }

    if (!upstream.ok) {
      console.error("RapidAPI TikTok error:", upstream.status, raw);
      if (upstream.status === 429) {
        return json(429, { error: "Kuota atau batas permintaan API tercapai. Coba lagi nanti." });
      }
      if (upstream.status === 401) {
        return json(503, { error: "RapidAPI menolak API key (401). Pastikan RAPIDAPI_KEY berasal dari Developer Dashboard > Apps > Authorization dan tidak ada spasi." });
      }
      if (upstream.status === 403) {
        return json(503, { error: "RapidAPI menolak akses (403). Periksa apakah sudah Subscribe ke API yang sama dan RAPIDAPI_HOST cocok persis dengan host pada Code Snippets." });
      }
      return json(502, { error: raw?.message || raw?.error || "API gagal memproses tautan TikTok." });
    }

    const payload = raw?.data && typeof raw.data === "object" ? raw.data : raw;
    const links = payload?.download_link || {};
    const selectedUrl = format === "mp3"
      ? safeMediaUrl(links.mp3 || payload.audio)
      : safeMediaUrl(links.no_watermark_hd || links.no_watermark || links.watermark_hd || links.watermark);

    if (!selectedUrl) {
      return json(422, {
        error: payload?.message || payload?.error || "Tautan media tidak tersedia. Pastikan video bersifat publik dan dapat diproses."
      });
    }

    const cover = safeMediaUrl(payload.cover);
    const title = String(payload.title || payload.description || "Video TikTok").slice(0, 240);
    const artist = String(
      payload.author?.nickname ||
      payload.artist ||
      payload.author?.unique_id ||
      ""
    ).slice(0, 100);

    return json(200, {
      ok: true,
      format,
      title,
      artist,
      cover,
      duration: Number(payload.duration) || 0,
      downloadUrl: selectedUrl,
      expiresQuickly: true
    });
  } catch (error) {
    console.error("TIKTOK DOWNLOAD ERROR:", error);
    return json(500, { error: "Terjadi kesalahan saat memproses unduhan." });
  }
}
