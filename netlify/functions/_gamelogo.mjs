// Ikon game dan media sosial dari Google Play (og:image halaman aplikasinya).
// Yang umum memakai ID paket pasti; sisanya dicari lewat pencarian Google Play.
const PLAY = "https://play.google.com/store";
const found = new Map();

const PACKAGES = {
  instagram: ["com.instagram.android"], tiktok: ["com.ss.android.ugc.trill", "com.zhiliaoapp.musically"],
  youtube: ["com.google.android.youtube"], facebook: ["com.facebook.katana"], telegram: ["org.telegram.messenger"],
  twitter: ["com.twitter.android"], x: ["com.twitter.android"], whatsapp: ["com.whatsapp"], shopee: ["com.shopee.id"],
  spotify: ["com.spotify.music"], threads: ["com.instagram.barcelona"], snackvideo: ["com.kwai.bulldog"],
  discord: ["com.discord"], tokopedia: ["com.tokopedia.tkpd"], twitch: ["tv.twitch.android.app"], linkedin: ["com.linkedin.android"],
  "gangstar mirage": ["com.levelinfinite.gst"], "laplace m": ["com.zlongame.sea.fzdl"], valorant: ["com.triad.games.valorant"],
  "genshin impact": ["com.miHoYo.GenshinImpact"], "honkai star rail": ["com.HoYoverse.hkrpgoversea"],
  "zenless zone zero": ["com.HoYoverse.Nap"], "magic chess": ["com.mobilechess.gp"], roblox: ["com.roblox.client"],
  "stumble guys": ["com.kitkagames.fallbuddies"], "clash of clans": ["com.supercell.clashofclans"],
  "clash royale": ["com.supercell.clashroyale"], "sausage man": ["com.GlobalSoFunny.Sausage"]
};
// "x" hanya cocok kalau namanya persis "X".
const packages = name => {
  const lower = name.toLowerCase().trim();
  const key = Object.keys(PACKAGES).find(k => k === "x" ? lower === "x" : lower.includes(k));
  return key ? PACKAGES[key] : [];
};

const words = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !["the", "mobile", "game"].includes(w));
const text = async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { "Accept-Language": "id,en" } });
  return response.ok ? response.text() : "";
};
const meta = (html, name) => html.match(new RegExp('<meta property="og:' + name + '" content="([^"]+)"'))?.[1] || "";

// Ikon satu aplikasi. Kalau "wanted" diisi, judulnya harus cocok supaya tidak memasang ikon game lain.
async function iconOf(id, wanted) {
  const page = await text(PLAY + "/apps/details?hl=id&gl=ID&id=" + id);
  const title = meta(page, "title").toLowerCase();
  const icon = meta(page, "image");
  if (wanted && !wanted.some(w => title.includes(w))) return "";
  return icon.startsWith("https://play-lh.googleusercontent.com/") ? icon.split("=")[0] + "=w240-h240" : "";
}

export async function gameLogo(name) {
  if (found.has(name)) return found.get(name);
  for (const id of packages(name)) {
    const image = await iconOf(id);
    if (image) { found.set(name, image); return image; }
  }
  const search = await text(PLAY + "/search?c=apps&hl=id&gl=ID&q=" + encodeURIComponent(name));
  const ids = [...new Set([...search.matchAll(/\/store\/apps\/details\?id=([\w.]+)/g)].map(m => m[1]))].slice(0, 3);
  let image = "";
  for (const id of ids) {
    image = await iconOf(id, words(name));
    if (image) break;
  }
  if (search) found.set(name, image);
  return image;
}
