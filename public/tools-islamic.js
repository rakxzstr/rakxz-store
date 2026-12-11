(() => {
"use strict";
const $=id=>document.getElementById(id), API="https://equran.id/api/v2", PRAYER_CITY_KEY="rakxz_prayer_city", REGION_URL="https://sajadah.org/api/v1/regions.json";
let surahs=[],active=0,audio=null,regions=[],activeRegion=null,lastPrayerDate="",refreshHandle=null;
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
function regionDate(region){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:region.tz,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const pick=t=>parts.find(x=>x.type===t)?.value;
 return pick("year")+"-"+pick("month")+"-"+pick("day");
}
function distanceKm(a,b,c,d){
 const rad=x=>x*Math.PI/180,lat1=rad(a),lat2=rad(c),dLat=rad(c-a),dLon=rad(d-b);
 const h=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
async function loadRegions(){
 if(regions.length)return regions;
 const data=await get(REGION_URL);
 if(!Array.isArray(data.regions)||!data.regions.length)throw Error("Daftar wilayah jadwal Kemenag belum tersedia.");
 regions=data.regions.filter(r=>r.country==="ID"&&Number.isFinite(+r.lat)&&Number.isFinite(+r.lng));
 return regions;
}
function findRegionByCity(city){
 const q=city.trim().toLocaleLowerCase("id");
 return regions.find(r=>[r.name,r.shortName,r.nameOfficial].some(v=>String(v||"").toLocaleLowerCase("id")===q))
  ||regions.find(r=>[r.name,r.shortName,r.nameOfficial].some(v=>String(v||"").toLocaleLowerCase("id").includes(q)));
}
async function setRegionFromLocation(){
 await loadRegions();
 if(!navigator.geolocation)throw Error("Browser tidak mendukung deteksi lokasi.");
 const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:10000,maximumAge:3600000}));
 const lat=position.coords.latitude,lng=position.coords.longitude;
 return regions.reduce((best,r)=>{
  const dist=distanceKm(lat,lng,+r.lat,+r.lng);
  return !best||dist<best.dist?{region:r,dist}:best;
 },null)?.region;
}
function renderPrayerRows(day,fields){
 const values=Object.fromEntries(fields.map((f,i)=>[f,day[i]]));
 const rows=[
  ["imsak","Imsak",values.imsak],["fajr","Subuh",values.fajr],
  ["sunrise","Terbit",values.sunrise],["dhuha","Duha",values.dhuha],
  ["dhuhr","Zuhur",values.dhuhr],["asr","Asar",values.asr],
  ["maghrib","Magrib",values.maghrib],["isha","Isya",values.isha]
 ].filter(r=>r[2]);
 $("prayerTimes").innerHTML=rows.map(r=>'<div class="prayer-row"><span class="prayer-icon">'+prayerIcon(r[0])+'</span><span class="prayer-name">'+r[1]+'</span><time class="prayer-time">'+esc(String(r[2]))+'</time></div>').join("");
 $("prayerTimes").dataset.loaded="true";
}
async function prayer(options={}){
 const button=$("loadPrayer"),cityInput=$("cityInput"),times=$("prayerTimes");
 if(button){button.disabled=true;button.textContent="Memuat...";}
 times.dataset.loaded="";
 times.innerHTML='<div class="state">Memuat jadwal resmi Kemenag...</div>';
 try{
  await loadRegions();
  let region=options.region||activeRegion;
  if(!region&&!options.skipLocation){
   try{region=await setRegionFromLocation();}catch(locationError){
    const saved=(()=>{try{return localStorage.getItem(PRAYER_CITY_KEY)||"";}catch(e){return "";}})();
    region=findRegionByCity(cityInput.value.trim()||saved||"Jakarta");
   }
  }
  if(!region)region=findRegionByCity(cityInput.value.trim()||"Jakarta");
  if(!region)throw Error("Wilayah tidak ditemukan. Masukkan nama kota/kabupaten di Indonesia.");
  activeRegion=region;
  cityInput.value=region.shortName||region.name;
  try{localStorage.setItem(PRAYER_CITY_KEY,region.shortName||region.name);}catch(e){}
  const today=regionDate(region),year=Number(today.slice(0,4));
  if(!Array.isArray(region.years)||!region.years.includes(year))throw Error("Jadwal untuk tahun ini belum tersedia di wilayah tersebut.");
  const data=await get("https://sajadah.org/api/v1/times/id/"+encodeURIComponent(region.id)+"/"+year+".json");
  const dateIndex=data.fields.indexOf("date"),day=(data.days||[]).find(row=>row[dateIndex]===today);
  if(!day)throw Error("Jadwal tanggal "+today+" belum tersedia.");
  renderPrayerRows(day,data.fields);
  $("prayerDate").textContent=(region.name||region.shortName)+" • "+today+" • "+(region.tzAbbr||"Waktu lokal");
  times.dataset.date=today;
  lastPrayerDate=today;
 }catch(e){
  $("prayerDate").textContent="Jadwal belum tersedia";
  times.innerHTML='<div class="state error">'+esc(e.message||"Gagal memuat jadwal.")+'<br><button class="audio-btn" id="retryPrayer" type="button">Coba lagi</button></div>';
  $("retryPrayer").addEventListener("click",()=>prayer({skipLocation:true}));
 }finally{
  if(button){button.disabled=false;button.textContent="Perbarui Jadwal";}
 }
}
$("loadPrayer").addEventListener("click",async()=>{
 try{await loadRegions();const region=findRegionByCity($("cityInput").value.trim());if(!region)throw Error("Kota/kabupaten tidak ditemukan.");await prayer({region,skipLocation:true});}
 catch(e){$("prayerDate").textContent=e.message;}
});
$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("loadPrayer").click();});
loadSurahs();
(async()=>{
 const saved=(()=>{try{return localStorage.getItem(PRAYER_CITY_KEY)||"";}catch(e){return "";}})();
 if(saved)$("cityInput").value=saved;
 await prayer();
 if(refreshHandle)clearInterval(refreshHandle);
 refreshHandle=setInterval(()=>{
  if(!activeRegion)return;
  const current=regionDate(activeRegion);
  if(current!==lastPrayerDate)prayer({region:activeRegion,skipLocation:true});
 },60000);
})();$("loadPrayer").addEventListener("click",prayer);$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")prayer();});loadSurahs();prayer();
})();