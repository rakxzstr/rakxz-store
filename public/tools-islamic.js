(() => {
"use strict";
const $=id=>document.getElementById(id), API="https://equran.id/api/v2", PRAYER_CITY_KEY="rakxz_prayer_city";
let surahs=[],active=0,audio=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function get(url){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),18000);
 try{const r=await fetch(url,{signal:c.signal,cache:"no-store"});if(!r.ok)throw Error("Server data memberi respons "+r.status+".");const j=await r.json();if(j.code&&j.code!==200)throw Error(j.message||"Data tidak tersedia.");return j.data??j;}finally{clearTimeout(t);}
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
 const p={imsak:'<path d="M12 3a7 7 0 1 0 9 9 8 8 0 0 1-9-9Z"/>',fajr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v4"/>',dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',asr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',maghrib:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',isha:'<path d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z"/>'};
 return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(p[type]||p.imsak)+'</svg>';
}
function dateJakarta(){const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(new Date()),v=t=>p.find(x=>x.type===t)?.value;return v("day")+"-"+v("month")+"-"+v("year");}
function minus(v,n){const m=String(v||"").match(/(\d{1,2}):(\d{2})/);if(!m)return"--:--";const t=(+m[1]*60 + +m[2]-n+1440)%1440;return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");}
async function prayer(){
 const city=$("cityInput").value.trim()||"Jakarta";$("cityInput").value=city;try{localStorage.setItem(PRAYER_CITY_KEY,city);}catch(e){}$("loadPrayer").disabled=true;$("loadPrayer").textContent="Memuat...";$("prayerTimes").dataset.loaded="";$("prayerTimes").innerHTML='<div class="state">Memuat jadwal untuk '+esc(city)+'...</div>';$("prayerDate").textContent="Mengambil tanggal...";
 try{
  const p=new URLSearchParams({city,country:"Indonesia",method:"20"}),d=await get("https://api.aladhan.com/v1/timingsByCity/"+dateJakarta()+"?"+p),t=d.timings||{};
  if(!t.Fajr)throw Error("Jadwal kota tidak ditemukan. Periksa ejaan nama kota.");
  const rows=[["imsak","Imsak",t.Imsak||minus(t.Fajr,10)],["fajr","Subuh",t.Fajr],["dhuhr","Zuhur",t.Dhuhr],["asr","Asar",t.Asr],["maghrib","Magrib",t.Maghrib],["isha","Isya",t.Isha]];
  $("prayerDate").textContent=city+" • "+(d.date?.readable||"");$("prayerTimes").innerHTML=rows.map(r=>'<div class="prayer-row"><span class="prayer-icon">'+prayerIcon(r[0])+'</span><span class="prayer-name">'+r[1]+'</span><time class="prayer-time">'+esc(String(r[2]||"--:--").split(" ")[0])+'</time></div>').join("");$("prayerTimes").dataset.loaded="true";
 }catch(e){$("prayerDate").textContent=city+" • Jadwal belum tersedia";$("prayerTimes").innerHTML='<div class="state error">'+esc(e.name==="AbortError"?"Koneksi terlalu lama.":e.message)+'<br><button class="audio-btn" id="retryPrayer" type="button">Coba lagi</button></div>';$("retryPrayer").addEventListener("click",prayer);}
 finally{$("loadPrayer").disabled=false;$("loadPrayer").textContent="Tampilkan";}
}
$("loadPrayer").addEventListener("click",prayer);$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")prayer();});loadSurahs();prayer();
})();