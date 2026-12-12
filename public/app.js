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

  if (error) throw new Error("Gagal memeriksa sesi login.");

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
  "tiktokDownloaderView",
  "gameCatalogView",
  "gameTopupView",
  "apkBugView",
  "syamView",
  "vorcelightView",
  "syamWhatsappView",
  "nokosWhatsappView",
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

  if (page === "nokosTipsView") {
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
    "ytDownloaderView",
    "instagramDownloaderView",
    "imageUpscaleView",
    "hdImageView",
    "removeBackgroundView",
    "ttqcView",
    "bratView",
    "qcwaView",
    "fakeCallView",
    "iqcView",
    "nokiaView",
    "pinterestInfoView",
    "spotifyInfoView",
    "tiktokDownloaderView",
    "gameCatalogView",
    "gameTopupView",
    "apkBugView",
    "syamView",
    "vorcelightView",
    "syamWhatsappView",
    "nokosWhatsappView",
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
    show("homeView");
  } else {
    show("syamView");
  }
}

function returnFromPayment() {
  if (selected?.product === "NOKOS") {
    show("homeView");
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
  "ff": [
    [
      "Free Fire 5 Diamond",
      1098
    ],
    [
      "Free Fire 10 Diamond",
      1890
    ],
    [
      "Free Fire 12 Diamond",
      1942
    ],
    [
      "Free Fire 15 Diamond",
      2541
    ],
    [
      "Free Fire 20 Diamond",
      3476
    ],
    [
      "Free Fire 25 Diamond",
      4032
    ],
    [
      "Free Fire 30 Diamond",
      4778
    ],
    [
      "Free Fire 40 Diamond",
      6269
    ],
    [
      "Free Fire 50 Diamond",
      6269
    ],
    [
      "Free Fire 55 Diamond",
      7014
    ],
    [
      "Free Fire 60 Diamond",
      7760
    ],
    [
      "Free Fire 70 Diamond",
      8305
    ],
    [
      "Free Fire 70 Diamond (Pilihan 2)",
      8505
    ],
    [
      "Free Fire 75 Diamond",
      9232
    ],
    [
      "Free Fire 80 Diamond",
      9978
    ],
    [
      "Free Fire 90 Diamond",
      11475
    ],
    [
      "Free Fire 95 Diamond",
      12237
    ],
    [
      "Free Fire 100 Diamond",
      12237
    ],
    [
      "Free Fire 120 Diamond",
      14474
    ],
    [
      "Free Fire 130 Diamond",
      15965
    ],
    [
      "Free Fire 140 Diamond",
      16660
    ],
    [
      "Free Fire 145 Diamond",
      17418
    ],
    [
      "Free Fire 150 Diamond",
      18201
    ],
    [
      "Free Fire 160 Diamond",
      19692
    ],
    [
      "Free Fire 180 Diamond",
      21928
    ],
    [
      "Free Fire 190 Diamond",
      23210
    ],
    [
      "Free Fire 200 Diamond",
      24165
    ],
    [
      "Free Fire 250 Diamond",
      30143
    ],
    [
      "Free Fire 280 Diamond",
      33025
    ],
    [
      "Free Fire 300 Diamond",
      36295
    ],
    [
      "Free Fire 350 Diamond",
      41200
    ],
    [
      "Free Fire 355 Diamond",
      41200
    ],
    [
      "Free Fire 400 Diamond",
      48034
    ],
    [
      "Free Fire 405 Diamond",
      47289
    ],
    [
      "Free Fire 425 Diamond",
      50193
    ],
    [
      "Free Fire 475 Diamond",
      55489
    ],
    [
      "Free Fire 500 Diamond",
      58470
    ],
    [
      "Free Fire 510 Diamond",
      59961
    ],
    [
      "Free Fire 512 Diamond",
      59974
    ],
    [
      "Free Fire 545 Diamond",
      63689
    ],
    [
      "Free Fire 565 Diamond",
      65725
    ],
    [
      "Free Fire 600 Diamond",
      70895
    ],
    [
      "Free Fire 635 Diamond",
      73900
    ],
    [
      "Free Fire 720 Diamond",
      81475
    ],
    [
      "Free Fire 720 Diamond (Pilihan 2)",
      82325
    ],
    [
      "Free Fire 770 Diamond",
      88670
    ],
    [
      "Free Fire 790 Diamond",
      90250
    ],
    [
      "Free Fire 800 Diamond",
      95525
    ],
    [
      "Free Fire 860 Diamond",
      98425
    ],
    [
      "Free Fire 925 Diamond",
      106925
    ],
    [
      "Free Fire 1000 Diamond",
      114775
    ],
    [
      "Free Fire 1075 Diamond",
      122950
    ],
    [
      "Free Fire 1080 Diamond",
      123768
    ],
    [
      "Free Fire 1200 Diamond",
      146980
    ],
    [
      "Free Fire 1440 Diamond",
      167025
    ],
    [
      "Free Fire 1450 Diamond",
      163825
    ],
    [
      "Free Fire 1875 Diamond",
      218180
    ],
    [
      "Free Fire 1975 Diamond",
      226825
    ],
    [
      "Free Fire 2000 Diamond",
      229387
    ],
    [
      "Free Fire 2180 Diamond",
      248730
    ],
    [
      "Free Fire Bulanan + 50 Diamond",
      85940
    ],
    [
      "Free Fire Bulanan + 70 Diamond",
      88318
    ],
    [
      "Free Fire Mingguan + 520 Diamond",
      90167
    ],
    [
      "Free Fire Bulanan + 100 Diamond",
      92281
    ],
    [
      "Free Fire Bulanan + 140 Diamond",
      97038
    ],
    [
      "Free Fire Bulanan + 210 Diamond",
      105758
    ],
    [
      "Free Fire Bulanan + 355 Diamond",
      123198
    ],
    [
      "Free Fire Bulanan + 520 Diamond",
      144601
    ]
  ],
  "ml": [
    [
      "ML 5 Diamond",
      1885
    ],
    [
      "ML 3 Diamond",
      1932
    ],
    [
      "ML 12 Diamond",
      3967
    ],
    [
      "ML 15 Diamond",
      5018
    ],
    [
      "ML 14 Diamond",
      5031
    ],
    [
      "ML 19 Diamond",
      6105
    ],
    [
      "ML 17 Diamond",
      6333
    ],
    [
      "ML 22 Diamond",
      7165
    ],
    [
      "ML 28 Diamond",
      8675
    ],
    [
      "ML 30 Diamond",
      9905
    ],
    [
      "ML 33 Diamond",
      10322
    ],
    [
      "ML 34 Diamond",
      10520
    ],
    [
      "ML 36 Diamond",
      11322
    ],
    [
      "ML 44 Diamond",
      12871
    ],
    [
      "ML 42 Diamond",
      12978
    ],
    [
      "ML 45 Diamond",
      14025
    ],
    [
      "ML 50 Diamond",
      15756
    ],
    [
      "ML 56 Diamond",
      16673
    ],
    [
      "ML 59 Diamond",
      16750
    ],
    [
      "ML 66 Diamond",
      19843
    ],
    [
      "ML 70 Diamond",
      20060
    ],
    [
      "ML 67 Diamond",
      20368
    ],
    [
      "ML 74 Diamond",
      21410
    ],
    [
      "ML 86 Diamond",
      23920
    ],
    [
      "ML 85 Diamond",
      23940
    ],
    [
      "ML 112 Diamond",
      32770
    ],
    [
      "ML 140 Diamond",
      41266
    ],
    [
      "ML 170 Diamond",
      48474
    ],
    [
      "ML 168 Diamond",
      48896
    ],
    [
      "ML 169 Diamond",
      48904
    ],
    [
      "ML 172 Diamond",
      49951
    ],
    [
      "ML 185 Diamond",
      53653
    ],
    [
      "ML 222 Diamond",
      63175
    ],
    [
      "ML 240 Diamond",
      68759
    ],
    [
      "ML 257 Diamond",
      75250
    ],
    [
      "ML 284 Diamond",
      81320
    ],
    [
      "ML 296 Diamond",
      84501
    ],
    [
      "ML 344 Diamond",
      99333
    ],
    [
      "ML 366 Diamond",
      99571
    ],
    [
      "ML 355 Diamond",
      101948
    ],
    [
      "ML 369 Diamond",
      106658
    ],
    [
      "ML 370 Diamond",
      106723
    ],
    [
      "ML 408 Diamond",
      116836
    ],
    [
      "ML 429 Diamond",
      127424
    ],
    [
      "ML 514 Diamond",
      148236
    ],
    [
      "ML 568 Diamond",
      158958
    ],
    [
      "ML 702 Diamond",
      197165
    ],
    [
      "ML 716 Diamond",
      201351
    ],
    [
      "ML 875 Diamond",
      242501
    ],
    [
      "ML 878 Diamond",
      247772
    ],
    [
      "ML 1159 Diamond",
      327196
    ],
    [
      "ML 1412 Diamond",
      398648
    ],
    [
      "ML 1446 Diamond",
      407135
    ],
    [
      "ML 1669 Diamond",
      470525
    ],
    [
      "ML 2010 Diamond",
      530602
    ],
    [
      "ML 1830 Diamond",
      533721
    ],
    [
      "ML 2195 Diamond",
      585464
    ],
    [
      "ML 2539 Diamond",
      698697
    ],
    [
      "ML 3688 Diamond",
      1015145
    ],
    [
      "ML 4394 Diamond",
      1071525
    ],
    [
      "ML 4830 Diamond",
      1296870
    ],
    [
      "ML 5408 Diamond + Starlight Member",
      1603050
    ],
    [
      "ML Weekly Diamond Pass",
      31026
    ],
    [
      "ML Weekly Diamond Pass 2x",
      61552
    ],
    [
      "ML Coupon Pass",
      75991
    ],
    [
      "ML Weekly Diamond Pass 3x",
      90650
    ],
    [
      "ML Weekly Diamond Pass 4x",
      123104
    ],
    [
      "ML Weekly Diamond Pass 5x",
      153630
    ],
    [
      "ML Twilight Pass",
      161571
    ]
  ],
  "codm": [
    [
      "Call of Duty Mobile 26 CP",
      4855
    ],
    [
      "Call of Duty Mobile 31 CP",
      4855
    ],
    [
      "Call of Duty Mobile 53 CP",
      9405
    ],
    [
      "Call of Duty Mobile 63 CP",
      9510
    ],
    [
      "Call of Duty Mobile 62 CP",
      9515
    ],
    [
      "Call of Duty Mobile 112 CP",
      16910
    ],
    [
      "Call of Duty Mobile 128 CP",
      18350
    ],
    [
      "Call of Duty Mobile 106 CP",
      18510
    ],
    [
      "Call of Duty Mobile 127 CP",
      18645
    ],
    [
      "Call of Duty Mobile 165 CP",
      25215
    ],
    [
      "Call of Duty Mobile 278 CP",
      41144
    ],
    [
      "Call of Duty Mobile 320 CP",
      41463
    ],
    [
      "Call of Duty Mobile 264 CP",
      41825
    ],
    [
      "Call of Duty Mobile 321 CP",
      45425
    ],
    [
      "Call of Duty Mobile 640 CP",
      82600
    ],
    [
      "Call of Duty Mobile 528 CP",
      83325
    ],
    [
      "Call of Duty Mobile 645 CP",
      90499
    ],
    [
      "Call of Duty Mobile 800 CP",
      100860
    ],
    [
      "Call of Duty Mobile 1056 CP",
      131773
    ],
    [
      "Call of Duty Mobile 1373 CP",
      181898
    ],
    [
      "Call of Duty Mobile 1584 CP",
      199324
    ],
    [
      "Call of Duty Mobile 2059 CP",
      251679
    ],
    [
      "Call of Duty Mobile 2060 CP",
      272122
    ],
    [
      "Call of Duty Mobile 2750 CP",
      322440
    ],
    [
      "Call of Duty Mobile 2640 CP",
      323869
    ],
    [
      "Call of Duty Mobile 3564 CP",
      459025
    ],
    [
      "Call of Duty Mobile 5280 CP",
      618634
    ],
    [
      "Call of Duty Mobile 10560 CP",
      1830025
    ]
  ],
  "pubg": [
    [
      "PUBG Mobile 30 UC",
      12480
    ],
    [
      "PUBG Mobile 50 UC",
      16456
    ],
    [
      "PUBG Mobile 35 UC",
      16600
    ],
    [
      "PUBG Mobile 26 UC",
      16792
    ],
    [
      "PUBG Mobile 52 UC",
      17136
    ],
    [
      "PUBG Mobile 60 UC",
      17137
    ],
    [
      "PUBG Mobile 62 UC",
      26820
    ],
    [
      "PUBG Mobile 70 UC",
      26830
    ],
    [
      "PUBG Mobile 120 UC",
      32782
    ],
    [
      "PUBG Mobile 100 UC",
      33220
    ],
    [
      "PUBG Mobile 105 UC",
      33230
    ],
    [
      "PUBG Mobile 122 UC",
      43490
    ],
    [
      "PUBG Mobile 131 UC",
      43890
    ],
    [
      "PUBG Mobile 150 UC",
      44155
    ],
    [
      "PUBG Mobile 180 UC",
      49008
    ],
    [
      "PUBG Mobile 125 UC",
      49496
    ],
    [
      "PUBG Mobile 175 UC",
      49620
    ],
    [
      "PUBG Mobile 200 UC",
      60345
    ],
    [
      "PUBG Mobile 210 UC",
      60545
    ],
    [
      "PUBG Mobile 221 UC",
      65985
    ],
    [
      "PUBG Mobile 225 UC",
      66010
    ],
    [
      "PUBG Mobile 240 UC",
      66035
    ],
    [
      "PUBG Mobile 250 UC",
      76435
    ],
    [
      "PUBG Mobile 263 UC",
      76935
    ],
    [
      "PUBG Mobile 325 UC",
      78961
    ],
    [
      "PUBG Mobile 300 UC",
      82325
    ],
    [
      "PUBG Mobile 375 UC",
      98065
    ],
    [
      "PUBG Mobile 385 UC",
      98565
    ],
    [
      "PUBG Mobile 350 UC",
      102245
    ],
    [
      "PUBG Mobile 445 UC",
      116105
    ],
    [
      "PUBG Mobile 505 UC",
      127710
    ],
    [
      "PUBG Mobile 500 UC",
      131995
    ],
    [
      "PUBG Mobile 525 UC",
      148785
    ],
    [
      "PUBG Mobile 530 UC",
      148985
    ],
    [
      "PUBG Mobile 550 UC",
      149185
    ],
    [
      "PUBG Mobile 565 UC",
      149385
    ],
    [
      "PUBG Mobile 600 UC",
      165425
    ],
    [
      "PUBG Mobile 660 UC",
      166480
    ],
    [
      "PUBG Mobile 700 UC",
      180515
    ],
    [
      "PUBG Mobile 720 UC",
      181915
    ],
    [
      "PUBG Mobile 750 UC",
      191915
    ],
    [
      "PUBG Mobile 770 UC",
      196905
    ],
    [
      "PUBG Mobile 780 UC",
      198005
    ],
    [
      "PUBG Mobile 825 UC",
      213295
    ],
    [
      "PUBG Mobile 840 UC",
      214695
    ],
    [
      "PUBG Mobile 900 UC",
      230585
    ],
    [
      "PUBG Mobile 975 UC",
      245425
    ],
    [
      "PUBG Mobile 985 UC",
      246825
    ],
    [
      "PUBG Mobile 1000 UC",
      256225
    ],
    [
      "PUBG Mobile 1250 UC",
      324385
    ],
    [
      "PUBG Mobile 1750 UC",
      412575
    ],
    [
      "PUBG Mobile 2500 UC",
      591565
    ],
    [
      "PUBG Mobile 3500 UC",
      822175
    ],
    [
      "PUBG Mobile 7000 UC",
      1456130
    ]
  ],
  "hok": [
    [
      "Honor of Kings 16 Tokens",
      3260
    ],
    [
      "Honor of Kings 80 Tokens",
      16344
    ],
    [
      "Honor of Kings 240 Tokens",
      49414
    ],
    [
      "Honor of Kings 400 Tokens",
      82292
    ],
    [
      "Honor of Kings 560 Tokens",
      115362
    ],
    [
      "Honor of Kings 800 Tokens",
      164775
    ],
    [
      "Honor of Kings 1.200 Tokens",
      247258
    ],
    [
      "Honor of Kings 2.400 Tokens",
      494709
    ],
    [
      "Honor of Kings 4.000 Tokens",
      824643
    ],
    [
      "Honor of Kings 8.000 Tokens",
      1649476
    ]
  ],
  "aov": [
    [
      "AOV 7 Vouchers",
      2200
    ],
    [
      "AOV 40 Vouchers",
      8994
    ],
    [
      "AOV 90 Vouchers",
      17687
    ],
    [
      "AOV 230 Vouchers",
      43818
    ],
    [
      "AOV 470 Vouchers",
      85227
    ],
    [
      "AOV 950 Vouchers",
      185325
    ],
    [
      "AOV 1430 Vouchers",
      249600
    ],
    [
      "AOV 2390 Vouchers",
      417325
    ],
    [
      "AOV 4800 Vouchers",
      908316
    ],
    [
      "AOV 24050 Vouchers",
      4556300
    ],
    [
      "AOV 48200 Vouchers",
      9151300
    ]
  ],
  "blood": [
    [
      "Blood Strike 100 Gold",
      13137
    ],
    [
      "Blood Strike 300 Gold",
      39450
    ],
    [
      "Blood Strike 500 Gold",
      65658
    ],
    [
      "Blood Strike 1.000 Gold",
      131377
    ],
    [
      "Blood Strike 2.000 Gold",
      262672
    ],
    [
      "Blood Strike 5.000 Gold",
      656628
    ],
    [
      "Blood Strike - Strike Pass Elite",
      57772
    ],
    [
      "Blood Strike - Strike Pass Elite+",
      129568
    ]
  ],
  "fc": [
    [
      "FC Mobile 40 FC Points",
      6159
    ],
    [
      "FC Mobile 39 Silver",
      6476
    ],
    [
      "FC Mobile 100 FC Points",
      14520
    ],
    [
      "FC Mobile 99 Silver",
      15500
    ],
    [
      "FC Mobile 520 FC Points",
      70649
    ],
    [
      "FC Mobile 499 Silver",
      75772
    ],
    [
      "FC Mobile 1.070 FC Points",
      142263
    ],
    [
      "FC Mobile 999 Silver",
      152490
    ],
    [
      "FC Mobile 2.200 FC Points",
      294238
    ],
    [
      "FC Mobile 1.999 Silver",
      312955
    ],
    [
      "FC Mobile 5.750 FC Points",
      714777
    ],
    [
      "FC Mobile 4.999 Silver",
      759983
    ],
    [
      "FC Mobile 12.000 FC Points",
      1430463
    ]
  ],
  "delta": [
    [
      "Delta Force 18 Delta Coins",
      4246
    ],
    [
      "Delta Force 30 Delta Coins",
      7276
    ],
    [
      "Delta Force 60 Delta Coins",
      14451
    ],
    [
      "Delta Force 300 Delta Coins",
      72631
    ],
    [
      "Delta Force 420 Delta Coins",
      103853
    ],
    [
      "Delta Force 680 Delta Coins",
      143344
    ],
    [
      "Delta Force 1.280 Delta Coins",
      286057
    ],
    [
      "Delta Force 1.680 Delta Coins",
      360680
    ],
    [
      "Delta Force 3.280 Delta Coins",
      725905
    ],
    [
      "Delta Force 6.480 Delta Coins",
      1436043
    ],
    [
      "Delta Force 12.960 Delta Coins",
      3283333
    ],
    [
      "Delta Force 19.440 Delta Coins",
      4925189
    ]
  ]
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
  // Tab hanya untuk variasi produk di dalam game yang sedang dipilih.
  // Game lain tetap dipilih dari katalog game, bukan dari tab ini.
  const showProductTabs=categories.length>1;
  if(tabs) tabs.hidden=!showProductTabs;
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
    if(!rows.length){
      const empty=document.createElement("div");
      empty.className="game-product-empty";
      empty.textContent=game.key==="pubg" && activeGameProductTab==="newstate"
        ? "Daftar produk PUBG New State Mobile segera tersedia."
        : "Produk belum tersedia.";
      grid.appendChild(empty);
      return;
    }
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
  if(showProductTabs) categories.forEach(category=>{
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
      $("gameAccountFields")?.classList.toggle("is-mobile-legends",game.key==="ml");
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
  if(message)message.textContent="Memeriksa saldo...";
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
      ...(selectedTopupGame.key==="ml" ? [["Zone ID",zoneId]] : []),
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
    button.textContent="Bayar dengan Saldo";
    button.disabled=!selectedTopupPack;
  }
}
if($("gamePurchaseButton")) $("gamePurchaseButton").addEventListener("click",purchaseSelectedGameTopup);

if($("openGameTopup")) $("openGameTopup").addEventListener("click",()=>{
  renderGameCatalog();
  show("gameCatalogView");
});
if($("backToolsHome")) $("backToolsHome").addEventListener("click",()=>{ if(location.pathname === "/tools" || location.pathname === "/tools/") location.href="/dashboard"; else show("homeView"); });

if ($("openTikTokDownloader")) {
  $("openTikTokDownloader").addEventListener("click", () => {
    const status = $("tiktokDownloaderStatus");
    if (status) {
      status.textContent = "Tempel tautan video TikTok yang ingin kamu unduh";
    }
    show("tiktokDownloaderView");
  });
}

if ($("backTikTokTools")) {
  $("backTikTokTools").addEventListener("click", () => show("toolsView"));
}

if ($("tiktokDownloaderForm")) {
  $("tiktokDownloaderForm").addEventListener("submit", async event => {
    event.preventDefault();

    const input = $("tiktokVideoUrl");
    const formatInput = $("tiktokFormat");
    const status = $("tiktokDownloaderStatus");
    const preview = $("tiktokPreview");
    const downloadLink = $("tiktokDownloadLink");
    const button = $("tiktokProcessButton");
    const rawUrl = input?.value.trim() || "";
    let parsed;

    try {
      parsed = new URL(rawUrl);
    } catch {
      status.textContent = "Link tidak valid. Masukkan URL video TikTok yang benar.";
      preview.hidden = true;
      downloadLink.hidden = true;
      return;
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (
      !/^https?:$/.test(parsed.protocol) ||
      !(host === "tiktok.com" || host.endsWith(".tiktok.com")) ||
      parsed.username ||
      parsed.password
    ) {
      status.textContent = "Masukkan tautan dari tiktok.com yang valid.";
      preview.hidden = true;
      downloadLink.hidden = true;
      return;
    }

    const format = formatInput?.value === "mp3" ? "mp3" : "mp4";
    button.disabled = true;
    button.textContent = "Sedang memproses...";
    status.textContent = "Menghubungkan ke layanan downloader. Mohon tunggu...";
    preview.replaceChildren();
    preview.hidden = true;
    downloadLink.hidden = true;
    downloadLink.removeAttribute("href");

    try {
      const accessToken = await getBuyerAccessToken();
      const response = await fetch("/api/tiktok-download", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + accessToken
        },
        body: JSON.stringify({ url: parsed.href, format }),
        cache: "no-store"
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok || !result.downloadUrl) {
        throw new Error(result.error || "Video gagal diproses. Coba lagi.");
      }

      const title = document.createElement("b");
      title.textContent = result.title || "Video TikTok";
      preview.appendChild(title);

      if (result.artist) {
        const artist = document.createElement("small");
        artist.textContent = "@" + result.artist.replace(/^@/, "");
        preview.appendChild(artist);
      }

      if (result.cover) {
        const cover = document.createElement("img");
        cover.src = result.cover;
        cover.alt = "Thumbnail video TikTok";
        cover.loading = "lazy";
        preview.appendChild(cover);
      }

      if (format === "mp4") {
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = result.downloadUrl;
        if (result.cover) video.poster = result.cover;
        preview.appendChild(video);
      } else {
        const audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "none";
        audio.src = result.downloadUrl;
        preview.appendChild(audio);
      }

      preview.hidden = false;
      downloadLink.href = result.downloadUrl;
      downloadLink.download = format === "mp3" ? "rakxz-tiktok-audio.mp3" : "rakxz-tiktok-video.mp4";
      downloadLink.textContent = format === "mp3" ? "Unduh MP3 ke Perangkat" : "Unduh MP4 ke Perangkat";
      downloadLink.hidden = false;
      status.textContent = "Berhasil diproses. Pratinjau tersedia di bawah. Tautan unduhan hanya berlaku sementara.";
    } catch (error) {
      console.error("RAKXZ TikTok downloader:", error);
      status.textContent = error?.message || "Terjadi kesalahan. Silakan coba lagi.";
    } finally {
      button.disabled = false;
      button.textContent = "Proses Video";
    }
  });
}


// ==================================================
// RAKXZ TOOLS — QUOTE CARDS & MOCKUP CANVAS
// ==================================================
[
 ["openWmp1","wmp1View"],["openWmp2","wmp2View"],["openRemoveBackground","removeBackgroundView"],["openTtqc","ttqcView"],["openBrat","bratView"],["openQcwa","qcwaView"],
 ["openFakeCall","fakeCallView"],["openIqc","iqcView"],["openNokia","nokiaView"],
 ["openPinterestInfo","pinterestInfoView"],["openSpotifyDownloader","spotifyInfoView"]
].forEach(([id,view])=>$(id)?.addEventListener("click",()=>show(view)));
function submitBinaryImage({formId,tool,statusId,resultId,buttonId,fields,label}){
 const form=$(formId);if(!form)return;
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=$(statusId),box=$(resultId),button=$(buttonId),original=button.textContent;
  const values=fields();
  button.disabled=true;button.textContent="Memproses...";
  status.textContent="Sedang membuat gambar. Mohon tunggu...";
  box.hidden=true;box.replaceChildren();
  try{
   const query=new URLSearchParams({tool,...values});
   const response=await fetch("/api/media-tools?"+query.toString(),{headers:{Accept:"application/json"},cache:"no-store"});
   const payload=await response.json().catch(()=>null);
   if(!response.ok)throw new Error(payload?.error||"Gagal memproses ("+response.status+").");
   if(!payload?.imageBase64)throw new Error(payload?.error||"Hasil gambar tidak ditemukan.");
   const src="data:"+(payload.contentType||"image/png")+";base64,"+payload.imageBase64;
   const img=document.createElement("img");img.src=src;img.alt="Hasil "+label;
   const link=document.createElement("a");link.href=src;link.download="rakxz-"+tool+".png";link.textContent="Simpan Gambar";
   box.replaceChildren(img,link);box.hidden=false;status.textContent="Berhasil! Gambar "+label+" sudah dibuat.";
  }catch(error){status.textContent=error.message||"Terjadi kesalahan.";}
  finally{button.disabled=false;button.textContent=original;}
 });
}
submitGalleryImageTool({formId:"ttqcForm",tool:"ttqc",fileId:"ttqcImageFile",extraFields:() => ({name:$("ttqcName").value.trim(),text:$("ttqcText").value.trim()}),statusId:"ttqcStatus",resultId:"ttqcResult",buttonId:"ttqcSubmit",label:"TTQC"});
submitBinaryImage({formId:"bratForm",tool:"brat",statusId:"bratStatus",resultId:"bratResult",buttonId:"bratSubmit",label:"Brat",fields:()=>({text:$("bratText").value.trim()})});
submitGalleryImageTool({formId:"qcwaForm",tool:"qcwa",fileId:"qcwaPhotoFile",extraFields:() => ({usn:$("qcwaUsername").value.trim(),phone:$("qcwaPhone").value.trim(),text:$("qcwaText").value.trim(),mode:$("qcwaMode").value,tag:$("qcwaTag").value.trim()}),statusId:"qcwaStatus",resultId:"qcwaResult",buttonId:"qcwaSubmit",label:"QCWA"});
submitGalleryImageTool({formId:"fakeCallForm",tool:"fakecall",fileId:"fakeCallPhotoFile",extraFields:() => ({name:$("fakeCallName").value.trim(),duration:$("fakeCallDuration").value.trim()}),statusId:"fakeCallStatus",resultId:"fakeCallResult",buttonId:"fakeCallSubmit",label:"Fake Call"});
submitBinaryImage({formId:"iqcForm",tool:"iqc",statusId:"iqcStatus",resultId:"iqcResult",buttonId:"iqcSubmit",label:"iPhone Quote Card",fields:()=>({text:$("iqcText").value.trim()})});
submitBinaryImage({formId:"nokiaForm",tool:"nokia",statusId:"nokiaStatus",resultId:"nokiaResult",buttonId:"nokiaSubmit",label:"Nokia Canvas",fields:()=>({text:$("nokiaText").value.trim(),from:$("nokiaFrom").value.trim(),date:$("nokiaDate").value.trim(),time:$("nokiaTime").value.trim(),title:$("nokiaTitle").value.trim()})});
submitBinaryImage({formId:"wmp1Form",tool:"wmp1",statusId:"wmp1Status",resultId:"wmp1Result",buttonId:"wmp1Submit",label:"WMP1 Canvas",fields:()=>({text:$("wmp1Text").value.trim().replace(/\\r?\\n/g,"|")})});
submitBinaryImage({formId:"wmp2Form",tool:"wmp2",statusId:"wmp2Status",resultId:"wmp2Result",buttonId:"wmp2Submit",label:"Windows Media Player V2",fields:()=>({text:$("wmp2Text").value.trim().replace(/\\r?\\n/g,"|")})});
function submitMetadataTool({formId,tool,statusId,resultId,buttonId,inputId,allowedHosts,label}){
 const form=$(formId);if(!form)return;
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=$(statusId),box=$(resultId),button=$(buttonId),url=$(inputId).value.trim(),original=button.textContent;
  if(!mediaUrlValid(url,allowedHosts)){status.textContent="Masukkan tautan "+label+" yang valid.";return;}
  button.disabled=true;button.textContent="Memeriksa...";
  status.textContent="Mengambil informasi postingan...";
  box.hidden=true;box.replaceChildren();
  try{
   const response=await fetch("/api/media-tools?"+new URLSearchParams({tool,url}),{headers:{Accept:"application/json"},cache:"no-store"});
   const payload=await response.json().catch(()=>null);
   if(!response.ok)throw new Error(payload?.error||"Gagal mengambil informasi ("+response.status+").");
   const data=payload?.data||payload?.result||payload;
   const title=document.createElement("b");title.textContent=label+" — hasil unduhan";
   const links=[],seen=new Set();
   function collect(value,key=""){
    if(typeof value==="string" && /^https:\/\//i.test(value) && /(url|link|download|video|image|media|original|hd|sd|src|thumbnail)/i.test(key) && !seen.has(value)){seen.add(value);links.push({url:value,label:key||"Media"});}
    else if(Array.isArray(value))value.forEach(v=>collect(v,key));
    else if(value&&typeof value==="object")Object.entries(value).forEach(([k,v])=>collect(v,k));
   }
   collect(data);
   const parts=[title];
   if(links.length){
    links.forEach(item=>{
     const wrap=document.createElement("div");wrap.className="pinterest-download-item";
     if(/image|photo|thumbnail|cover|picture/i.test(item.label)){const img=document.createElement("img");img.src=item.url;img.alt="Pratinjau Pinterest";img.loading="lazy";wrap.appendChild(img);}
     const link=document.createElement("a");link.href=item.url;link.target="_blank";link.rel="noopener noreferrer";link.download="";link.textContent="Unduh "+item.label;wrap.appendChild(link);parts.push(wrap);
    });
   }else{
    const pre=document.createElement("pre");pre.textContent=JSON.stringify(data,null,2).slice(0,10000);parts.push(pre);
    const p=document.createElement("p");p.textContent="Tautan media langsung tidak ditemukan dalam respons API.";parts.push(p);
   }
   const originalLink=document.createElement("a");originalLink.href=url;originalLink.target="_blank";originalLink.rel="noopener noreferrer";originalLink.textContent="Buka postingan Pinterest";parts.push(originalLink);
   box.replaceChildren(...parts);box.hidden=false;status.textContent=links.length?"Media ditemukan. Pilih tautan untuk mengunduh.":"Respons API diterima.";
  }catch(error){status.textContent=error.message||"Terjadi kesalahan.";}
  finally{button.disabled=false;button.textContent=original;}
 });
}
submitMetadataTool({formId:"pinterestInfoForm",tool:"pindl",statusId:"pinterestInfoStatus",resultId:"pinterestInfoResult",buttonId:"pinterestInfoSubmit",inputId:"pinterestPostUrl",allowedHosts:["pinterest.com","pin.it"],label:"Pinterest"});

(function setupSpotifyMp3Downloader(){
 const form=$("spotifyInfoForm");if(!form)return;
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=$("spotifyInfoStatus"),box=$("spotifyInfoResult"),button=$("spotifyInfoSubmit"),url=$("spotifyTrackUrl").value.trim(),original=button.textContent;
  if(!mediaUrlValid(url,["open.spotify.com","spotify.com"])){status.textContent="Masukkan link lagu Spotify yang valid.";return;}
  button.disabled=true;button.textContent="Mengambil MP3...";
  status.textContent="Sedang mengambil metadata dan tautan MP3...";
  box.hidden=true;box.replaceChildren();
  try{
   const response=await fetch("/api/media-tools?"+new URLSearchParams({tool:"spotify",url}),{headers:{Accept:"application/json"},cache:"no-store"});
   const payload=await response.json().catch(()=>null);
   if(!response.ok)throw new Error(payload?.error||"Gagal mengambil lagu ("+response.status+").");
   const data=payload?.data??payload?.result??payload;
   const links=[],seen=new Set(),metadata=[];
   function walk(value,key=""){
    if(value&&typeof value==="object"){
     Object.entries(value).forEach(([k,v])=>walk(v,k));
    }else if(typeof value==="string"){
     if(/^https:\/\//i.test(value)&&/(download|audio|mp3|direct|file|media|url|link)/i.test(key)&&!seen.has(value)){seen.add(value);links.push({url:value,label:key||"MP3"});}
     else if(value.length<500&&!/^https?:\/\//i.test(value)&&/(title|name|artist|album|duration|thumbnail|cover)/i.test(key)){metadata.push([key,value]);}
    }
   }
   walk(data);
   const title=document.createElement("b");title.textContent="Hasil Spotify";box.appendChild(title);
   metadata.slice(0,12).forEach(([k,v])=>{const p=document.createElement("p");p.textContent=k.replace(/[_-]/g," ")+": "+v;box.appendChild(p);});
   const mp3Links=links.filter(x=>/mp3|audio|download|direct|file/i.test(x.label));
   if(mp3Links.length){
    mp3Links.forEach((item,i)=>{const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Unduh MP3"+(mp3Links.length>1?" "+(i+1):"");box.appendChild(a);});
    status.textContent="Berhasil! Tautan unduhan MP3 tersedia.";
   }else{
    const pre=document.createElement("pre");pre.textContent=JSON.stringify(data,null,2).slice(0,8000);box.appendChild(pre);
    status.textContent="API merespons, tetapi tautan MP3 tidak dikenali. Periksa hasil metadata di bawah.";
   }
   box.hidden=false;
  }catch(error){status.textContent=error.message||"Terjadi kesalahan.";}
  finally{button.disabled=false;button.textContent=original;}
 });
})();

// ==================================================
// RAKXZ MEDIA TOOLS — NEXA API
// ==================================================
function mediaUrlValid(value, allowedHosts) {
  try {
    const u=new URL(value);
    return ["http:","https:"].includes(u.protocol) && !u.username && !u.password &&
      (!allowedHosts.length || allowedHosts.some(host=>u.hostname===host || u.hostname.endsWith("."+host)));
  } catch { return false; }
}
function renderMediaResponse(box,payload,label) {
  box.replaceChildren();
  const data=payload?.data ?? payload?.result ?? payload;
  const urls=[];
  const seen=new Set();
  let nestedImageBase64=null;
  function scan(value,key="") {
    if(typeof value==="string") {
      if(/^https?:\/\//i.test(value) && !seen.has(value)) {
        const imageTool=/upscale|hd gambar/i.test(label);
        const imageLike=/(image|img|photo|picture|src|output|result|url|link)/i.test(key);
        if(imageLike || (imageTool && !/(original|source|input)/i.test(key))) {
          seen.add(value);urls.push({url:value,label:key||"Hasil gambar"});
        }
      } else if(/base64/i.test(key) && value.length>100) {
        nestedImageBase64=value;
      }
    } else if(Array.isArray(value)) value.forEach((v)=>scan(v,key));
    else if(value && typeof value==="object") Object.entries(value).forEach(([k,v])=>scan(v,k));
  }
  scan(data);
  const imageTool=/upscale|hd gambar/i.test(label);
  if(imageTool && nestedImageBase64) {
    const src="data:image/png;base64,"+nestedImageBase64;
    const img=document.createElement("img");img.src=src;img.alt="Hasil "+label;
    const link=document.createElement("a");link.href=src;link.download="rakxz-hasil-gambar.png";link.textContent="Simpan Gambar";
    box.replaceChildren(img,link);box.hidden=false;return;
  }
  const title=document.createElement("b"); title.textContent=label+" — hasil API"; box.appendChild(title);
  if(imageTool && urls.length) {
    const img=document.createElement("img");img.src=urls[0].url;img.alt="Hasil "+label;img.loading="lazy";
    img.onerror=()=>{img.remove();};
    const link=document.createElement("a");link.href=urls[0].url;link.target="_blank";link.rel="noopener noreferrer";link.download="rakxz-hasil-gambar";
    link.textContent="Buka / Simpan Hasil Gambar";
    box.append(img,link);
    box.hidden=false;return;
  }
  if(data && typeof data==="object") {
    const metadata=document.createElement("pre");
    metadata.textContent=JSON.stringify(data,null,2).slice(0,12000);
    box.appendChild(metadata);
  } else if(typeof data==="string" && !/^https?:\/\//i.test(data)) {
    const p=document.createElement("p");p.textContent=data;box.appendChild(p);
  }
  urls.forEach(item=>{
    const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Buka / Unduh "+item.label;box.appendChild(a);
  });
  if(!urls.length && (!data || typeof data!=="object")) {
    const p=document.createElement("p");p.textContent="API merespons, tetapi tautan hasil tidak ditemukan. Periksa detail respons di atas.";box.appendChild(p);
  }
  box.hidden=false;
}
async function submitMediaTool({formId,tool,statusId,resultId,buttonId,fields,validate,label}) {
  const form=$(formId); if(!form)return;
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const status=$(statusId),box=$(resultId),button=$(buttonId);
    const values=fields();
    const problem=validate(values);
    if(problem){status.textContent=problem;return;}
    const original=button.textContent;button.disabled=true;button.textContent="Memproses...";
    status.textContent="Sedang menghubungi layanan. Mohon tunggu...";
    box.hidden=true;box.replaceChildren();
    try{
      const query=new URLSearchParams({tool,...values});
      const response=await fetch("/api/media-tools?"+query.toString(),{headers:{Accept:"application/json"},cache:"no-store"});
      const type=response.headers.get("content-type")||"";
      if(!response.ok) {
        const err=type.includes("json")?await response.json():null;
        throw new Error(err?.error||"Permintaan gagal ("+response.status+").");
      }
      if(type.startsWith("image/")){
        const blob=await response.blob(),url=URL.createObjectURL(blob);
        const img=document.createElement("img");img.src=url;img.alt="Hasil "+label;
        const link=document.createElement("a");link.href=url;link.download="rakxz-"+tool+"."+((type.split("/")[1]||"png").split(";")[0]);link.textContent="Simpan Gambar";
        box.replaceChildren(img,link);box.hidden=false;
      } else {
        const payload=await response.json();
        if(payload?.imageBase64){
          const img=document.createElement("img");img.src="data:"+(payload.contentType||"image/png")+";base64,"+payload.imageBase64;img.alt="Hasil "+label;
          const link=document.createElement("a");link.href=img.src;link.download="rakxz-"+tool+".png";link.textContent="Simpan Gambar";box.replaceChildren(img,link);box.hidden=false;
        } else renderMediaResponse(box,payload,label);
      }
      status.textContent="Permintaan selesai. Periksa hasil di bawah.";
    }catch(error){status.textContent=error.message||"Terjadi kesalahan saat memproses."; }
    finally{button.disabled=false;button.textContent=original;}
  });
}
function openMediaView(buttonId,viewId){$(buttonId)?.addEventListener("click",()=>show(viewId));}
openMediaView("openYtDownloader","ytDownloaderView");
openMediaView("openInstagramDownloader","instagramDownloaderView");
openMediaView("openImageUpscale","imageUpscaleView");
openMediaView("openHdImage","hdImageView");
document.querySelectorAll(".backMediaTools").forEach(button=>button.addEventListener("click",()=>show("toolsView")));
submitMediaTool({
 formId:"ytDownloaderForm",tool:"ytmp4",statusId:"ytStatus",resultId:"ytResult",buttonId:"ytSubmit",label:"YouTube",
 fields:()=>({url:$("ytVideoUrl").value.trim(),type:$("ytMediaType").value,quality:$("ytQuality").value}),
 validate:v=>!mediaUrlValid(v.url,["youtube.com","youtu.be"] )?"Masukkan link YouTube yang valid.":null
});
submitMediaTool({
 formId:"instagramDownloaderForm",tool:"ig",statusId:"instagramStatus",resultId:"instagramResult",buttonId:"instagramSubmit",label:"Instagram",
 fields:()=>({url:$("instagramUrl").value.trim()}),
 validate:v=>!mediaUrlValid(v.url,["instagram.com"])?"Masukkan link Instagram yang valid.":null
});
function previewGalleryImage(inputId,previewId){
 const input=$(inputId),preview=$(previewId); if(!input||!preview)return;
 input.addEventListener("change",()=>{
  const file=input.files?.[0];preview.replaceChildren();preview.hidden=true;
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>3*1024*1024){
   input.value="";alert("Pilih gambar JPG, PNG, atau WEBP dengan ukuran maksimal 3 MB.");return;
  }
  const img=document.createElement("img");img.src=URL.createObjectURL(file);img.alt="Preview gambar";
  const info=document.createElement("p");info.textContent=file.name+" · "+(file.size/1024).toFixed(0)+" KB";
  preview.append(img,info);preview.hidden=false;
 });
}
function submitGalleryImageTool({formId,tool,fileId,extraFields,statusId,resultId,buttonId,label}){
 const form=$(formId);if(!form)return;
 form.addEventListener("submit",async event=>{
  event.preventDefault();const file=$(fileId).files?.[0],status=$(statusId),box=$(resultId),button=$(buttonId);
  if(!file){status.textContent="Pilih gambar dari galeri terlebih dahulu.";return;}
  if(file.size>3*1024*1024){status.textContent="Ukuran gambar maksimal 3 MB.";return;}
  const original=button.textContent;button.disabled=true;button.textContent="Memproses...";
  status.textContent="Mengunggah gambar sementara dan memproses. Mohon tunggu...";
  box.hidden=true;box.replaceChildren();
  try{
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Gagal membaca gambar."));reader.readAsDataURL(file);});
   const response=await fetch("/api/media-tools",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({tool,fileName:file.name,contentType:file.type,imageBase64:String(dataUrl).split(",")[1],...extraFields()})});
   const payload=await response.json().catch(()=>null);
   if(!response.ok)throw new Error(payload?.error||"Gagal memproses gambar.");
   if(payload?.imageBase64){
    const src="data:"+(payload.contentType||"image/png")+";base64,"+payload.imageBase64;
    const img=document.createElement("img");img.src=src;img.alt="Hasil "+label;
    const link=document.createElement("a");link.href=src;link.download="rakxz-"+tool+".png";link.textContent="Simpan Gambar";
    box.replaceChildren(img,link);box.hidden=false;
   }else renderMediaResponse(box,payload,label);
   status.textContent="Selesai! File sementara sudah dijadwalkan untuk dihapus otomatis.";
  }catch(error){status.textContent=error.message||"Terjadi kesalahan saat memproses gambar.";}
  finally{button.disabled=false;button.textContent=original;}
 });
}
previewGalleryImage("removeBackgroundFile","removeBackgroundPreview");
previewGalleryImage("ttqcImageFile","ttqcImagePreview");
previewGalleryImage("qcwaPhotoFile","qcwaPhotoPreview");
previewGalleryImage("fakeCallPhotoFile","fakeCallPhotoPreview");
submitGalleryImageTool({formId:"removeBackgroundForm",tool:"removebg",fileId:"removeBackgroundFile",extraFields:() => ({}),statusId:"removeBackgroundStatus",resultId:"removeBackgroundResult",buttonId:"removeBackgroundSubmit",label:"Remove Background"});
previewGalleryImage("upscaleImageFile","upscaleImagePreview");
previewGalleryImage("hdImageFile","hdImagePreview");
submitGalleryImageTool({formId:"imageUpscaleForm",tool:"upscale1",fileId:"upscaleImageFile",extraFields:() => ({resolusi:$("upscaleResolution").value}),statusId:"upscaleStatus",resultId:"upscaleResult",buttonId:"upscaleSubmit",label:"Image Upscale"});
submitGalleryImageTool({formId:"hdImageForm",tool:"hd",fileId:"hdImageFile",extraFields:() => ({}),statusId:"hdStatus",resultId:"hdResult",buttonId:"hdSubmit",label:"HD Gambar"});

if($("backGameHome")) $("backGameHome").addEventListener("click",()=>show("homeView"));
if($("backGameCatalog")) $("backGameCatalog").addEventListener("click",()=>show("gameCatalogView"));

if ($("openSyam")) {
  $("openSyam").onclick = () => { hideStoreClosedMessage(); show("apkBugView"); };
}
if ($("backApkBugHome")) $("backApkBugHome").onclick = () => show("homeView");
if ($("chooseSyam")) $("chooseSyam").onclick = () => show("syamView");
if ($("chooseVorcelight")) $("chooseVorcelight").onclick = () => show("vorcelightView");
if ($("backVorcelight")) $("backVorcelight").onclick = () => show("apkBugView");

if ($("openNokos")) {
  $("openNokos").onclick = async () => {
    hideStoreClosedMessage();
    const stock = await loadNokosStock();

    if (stock === null || stock <= 0) {
      show("nokosWhatsappView");
      const notice = $("nokosWhatsappStockNotice");
      const button = $("nokosWhatsAppButton");
      if (notice) {
        notice.textContent = stock === null
          ? "Stok NOKOS belum dapat diperiksa. Silakan coba beberapa saat lagi."
          : "Stok NOKOS habis, tunggu admin mengisi stok kembali.";
        notice.classList.remove("hidden");
        notice.classList.add("show");
      }
      if (button) {
        button.hidden = true;
        button.setAttribute("aria-disabled", "true");
      }
      return;
    }

    selectProduct("NOKOS", NOKOS_LICENSE);
  };
}

if ($("backHome")) {
  $("backHome").onclick = () => show("apkBugView");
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
    show("homeView");
  };
}

// ==================================================
// PILIH PRODUK SYAM DAN NOKOS
// ==================================================

if ($("backSyamWhatsapp")) {
  $("backSyamWhatsapp").addEventListener("click", () => show(selected?.product === "VORCELIGHT" ? "vorcelightView" : "syamView"));
}

if ($("backNokosWhatsapp")) {
  $("backNokosWhatsapp").addEventListener("click", () => show("homeView"));
}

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
  const isVorcelight = product === "VORCELIGHT";
  const isNokos = product === "NOKOS";

  if (isSyam || isVorcelight) {
    const productName = isVorcelight ? "VORCELIGHT" : "SYAM";
    const message = "Halo Admin RAKXZ STORE, saya ingin membeli produk " + productName + ": " + license + ". Mohon informasi pembeliannya.";
    const chatButton = $("syamWhatsAppButton");
    if (chatButton) chatButton.href = "https://wa.me/6283839008764?text=" + encodeURIComponent(message);
    if ($("syamWhatsappEyebrow")) $("syamWhatsappEyebrow").textContent = "PEMBAYARAN " + productName;
    if ($("syamWhatsappIntro")) $("syamWhatsappIntro").textContent = "Pilih paket " + productName + ", konfirmasi detailnya bersama admin, lalu selesaikan pembayaran dengan panduan langsung.";
    if ($("syamWhatsappInfoTitle")) $("syamWhatsappInfoTitle").textContent = "Pembayaran " + productName;
    if ($("syamWhatsappInfoText")) $("syamWhatsappInfoText").textContent = "Konfirmasi paket " + productName + " dan harga langsung dengan admin. Setelah mendapat instruksi, lakukan pembayaran dan kirim bukti transfer untuk diproses.";
    requestData = null;
    show("syamWhatsappView");
    return;
  }

  if (isNokos) {
    const message = "Halo Admin RAKXZ STORE, saya ingin membeli " + license + " (NOKOS). Mohon konfirmasi ketersediaan nomor, harga, dan instruksi pembayaran.";
    const chatButton = $("nokosWhatsAppButton");
    if (chatButton) {
      chatButton.href = "https://wa.me/6283839008764?text=" + encodeURIComponent(message);
      chatButton.hidden = false;
      chatButton.removeAttribute("aria-disabled");
    }
    const stockNotice = $("nokosWhatsappStockNotice");
    if (stockNotice) {
      stockNotice.classList.add("hidden");
      stockNotice.classList.remove("show");
    }
    requestData = null;
    show("nokosWhatsappView");
    return;
  }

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

async function purchaseVorcelightWithWallet(button, license) {
  const message = $("vorcelightPurchaseMessage");
  const originalText = button.textContent;

  document.querySelectorAll('#vorcelightCatalog .plan[data-product="VORCELIGHT"]').forEach(item => {
    item.disabled = true;
  });
  button.textContent = "MEMPROSES...";

  if (message) message.textContent = "Memeriksa akun, status toko, dan saldo wallet...";

  try {
    const isOpen = await checkStoreOpen();
    if (isOpen === null) throw new Error("Gagal memeriksa status toko.");
    if (!isOpen) throw new Error("Web sedang tutup. Silakan coba lagi nanti.");

    const accessToken = await getBuyerAccessToken();
    const response = await fetch("/api/create-vorcelight-wallet-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + accessToken
      },
      body: JSON.stringify({
        orderId: generateOrderId(),
        license
      }),
      cache: "no-store"
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      const error = new Error(data.error || "Pembelian VORCELIGHT gagal.");
      error.insufficientBalance = String(data.error || "").toLowerCase().includes("saldo");
      throw error;
    }

    if (data.paymentMethod !== "wallet" || typeof data.balance !== "number" || !data.orderId) {
      throw new Error("Respons pembayaran tidak valid. Periksa riwayat pesanan dan saldo sebelum mencoba lagi.");
    }

    orderId = data.orderId;
    localStorage.setItem(LAST_ORDER_KEY, orderId);
    localStorage.setItem(LAST_PAGE_KEY, "successPanel");

    const details = [
      ["ID Order", data.orderId],
      ["Produk", "VORCELIGHT"],
      ["Lisensi", data.license],
      ["Total Pembayaran", money(data.total)],
      ["Status Pembayaran", "LUNAS — SALDO WALLET"],
      ["Sisa Saldo", money(data.balance)]
    ];

    const paymentInfo = document.createElement("div");
    paymentInfo.className = "success-payment-info";
    details.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "success-payment-row";
      const labelNode = document.createElement("span");
      labelNode.textContent = label + ":";
      const valueNode = document.createElement("strong");
      valueNode.textContent = String(value ?? "-");
      row.append(labelNode, valueNode);
      paymentInfo.appendChild(row);
    });

    $("paymentDetails")?.replaceChildren(paymentInfo);
    if ($("orderPageHeading")) $("orderPageHeading").textContent = "Pembelian VORCELIGHT Berhasil";
    if ($("finalOrderId")) $("finalOrderId").hidden = true;
    if ($("copyOrder")) $("copyOrder").hidden = true;
    if (message) message.textContent = "";
    show("successPanel");

    if (window.rakxzRefreshBuyerDashboard) window.rakxzRefreshBuyerDashboard();
  } catch (error) {
    console.error("VORCELIGHT wallet purchase:", error);
    if (message) {
      message.replaceChildren();
      const errorText = document.createElement("span");
      errorText.textContent = error.message || "Pembelian gagal diproses.";
      message.appendChild(errorText);

      if (error.insufficientBalance) {
        const depositLink = document.createElement("a");
        depositLink.href = "/deposit.html";
        depositLink.className = "primary menu-link";
        depositLink.textContent = "Deposit saldo";
        depositLink.style.display = "inline-block";
        depositLink.style.marginTop = "9px";
        message.append(document.createElement("br"), depositLink);
      }
    }
  } finally {
    document.querySelectorAll('#vorcelightCatalog .plan[data-product="VORCELIGHT"]').forEach(item => {
      item.disabled = false;
    });
    button.textContent = originalText;
  }
}

document.querySelectorAll(
  ".plan[data-license]:not(#nokosProduct)"
).forEach(button => {
  button.addEventListener("click", () => {
    const license = button.dataset.license;
    if (!license) return;

    if (button.dataset.product === "VORCELIGHT") {
      purchaseVorcelightWithWallet(button, license);
      return;
    }

    selectProduct(button.dataset.product || "SYAM", license);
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
        ? "Stok NOKOS: Tersedia"
        : "Stok NOKOS: Habis";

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

    const stock = typeof data.available === "boolean"
      ? (data.available ? 1 : 0)
      : Number(data.stock ?? 0);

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

  // Tentukan rute sebelum memulihkan halaman terakhir agar /tools
  // tidak pernah menampilkan katalog /store selama inisialisasi.
  const toolsLandingRoute =
    location.pathname === "/tools" ||
    location.pathname === "/tools/" ||
    location.hash === "#tools" ||
    new URLSearchParams(location.search).get("open") === "tools";

  const sessionExpired = resetSessionIfExpired();

  if (toolsLandingRoute) {
    localStorage.removeItem(LAST_PAGE_KEY);
    show("toolsView");
  } else {
    const storeLandingRoute = location.pathname === "/store" || location.pathname === "/store/";
    if (sessionExpired || storeLandingRoute) {
      localStorage.removeItem(LAST_PAGE_KEY);
      show("homeView");
    } else {
      restoreLastPage();
    }
  }

  try {
    renderGameCatalog();
  } catch (error) {
    console.error("Gagal memuat katalog game:", error);
  }

  loadNokosStock();

  stopStockTimer();

  stockTimer = setInterval(loadNokosStock, 15000);
});
      
