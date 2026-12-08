(() => {
"use strict";
const $ = id => document.getElementById(id);
const Q = "https://api.alquran.cloud/v1";
const QURAN_COM = "https://api.quran.com/api/v4";
const P = "https://api.aladhan.com/v1";
let surahs = [], active = 0, audio = null;
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function json(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {signal:controller.signal, cache:"no-store"});
    if (!response.ok) throw new Error("Server data memberi respons " + response.status + ".");
    const result = await response.json();
    if (result.code && result.code !== 200) throw new Error(result.status || "Data tidak tersedia.");
    return result.data;
  } finally { clearTimeout(timer); }
}
function tab(name) {
  const quran = name === "q";
  $("quranTab").classList.toggle("active", quran);
  $("prayerTab").classList.toggle("active", !quran);
  $("quranPanel").classList.toggle("active", quran);
  $("prayerPanel").classList.toggle("active", !quran);
}
$("quranTab").addEventListener("click", () => tab("q"));
$("prayerTab").addEventListener("click", () => { tab("p"); if (!$("prayerTimes").dataset.loaded) prayer(); });
function renderList(filter = "") {
  const query = filter.trim().toLocaleLowerCase("id");
  const list = surahs.filter(s => String(s.number).includes(query) || s.name.toLowerCase().includes(query) || s.englishName.toLowerCase().includes(query) || s.displayName.toLowerCase().includes(query) || s.englishNameTranslation.toLowerCase().includes(query));
  $("surahList").innerHTML = list.length ? list.map(s => '<button type="button" class="surah-item '+(s.number === active ? "active" : "")+'" data-id="'+s.number+'"><span class="surah-num">'+s.number+'</span><span class="surah-meta"><b>'+esc(s.englishName)+'</b><small>'+esc(s.englishNameTranslation)+' • '+s.numberOfAyahs+' ayat</small></span><span class="surah-ar">'+esc(s.name)+'</span></button>').join("") : '<div class="state">Surat tidak ditemukan.</div>';
}
$("surahList").addEventListener("click", e => { const button = e.target.closest("[data-id]"); if (button) loadSurah(Number(button.dataset.id)); });
$("surahSearch").addEventListener("input", e => renderList(e.target.value));
async function loadSurahs() {
  const list = $("surahList");
  list.innerHTML = '<div class="state">Menghubungkan ke sumber data Al-Qur\'an...</div>';
  try {
    const chapterResponse = await fetch(QURAN_COM + "/chapters?language=id", {cache:"no-store"});
    if (!chapterResponse.ok) throw new Error("Sumber data nama surat tidak dapat diakses.");
    const chapterData = await chapterResponse.json();
    surahs = (chapterData.chapters || []).map(chapter => ({
      number: chapter.id,
      name: chapter.name_arabic,
      englishName: chapter.name_simple,
      displayName: chapter.name_complex || chapter.name_simple,
      englishNameTranslation: chapter.translated_name?.name || "",
      numberOfAyahs: chapter.verses_count
    }));
    if (!surahs.length) throw new Error("Daftar surat kosong dari sumber data.");

    renderList();
    loadSurah(1);
  } catch (error) {
    list.innerHTML = '<div class="state error">'+esc(error.name === "AbortError" ? "Koneksi terlalu lama. Periksa internet lalu coba muat ulang." : error.message)+'<br><button type="button" class="audio-btn" id="retrySurahs">Coba lagi</button></div>';
    $("retrySurahs").addEventListener("click", loadSurahs);
  }
}
async function loadSurah(number) {
  if (!surahs.length) return;
  active = number;
  renderList($("surahSearch").value);
  $("quranReader").innerHTML = '<div class="state">Memuat ayat dan terjemahan...</div>';
  if (audio) { audio.pause(); audio = null; }
  try {
    const meta = surahs.find(s => s.number === number);
    const [verseResponse, audioData] = await Promise.all([
      fetch(QURAN_COM + "/verses/by_chapter/" + number + "?language=id&translations=33&fields=text_uthmani&per_page=50", {cache:"no-store"}).then(async response => {
        if (!response.ok) throw new Error("Data ayat dari Quran.com tidak dapat dimuat.");
        return response.json();
      }),
      json(Q + "/surah/" + number + "/ar.alafasy").catch(() => null)
    ]);
    let verses = verseResponse.verses || [];
    const totalPages = verseResponse.pagination?.total_pages || 1;
    if (!verses.length) throw new Error("Ayat surat ini belum tersedia.");
    if (totalPages > 1) {
      const pages = await Promise.all(Array.from({length:totalPages-1}, (_,i) =>
        fetch(QURAN_COM + "/verses/by_chapter/" + number + "?language=id&translations=33&fields=text_uthmani&per_page=50&page=" + (i+2), {cache:"no-store"})
          .then(async response => {
            if (!response.ok) throw new Error("Sebagian ayat gagal dimuat.");
            return response.json();
          })
      ));
      pages.forEach(page => verses.push(...(page.verses || [])));
    }
    const audios = audioData?.ayahs || [];
    const cleanTranslation = value => {
      const node = document.createElement("div");
      node.innerHTML = String(value || "");
      return node.textContent || node.innerText || "";
    };
    $("quranReader").innerHTML = '<div class="reader-heading"><h2>'+esc(meta?.displayName || meta?.englishName)+'</h2><p>'+esc(meta?.englishNameTranslation)+' • '+meta.numberOfAyahs+' ayat</p></div>'+verses.map((ayah, i) => {
      const url = audios[i]?.audio;
      const translation = ayah.translations?.find(item => item.resource_id === 33)?.text || "Terjemahan tidak tersedia.";
      return '<article class="ayah-card"><div class="ayah-top"><span class="ayah-num">'+ayah.verse_number+'</span>'+(url ? '<button type="button" class="audio-btn" data-audio="'+esc(url)+'">▶ Dengarkan</button>' : '')+'</div><p class="ayah-arabic">'+esc(ayah.text_uthmani || "")+'</p><p class="ayah-translation">'+esc(cleanTranslation(translation))+'</p></article>';
    }).join("");
    $("quranReader").querySelectorAll("[data-audio]").forEach(button => button.addEventListener("click", () => {
      if (audio) audio.pause();
      audio = new Audio(button.dataset.audio);
      audio.play().catch(() => alert("Audio belum dapat diputar. Coba lagi."));
    }));
  } catch (error) {
    $("quranReader").innerHTML = '<div class="state error">'+esc(error.name === "AbortError" ? "Koneksi terlalu lama saat memuat ayat." : error.message)+'<br><button type="button" class="audio-btn" id="retryAyah">Coba lagi</button></div>';
    $("retryAyah").addEventListener("click", () => loadSurah(number));
  }
}
function prayerIcon(type) {
  const paths = {
    imsak:'<path d="M12 3a7 7 0 1 0 9 9 8 8 0 0 1-9-9Z"/><path d="M4 5 3 4M6 2V1"/>',
    fajr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v4M4.9 7l2.2 2.2M19.1 7l-2.2 2.2"/>',
    dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    asr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3M4 8l2 2M20 8l-2 2"/>',
    maghrib:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3M4 8l2 2M20 8l-2 2M3 22h18"/>',
    isha:'<path d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z"/><path d="m17 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>'
  };
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[type] || paths.imsak)+'</svg>';
}
function dateJakarta() {
  const parts = new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Jakarta",day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(new Date());
  const get = type => parts.find(part => part.type === type)?.value;
  return get("day")+"-"+get("month")+"-"+get("year");
}
function minusMinutes(value, minutes) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return "--:--";
  const total = (Number(match[1]) * 60 + Number(match[2]) - minutes + 1440) % 1440;
  return String(Math.floor(total / 60)).padStart(2,"0")+":"+String(total % 60).padStart(2,"0");
}
async function prayer() {
  const city = $("cityInput").value.trim() || "Jakarta";
  $("cityInput").value = city;
  $("loadPrayer").disabled = true;
  $("loadPrayer").textContent = "Memuat...";
  $("prayerTimes").dataset.loaded = "";
  $("prayerTimes").innerHTML = '<div class="state">Memuat jadwal untuk '+esc(city)+'...</div>';
  $("prayerDate").textContent = "Mengambil tanggal...";
  try {
    const params = new URLSearchParams({city, country:"Indonesia", method:"20"});
    const data = await json(P + "/timingsByCity/" + dateJakarta() + "?" + params);
    const timings = data.timings || {};
    const rows = [
      ["imsak","Imsak",timings.Imsak || minusMinutes(timings.Fajr,10)],
      ["fajr","Subuh",timings.Fajr],["dhuhr","Zuhur",timings.Dhuhr],
      ["asr","Asar",timings.Asr],["maghrib","Magrib",timings.Maghrib],["isha","Isya",timings.Isha]
    ];
    if (!timings.Fajr) throw new Error("Jadwal kota tidak ditemukan. Periksa ejaan nama kota.");
    $("prayerDate").textContent = city + " • " + (data.date?.readable || "");
    $("prayerTimes").innerHTML = rows.map(row => '<div class="prayer-row"><span class="prayer-icon">'+prayerIcon(row[0])+'</span><span class="prayer-name">'+row[1]+'</span><time class="prayer-time">'+esc(String(row[2] || "--:--").split(" ")[0])+'</time></div>').join("");
    $("prayerTimes").dataset.loaded = "true";
  } catch (error) {
    $("prayerDate").textContent = city + " • Jadwal belum tersedia";
    $("prayerTimes").innerHTML = '<div class="state error">'+esc(error.name === "AbortError" ? "Koneksi terlalu lama. Periksa internet lalu coba lagi." : error.message)+'<br><button type="button" class="audio-btn" id="retryPrayer">Coba lagi</button></div>';
    $("retryPrayer").addEventListener("click", prayer);
  } finally {
    $("loadPrayer").disabled = false;
    $("loadPrayer").textContent = "Tampilkan";
  }
}
$("loadPrayer").addEventListener("click", prayer);
$("cityInput").addEventListener("keydown", event => { if (event.key === "Enter") prayer(); });
loadSurahs();
prayer();
})();