// Ikon game dari Google Play: cari nama game, lalu ambil og:image dari halaman aplikasinya.
const PLAY = "https://play.google.com/store";
const found = new Map();

const words = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !["the", "mobile", "game"].includes(w));
const text = async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { "Accept-Language": "id,en" } });
  return response.ok ? response.text() : "";
};
const meta = (html, name) => html.match(new RegExp('<meta property="og:' + name + '" content="([^"]+)"'))?.[1] || "";

export async function gameLogo(name) {
  if (found.has(name)) return found.get(name);
  const search = await text(PLAY + "/search?c=apps&hl=id&gl=ID&q=" + encodeURIComponent(name));
  const ids = [...new Set([...search.matchAll(/\/store\/apps\/details\?id=([\w.]+)/g)].map(m => m[1]))].slice(0, 3);
  const wanted = words(name);
  let image = "";
  for (const id of ids) {
    const page = await text(PLAY + "/apps/details?hl=id&gl=ID&id=" + id);
    const title = meta(page, "title").toLowerCase();
    const icon = meta(page, "image");
    // Judul harus cocok dengan nama game, supaya tidak memasang ikon game lain.
    if (wanted.some(w => title.includes(w)) && icon.startsWith("https://play-lh.googleusercontent.com/")) {
      image = icon.split("=")[0] + "=w240-h240";
      break;
    }
  }
  if (search) found.set(name, image);
  return image;
}
