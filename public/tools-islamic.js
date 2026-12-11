(() => {
"use strict";
const $=id=>document.getElementById(id), API="https://equran.id/api/v2";
let surahs=[],active=0,audio=null,refreshHandle=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function get(url){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),18000);
 try{const r=await fetch(url,{signal:c.signal,cache:"no-store"});if(!r.ok)throw Error("Server data memberi respons "+r.status+".");const j=await r.json();if(j.code&&j.code!==200)throw Error(j.message||"Data tidak tersedia.");if(j.status===false)throw Error(j.message||"Data tidak tersedia.");return j.data??j;}finally{clearTimeout(t);}
}
function tab(q){$("quranTab").classList.toggle("active",q);$("prayerTab").classList.toggle("active",!q);$("quranPanel").classList.toggle("active",q);$("prayerPanel").classList.toggle("active",!q);}
$("quranTab").addEventListener("click",()=>tab(true));
$("prayerTab").addEventListener("click",()=>{tab(false);if(!$("prayerTimes").dataset.loaded)prayer();});
function renderList(filter=""){
 const q=filter.trim().toLocaleLowerCase("id"),items=surahs.filter(s=>String(s.no).includes(q)||s.name.toLocaleLowerCase("id").includes(q)||s.meaning.toLocaleLowerCase("id").includes(q)||s.arabic.includes(q));
 $("surahList").innerHTML=items.length?items.map(s=>'<button type="button" class="surah-item '+(s.no===active?"active":"")+'" data-id="'+s.no+'"><span class="surah-num">'+s.no+'</span><span class="surah-meta"><b>'+esc(s.name)+'</b><small>'+esc(s.meaning)+' • '+s.count+' ayat</small></span><span class="surah-ar">'+esc(s.arabic)+'</span></button>').join(""):'<div class="state">Surat tidak ditemukan.</div>';
}
$("surahList").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(b)loadSurah(+b.dataset.id);});
$("surahSearch").addEventListener("input",e=>renderList(e.target.value));
async function loadSurahs(){
 $("surahList").innerHTML='<div class="state">Memuat daftar surat...</div>';
 try{
  const d=await get(API+"/surat");if(!Array.isArray(d)||d.length!==114)throw Error("Daftar 114 surat belum berhasil dimuat lengkap.");
  surahs=d.map(x=>({no:+x.nomor,name:x.namaLatin||x.nama,arabic:x.nama||"",meaning:x.arti||"",count:+x.jumlahAyat||0}));
  renderList();loadSurah(1);
 }catch(e){$("surahList").innerHTML='<div class="state error">'+esc(e.message)+'<br><button class="audio-btn" id="retrySurahs" type="button">Coba lagi</button></div>';$("retrySurahs").addEventListener("click",loadSurahs);}
}
async function loadSurah(no){
 if(!surahs.length)return;active=no;renderList($("surahSearch").value);$("quranReader").innerHTML='<div class="state">Memuat teks Arab, bacaan latin, dan terjemahan...</div>';
 if(audio){audio.pause();audio=null;}
 try{
  const meta=surahs.find(x=>x.no===no),d=await get(API+"/surat/"+no),verses=d.ayat||[];if(!meta||!verses.length)throw Error("Data ayat tidak tersedia.");
  $("quranReader").innerHTML='<div class="reader-heading"><h2>'+esc(meta.name)+'</h2><p>'+esc(meta.meaning)+' • '+meta.count+' ayat</p></div>'+verses.map(a=>{
   const aud=a.audio||{},url=aud["05"]||aud["01"]||Object.values(aud)[0]||"";
   return '<article class="ayah-card"><div class="ayah-top"><span class="ayah-num">'+(+a.nomorAyat||0)+'</span>'+(url?'<button class="audio-btn" type="button" data-audio="'+esc(url)+'">▶ Dengarkan</button>':"")+'</div><p class="ayah-arabic" lang="ar">'+esc(a.teksArab||"")+'</p><p class="ayah-latin">'+esc(a.teksLatin||"")+'</p><p class="ayah-translation">'+esc(a.teksIndonesia||"")+'</p></article>';
  }).join("");
  $("quranReader").querySelectorAll("[data-audio]").forEach(b=>b.addEventListener("click",()=>{if(audio)audio.pause();audio=new Audio(b.dataset.audio);audio.play().catch(()=>alert("Audio belum dapat diputar."));}));
 }catch(e){$("quranReader").innerHTML='<div class="state error">'+esc(e.message)+'<br><button class="audio-btn" id="retryAyah" type="button">Coba lagi</button></div>';$("retryAyah").addEventListener("click",()=>loadSurah(no));}
}
function prayerIcon(type){
 const p={imsak:'<path d="M12 3a7 7 0 1 0 9 9 8 8 0 0 1-9-9Z"/>',fajr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v4"/>',dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',asr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',maghrib:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',sunrise:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',dhuha:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',isha:'<path d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z"/>'};
 return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(p[type]||p.imsak)+'</svg>';
}
const PRAYER_CITY_KEY="rakxz_prayer_city";
function jakartaDate(){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const pick=t=>parts.find(x=>x.type===t)?.value;
 return pick("year")+"-"+pick("month")+"-"+pick("day");
}
function normalizeCity(value){
 return String(value||"").toLocaleUpperCase("id").replace(/^(KABUPATEN|KAB\\.|KOTA)\\s*/,"").trim();
}
async function findPrayerCity(keyword){
 const query=String(keyword||"").trim();
 if(!query)throw Error("Masukkan nama kota atau kabupaten terlebih dahulu.");
 const result=await get("https://api.myquran.com/v3/sholat/kabkota/cari/"+encodeURIComponent(query));
 const list=Array.isArray(result)?result:(Array.isArray(result?.data)?result.data:[]);
 if(!list.length)throw Error("Kota/kabupaten tidak ditemukan. Coba nama wilayah yang lebih lengkap.");
 const nameOf=x=>String(x.lokasi||x.nama||x.name||x.kabko||"");
 const idOf=x=>String(x.id||x.city_id||x.kode||"");
 const wanted=normalizeCity(query);
 const exact=list.filter(x=>normalizeCity(nameOf(x))===wanted);
 const preferredPrefix=/^KABUPATEN|^KAB\\./i.test(query)?"KAB":/^KOTA\\s/i.test(query)?"KOTA":"KOTA";
 const selected=exact.find(x=>nameOf(x).toLocaleUpperCase("id").startsWith(preferredPrefix))||exact[0]||list.find(x=>/^KOTA\\s/i.test(nameOf(x)))||list[0];
 if(!idOf(selected))throw Error("ID wilayah tidak tersedia dari server jadwal.");
 return {id:idOf(selected),name:nameOf(selected)||query};
}
function renderPrayerRows(day){
 const rows=[
  ["imsak","Imsak"],["subuh","Subuh"],["terbit","Terbit"],["dhuha","Duha"],
  ["dzuhur","Zuhur"],["ashar","Asar"],["maghrib","Magrib"],["isya","Isya"]
 ].filter(([key])=>day[key]);
 if(!rows.length)throw Error("Data waktu shalat dari server tidak lengkap.");
 $("prayerTimes").innerHTML=rows.map(([key,label])=>'<div class="prayer-row"><span class="prayer-icon">'+prayerIcon(key)+'</span><span class="prayer-name">'+label+'</span><time class="prayer-time">'+esc(day[key])+'</time></div>').join("");
 $("prayerTimes").dataset.loaded="true"; $("prayerTimes").dataset.date=jakartaDate();
}
async function prayer(){
 const button=$("loadPrayer"),cityInput=$("cityInput"),times=$("prayerTimes");
 if(button){button.disabled=true;button.textContent="Memuat...";}
 times.dataset.loaded="";
 times.innerHTML='<div class="state">Memuat jadwal shalat...</div>';
 try{
  const city=await findPrayerCity(cityInput.value);
  const today=jakartaDate();
  const data=await get("https://api.myquran.com/v3/sholat/jadwal/"+encodeURIComponent(city.id)+"/"+today+"?tz=Asia%2FJakarta");
  const schedule=data?.jadwal;
  const day=schedule&&typeof schedule==="object"?(schedule[today]||schedule):null;
  if(!day||typeof day!=="object")throw Error(data?.message||"Jadwal untuk tanggal hari ini belum tersedia.");
  renderPrayerRows(day);
  cityInput.value=city.name;
  try{localStorage.setItem(PRAYER_CITY_KEY,city.name);}catch(e){}
  $("prayerDate").textContent=city.name+" • "+today+" • WIB";
 }catch(e){
  $("prayerDate").textContent="Jadwal belum tersedia";
  const message=e.name==="AbortError"?"Server jadwal terlalu lama merespons. Coba lagi beberapa saat.":(e.message||"Gagal memuat jadwal shalat.");
  times.innerHTML='<div class="state error">'+esc(message)+'<br><button class="audio-btn" id="retryPrayer" type="button">Coba lagi</button></div>';
  $("retryPrayer").addEventListener("click",prayer);
 }finally{
  if(button){button.disabled=false;button.textContent="Perbarui Jadwal";}
 }
}
$("loadPrayer").addEventListener("click",prayer);
$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")prayer();});
loadSurahs();
(async()=>{
 const saved=(()=>{try{return localStorage.getItem(PRAYER_CITY_KEY)||"";}catch(e){return "";}})();
 $("cityInput").value=saved||"Bandung";
 await prayer();
 if(refreshHandle)clearInterval(refreshHandle);
 refreshHandle=setInterval(()=>{
  const date=jakartaDate();
  if($("prayerTimes").dataset.date!==date)prayer();
 },60000);
})();
})();