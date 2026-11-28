const $=id=>document.getElementById(id);
let selected=null, orderId=null, requestData=null;
const show=id=>{["catalog","requestPanel","paymentPanel","successPanel"].forEach(x=>$(x).classList.toggle("hidden",x!==id));window.scrollTo({top:0,behavior:"smooth"});};
const money=n=>"Rp"+Number(n).toLocaleString("id-ID");
document.querySelectorAll(".plan[data-license]").forEach(btn=>btn.addEventListener("click",()=>choose(btn.dataset.license,Number(btn.dataset.price))));
function choose(name,price){selected={name,price};$("selectedInfo").textContent=`${name} — ${money(price)}`;show("requestPanel");}
$("days").addEventListener("input",e=>{const d=Number(e.target.value),p=d*3000;$("customPrice").textContent=money(p);$("customDays").textContent=d+" hari";});
$("customChoose").addEventListener("click",()=>{const d=Number($("days").value);choose(`Member Custom ${d} Hari`,d*3000);});
$("backCatalog").onclick=()=>show("catalog");$("backRequest").onclick=()=>show("requestPanel");
$("requestForm").addEventListener("submit",e=>{e.preventDefault();requestData={username:$("username").value.trim(),password:$("password").value};if(!requestData.username||!requestData.password)return;orderId="RKZ-"+Date.now().toString(36).toUpperCase()+"-"+Math.random().toString(36).slice(2,6).toUpperCase();$("summary").innerHTML=`<b>ID Order:</b> ${orderId}<br><b>Produk:</b> SYAM<br><b>Lisensi:</b> ${selected.name}<br><b>Total:</b> <strong>${money(selected.price)}</strong>`;show("paymentPanel");});
$("paymentForm").addEventListener("submit",async e=>{e.preventDefault();const file=$("proof").files[0];if(!file)return alert("Pilih bukti pembayaran terlebih dahulu.");if(file.size>4*1024*1024)return alert("Ukuran file maksimal 4 MB.");if(!["image/jpeg","image/png","image/webp"].includes(file.type))return alert("Format file harus JPG, PNG, atau WEBP.");
const btn=$("sendOrder");btn.disabled=true;btn.textContent="Mengirim...";
try{const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(",")[1]);r.onerror=reject;r.readAsDataURL(file);});
const res=await fetch("/.netlify/functions/create-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,product:"SYAM",license:selected.name,price:selected.price,username:requestData.username,password:requestData.password,proofBase64:base64,proofType:file.type})});
const data=await res.json();if(!res.ok)throw new Error(data.error||"Gagal mengirim pesanan.");$("finalOrderId").textContent=orderId;show("successPanel");
}catch(err){alert(err.message);}finally{btn.disabled=false;btn.textContent="Kirim pesanan";}});
$("copyOrder").onclick=async()=>{await navigator.clipboard.writeText(orderId);$("copyOrder").textContent="Tersalin ✓";};