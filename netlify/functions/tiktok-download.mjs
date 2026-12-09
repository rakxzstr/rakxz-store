import { db, json } from "./_shared.mjs";

const TIKTOK_HOST = /(^|\\.)tiktok\\.com$/i;

function validTikTokUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    return /^https?:$/.test(parsed.protocol) &&
      TIKTOK_HOST.test(parsed.hostname) &&
      parsed.username === "" &&
      parsed.password === ""
      ? parsed.href
      : null;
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
    const token = authorization.replace(/^Bearer\\s+/i, "").trim();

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
    const format = String(body.format || "").toLowerCase();
    const quality = String(body.quality || "standard").toLowerCase();

    if (!videoUrl) {
      return json(400, { error: "Masukkan tautan video TikTok yang valid." });
    }

    if (!["mp4", "mp3"].includes(format)) {
      return json(400, { error: "Format download tidak didukung." });
    }

    if (!["standard", "hd"].includes(quality)) {
      return json(400, { error: "Kualitas video tidak valid." });
    }

    const apiKey = process.env.TIKLIVE_API_KEY;
    if (!apiKey) {
      console.error("TIKLIVE_API_KEY belum diatur.");
      return json(503, { error: "Layanan downloader belum dikonfigurasi admin." });
    }

    const endpoint = format === "mp3"
      ? "https://api.tikliveapi.com/download-music/"
      : "https://api.tikliveapi.com/download-video/";

    const apiUrl = new URL(endpoint);
    apiUrl.searchParams.set("url", videoUrl);

    const upstream = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "X-Api-Key": apiKey,
        "Accept": "application/json"
      },
      cache: "no-store"
    });

    let payload;
    try {
      payload = await upstream.json();
    } catch {
      return json(502, { error: "Respons layanan TikLiveAPI tidak dapat dibaca." });
    }

    if (!upstream.ok) {
      console.error("TikLiveAPI error:", upstream.status, payload);
      return json(
        upstream.status === 429 ? 429 : 502,
        { error: upstream.status === 429
          ? "Batas permintaan API tercapai. Coba beberapa saat lagi."
          : "TikLiveAPI gagal memproses video. Periksa link atau saldo kredit API." }
      );
    }

    const downloadUrl = format === "mp3"
      ? payload?.music
      : quality === "hd"
        ? (payload?.video_hd || payload?.video)
        : (payload?.video || payload?.video_hd);

    if (
      typeof downloadUrl !== "string" ||
      !/^https:\/\//i.test(downloadUrl)
    ) {
      return json(502, { error: "Link file download tidak tersedia dari TikLiveAPI." });
    }

    const downloadHost = new URL(downloadUrl).hostname.toLowerCase();
    if (
      !downloadHost.endsWith("tiktokcdn.com") &&
      !downloadHost.endsWith("tiktokcdn-us.com") &&
      !downloadHost.endsWith("tokcdn.com")
    ) {
      return json(502, { error: "Host file hasil API tidak dikenali." });
    }

    return json(200, {
      ok: true,
      format,
      quality: format === "mp4" ? quality : null,
      downloadUrl,
      expiresQuickly: true
    });
  } catch (error) {
    console.error("TIKTOK DOWNLOAD ERROR:", error);
    return json(500, { error: "Terjadi kesalahan saat memproses download." });
  }
}
