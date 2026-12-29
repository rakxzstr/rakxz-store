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
$("prayerTab").addEventListener("click",()=>{tab("prayer");prayer();});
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

/* ===== JADWAL SHALAT (API Nexa) ===== */
const JS_API="https://api.nexadev.my.id/jadwalsholat/",SKEY="rakxz_jadwal_wilayah";
const WAKTU=[["imsak","Imsak"],["subuh","Subuh"],["terbit","Terbit"],["dhuha","Dhuha"],["dzuhur","Dzuhur"],["ashar","Ashar"],["maghrib","Maghrib"],["isya","Isya"]];
const WAJIB=["subuh","dzuhur","ashar","maghrib","isya"];
const BLN=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const cache={};
let tick=null,started=false,zone="Asia/Jakarta";
const pad=n=>String(n).padStart(2,"0");
const flat=v=>String(v||"").toLowerCase().replace(/[^a-z]/g,"");
async function jsGet(path){
 if(cache[path])return cache[path];
 const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{
  const r=await fetch(JS_API+path,{signal:c.signal});
  const j=await r.json().catch(()=>null);
  if(!r.ok||!j||j.success===false||j.status===false)throw Error((j&&(j.message||j.error))||"Server jadwal memberi respons "+r.status+".");
  return cache[path]=j;
 }catch(e){throw e.name==="AbortError"?Error("Server jadwal terlalu lama merespons."):e;}
 finally{clearTimeout(t);}
}
const listOf=j=>{const a=Array.isArray(j)?j:Array.isArray(j.data)?j.data:Array.isArray(j.result)?j.result:[];return a.map(x=>typeof x==="string"?x:String(x.name||x.nama||x.provinsi||x.kabkota||"")).filter(Boolean);};
function zoneOf(prov){
 const p=flat(prov);
 if(/maluku|papua/.test(p))return "Asia/Jayapura";
 if(/bali|nusatenggara|sulawesi|gorontalo|kalimantanselatan|kalimantantimur|kalimantanutara/.test(p))return "Asia/Makassar";
 return "Asia/Jakarta";
}
const zoneName=()=>zone==="Asia/Makassar"?"WITA":zone==="Asia/Jayapura"?"WIT":"WIB";
/* Tanggal dan jam di zona wilayah terpilih, bukan zona perangkat. */
function nowIn(offsetDays=0){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(Date.now()+offsetDays*864e5));
 const g=t=>+parts.find(x=>x.type===t).value;
 return {y:g("year"),m:g("month"),d:g("day"),key:g("year")+"-"+pad(g("month"))+"-"+pad(g("day")),min:g("hour")*60+g("minute")+g("second")/60};
}
const toMin=s=>{const m=String(s||"").match(/(\d{1,2})[:.](\d{2})/);return m?+m[1]*60+ +m[2]:null;};
const opts=(list,sel,ph)=>'<option value="">'+ph+'</option>'+list.map(x=>"<option"+(x===sel?" selected":"")+">"+esc(x)+"</option>").join("");
function fail(message,retry){
 $("jdOut").innerHTML='<div class="state error">'+esc(message)+'<br><button class="audio-btn" id="jdRetry" type="button">Coba lagi</button></div>';
 $("jdRetry").addEventListener("click",retry);
}
async function loadKab(prov,sel){
 const kab=$("jdKab");kab.disabled=true;
 if(!prov){kab.innerHTML='<option value="">Pilih provinsi dulu</option>';return false;}
 kab.innerHTML='<option value="">Memuat...</option>';
 try{
  const list=listOf(await jsGet("kabkota?provinsi="+encodeURIComponent(prov)));
  if($("jdProv").value!==prov)return false;
  kab.innerHTML=opts(list,sel,"Pilih kabupaten / kota");kab.disabled=false;
  return !!sel&&list.includes(sel);
 }catch(e){kab.innerHTML='<option value="">Gagal memuat</option>';fail(e.message,()=>loadKab(prov,sel));return false;}
}
async function loadJadwal(){
 const prov=$("jdProv").value,kab=$("jdKab").value,bl=+$("jdBulan").value,th=parseInt($("jdTahun").value,10),button=$("jdGo");
 if(!prov||!kab){fail("Pilih provinsi dan kabupaten / kota dulu.",loadJadwal);return;}
 if(!(th>=2000&&th<=2100)){fail("Tahun tidak valid.",loadJadwal);return;}
 zone=zoneOf(prov);
 try{localStorage.setItem(SKEY,JSON.stringify({p:prov,k:kab}));}catch(e){}
 clearInterval(tick);button.disabled=true;button.textContent="Memuat jadwal...";
 $("jdOut").innerHTML='<div class="state">Memuat jadwal shalat...</div>';
 try{
  const j=await jsGet("jadwal?"+new URLSearchParams({provinsi:prov,kabkota:kab,bulan:bl,tahun:th}));
  render(j.data&&!Array.isArray(j.data)?j.data:j,prov,kab,bl,th);
 }catch(e){fail(e.message,loadJadwal);}
 finally{button.disabled=false;button.textContent="Tampilkan jadwal";}
}
function render(d,prov,kab,bl,th){
 const list=(d.jadwal||[]).filter(x=>x&&typeof x==="object");
 if(!list.length){fail("Jadwal kosong untuk bulan ini.",loadJadwal);return;}
 const now=nowIn(),rowKey=r=>r.tanggal_lengkap||th+"-"+pad(bl)+"-"+pad(r.tanggal);
 const today=list.find(r=>rowKey(r)===now.key),loc=esc(kab)+", "+esc(prov);
 let html="";
 if(today){
  html='<div class="jd-today"><div class="jd-head"><div><b class="jd-loc">'+loc+'</b><p>'+esc(today.hari||"")+", "+now.d+" "+BLN[now.m-1]+" "+now.y+" • "+zoneName()+'</p></div>'+
   '<div class="jd-next"><span id="jdLabel">Menuju ...</span><b id="jdCount">--:--:--</b><em id="jdInfo"></em></div></div>'+
   '<div class="jd-grid" id="jdGrid">'+WAKTU.map(([k,l])=>'<div data-w="'+k+'"><span>'+l+"</span><b>"+esc(today[k]||"-")+"</b></div>").join("")+"</div>"+
   '<button type="button" class="jd-copy" id="jdCopy">Salin jadwal hari ini</button></div>';
 }
 html+='<h3 class="jd-month">'+BLN[bl-1]+" "+th+" · "+loc+'</h3><div class="jd-scroll"><table class="jd-table"><thead><tr><th>Tanggal</th>'+WAKTU.map(([,l])=>"<th>"+l+"</th>").join("")+"</tr></thead><tbody>"+
  list.map(r=>"<tr"+(rowKey(r)===now.key?' class="jd-now"':"")+"><td><b>"+esc(r.tanggal)+" "+BLN[bl-1].slice(0,3)+"</b><span>"+esc(r.hari||"")+"</span></td>"+WAKTU.map(([w])=>"<td>"+esc(r[w]||"-")+"</td>").join("")+"</tr>").join("")+
  '</tbody></table></div><p class="hint">Geser tabel ke samping untuk melihat semua waktu.</p>';
 $("jdOut").innerHTML=html;
 if(!today)return;
 $("jdCopy").addEventListener("click",e=>{
  const text="Jadwal shalat "+kab+" — "+(today.hari||"")+", "+now.d+" "+BLN[now.m-1]+" "+now.y+"\n"+WAKTU.map(([k,l])=>l+": "+(today[k]||"-")).join("\n");
  navigator.clipboard.writeText(text).then(()=>{e.target.textContent="Tersalin";},()=>{e.target.textContent="Gagal menyalin";});
 });
 const tomorrow=list.find(r=>rowKey(r)===nowIn(1).key)||today;
 const up=()=>{
  const n=nowIn();
  if(n.key!==now.key){clearInterval(tick);$("jdBulan").value=n.m;$("jdTahun").value=n.y;loadJadwal();return;}
  let next=WAJIB.find(w=>toMin(today[w])>n.min),at=next?toMin(today[next]):null;
  const besok=!next;
  if(besok){next="subuh";const m=toMin(tomorrow.subuh);at=m==null?null:m+1440;}
  document.querySelectorAll("#jdGrid div").forEach(el=>{el.classList.toggle("jd-active",!besok&&el.dataset.w===next);});
  $("jdLabel").textContent="Menuju "+WAKTU.find(x=>x[0]===next)[1]+(besok?" (besok)":"");
  if(at==null)return;
  const left=Math.max(0,Math.round((at-n.min)*60));
  $("jdCount").textContent=pad(Math.floor(left/3600))+":"+pad(Math.floor(left%3600/60))+":"+pad(left%60);
  $("jdInfo").textContent=(besok?tomorrow.subuh:today[next])+" "+zoneName();
 };
 up();tick=setInterval(up,1000);
}
/* Pilihan awal dari lokasi IP; kalau tidak cocok, pembeli memilih sendiri. */
async function guessRegion(provinces){
 let info=null;
 try{
  const own=await (await fetch("/api/ip-lokasi",{cache:"no-store"})).json();
  const codes={AC:"aceh",BA:"bali",BB:"bangkabelitung",BT:"banten",BE:"bengkulu",GO:"gorontalo",JA:"jambi",JB:"jawabarat",JT:"jawatengah",JI:"jawatimur",KB:"kalimantanbarat",KS:"kalimantanselatan",KT:"kalimantantengah",KI:"kalimantantimur",KU:"kalimantanutara",KR:"kepulauanriau",LA:"lampung",MA:"maluku",MU:"malukuutara",NB:"nusatenggarabarat",NT:"nusatenggaratimur",PA:"papua",PB:"papuabarat",RI:"riau",SR:"sulawesibarat",SN:"sulawesiselatan",ST:"sulawesitengah",SG:"sulawesitenggara",SA:"sulawesiutara",SB:"sumaterabarat",SS:"sumateraselatan",SU:"sumaterautara",JK:"jakarta",YO:"yogyakarta"};
  if(own.country==="ID"&&codes[own.region])info={country_code:"ID",region:codes[own.region],city:own.city};
 }catch(e){}
 if(!info)info=await get("https://ipapi.co/json/");
 if(info.country_code!=="ID")return null;
 const id={jakarta:"jakarta",westjava:"jawabarat",centraljava:"jawatengah",eastjava:"jawatimur",yogyakarta:"yogyakarta",banten:"banten",bali:"bali",northsumatra:"sumaterautara",westsumatra:"sumaterabarat",southsumatra:"sumateraselatan",riau:"riau",lampung:"lampung",southsulawesi:"sulawesiselatan",northsulawesi:"sulawesiutara",eastkalimantan:"kalimantantimur",southkalimantan:"kalimantanselatan",westkalimantan:"kalimantanbarat",aceh:"aceh"};
 const region=flat(info.region),want=id[region]||Object.entries(id).find(([k])=>region.includes(k))?.[1]||region;
 const prov=provinces.find(p=>flat(p).endsWith(want));
 return prov?{p:prov,city:flat(info.city)}:null;
}
async function prayer(){
 if(started)return;started=true;
 const prov=$("jdProv");
 let saved={};try{saved=JSON.parse(localStorage.getItem(SKEY)||"{}")||{};}catch(e){}
 try{
  const list=listOf(await jsGet("provinsi"));
  if(!list.length)throw Error("Daftar provinsi belum tersedia.");
  const guess=saved.p?null:await guessRegion(list).catch(()=>null);
  const chosen=saved.p||guess?.p||"";
  prov.innerHTML=opts(list,chosen,"Pilih provinsi");
  $("jdOut").innerHTML='<div class="state">Pilih provinsi dan kabupaten / kota untuk melihat jadwal.</div>';
  if(!list.includes(chosen))return;
  zone=zoneOf(chosen);
  const now=nowIn();$("jdBulan").value=now.m;$("jdTahun").value=now.y;
  let kab=saved.k||"";
  if(guess&&guess.city){
   const names=listOf(await jsGet("kabkota?provinsi="+encodeURIComponent(chosen)));
   const hit=names.filter(n=>flat(n).includes(guess.city));
   kab=hit.find(n=>/^kota/i.test(n))||hit[0]||"";
  }
  if(await loadKab(chosen,kab))await loadJadwal();
 }catch(e){started=false;prov.innerHTML='<option value="">Gagal memuat</option>';fail(e.message,prayer);}
}
$("jdBulan").innerHTML=BLN.map((b,i)=>'<option value="'+(i+1)+'">'+b+"</option>").join("");
{const n=nowIn();$("jdBulan").value=n.m;$("jdTahun").value=n.y;}
$("jdProv").addEventListener("change",e=>loadKab(e.target.value));
$("jdForm").addEventListener("submit",e=>{e.preventDefault();loadJadwal();});
loadSurahs();
})();
