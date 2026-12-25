(() => {
"use strict";
const $=id=>document.getElementById(id), API="https://equran.id/api/v2";
let surahs=[],active=0,audio=null,refreshHandle=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function get(url){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),18000);
 try{const r=await fetch(url,{signal:c.signal,cache:"no-store"});if(!r.ok)throw Error("Server data memberi respons "+r.status+".");const j=await r.json();if(j.code&&j.code!==200)throw Error(j.message||"Data tidak tersedia.");if(j.status===false)throw Error(j.message||"Data tidak tersedia.");return j.data??j;}finally{clearTimeout(t);}
}
function tab(which){
 ["quran","prayer","doa"].forEach(name=>{
  const button=$(name+"Tab"),panel=$(name+"Panel");
  if(button)button.classList.toggle("active",which===name);
  if(panel)panel.classList.toggle("active",which===name);
 });
}
$("quranTab").addEventListener("click",()=>tab("quran"));
$("prayerTab").addEventListener("click",()=>{tab("prayer");if(!$("prayerTimes").dataset.loaded)prayer();});
$("doaTab").addEventListener("click",()=>{
 tab("doa");
 if(!doaLoaded)loadDoa();
});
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

let doaLoaded=false,doaItems=[];
function normalizeKey(value){
 return String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
}
function pickField(obj,keys){
 if(!obj||typeof obj!=="object")return "";
 const normalized=new Map(Object.entries(obj).map(([k,v])=>[normalizeKey(k),v]));
 for(const key of keys){
  const value=normalized.get(normalizeKey(key));
  if(typeof value==="string"&&value.trim())return value.trim();
  if(typeof value==="number")return String(value);
 }
 return "";
}
function flattenDoa(value,out=[],depth=0){
 if(depth>10||value==null)return out;
 if(Array.isArray(value)){
  value.forEach(item=>flattenDoa(item,out,depth+1));
  return out;
 }
 if(typeof value!=="object")return out;
 const arab=pickField(value,[
  "arab","arabic","arabText","arabicText","teksArab","teks_arab","textArab",
  "text_arab","doaArab","doa_arab","ayat","teks","text","content"
 ]);
 const latin=pickField(value,[
  "latin","latinText","teksLatin","teks_latin","textLatin","text_latin",
  "transliterasi","transliteration","bacaan"
 ]);
 const meaning=pickField(value,[
  "artinya","arti","terjemahan","translation","indonesia","indonesian",
  "teksIndonesia","teks_indonesia","meaning","translationId","translation_id"
 ]);
 const title=pickField(value,[
  "judul","nama","name","title","doaName","doa_name","namaDoa","nama_doa"
 ]);
 if(arab&&(latin||meaning)){
  const signature=arab+"|"+latin+"|"+meaning;
  if(!out.some(item=>item.signature===signature)){
   out.push({title:title||("Doa Harian "+(out.length+1)),arab,latin,meaning,signature});
  }
 }else{
  Object.values(value).forEach(item=>{
   if(item&&typeof item==="object")flattenDoa(item,out,depth+1);
  });
 }
 return out;
}
function renderDoa(filter=""){
 const q=filter.trim().toLocaleLowerCase("id");
 const rows=doaItems.filter(x=>(x.title+" "+x.arab+" "+x.latin+" "+x.meaning).toLocaleLowerCase("id").includes(q));
 $("doaList").innerHTML=rows.map((x,i)=>'<article class="doa-card"><h3>'+esc(x.title)+'</h3><p class="doa-arabic" lang="ar">'+esc(x.arab)+'</p>'+(x.latin?'<p class="doa-label">Latin</p><p class="doa-latin">'+esc(x.latin)+'</p>':'')+(x.meaning?'<p class="doa-label">Terjemahan</p><p class="doa-translation">'+esc(x.meaning)+'</p>':'')+'</article>').join("");
 if(!rows.length)$("doaList").innerHTML='<div class="doa-empty">'+(doaItems.length?"Doa tidak ditemukan.":"Data doa belum tersedia.")+'</div>';
}
async function loadDoa(){
 const status=$("doaStatus"),button=$("reloadDoa");
 if(button){button.disabled=true;button.textContent="Memuat...";}
 status.textContent="Mengambil kumpulan doa harian...";
 try{
  const raw=await get("https://api.nexadev.my.id/api/doa");
  const data=raw?.data??raw?.result??raw?.doa??raw?.prayers??raw;
  doaItems=flattenDoa(data).map(({signature,...item})=>item);
  if(!doaItems.length)throw Error("Format data doa dari server belum dikenali.");
  doaLoaded=true;status.textContent=doaItems.length+" doa berhasil dimuat.";
  renderDoa($("doaSearch").value);
 }catch(e){
  doaLoaded=false;status.innerHTML=esc(e.message||"Gagal memuat doa harian.")+'<br><button class="audio-btn" id="retryDoa" type="button">Coba lagi</button>';
  $("retryDoa").addEventListener("click",loadDoa);
 }finally{if(button){button.disabled=false;button.textContent="Muat Ulang";}}
}
$("doaSearch").addEventListener("input",e=>renderDoa(e.target.value));
$("reloadDoa").addEventListener("click",loadDoa);

function prayerIcon(type){
 const p={imsak:'<path d="M12 3a7 7 0 1 0 9 9 8 8 0 0 1-9-9Z"/>',fajr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v4"/>',dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',asr:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',maghrib:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',sunrise:'<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 3v3"/>',dhuha:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',isha:'<path d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z"/>'};
 return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(p[type]||p.imsak)+'</svg>';
}
const PRAYER_CITY_KEY="rakxz_prayer_city_manual";
const LEGACY_CITY_KEY="rakxz_prayer_city";
let prayerTimezone="Asia/Jakarta", prayerLocationSource="ip";
function localDate(timeZone){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const pick=t=>parts.find(x=>x.type===t)?.value;
 return pick("year")+"-"+pick("month")+"-"+pick("day");
}
function zoneLabel(tz){
 return tz==="Asia/Makassar"?"WITA":tz==="Asia/Jayapura"?"WIT":"WIB";
}
function timezoneFromRegion(value){
 const p=String(value||"").toLocaleLowerCase("id").replace(/[._-]/g," ").replace(/\\s+/g," ").trim();
 const wit=["maluku","papua","id mp","id pa","id pb","id pbd","id pt","id ps"];
 const wita=["bali","nusa tenggara barat","nusa tenggara timur","ntb","ntt","kalimantan selatan","kalimantan timur","kalimantan utara","sulawesi","id ba","id nb","id nt","id ks","id ki","id ku","id go","id st","id sn","id sg","id sa","id sr"];
 if(wit.some(x=>p.includes(x)))return "Asia/Jayapura";
 if(wita.some(x=>p.includes(x)))return "Asia/Makassar";
 return "Asia/Jakarta";
}
function normalizeCity(value){
 return String(value||"").toLocaleUpperCase("id").replace(/^(KABUPATEN|KAB\.|KOTA)\s*/,"").trim();
}
async function detectIpLocation(){
 const info=await get("https://ipapi.co/json/");
 if(info.error)throw Error(info.reason||"Lokasi IP tidak tersedia.");
 const city=String(info.city||"").trim();
 const country=String(info.country_code||"").toUpperCase();
 if(country!=="ID"||!city)throw Error("Lokasi IP Indonesia tidak terdeteksi.");
 const tz=String(info.timezone||"");
 prayerTimezone=["Asia/Jakarta","Asia/Makassar","Asia/Jayapura"].includes(tz)?tz:timezoneFromRegion(info.region||info.region_code);
 return {city,region:info.region||"",timezone:prayerTimezone};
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
 const preferredPrefix=/^KABUPATEN|^KAB\\./i.test(query)?"KAB":/^KOTA\s/i.test(query)?"KOTA":"KOTA";
 const selected=exact.find(x=>nameOf(x).toLocaleUpperCase("id").startsWith(preferredPrefix))||exact[0]||list.find(x=>/^KOTA\\s/i.test(nameOf(x)))||list[0];
 if(!idOf(selected))throw Error("ID wilayah tidak tersedia dari server jadwal.");
 const region=String(selected.provinsi||selected.provinsi_name||selected.prov||selected.province||"");
 const tz=region?timezoneFromRegion(region):prayerTimezone;
 return {id:idOf(selected),name:nameOf(selected)||query,timezone:tz,region};
}
function renderPrayerRows(day,date){
 const rows=[
  ["imsak","Imsak"],["subuh","Subuh"],["dzuhur","Dzuhur"],
  ["ashar","Ashar"],["maghrib","Maghrib"],["isya","Isya"]
 ].filter(([key])=>day[key]);
 if(!rows.length)throw Error("Data waktu shalat dari server tidak lengkap.");
 $("prayerTimes").innerHTML=rows.map(([key,label])=>'<div class="prayer-row"><span class="prayer-icon">'+prayerIcon(key)+'</span><span class="prayer-name">'+label+'</span><time class="prayer-time">'+esc(day[key])+'</time></div>').join("");
 $("prayerTimes").dataset.loaded="true"; $("prayerTimes").dataset.date=date;
}
async function prayer(options={}){
 const button=$("loadPrayer"),cityInput=$("cityInput"),times=$("prayerTimes");
 let requested=cityInput.value.trim();
 if(options.saveChoice && requested){
  try{
   localStorage.setItem(PRAYER_CITY_KEY,requested);
   localStorage.setItem("rakxz_prayer_timezone",prayerTimezone);
   localStorage.removeItem(LEGACY_CITY_KEY);
  }catch(e){}
 }
 if(button){button.disabled=true;button.textContent="Memuat...";}
 times.dataset.loaded="";
 times.innerHTML='<div class="state">Memuat jadwal shalat...</div>';
 try{

  if(!requested&&options.detectIp){
   try{
    const ip=await detectIpLocation();
    requested=ip.city;
    prayerTimezone=ip.timezone;
    prayerLocationSource="ip";
   }catch(_){requested="Jakarta";prayerTimezone="Asia/Jakarta";prayerLocationSource="fallback";}
  }
  const city=await findPrayerCity(requested||"Jakarta");
  if(city.region)prayerTimezone=city.timezone;
  else if(!["Asia/Jakarta","Asia/Makassar","Asia/Jayapura"].includes(prayerTimezone))prayerTimezone=timezoneFromRegion(city.region);
  const data=await get("https://api.myquran.com/v3/sholat/jadwal/"+encodeURIComponent(city.id)+"/today?tz="+encodeURIComponent(prayerTimezone));
  const schedule=data?.jadwal;
  const dateKey=schedule&&typeof schedule==="object"?Object.keys(schedule).find(key=>/^\\d{4}-\\d{2}-\\d{2}$/.test(key)):"";
  const day=dateKey?schedule[dateKey]:(schedule&&typeof schedule==="object"?schedule:null);
  const today=dateKey||localDate(prayerTimezone);
  if(!day||typeof day!=="object")throw Error(data?.message||"Jadwal untuk tanggal hari ini belum tersedia.");
  renderPrayerRows(day,today);
  cityInput.value=city.name;
  if(options.saveChoice){
   try{localStorage.setItem(PRAYER_CITY_KEY,city.name);localStorage.setItem("rakxz_prayer_timezone",prayerTimezone);localStorage.removeItem(LEGACY_CITY_KEY);}catch(e){}
   prayerLocationSource="manual";
  }
  $("prayerDate").textContent=city.name+" • "+today+" • "+zoneLabel(prayerTimezone);
 }catch(e){
  $("prayerDate").textContent="Jadwal belum tersedia";
  const message=e.name==="AbortError"?"Server jadwal terlalu lama merespons. Coba lagi beberapa saat.":(e.message||"Gagal memuat jadwal shalat.");
  times.innerHTML='<div class="state error">'+esc(message)+'<br><button class="audio-btn" id="retryPrayer" type="button">Coba lagi</button></div>';
  $("retryPrayer").addEventListener("click",()=>prayer({saveChoice:options.saveChoice}));
 }finally{
  if(button){button.disabled=false;button.textContent="Perbarui Jadwal";}
 }
}
$("loadPrayer").addEventListener("click",()=>prayer({saveChoice:true}));
$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")prayer({saveChoice:true});});
loadSurahs();
(async()=>{
 const saved=(()=>{try{return localStorage.getItem(PRAYER_CITY_KEY)||localStorage.getItem(LEGACY_CITY_KEY)||"";}catch(e){return "";}})();
 const savedTimezone=(()=>{try{return localStorage.getItem("rakxz_prayer_timezone")||"";}catch(e){return "";}})();
 if(saved){
  $("cityInput").value=saved;
  if(["Asia/Jakarta","Asia/Makassar","Asia/Jayapura"].includes(savedTimezone))prayerTimezone=savedTimezone;
  await prayer();
 }else{
  $("cityInput").value="";
  await prayer({detectIp:true});
 }
 if(refreshHandle)clearInterval(refreshHandle);
 refreshHandle=setInterval(()=>{
  const date=localDate(prayerTimezone);
  if($("prayerTimes").dataset.date!==date)prayer();
 },60000);
})();
})();