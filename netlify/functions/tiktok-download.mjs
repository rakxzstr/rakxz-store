import { db, json } from "./_shared.mjs";

const TIKTOK_HOST = /(^|\.)tiktok\.com$/i;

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
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function collectFields(value, output = [], depth = 0) {
  if (!value || typeof value !== "object" || depth > 6) return output;
  if (Array.isArray(value)) {
    for (const item of value) collectFields(item, output, depth + 1);
    return output;
  }
  output.push(value);
  for (const item of Object.values(value)) {
    if (item && typeof item === "object") collectFields(item, output, depth + 1);
  }
  return output;
}

function findUrl(objects, keys) {
  for (const object of objects) {
    for (const key of keys) {
      const value = object?.[key];
      const url = safeMediaUrl(typeof value === "object" && value ? (value.url || value.href) : value);
      if (url) return url;
    }
  }
  return null;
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

    if (!token) return json(401, { error: "Silakan login terlebih dahulu." });

    const supabase = db();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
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

    const apiUrl = new URL("https://api.nexadev.my.id/api/snaptik/");
    apiUrl.searchParams.set("url", videoUrl);

    let upstream;
    try {
      upstream = await fetch(apiUrl.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(30000)
      });
    } catch (error) {
      console.error("Nexa API request failed:", error);
      return json(502, { error: "Tidak dapat menghubungi Nexa API. Coba lagi nanti." });
    }

    let raw;
    try {
      raw = await upstream.json();
    } catch {
      return json(502, { error: "Respons Nexa API bukan JSON yang valid." });
    }

    if (!upstream.ok) {
      console.error("Nexa TikTok API error:", upstream.status, raw);
      if (upstream.status === 429) {
        return json(429, { error: "Batas permintaan Nexa API tercapai. Coba lagi nanti." });
      }
      return json(502, {
        error: raw?.message || raw?.error || "Nexa API gagal memproses tautan TikTok."
      });
    }

    if (raw?.status === false) {
      return json(422, {
        error: raw?.message || raw?.msg || "Nexa API tidak berhasil memproses video TikTok."
      });
    }

    const objects = collectFields(raw);
    const downloadLinks = Array.isArray(raw?.download_links)
      ? raw.download_links
      : objects.find(item => Array.isArray(item.download_links))?.download_links || [];

    const matchingLink = format === "mp3"
      ? downloadLinks.find(item => /mp3|audio/i.test(String(item?.type || "")))
      : downloadLinks.find(item => /mp4.*hd|hd.*mp4/i.test(String(item?.type || ""))) ||
        downloadLinks.find(item => /mp4.*no watermark|no watermark.*mp4/i.test(String(item?.type || ""))) ||
        downloadLinks.find(item => /mp4/i.test(String(item?.type || "")));

    const selectedUrl = safeMediaUrl(matchingLink?.url) || (
      format === "mp3"
        ? findUrl(objects, ["audio", "audio_url", "audioUrl", "mp3", "mp3_url", "music", "music_url", "sound"])
        : findUrl(objects, [
            "no_watermark", "noWatermark", "nowm", "video_no_watermark",
            "video_url", "videoUrl", "video", "download_url", "downloadUrl", "url", "play"
          ])
    );

    if (!selectedUrl) {
      const message = objects.map(item => item.message || item.msg || item.error)
        .find(value => typeof value === "string" && value.trim());
      console.error("Nexa API response format not recognized:", raw);
      return json(422, {
        error: message || (format === "mp3"
          ? "Link audio tidak ditemukan pada respons Nexa API."
          : "Link video tidak ditemukan pada respons Nexa API.")
      });
    }

    const cover = safeMediaUrl(raw?.thumbnail) ||
      findUrl(objects, ["cover", "cover_url", "coverUrl", "thumbnail", "origin_cover"]);
    const titleValue = raw?.title || objects.map(item => item.title || item.desc || item.description)
      .find(value => typeof value === "string" && value.trim());
    const artistValue = (typeof raw?.author === "string" ? raw.author : null) ||
      objects.map(item =>
        item.author?.nickname || item.author?.name || item.nickname || item.username
      ).find(value => typeof value === "string" && value.trim());
    const durationValue = objects.map(item => item.duration)
      .find(value => Number.isFinite(Number(value)));

    return json(200, {
      ok: true,
      format,
      title: String(titleValue || "Video TikTok").slice(0, 240),
      artist: String(artistValue || "").slice(0, 100),
      cover,
      duration: Number(durationValue) || 0,
      downloadUrl: selectedUrl,
      expiresQuickly: true
    });
  } catch (error) {
    console.error("TIKTOK DOWNLOAD ERROR:", error);
    return json(500, { error: "Terjadi kesalahan saat memproses unduhan." });
  }
}
