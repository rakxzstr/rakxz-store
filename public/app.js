const $ = id => document.getElementById(id);

let selected = null;
let orderId = null;
let requestData = null;
let statusTimer = null;
let historyTimer = null;
let stockTimer = null;
let nokosStockValue = null;
let buyerSupabaseClient = null;

function getBuyerSupabaseClient() {
  const client = window.rakxzSupabaseClient;

  if (!client || !client.auth) {
    throw new Error(
      "Koneksi akun tidak ditemukan. Silakan muat ulang halaman."
    );
  }

  return client;
}

async function getBuyerAccessToken() {
  const client = getBuyerSupabaseClient();
  const { data, error } = await client.auth.getSession();

  if (error) throw new Error("Gagal memeriksa sesi login buyer.");

  const token = data?.session?.access_token;

  if (!token) {
    throw new Error("Silakan login terlebih dahulu sebelum membeli.");
  }

  return token;
}

// ==================================================
// SIMPAN DAN PULIHKAN HALAMAN TERAKHIR
// ==================================================

const LAST_PAGE_KEY = "rakxz_last_page";
const LAST_ORDER_KEY = "rakxz_last_order";

const LAST_AWAY_KEY = "rakxz_last_away_at";
const SESSION_TIMEOUT = 30 * 60 * 1000;

const LAST_PAGE_ALLOWED = [
  "homeView",
  "toolsView",
  "musicView",
  "tiktokDownloaderView",
  "gameCatalogView",
  "gameTopupView",
  "syamView",
  "nokosView",
  "nokosTipsView",
  "successPanel"
];

function recordAwayTime() {
  if (document.visibilityState === "hidden") {
    localStorage.setItem(LAST_AWAY_KEY, String(Date.now()));
  }
}

function resetSessionIfExpired() {
  const awayAt = Number(localStorage.getItem(LAST_AWAY_KEY));

  if (!awayAt || !Number.isFinite(awayAt)) {
    return false;
  }

  const awayDuration = Date.now() - awayAt;

  if (
    awayDuration >= 0 &&
    awayDuration < SESSION_TIMEOUT
  ) {
    localStorage.removeItem(LAST_AWAY_KEY);
    return false;
  }

  localStorage.removeItem(LAST_PAGE_KEY);
  localStorage.removeItem(LAST_ORDER_KEY);
  localStorage.removeItem(LAST_AWAY_KEY);

  orderId = null;
  selected = null;
  requestData = null;

  stopStatusTimer();
  stopHistoryTimer();

  return true;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    recordAwayTime();
    return;
  }

  if (resetSessionIfExpired()) {
    show("homeView");
  }
});

window.addEventListener("pagehide", () => {
  localStorage.setItem(LAST_AWAY_KEY, String(Date.now()));
});

window.addEventListener("pageshow", () => {
  if (resetSessionIfExpired()) {
    show("homeView");
  }
});

function saveLastPage(id) {
  if (!LAST_PAGE_ALLOWED.includes(id)) return;

  localStorage.setItem(LAST_PAGE_KEY, id);

  if (id !== "successPanel") {
    localStorage.removeItem(LAST_ORDER_KEY);
  }
}

function restoreLastPage() {
  const requestedView = new URLSearchParams(window.location.search).get("open");
  if (requestedView === "tools") {
    show("toolsView");
    return;
  }

  const savedPage = localStorage.getItem(LAST_PAGE_KEY);
  const savedOrder = localStorage.getItem(LAST_ORDER_KEY);

  if (savedPage === "successPanel" && savedOrder) {
    orderId = savedOrder;

    show("successPanel");

    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent = "Memuat Pembayaran...";
    }

    if ($("paymentDetails")) {
      $("paymentDetails").replaceChildren();
    }

    if ($("finalOrderId")) {
      $("finalOrderId").hidden = true;
    }

    if ($("copyOrder")) {
      $("copyOrder").hidden = true;
    }

    checkOrderStatus().then(shouldContinue => {
      if (shouldContinue && orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }
    });

    return;
  }

  const page = LAST_PAGE_ALLOWED.includes(savedPage)
    ? savedPage
    : "homeView";

  show(page === "successPanel" ? "homeView" : page);

  if (page === "nokosView" || page === "nokosTipsView") {
    loadNokosStock();
  }
}

const money = n => "Rp" + Number(n).toLocaleString("id-ID");

const DOWNLOAD_URL =
  "https://github.com/yaitata01-ux/syam-apk-release/releases/latest/download/app-release.apk";

const NOKOS_LICENSE = "Nokos Whatsapp Indonesia";
const SYAM_CUSTOM_DAILY_PRICE = 3000;

const STATUSES = [
  "Menunggu Pembayaran",
  "Menunggu",
  "Menunggu Stok",
  "Diproses",
  "Akun Sedang Dibuat",
  "Akun Berhasil Dibuat",
  "Berhasil",
  "Ditolak"
];

// ==================================================
// STATUS TOKO
// ==================================================

async function checkStoreOpen() {
  try {
    const response = await fetch(
      "/api/store-status",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa status toko.");
    }

    return data.isOpen === true;

  } catch (error) {
    console.error("Status toko:", error);
    alert("Gagal memeriksa status toko. Silakan coba lagi.");
    return null;
  }
}

function showStoreClosedMessage(clickedButton) {
  hideStoreClosedMessage();

  if (!clickedButton) return;

  const message = document.createElement("p");
  message.id = "storeClosedMessage";
  message.textContent = "Web sedang tutup";

  message.style.cssText = `
    font-size:20px;
    font-weight:bold;
    color:#d32f2f;
    text-align:center;
    margin:12px 0;
    padding:10px;
    background:#fff0f0;
    border-radius:8px;
    width:100%;
    box-sizing:border-box;
  `;

  clickedButton.insertAdjacentElement("afterend", message);
}

function hideStoreClosedMessage() {
  $("storeClosedMessage")?.remove();
}

// ==================================================
// NAVIGASI
// ==================================================

function show(id) {
  const views = [
    "homeView",
    "toolsView",
    "musicView",
    "tiktokDownloaderView",
    "gameCatalogView",
    "gameTopupView",
    "syamView",
    "nokosView",
    "nokosTipsView",
    "whatsappServiceView",
    "requestPanel",
    "paymentPanel",
    "successPanel"
  ];

  views.forEach(view => {
    const element = $(view);

    if (element) {
      const shouldShow = view === id;
      const wasHidden = element.classList.contains("hidden");

      element.classList.toggle("hidden", !shouldShow);

      if (shouldShow && wasHidden) {
        element.classList.remove("rk-view-enter");
        void element.offsetWidth;
        element.classList.add("rk-view-enter");
        element.addEventListener("animationend", () => {
          element.classList.remove("rk-view-enter");
        }, { once: true });
      }
    }
  });

  saveLastPage(id);

  $("sideMenu")?.classList.add("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function stopStatusTimer() {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
}

function stopHistoryTimer() {
  if (historyTimer) {
    clearInterval(historyTimer);
    historyTimer = null;
  }
}

function stopStockTimer() {
  if (stockTimer) {
    clearInterval(stockTimer);
    stockTimer = null;
  }
}

// ==================================================
// FUNGSI KEMBALI
// ==================================================

function returnToSelectedCategory() {
  if (selected?.product === "NOKOS") {
    show("nokosView");
  } else {
    show("syamView");
  }
}

function returnFromPayment() {
  if (selected?.product === "NOKOS") {
    show("nokosView");
  } else {
    show("requestPanel");
  }
}

// ==================================================
// PANAH KEMBALI
// ==================================================

function installPageBackArrows() {
  [
    "backHome",
    "backNokosHome",
    "backNokosTips",
    "backCatalog",
    "backRequest",
    "paymentBack",
    "backRequestPayment"
  ].forEach(id => {
    const button = $(id);

    if (button) {
      button.hidden = false;
      button.style.removeProperty("display");
    }
  });
}

// ==================================================
// KATEGORI
// ==================================================

// ==================================================
// FORM LAYANAN SUNTIK SALURAN WHATSAPP
// ==================================================

const WA_SERVICE_CONFIG = {
  followers: { label: "Jumlah Pengikut", min: 10, max: 20000, price: 75 }
};

function updateWaServiceForm() {
  const config = WA_SERVICE_CONFIG.followers;
  const quantityInput = $("waQuantity");
  const quantity = Number(quantityInput?.value || 0);
  const validQuantity = Number.isInteger(quantity) &&
    quantity >= config.min && quantity <= config.max;

  if (quantityInput) {
    quantityInput.min = String(config.min);
    quantityInput.max = String(config.max);
  }
  if ($("waQuantityLabel")) $("waQuantityLabel").textContent = config.label;
  if ($("waLinkLabel")) $("waLinkLabel").textContent = "Link Saluran";
  if ($("waLimits")) {
    $("waLimits").innerHTML =
      "MIN: " + config.min.toLocaleString("id-ID") +
      " <span>•</span> MAX: " + config.max.toLocaleString("id-ID");
  }
  $("waFollowerExampleWrap")?.classList.remove("hidden");
  if ($("waTotalPrice")) {
    $("waTotalPrice").textContent = money(validQuantity ? quantity * config.price : 0);
  }
  const message = $("waValidationMessage");
  const button = $("waBuyButton");
  let error = "";
  if (quantityInput?.value && !validQuantity) {
    error = quantity < config.min
      ? "Minimal order " + config.min.toLocaleString("id-ID") + " pengikut."
      : "Maksimal order " + config.max.toLocaleString("id-ID") + ".";
  }
  if (message) message.textContent = error;
  if (button) button.disabled = !validQuantity;
  return { type: "followers", config, quantity, validQuantity };
}

if ($("openWaServices")) {
  $("openWaServices").addEventListener("click", () => {
    $("waOrderSuccess")?.classList.add("hidden");
    $("waServiceForm")?.classList.remove("hidden");
    show("whatsappServiceView");
    updateWaServiceForm();
  });
}

if ($("backWaServices")) {
  $("backWaServices").addEventListener("click", () => show("homeView"));
}

["waQuantity", "waChannelLink"].forEach(id => {
  $(id)?.addEventListener("input", () => {
    if ($("waOrderSuccess")) $("waOrderSuccess").classList.add("hidden");
    updateWaServiceForm();
  });
  $(id)?.addEventListener("change", () => {
    if ($("waOrderSuccess")) $("waOrderSuccess").classList.add("hidden");
    updateWaServiceForm();
  });
});

[["waShowFollowerExample", "waFollowerExampleDialog"]].forEach(([buttonId, dialogId]) => {
  $(buttonId)?.addEventListener("click", () => $(dialogId)?.showModal());
  $(dialogId)?.addEventListener("click", event => {
    if (event.target === $(dialogId)) $(dialogId).close();
  });
});
document.querySelectorAll("[data-close-wa-dialog]").forEach(button => {
  button.addEventListener("click", () => {
    $(button.dataset.closeWaDialog)?.close();
  });
});

if ($("waBuyButton")) {
  $("waBuyButton").addEventListener("click", event => {
    // Jalankan submit form secara eksplisit agar handler pemesanan selalu terpanggil.
    event.preventDefault();

    const form = $("waServiceForm");
    const result = updateWaServiceForm();

    if (!result.validQuantity) {
      $("waValidationMessage").textContent =
        "Masukkan jumlah pengikut antara 10 sampai 20.000.";
      return;
    }

    if (!form) {
      $("waValidationMessage").textContent =
        "Form pemesanan tidak ditemukan. Muat ulang halaman.";
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      if (!$("waChannelLink")?.value.trim()) {
        $("waValidationMessage").textContent =
          "Masukkan link saluran WhatsApp terlebih dahulu.";
      }
      return;
    }

    form.requestSubmit();
  });
}

if ($("waServiceForm")) {
  $("waServiceForm").addEventListener("submit", async event => {
    event.preventDefault();
    const result = updateWaServiceForm();
    if (!result.validQuantity) return;

    const link = $("waChannelLink")?.value.trim() || "";
    let validChannelLink = false;
    try {
      const parsedLink = new URL(link);
      validChannelLink =
        ["http:", "https:"].includes(parsedLink.protocol) &&
        ["whatsapp.com", "www.whatsapp.com"].includes(parsedLink.hostname) &&
        parsedLink.pathname.startsWith("/channel/");
    } catch {}

    if (!validChannelLink) {
      $("waValidationMessage").textContent = "Masukkan link saluran WhatsApp yang valid.";
      return;
    }
    const button = $("waBuyButton");
    button.disabled = true;
    button.textContent = "Memproses...";
    $("waValidationMessage").textContent = "Memeriksa saldo dan membuat pesanan...";

    try {
      const token = await Promise.race([
        getBuyerAccessToken(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Pemeriksaan sesi login terlalu lama. Muat ulang halaman lalu login kembali.")), 10000)
        )
      ]);
      const controller = new AbortController();
      const requestTimeout = setTimeout(() => controller.abort(), 30000);
      let response;
      let data;
      try {
        response = await fetch("/api/create-whatsapp-service-order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token
          },
          body: JSON.stringify({
            serviceType: "followers",
            channelLink: link,
            quantity: result.quantity,
            emoji: null
          }),
          cache: "no-store",
          signal: controller.signal
        });
        const responseText = await response.text();
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error("Server mengirim respons yang tidak valid. Periksa riwayat pesanan dan saldo sebelum mencoba lagi.");
        }
      } catch (requestError) {
        if (requestError.name === "AbortError") {
          throw new Error("Server belum memberi respons setelah 30 detik. Pesanan mungkin sedang diproses; periksa riwayat pesanan dan saldo sebelum menekan Bayar lagi.");
        }
        throw requestError;
      } finally {
        clearTimeout(requestTimeout);
      }
      if (!response.ok) throw new Error(data.error || "Gagal membuat pesanan.");

      const serviceLabel = "Suntik Pengikut Saluran";
      $("waSuccessCategory").textContent = "SUNTIK SALURAN WHATSAPP";
      $("waSuccessService").textContent = serviceLabel;
      $("waSuccessQuantity").textContent = Number(result.quantity).toLocaleString("id-ID");
      $("waSuccessTotal").textContent = money(data.total);
      $("waSuccessLink").textContent = link;
      if ($("waSuccessOrderId")) {
        $("waSuccessOrderId").textContent = data.orderId || "-";
      }
      $("waOrderSuccess")?.classList.remove("hidden");
      $("waValidationMessage").textContent = "";
      $("waServiceForm").reset();
      $("waChannelLink").value = "";
      $("waQuantity").value = "";
      updateWaServiceForm();
      $("waOrderSuccess")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (window.rakxzRefreshBuyerDashboard) {
        window.rakxzRefreshBuyerDashboard();
      }
    } catch (error) {
      console.error("WHATSAPP SERVICE ORDER ERROR:", error);
      $("waValidationMessage").textContent = error.message || "Pesanan gagal diproses. Periksa riwayat pesanan dan saldo.";
    } finally {
      const messageElement = $("waValidationMessage");
      const orderSucceeded = !$("waOrderSuccess")?.classList.contains("hidden");
      const finalMessage = messageElement?.textContent?.trim() || "";

      button.textContent = "Bayar";
      const formState = updateWaServiceForm();

      if (!orderSucceeded) {
        // Jangan biarkan updateWaServiceForm menghapus pesan kegagalan.
        if (messageElement) {
          messageElement.textContent = finalMessage ||
            "Pesanan belum dapat dipastikan. Periksa riwayat pesanan dan saldo wallet sebelum mencoba lagi.";
        }
        button.disabled = !formState.validQuantity;
      }
    }
  });
}

updateWaServiceForm();

// ==================================================
// KATALOG DAN FORM TOP UP GAME
// ==================================================
const GAME_CATALOG = [
  {name:"Arena of Valor",logo:"arena of valor",key:"aov"},
  {name:"Blood Strike",logo:"blood strike",key:"blood"},
  {name:"Call of Duty Mobile",logo:"call of duty",key:"codm"},
  {name:"Delta Force",logo:"delta force",key:"delta"},
  {name:"FC Mobile",logo:"fc mobile",key:"fc"},
  {name:"Free Fire",logo:"free fire",key:"ff"},
  {name:"Honor of Kings",logo:"honor of kings",key:"hok"},
  {name:"Mobile Legends: Bang Bang",logo:"mobile legend",key:"ml"},
  {name:"PUBG Mobile",logo:"pubg",key:"pubg"}
];

const GAME_PRICE_DATA = {
  aov:[["40 Vouchers",8489],["90 Vouchers",16977],["230 Vouchers",42442],["470 Vouchers",84883],["950 Vouchers",170274],["1430 Vouchers",255157],["2390 Vouchers",424922]],
  blood:[["100 + 5 Gold",12782],["300 + 20 Gold",38331],["500 + 40 Gold",64036],["600 + 45 Gold",78906],["800 + 60 Gold",105208],["1000 + 100 Gold",127769],["1200 + 110 Gold",157812],["1500 + 140 Gold",197265],["2000 + 260 Gold",258466],["2500 + 300 Gold",328774],["3000 + 360 Gold",394528],["4000 + 520 Gold",526038],["5000 + 800 Gold",640256],["6000 + 900 Gold",789056],["7000 + 1060 Gold",920565],["8000 + 1160 Gold",1052075],["9000 + 1260 Gold",1183584],["10000 + 1600 Gold",1315093],["15000 + 2400 Gold",1972640],["20000 + 3200 Gold",2630186],["25000 + 4000 Gold",3287732],["50000 + 8000 Gold",6575465],["Ultra Skin Lucky Chest",7247],["Level Up Pass",29016],["Strike Pass Elite",58296],["Strike Pass Premium",128040]],
  codm:[["31 CP",4260],["63 CP",8519],["128 CP",17036],["321 CP",42590],["645 CP",85179],["800 CP",102215],["1373 CP",170357],["2060 CP",255536],["2750 CP",323678],["3564 CP",425892],["5619 CP",621803],["7656 CP",851784],["15312 CP",1782246],["38280 CP",4455615],["76560 CP",8911230]],
  delta:[["18 + 1 Delta Coins",5206],["30 + 2 Delta Coins",7810],["60 + 3 Delta Coins",15330],["300 + 36 Delta Coins",76356],["420 + 62 Delta Coins",104990],["680 + 105 Delta Coins",147217],["1280 + 264 Delta Coins",294145],["1680 + 385 Delta Coins",367608],["3280 + 834 Delta Coins",734927],["6480 + 1944 Delta Coins",1469853],["12960 + 3888 Delta Coins",2939706],["19440 + 5832 Delta Coins",4409559],["Operation Special",84166],["Warfare Special",84166],["All Modes",110196]],
  fc:[["40 FC Points",6305],["100 FC Points",15517],["520 FC Points",76616],["1070 FC Points",154203],["2200 FC Points",319073],["5750 FC Points",774893]],
  ff:[["12 Diamonds",1863],["10 Diamonds",1863],["20 Diamonds",3672],["25 Diamonds",4658],["30 Diamonds",5589],["50 Diamonds",7344],["40 Diamonds",7452],["70 Diamonds",9315],["75 Diamonds",10247],["80 Diamonds",11178],["90 Diamonds",13041],["100 Diamonds",14688],["120 Diamonds",16767],["140 Diamonds",18630],["150 Diamonds",20493],["160 Diamonds",22356],["170 Diamonds",24219],["190 Diamonds",26082],["200 Diamonds",27945],["210 Diamonds",27945],["280 Diamonds",37260],["355 Diamonds",46575],["375 Diamonds",50301],["405 Diamonds",54027],["425 Diamonds",55890],["475 Diamonds",63342],["495 Diamonds",65205],["500 Diamonds",66137],["510 Diamonds",68000],["545 Diamonds",72657],["565 Diamonds",74520],["635 Diamonds",83835],["720 Diamonds",93150],["770 Diamonds",100602],["790 Diamonds",102465],["860 Diamonds",111780],["930 Diamonds",121095],["1000 Diamonds",130410],["1075 Diamonds",140657],["1450 Diamonds",186300],["1440 Diamonds",186300],["2000 Diamonds",259889],["2180 Diamonds",279450],["2160 Diamonds",279450],["2355 Diamonds",304601],["2725 Diamonds",352107],["3640 Diamonds",465750],["3620 Diamonds",467613],["4000 Diamonds",513257],["7290 Diamonds",933363],["36500 Diamonds",4681719],["73100 Diamonds",9373685],["Member Mingguan",28668],["BP Card",43002],["Member Bulanan",84758]],
  hok:[["16 Tokens",3093],["80 Tokens",15192],["240 Tokens",45872],["400 Tokens",76549],["560 Tokens",107229],["800 + 30 Tokens",153248],["2400 + 108 Tokens",460037],["4000 + 180 Tokens",766827],["8000 + 360 Tokens",1533803]],
  ml:[["5 Diamonds",1593],["10 Diamonds (9 + 1 Bonus)",3186],["12 Diamonds (11 + 1 Bonus)",3727],["19 Diamonds (17 + 2 Bonus)",5858],["28 Diamonds (25 + 3 Bonus)",8520],["36 Diamonds (33 + 3 Bonus)",11245],["38 Diamonds (34 + 4 Bonus)",11782],["44 Diamonds (40 + 4 Bonus)",12768],["54 Diamonds (50 + 4 Bonus)",15954],["50 Diamonds",16074],["56 Diamonds (51 + 5 Bonus)",16615],["59 Diamonds (53 + 6 Bonus)",17023],["71 Diamonds (64 + 7 Bonus)",20750],["70 Diamonds",20902],["72 Diamonds",21438],["74 Diamonds (67 + 7 Bonus)",21802],["78 Diamonds",23045],["80 Diamonds",24117],["85 Diamonds (77 + 8 Bonus)",24470],["88 Diamonds (80 + 8 Bonus)",25536],["92 Diamonds",27878],["98 Diamonds",29482],["100 Diamonds",29482],["110 Diamonds (100 + 10 Bonus)",32448],["113 Diamonds (102 + 11 Bonus)",32990],["129 Diamonds (117 + 12 Bonus)",37530],["128 Diamonds (117 + 11 Bonus)",37768],["144 Diamonds",41818],["148 Diamonds (134 + 14 Bonus)",43095],["170 Diamonds (154 + 16 Bonus)",48939],["176 Diamonds (160 + 16 Bonus)",51071],["182 Diamonds",53074],["184 Diamonds (167 + 17 Bonus)",54236],["Weekly Diamond Pass",30520],["Weekly Diamond Pass x2",61040],["Weekly Diamond Pass x3",91560],["Weekly Diamond Pass x4",122080],["Weekly Diamond Pass x5",152600],["Twilight Pass",158730]],
  pubg:[["60 UC",16404],["120 UC",32807],["180 UC",49210],["240 UC",65614],["300 + 25 Bonus UC",82762],["360 + 25 Bonus UC",99166],["420 + 25 Bonus UC",115569],["480 + 25 Bonus UC",131972],["540 + 25 Bonus UC",148376],["600 + 60 Bonus UC",165711],["660 + 60 Bonus UC",182114]]
};
let selectedTopupGame = null;
let selectedTopupPack = null;

const GAME_PRODUCT_TABS={
  ff:[{key:"diamonds",label:"Free Fire Diamond Biasa"},{key:"membership",label:"Free Fire Membership"}],
  ml:[{key:"diamonds",label:"Mobile Legends Diamond Biasa"},{key:"pass",label:"Mobile Legends Membership / Pass"}],
  blood:[{key:"gold",label:"Blood Strike Gold"},{key:"membership",label:"Blood Strike Membership"}],
  pubg:[{key:"pubg",label:"PUBG Mobile"},{key:"newstate",label:"PUBG New State Mobile"}],
  aov:[{key:"vouchers",label:"Arena of Valor Vouchers"}],
  codm:[{key:"cp",label:"Call of Duty Mobile CP"}],
  delta:[{key:"coins",label:"Delta Force Delta Coins"}],
  fc:[{key:"points",label:"FC Mobile"}],
  hok:[{key:"tokens",label:"Honor of Kings Tokens"}]
};
let activeGameProductTab="";

function renderGamePrices(game){
  const grid=$("gamePriceGrid");
  const tabs=$("gameProductTabs");
  if(!grid) return;
  grid.replaceChildren();
  if(tabs) tabs.replaceChildren();
  selectedTopupPack=null;
  $("gameSelectedPack") && ($("gameSelectedPack").textContent="Pilih nominal top up.");
  $("gamePurchaseButton") && ($("gamePurchaseButton").disabled=true);
  const categories=GAME_PRODUCT_TABS[game.key]||[{key:"default",label:game.name}];
  activeGameProductTab=categories[0].key;
  const renderRows=()=>{
    grid.replaceChildren();
    const allRows=GAME_PRICE_DATA[game.key]||[];
    const rows=allRows.filter(([label])=>{
      const value=label.toLowerCase();
      if(game.key==="ff") return activeGameProductTab==="membership" ? /member|bp card|bulanan|mingguan/.test(value) : !/member|bp card|bulanan|mingguan/.test(value);
      if(game.key==="ml") return activeGameProductTab==="pass" ? /pass|twilight/.test(value) : !/pass|twilight/.test(value);
      if(game.key==="blood") return activeGameProductTab==="membership" ? /pass|chest|level up/.test(value) : !/pass|chest|level up/.test(value);
      if(game.key==="pubg") return activeGameProductTab==="newstate" ? false : true;
      return true;
    });
    rows.forEach(([label,priceValue])=>{
      const item=document.createElement("button");
      item.type="button";
      item.className="game-price-item";
      const name=document.createElement("b");
      name.textContent=label;
      const price=document.createElement("strong");
      price.textContent=money(priceValue+500);
      item.append(name,price);
      item.addEventListener("click",()=>{
        selectedTopupPack={label,price:priceValue+500};
        grid.querySelectorAll(".game-price-item").forEach(el=>el.classList.remove("selected"));
        item.classList.add("selected");
        $("gameSelectedPack").textContent=label+" · "+money(priceValue+500);
        $("gamePurchaseButton").disabled=false;
      });
      grid.appendChild(item);
    });
  };
  categories.forEach(category=>{
    const tab=document.createElement("button");
    tab.type="button";
    tab.className="game-product-tab"+(category.key===activeGameProductTab?" active":"");
    tab.textContent=category.label;
    tab.addEventListener("click",()=>{
      activeGameProductTab=category.key;
      tabs.querySelectorAll(".game-product-tab").forEach(el=>el.classList.toggle("active",el===tab));
      selectedTopupPack=null;
      $("gameSelectedPack").textContent="Pilih nominal top up.";
      $("gamePurchaseButton").disabled=true;
      renderRows();
    });
    tabs?.appendChild(tab);
  });
  renderRows();
}
function renderGameCatalog(){
  const grid=$("gameCatalogGrid");
  if(!grid || grid.dataset.ready==="1") return;
  grid.replaceChildren();
  GAME_CATALOG.forEach(game=>{
    const card=document.createElement("button");
    card.type="button";
    card.className="game-card";
    card.setAttribute("aria-label","Top up "+game.name);
    const logo=document.createElement("img");
    logo.src=window.RAKXZ_GAME_LOGOS?.[game.logo]||"";
    logo.alt="Logo "+game.name;
    logo.loading="lazy";
    const title=document.createElement("span");
    title.textContent=game.name;
    card.append(logo,title);
    card.addEventListener("click",()=>{
      selectedTopupGame=game;
      $("selectedGameName").textContent=game.name;
      $("selectedGameLogo").src=logo.src;
      $("selectedGameLogo").alt="Logo "+game.name;
      $("gameAccountId").value="";
      if($("gameZoneId")) $("gameZoneId").value="";
      if($("gameZoneField")) $("gameZoneField").hidden=game.key!=="ml";
      renderGamePrices(game);
      show("gameTopupView");
    });
    grid.appendChild(card);
  });
  grid.dataset.ready="1";
}

async function purchaseSelectedGameTopup(){
  const message=$("gamePurchaseMessage");
  const button=$("gamePurchaseButton");
  const accountId=$("gameAccountId")?.value.trim()||"";
  const zoneId=$("gameZoneId")?.value.trim()||"";
  if(!selectedTopupGame||!selectedTopupPack){if(message)message.textContent="Pilih nominal top up terlebih dahulu.";return;}
  if(accountId.length<3||accountId.length>80){if(message)message.textContent="Masukkan ID akun game yang valid.";return;}
  if(selectedTopupGame.key==="ml"&&(!zoneId||zoneId.length>30)){if(message)message.textContent="Masukkan Zone ID Mobile Legends.";return;}
  button.disabled=true;
  button.textContent="Memproses...";
  if(message)message.textContent="Memeriksa saldo buyer...";
  try{
    const isOpen=await checkStoreOpen();
    if(isOpen===null) throw new Error("Gagal memeriksa status toko.");
    if(!isOpen) throw new Error("Web sedang tutup. Silakan coba lagi nanti.");
    const accessToken=await getBuyerAccessToken();
    const newOrderId=generateOrderId();
    const response=await fetch("/api/create-game-topup-order",{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+accessToken},
      body:JSON.stringify({
        orderId:newOrderId,
        gameKey:selectedTopupGame.key,
        itemName:selectedTopupPack.label,
        gameAccountId:selectedTopupGame.key==="ml" ? accountId+" (Zone ID: "+zoneId+")" : accountId
      }),
      cache:"no-store"
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok){
      const error=new Error(data.error||"Pembelian top up gagal.");
      error.insufficientBalance=String(data.error||"").toLowerCase().includes("saldo");
      throw error;
    }
    if(data.paymentMethod!=="wallet"&&typeof data.balance!=="number") throw new Error("Respons pembayaran tidak valid.");
    orderId=data.orderId;
    localStorage.setItem(LAST_ORDER_KEY,orderId);
    localStorage.setItem(LAST_PAGE_KEY,"successPanel");
    $("paymentDetails").replaceChildren();
    const paymentInfo=document.createElement("div");
    paymentInfo.className="success-payment-info";
    const paidAt=new Date().toLocaleString("id-ID",{
      day:"2-digit",month:"short",year:"numeric",
      hour:"2-digit",minute:"2-digit"
    });
    const details=[
      ["ID Order",data.orderId||orderId],
      ["Game",data.gameName],
      ["Paket",data.itemName],
      ["ID Akun",accountId],
      ["Harga",money(data.total)],
      ["Total Pembayaran",money(data.total)],
      ["Status Pembayaran","paid"],
      ["Tanggal",paidAt],
      ["Sisa Saldo",money(data.balance)]
    ];
    details.forEach(([label,value])=>{
      const row=document.createElement("div");
      row.className="success-payment-row";
      const labelNode=document.createElement("span");
      labelNode.textContent=label+":";
      const valueNode=document.createElement("strong");
      valueNode.textContent=String(value??"-");
      row.append(labelNode,valueNode);
      paymentInfo.appendChild(row);
    });
    $("paymentDetails").appendChild(paymentInfo);
    $("orderPageHeading").textContent="Pesanan Top Up Dibuat";
    $("finalOrderId").hidden=true;
    $("copyOrder").hidden=true;
    show("successPanel");
    if(window.rakxzRefreshBuyerDashboard) window.rakxzRefreshBuyerDashboard();
    if(message)message.textContent="";
  }catch(error){
    console.error("Game topup wallet:",error);
    if(message){
      message.textContent=error.message||"Pembelian gagal.";
      if(error.insufficientBalance){
        const link=document.createElement("a");
        link.href="/deposit.html";
        link.className="primary menu-link";
        link.style.display="inline-block";
        link.style.marginTop="8px";
        link.textContent="Deposit saldo";
        message.appendChild(document.createElement("br"));
        message.appendChild(link);
      }
    }
  }finally{
    button.textContent="Bayar dengan Saldo Buyer";
    button.disabled=!selectedTopupPack;
  }
}
if($("gamePurchaseButton")) $("gamePurchaseButton").addEventListener("click",purchaseSelectedGameTopup);

if($("openGameTopup")) $("openGameTopup").addEventListener("click",()=>{
  renderGameCatalog();
  show("gameCatalogView");
});
if($("backToolsHome")) $("backToolsHome").addEventListener("click",()=>{ if(location.pathname === "/tools" || location.pathname === "/tools/") location.href="/dashboard"; else show("homeView"); });
if($("openMusic")) $("openMusic").addEventListener("click",()=>show("musicView"));
if($("backMusicTools")) $("backMusicTools").addEventListener("click",()=>show("toolsView"));

if ($("openTikTokDownloader")) {
  $("openTikTokDownloader").addEventListener("click", () => {
    if ($("tiktokDownloaderStatus")) {
      $("tiktokDownloaderStatus").textContent =
        "Tempel link video TikTok. Pastikan kamu memiliki hak atau izin untuk menyimpan kontennya.";
    }
    show("tiktokDownloaderView");
  });
}
if ($("backTikTokTools")) {
  $("backTikTokTools").addEventListener("click", () => show("toolsView"));
}
if ($("tiktokDownloaderForm")) {
  $("tiktokDownloaderForm").addEventListener("submit", event => {
    event.preventDefault();
    const input = $("tiktokVideoUrl");
    const status = $("tiktokDownloaderStatus");
    const officialLink = $("openTikTokOfficial");
    let parsed;
    try {
      parsed = new URL(input.value.trim());
    } catch {
      status.textContent = "Link tidak valid. Masukkan URL video TikTok yang benar.";
      officialLink.hidden = true;
      return;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) {
      status.textContent = "Link harus berasal dari tiktok.com.";
      officialLink.hidden = true;
      return;
    }
    if (!/^https?:$/.test(parsed.protocol)) {
      status.textContent = "Protokol link tidak didukung.";
      officialLink.hidden = true;
      return;
    }
    officialLink.href = parsed.href;
    officialLink.hidden = false;
    $("tiktokDownloadButton").disabled = false;
    status.textContent =
      "Link TikTok valid. Tekan Buka TikTok, lalu gunakan Bagikan → Simpan video jika opsi tersebut tersedia.";
  });
}
if ($("tiktokDownloadButton")) {
  $("tiktokDownloadButton").addEventListener("click", () => {
    const officialLink = $("openTikTokOfficial");
    const status = $("tiktokDownloaderStatus");
    if (!officialLink || officialLink.hidden || !officialLink.href) {
      status.textContent = "Tempel dan validasi tautan TikTok terlebih dahulu.";
      return;
    }

    const opened = window.open(officialLink.href, "_blank", "noopener,noreferrer");
    if (!opened) {
      status.textContent = "Tab baru diblokir browser. Tekan tautan Buka video TikTok di bawah ini.";
      return;
    }

    status.textContent = "Video dibuka di TikTok. Gunakan Bagikan → Simpan video jika opsi tersebut tersedia dari pemilik video.";
  });
}

let activeMusicButton = null;

if ($("musicSearchForm")) $("musicSearchForm").addEventListener("submit", async event => {
  event.preventDefault();

  const query = $("musicSearchInput")?.value.trim() || "";
  const status = $("musicSearchStatus");
  const results = $("musicResults");

  if (!query) {
    status.textContent = "Masukkan judul lagu atau nama penyanyi.";
    results.replaceChildren();
    return;
  }

  status.textContent = 'Mencari "' + query + '" di Spotify...';
  results.replaceChildren();

  try {
    const response = await fetch("/api/spotify-search?q=" + encodeURIComponent(query), {
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Pencarian Spotify gagal.");

    const tracks = Array.isArray(payload.tracks) ? payload.tracks : [];
    if (!tracks.length) {
      status.textContent = 'Tidak ada lagu yang cocok dengan "' + query + '". Coba judul lengkap atau nama artis.';
      return;
    }

    status.textContent = "Ditemukan " + tracks.length + " hasil Spotify untuk: " + query;

    tracks.forEach(track => {
      const card = document.createElement("article");
      card.className = "music-track";

      const cover = document.createElement("div");
      cover.className = "music-track-cover-placeholder";
      cover.textContent = "♫";
      cover.setAttribute("aria-label", "Sampul album");
      if (track.image) {
        const img = document.createElement("img");
        img.className = "music-track-cover";
        img.alt = "Sampul album " + (track.album || track.name);
        img.loading = "lazy";
        img.src = track.image;
        img.onerror = () => img.replaceWith(cover);
        cover.replaceWith(img);
      }
      card.appendChild(cover);

      const info = document.createElement("div");
      info.className = "music-track-info";

      const title = document.createElement("b");
      title.textContent = track.name || "Tanpa judul";

      const artist = document.createElement("small");
      artist.textContent = (track.artists || []).join(", ") || "Artis tidak diketahui";

      const album = document.createElement("small");
      album.className = "music-track-credit";
      album.textContent = "Album: " + (track.album || "-");

      const duration = document.createElement("small");
      const minutes = Math.floor((track.durationMs || 0) / 60000);
      const seconds = String(Math.floor(((track.durationMs || 0) % 60000) / 1000)).padStart(2, "0");
      duration.textContent = minutes + ":" + seconds + (track.explicit ? " · Explicit" : "");

      info.append(title, artist, album, duration);
      card.appendChild(info);

      if (track.id) {
        const embed = document.createElement("iframe");
        embed.className = "spotify-track-embed";
        embed.title = "Pemutar Spotify: " + (track.name || "Lagu");
        embed.src = "https://open.spotify.com/embed/track/" + encodeURIComponent(track.id) + "?utm_source=generator";
        embed.width = "100%";
        embed.height = "152";
        embed.style.border = "0";
        embed.style.borderRadius = "12px";
        embed.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        embed.loading = "lazy";
        card.appendChild(embed);
      }

      results.appendChild(card);
    });
  } catch (error) {
    console.error("Spotify music search:", error);
    status.textContent = error.message || "Gagal mencari di Spotify. Coba lagi.";
  }
});

if($("backGameHome")) $("backGameHome").addEventListener("click",()=>show("homeView"));
if($("backGameCatalog")) $("backGameCatalog").addEventListener("click",()=>show("gameCatalogView"));

if ($("openSyam")) {
  $("openSyam").onclick = () => {
    hideStoreClosedMessage();
    show("syamView");
  };
}

if ($("openNokos")) {
  $("openNokos").onclick = async () => {
    hideStoreClosedMessage();
    show("nokosView");
    await loadNokosStock();
  };
}

if ($("backHome")) {
  $("backHome").onclick = () => show("homeView");
}

if ($("backNokosHome")) {
  $("backNokosHome").onclick = () => show("homeView");
}

// ==================================================
// HALAMAN TIPS NOKOS
// ==================================================

if ($("openNokosTips")) {
  $("openNokosTips").onclick = () => {
    show("nokosTipsView");
  };
}

if ($("backNokosTips")) {
  $("backNokosTips").onclick = () => {
    show("nokosView");
  };
}

// ==================================================
// PILIH PRODUK SYAM DAN NOKOS
// ==================================================

function selectProduct(product, license) {
  selected = {
    product,
    license
  };

  if ($("summary")) {
    $("summary").textContent =
      product + " — " + license;
  }

  if ($("selectedInfo")) {
    $("selectedInfo").textContent =
      "Produk dipilih: " + product + " — " + license;
  }

  const isSyam = product === "SYAM";
  const isNokos = product === "NOKOS";

  const usernameLabel = $("username")?.closest("label");
  const passwordLabel = $("password")?.closest("label");

  if ($("username")) {
    $("username").value = "";
    $("username").required = isSyam;
  }

  if ($("password")) {
    $("password").value = "";
    $("password").required = isSyam;
  }

  if (usernameLabel) {
    usernameLabel.hidden = !isSyam;
  }

  if (passwordLabel) {
    passwordLabel.hidden = !isSyam;
  }

  if (isNokos) {
    requestData = {
      product: "NOKOS",
      license: license,
      username: "",
      password: ""
    };

    show("paymentPanel");
    return;
  }

  requestData = null;
  show("requestPanel");
}

// ==================================================
// PILIHAN PAKET SYAM
// ==================================================

document.querySelectorAll(
  ".plan[data-license]:not(#nokosProduct)"
).forEach(button => {
  button.addEventListener("click", () => {
    const license = button.dataset.license;

    if (!license) return;

    selectProduct("SYAM", license);
  });
});

// ==================================================
// MEMBER CUSTOM SYAM
// ==================================================

function updateCustomPrice() {
  const daysInput = $("days");

  if (!daysInput) return;

  // Batas Custom Member: 1 sampai 30 hari.
  daysInput.min = "1";
  daysInput.max = "30";

  const days = Math.max(
    1,
    Math.min(30, Number(daysInput.value) || 1)
  );

  daysInput.value = String(days);

  const price = days * SYAM_CUSTOM_DAILY_PRICE;

  if ($("customPrice")) {
    $("customPrice").textContent = money(price);
  }

  if ($("customDays")) {
    $("customDays").textContent = days + " hari";
  }

  return {
    days,
    price
  };
}

if ($("days")) {
  $("days").addEventListener("input", updateCustomPrice);
  $("days").addEventListener("change", updateCustomPrice);
}

if ($("customChoose")) {
  $("customChoose").onclick = () => {
    const custom = updateCustomPrice();

    if (!custom) return;

    selectProduct(
      "SYAM",
      "Member Custom " + custom.days + " Hari"
    );
  };
}

updateCustomPrice();

// ==================================================
// STOK NOKOS
// ==================================================

function updateNokosStockDisplay(stock) {
  const productButton = $("nokosProduct");
  const notice = $("nokosStockNotice");

  let stockDisplay = $("nokosStockDisplay");

  if (!stockDisplay && productButton) {
    stockDisplay = document.createElement("p");
    stockDisplay.id = "nokosStockDisplay";
    stockDisplay.className = "muted";

    stockDisplay.style.cssText = `
      font-size:12px;
      margin:12px 0 0;
      text-align:center;
    `;

    productButton.insertAdjacentElement(
      "afterend",
      stockDisplay
    );
  }

  if (stockDisplay) {
    stockDisplay.textContent =
      stock > 0
        ? "Stok NOKOS: " + stock
        : "";

    stockDisplay.classList.toggle("hidden", stock <= 0);
  }

  if (productButton) {
    productButton.disabled = stock <= 0;

    productButton.classList.toggle(
      "disabled",
      stock <= 0
    );

    productButton.setAttribute(
      "aria-disabled",
      String(stock <= 0)
    );
  }

  if (notice) {
    notice.classList.toggle("show", stock <= 0);
    notice.classList.toggle("hidden", stock > 0);
  }
}

async function loadNokosStock() {
  try {
    const response = await fetch(
      "/api/get-nokos-stock",
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal mengambil stok NOKOS.");
    }

    const stock = Number(data.stock ?? data.available ?? 0);

    nokosStockValue = Number.isFinite(stock)
      ? Math.max(0, stock)
      : 0;

    updateNokosStockDisplay(nokosStockValue);

    return nokosStockValue;

  } catch (error) {
    console.error("Stok NOKOS:", error);
    return null;
  }
}

function showNokosOutOfStock() {
  const notice = $("nokosStockNotice");

  if (notice) {
    notice.classList.remove("hidden");
    notice.classList.add("show");
    return;
  }

  let message = $("nokosOutOfStockMessage");

  if (!message) {
    message = document.createElement("div");
    message.id = "nokosOutOfStockMessage";
    message.className = "nokos-stock-notice show";

    const heading = document.createElement("b");
    heading.textContent = "NOKOS";

    const detail = document.createElement("span");
    detail.textContent =
      "Stok sedang habis. Silakan cek kembali nanti.";

    message.append(heading, detail);

    $("nokosProduct")?.insertAdjacentElement(
      "afterend",
      message
    );
  }

  message.classList.remove("hidden");
  message.classList.add("show");
}

// ==================================================
// PILIH NOKOS
// ==================================================

if ($("nokosProduct")) {
  $("nokosProduct").onclick = async () => {
    const stock = await loadNokosStock();

    if (stock === null || stock <= 0) {
      showNokosOutOfStock();
      return;
    }

    selectProduct("NOKOS", NOKOS_LICENSE);
  };
}

// ==================================================
// KEMBALI KE KATEGORI DAN PEMBAYARAN
// ==================================================

if ($("backCatalog")) {
  $("backCatalog").onclick = returnToSelectedCategory;
}

if ($("backRequest")) {
  $("backRequest").onclick = returnToSelectedCategory;
}

if ($("paymentBack")) {
  $("paymentBack").onclick = returnFromPayment;
}

if ($("backRequestPayment")) {
  $("backRequestPayment").onclick = returnFromPayment;
}

// ==================================================
// FORM REQUEST SYAM
// ==================================================

if ($("requestForm")) {
  $("requestForm").onsubmit = event => {
    event.preventDefault();

    if (!selected) {
      alert("Silakan pilih produk terlebih dahulu.");
      return;
    }

    if (selected.product !== "SYAM") {
      alert("Produk ini tidak membutuhkan request akun.");
      return;
    }

    requestData = {
      product: selected.product,
      license: selected.license,
      username: $("username")?.value.trim() || "",
      password: $("password")?.value || ""
    };

    if (!requestData.username || !requestData.password) {
      alert("Username dan password wajib diisi.");
      return;
    }

    if (/\s/.test(requestData.username)) {
      alert("Username tidak boleh mengandung spasi.");
      return;
    }

    if (
      requestData.password.length < 4 ||
      /\s/.test(requestData.password)
    ) {
      alert("Password minimal 4 karakter dan tidak boleh mengandung spasi.");
      return;
    }

    if ($("summary")) {
      $("summary").textContent =
        selected.product + " — " + selected.license;
    }

    show("paymentPanel");
  };
}

// ==================================================
// ID ORDER - MAKSIMAL 14 KARAKTER
// ==================================================

function generateOrderId() {
  const bytes = new Uint8Array(8);

  crypto.getRandomValues(bytes);

  let random = 0n;

  for (const byte of bytes) {
    random = (random << 8n) | BigInt(byte);
  }

  const number = (random % 10000000000n)
    .toString()
    .padStart(10, "0");

  return "RKZ-" + number;
}

// ==================================================
// PEMBELIAN MENGGUNAKAN SALDO WALLET
// ==================================================

if ($("paymentForm")) {
  $("paymentForm").onsubmit = async event => {
    event.preventDefault();

    if (!requestData) {
      alert("Data pesanan tidak ditemukan. Silakan pilih produk kembali.");
      return;
    }

    const button = $("sendOrder");
    const message = $("paymentMessage");

    if (button) {
      button.disabled = true;
      button.textContent = "Memproses Pembelian...";
    }

    if (message) {
      message.textContent = "Memeriksa akun dan saldo wallet...";
    }

    try {
      const isOpen = await checkStoreOpen();

      if (isOpen === null) {
        throw new Error("Gagal memeriksa status toko.");
      }

      if (!isOpen) {
        throw new Error("Web sedang tutup. Silakan coba lagi nanti.");
      }

      if (requestData.product === "NOKOS") {
        const stock = await loadNokosStock();

        if (stock === null || stock <= 0) {
          throw new Error(
            "Stok NOKOS habis, tunggu admin mengisi stok kembali."
          );
        }
      }

      const accessToken = await getBuyerAccessToken();
      const newOrderId = generateOrderId();

      const response = await fetch(
        "/api/create-syam-invoice",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            ...requestData,
            orderId: newOrderId
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.ok) {
        const error = new Error(data.error || "Gagal memproses pembelian.");
        error.insufficientBalance =
          String(data.error || "").toLowerCase().includes("saldo");
        throw error;
      }

      if (!data.orderId || data.paymentMethod !== "wallet") {
        throw new Error("Respons pembelian tidak valid.");
      }

      orderId = data.orderId;

      localStorage.setItem(LAST_ORDER_KEY, orderId);
      localStorage.setItem(LAST_PAGE_KEY, "successPanel");

      if ($("paymentDetails")) {
        $("paymentDetails").replaceChildren();

        const paymentInfo = document.createElement("p");
        paymentInfo.textContent =
          "Pembayaran berhasil menggunakan saldo wallet.";

        const balanceInfo = document.createElement("p");
        balanceInfo.textContent =
          "Sisa saldo: " + money(data.balance);

        $("paymentDetails").append(paymentInfo, balanceInfo);

        if (data.nokosNumber) {
          const numberInfo = document.createElement("p");
          numberInfo.textContent = "Nomor NOKOS berhasil dialokasikan.";
          $("paymentDetails").appendChild(numberInfo);
        }
      }

      show("successPanel");

      if ($("orderPageHeading")) {
        $("orderPageHeading").textContent = "Pembelian Berhasil";
      }

      if ($("finalOrderId")) {
        $("finalOrderId").hidden = true;
      }

      if ($("copyOrder")) {
        $("copyOrder").hidden = true;
      }

      if (message) {
        message.textContent = "";
      }

      stopStatusTimer();

      const shouldContinue = await checkOrderStatus();

      if (shouldContinue && orderId && !statusTimer) {
        statusTimer = setInterval(checkOrderStatus, 5000);
      }

    } catch (error) {
      console.error("Pembelian wallet:", error);

      if (message) {
        message.replaceChildren();

        const errorText = document.createElement("span");
        errorText.textContent = error.message || "Terjadi kesalahan.";
        message.appendChild(errorText);

        if (error.insufficientBalance) {
          const depositLink = document.createElement("a");
          depositLink.href = "/deposit.html";
          depositLink.textContent = "Deposit saldo sekarang";
          depositLink.className = "primary menu-link";
          depositLink.style.display = "inline-block";
          depositLink.style.marginTop = "10px";
          message.appendChild(document.createElement("br"));
          message.appendChild(depositLink);
        }
      } else {
        alert(error.message || "Terjadi kesalahan.");
      }

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Bayar dengan Saldo Wallet";
      }
    }
  };
}

// ==================================================
// SALIN ID ORDER
// ==================================================

if ($("copyOrder")) {
  $("copyOrder").onclick = async () => {
    if (!orderId) return;

    try {
      await navigator.clipboard.writeText(orderId);

      $("copyOrder").textContent = "Tersalin ✓";

    } catch {
      alert("Gagal menyalin ID Order.");
    }
  };
}

// ==================================================
// DESAIN HASIL NOKOS
// ==================================================

function installNokosResultStyle() {
  if ($("nokosResultStyle")) return;

  const style = document.createElement("style");

  style.id = "nokosResultStyle";

  style.textContent = `
    .nokos-result-card {
      width:100%;
      box-sizing:border-box;
      padding:18px;
      margin-top:16px;
      background:#ffffff;
      border:1px solid #eadfca;
      border-radius:18px;
      box-shadow:0 5px 18px rgba(0,0,0,.06);
    }

    .nokos-result-title {
      font-size:17px;
      font-weight:800;
      margin:0 0 16px;
      color:#252525;
    }

    .nokos-field {
      padding:14px;
      background:#fffaf0;
      border:1px solid #f0e3c7;
      border-radius:12px;
      margin-top:11px;
      min-width:0;
    }

    .nokos-field-label {
      display:block;
      font-size:11px;
      font-weight:800;
      letter-spacing:1px;
      color:#8b795b;
      margin-bottom:9px;
    }

    .nokos-field-row {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      min-width:0;
    }

    .nokos-field-value {
      font-size:19px;
      font-weight:800;
      color:#222222;
      word-break:break-word;
      overflow-wrap:anywhere;
      line-height:1.5;
      min-width:0;
      flex:1;
    }

    .nokos-waiting {
      color:#b18425;
      font-size:14px;
      font-weight:700;
    }

    .nokos-copy-button {
      width:auto !important;
      min-width:52px;
      flex-shrink:0;
      margin:0 !important;
      padding:6px 9px !important;
      border:none;
      border-radius:7px;
      background:#252525;
      color:#ffffff;
      font-size:11px !important;
      font-weight:700;
      cursor:pointer;
    }

    .nokos-copy-button:hover {
      background:#444444;
    }

    .nokos-result-note {
      margin-top:20px;
      font-size:19px;
      font-weight:900;
      line-height:1.6;
      color:#000000;
      text-align:center;
    }
  `;

  document.head.appendChild(style);
}

// ==================================================
// SALIN NOMOR DAN KODE NOKOS
// ==================================================

async function copyNokosText(value, button) {
  if (!value) return;

  try {
    await navigator.clipboard.writeText(value);

    button.textContent = "Tersalin ✓";

    setTimeout(() => {
      button.textContent = "Salin";
    }, 1800);

  } catch {
    alert("Gagal menyalin. Silakan salin secara manual.");
  }
}

// ==================================================
// TAMPILKAN HASIL NOKOS
// ==================================================

function renderNokosResult(order, resultBox) {
  installNokosResultStyle();

  const number = String(order.nokos_number || "").trim();
  const code = String(order.nokos_code || "").trim();

  const card = document.createElement("div");
  card.className = "nokos-result-card";

  const heading = document.createElement("h3");
  heading.className = "nokos-result-title";
  heading.textContent = "DETAIL NOKOS";
  card.appendChild(heading);

  function createField(label, value, waiting = false) {
    const field = document.createElement("div");
    field.className = "nokos-field";

    const title = document.createElement("span");
    title.className = "nokos-field-label";
    title.textContent = label;

    const row = document.createElement("div");
    row.className = "nokos-field-row";

    const text = document.createElement("div");
    text.className = "nokos-field-value";
    text.textContent = value;

    if (waiting) text.classList.add("nokos-waiting");
    row.appendChild(text);

    if (!waiting && value) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nokos-copy-button";
      button.textContent = "Salin";
      button.onclick = () => copyNokosText(value, button);
      row.appendChild(button);
    }

    field.append(title, row);
    return field;
  }

  card.appendChild(
    createField("NOMOR", number || "Menunggu nomor", !number)
  );

  card.appendChild(
    createField("KODE", code || "Menunggu kode", !code)
  );

  const deviceMessage = document.createElement("p");
  deviceMessage.className = "nokos-result-note";
  deviceMessage.textContent = "Kirim kode melalui perangkat";
  card.appendChild(deviceMessage);

  resultBox.appendChild(card);
}

// ==================================================
// TAMPILKAN HASIL PESANAN
// ==================================================

function renderOrderResult(order) {
  let statusBox = $("liveOrderStatus");
  let resultBox = $("loginResult");

  if (!statusBox) {
    statusBox = document.createElement("div");

    statusBox.id = "liveOrderStatus";
    statusBox.className = "order-summary";

    $("successPanel")?.appendChild(statusBox);
  }

  if (!resultBox) {
    resultBox = document.createElement("div");

    resultBox.id = "loginResult";
    resultBox.className = "order-summary";

    $("successPanel")?.appendChild(resultBox);
  }

  if (!statusBox || !resultBox) return;

  statusBox.textContent =
    "Status Pesanan: " + order.status;

  resultBox.replaceChildren();

  const details = $("paymentDetails");

  const paymentVerified = String(order.payment_status || "").toLowerCase() === "paid";

  if (paymentVerified && details) {
    details.replaceChildren();

    const paymentInfo = document.createElement("div");
    paymentInfo.className = "success-payment-info";

    const paidDate = order.payment_paid_at || order.created_at;
    const formattedDate = paidDate
      ? new Date(paidDate).toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        })
      : "-";

    const rows = [
      ["ID Order", order.order_id || "-"],
      ["Paket", order.license || order.product || "-"],
      ["Harga", money(order.price ?? order.payment_total ?? 0)],
      ["Total Pembayaran", money(order.payment_total ?? order.price ?? 0)],
      ["Status Pembayaran", "paid"],
      ["Tanggal", formattedDate]
    ];

    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "success-payment-row";

      const labelNode = document.createElement("span");
      labelNode.textContent = label + ":";

      const valueNode = document.createElement("strong");
      valueNode.textContent = String(value);

      row.append(labelNode, valueNode);
      paymentInfo.appendChild(row);
    });

    details.appendChild(paymentInfo);

    if ($("finalOrderId")) $("finalOrderId").hidden = true;
  }

  if ($("finalOrderId")) {
    $("finalOrderId").hidden = !paymentVerified;

    if (paymentVerified) {
      $("finalOrderId").textContent =
        "ID Order: " + order.order_id;
    }
  }

  if ($("copyOrder")) {
    $("copyOrder").hidden = !paymentVerified;
  }

  if (!paymentVerified) {
    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent =
        order.payment_status === "expired"
          ? "Pembayaran Kedaluwarsa"
          : "Menunggu Pembayaran";
    }

    const note = document.createElement("p");

    note.textContent =
      order.payment_status === "expired"
        ? "Silakan kembali ke toko dan buat pesanan baru."
        : "Status pembayaran akan diperbarui otomatis.";

    resultBox.appendChild(note);

    if (details && order.payment_status !== "expired") {
      details.replaceChildren();

      if (order.qris_image) {
        const img = document.createElement("img");

        img.src = order.qris_image;
        img.alt = "QRIS pembayaran";
        img.loading = "lazy";

        img.style.cssText = `
          display:block;
          width:min(100%,280px);
          height:auto;
          margin:12px auto;
          border-radius:12px;
        `;

        details.appendChild(img);
      }

      if (order.payment_total) {
        const total = document.createElement("p");

        total.textContent =
          "Total pembayaran: " + money(order.payment_total);

        details.appendChild(total);
      }
    }

    if (order.payment_status === "expired") {
      localStorage.removeItem(LAST_ORDER_KEY);
      localStorage.setItem(LAST_PAGE_KEY, "successPanel");
      stopStatusTimer();
    }

    return;
  }

  // HASIL NOKOS

  if (order.product === "NOKOS") {
    if (order.status === "Ditolak") {
      if ($("orderPageHeading")) {
        $("orderPageHeading").textContent = "Pesanan Ditolak";
      }

      const message = document.createElement("p");

      message.textContent =
        order.rejection_reason || "Silakan hubungi admin.";

      resultBox.appendChild(message);

      return;
    }

    if ($("orderPageHeading")) {
      $("orderPageHeading").textContent = "Pembayaran Berhasil";
    }

    renderNokosResult(order, resultBox);

    return;
  }

  // HASIL SYAM

  if ($("orderPageHeading")) {
    $("orderPageHeading").textContent =
      order.status === "Ditolak"
        ? "Pesanan Ditolak"
        : "Pembayaran Berhasil";
  }

  if (order.status === "Ditolak") {
    const heading = document.createElement("h3");

    heading.textContent = "Pesanan Ditolak";

    const message = document.createElement("p");

    message.textContent =
      order.rejection_reason || "Silakan hubungi admin.";

    resultBox.append(heading, message);

    return;
  }

  if (
    [
      "Akun Sedang Dibuat",
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Diproses"
    ].includes(order.status)
  ) {
    const heading = document.createElement("h3");

    heading.textContent = order.status;

    const instruction = document.createElement("p");

    instruction.textContent =
      "Download aplikasi jika belum mendownload, lalu silakan login ke aplikasi.";

    const download = document.createElement("a");

    download.href = DOWNLOAD_URL;
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    download.className = "primary menu-link";
    download.textContent = "DOWNLOAD APLIKASI SYAM";

    resultBox.append(
      heading,
      instruction,
      download
    );

      // Tampilkan kredensial setelah pembayaran terverifikasi,
    // termasuk ketika akun masih dalam proses pembuatan.
    const username = document.createElement("p");
    username.textContent =
      "Username: " + (order.username || "-");

    const password = document.createElement("p");
    password.textContent =
      "Password: " + (order.password || "Belum tersedia");

    resultBox.append(username, password);
    const message = document.createElement("p");

    message.textContent =
      "Pembayaran terverifikasi. Status pengerjaan akan diperbarui admin.";

    resultBox.appendChild(message);
  }
}

// ==================================================
// CEK STATUS PESANAN
// ==================================================

async function checkOrderStatus() {
  if (!orderId) return false;

  const checkingOrderId = orderId;

  try {  
const accessToken = await getBuyerAccessToken();

const response = await fetch(
  "/api/order-result",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${accessToken}`
    },
    cache: "no-store",
    body: JSON.stringify({
      orderId: checkingOrderId
    })
  }
);

    const data = await response.json();

    if (orderId !== checkingOrderId) return false;

    if (response.status === 401) {
      throw new Error("Sesi login berakhir. Silakan login kembali.");
    }

    if (response.status === 404) {
      throw new Error("Pesanan tidak ditemukan atau bukan milik akun ini.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa status.");
    }

    if (!data.order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    const order = data.order;

    renderOrderResult(order);

    if (order.payment_status === "expired") {
      stopStatusTimer();
      return false;
    }

    if (order.payment_status !== "paid") {
      return true;
    }

    if (order.product === "NOKOS") {
      const codeAvailable =
        String(order.nokos_code || "").trim() !== "";

      const rejected = order.status === "Ditolak";

      if (codeAvailable || rejected) {
        stopStatusTimer();
        return false;
      }

      return true;
    }

    const syamFinished = [
      "Akun Berhasil Dibuat",
      "Berhasil",
      "Ditolak"
    ].includes(order.status);

    if (syamFinished) {
      stopStatusTimer();
      return false;
    }

    return true;

  } catch (error) {
    console.error("Pengecekan status:", error);

    if ($("paymentMessage")) {
      $("paymentMessage").textContent = error.message;
    }

    return true;
  }
}

// ==================================================
// RIWAYAT PESANAN BUYER
// ==================================================
async function loadOrderHistory() {
  const searchInput = $("historyOrderId");
  const resultBox = $("historyResult");

  if (!searchInput || !resultBox) return;

  const searchId = searchInput.value.trim().toUpperCase();

  if (!searchId) {
    resultBox.textContent =
      "Masukkan ID Order terlebih dahulu.";
    return;
  }

  resultBox.textContent = "Memeriksa pesanan...";

  try {
    const accessToken = await getBuyerAccessToken();

    const response = await fetch(
      "/api/order-result",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + accessToken
        },
        cache: "no-store",
        body: JSON.stringify({
          orderId: searchId
        })
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      throw new Error("Sesi login berakhir. Silakan login kembali.");
    }

    if (response.status === 404) {
      throw new Error("Pesanan tidak ditemukan atau bukan milik akun ini.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Gagal memeriksa pesanan.");
    }

    const order = data.order;

    if (!order) {
      throw new Error("Data pesanan tidak ditemukan.");
    }

    resultBox.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Detail Pesanan";
    resultBox.appendChild(heading);

    const fields = [
      ["ID Order", order.order_id],
      ["Produk", order.product],
      ["Status", order.status],
      [
        "Pembayaran",
        order.payment_status === "paid"
          ? "Berhasil"
          : order.payment_status === "expired"
            ? "Kedaluwarsa"
            : "Menunggu"
      ]
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = `${label}: ${value ?? "-"}`;
      resultBox.appendChild(paragraph);
    });

    if (order.payment_status === "paid") {
      if (order.product === "SYAM" && order.status !== "Ditolak") {
        const accountTitle = document.createElement("h4");
        accountTitle.textContent = "Informasi Akun SYAM";

        const username = document.createElement("p");
        username.textContent =
          "Username: " + (order.username || "-");

        const password = document.createElement("p");
        password.textContent =
          "Password: " + (order.password || "Belum tersedia");

        resultBox.append(
          accountTitle,
          username,
          password
        );
      }

      if (order.product === "NOKOS" && order.status !== "Ditolak") {
        const note = document.createElement("p");
        note.textContent =
          "Detail nomor dan kode NOKOS dapat dilihat pada hasil pesanan.";

        resultBox.appendChild(note);
      }
    }

    if (order.status === "Ditolak") {
      const reason = document.createElement("p");
      reason.textContent =
        "Alasan penolakan: " + (order.rejection_reason || "-");

      resultBox.appendChild(reason);
    }

  } catch (error) {
    resultBox.textContent =
      error.message || "Gagal memuat riwayat pesanan.";
  }
}

    // NOMOR DAN KODE NOKOS SENGAJA TIDAK DITAMPILKAN DI RIWAYAT.

if ($("historySearch")) {
  $("historySearch").onclick = loadOrderHistory;
}

if ($("historyOrderId")) {
  $("historyOrderId").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      loadOrderHistory();
    }
  });
}

// ==================================================
// INISIALISASI
// ==================================================

document.addEventListener("DOMContentLoaded", () => {
  const successBackToStore = $("successBackToStore");

  if (successBackToStore) {
    successBackToStore.addEventListener("click", () => {
      localStorage.removeItem(LAST_PAGE_KEY);
      localStorage.removeItem(LAST_ORDER_KEY);
      localStorage.removeItem(LAST_AWAY_KEY);
      stopStatusTimer();
      orderId = null;
      selected = null;
      requestData = null;
    });
  }

  installPageBackArrows();
  renderGameCatalog();

  const sessionExpired = resetSessionIfExpired();
  const storeLandingRoute = location.pathname === "/store" || location.pathname === "/store/";

  if (sessionExpired || storeLandingRoute) {
    localStorage.removeItem(LAST_PAGE_KEY);
    show("homeView");
  } else {
    restoreLastPage();
  }

  if (location.hash === "#tools" || location.pathname === "/tools" || location.pathname === "/tools/") show("toolsView");

  loadNokosStock();

  stopStockTimer();

  stockTimer = setInterval(loadNokosStock, 15000);
});
      
