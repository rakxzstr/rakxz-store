// Suntik Sosmed & Top Up Game (otomatis). Memakai $, money, show, getBuyerAccessToken dari app.js.
(() => {
  const STATUS = { ordering: "Memproses", pending: "Menunggu", processing: "Diproses", in_progress: "Diproses",
    success: "Berhasil", completed: "Selesai", partial: "Sebagian", canceled: "Dibatalkan", failed: "Gagal",
    refunded: "Direfund", review: "Dicek admin" };

  async function api(path, body) {
    const token = await getBuyerAccessToken();
    const response = await fetch("/api/" + path, {
      method: body ? "POST" : "GET", cache: "no-store",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Permintaan gagal.");
    return data;
  }

  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const options = (select, placeholder, list) => {
    select.replaceChildren(new Option(placeholder, ""), ...list.map(([value, label]) => new Option(label, value)));
    select.disabled = !list.length;
  };

  async function loadOrders(path, box) {
    box.replaceChildren(el("p", "Memuat pesanan...", "muted"));
    try {
      const { orders } = await api(path + "?action=orders");
      box.replaceChildren(...(orders.length ? orders.map(o => {
        const card = el("div", undefined, "ditz-order");
        card.append(el("b", o.name), el("small", o.target + (o.quantity > 1 ? " · " + o.quantity : "")),
          el("small", money(o.price) + " · " + (STATUS[o.status] || o.status) +
            (o.refunded ? " · saldo kembali " + money(o.refunded) : "")));
        if (o.result) card.append(el("small", o.result));
        return card;
      }) : [el("p", "Belum ada pesanan.", "muted")]));
    } catch (error) {
      box.replaceChildren(el("p", error.message, "muted"));
    }
  }

  const updated = () => window.dispatchEvent(new CustomEvent("rakxz:balance-updated", { detail: {} }));

  // ===== SUNTIK SOSMED =====
  let platforms = [], services = [], markup = 1000, smmId = null, smmRequest = 0;
  const chosen = () => services.find(s => String(s.id) === $("smmService").value);

  function smmPrice() {
    const s = chosen(), q = Number($("smmQuantity").value);
    const valid = s && Number.isSafeInteger(q) && q >= s.min && q <= s.max;
    const price = valid ? Math.ceil(s.per1000 * q / 1000) + markup : 0;
    $("smmTotal").textContent = money(price);
    $("smmLimits").textContent = s ? `MIN: ${s.min} • MAX: ${s.max}${s.refill ? " • Bergaransi refill" : ""}` : "";
    $("smmBuy").disabled = !valid;
    smmId = null;
    return price;
  }

  async function openSmm() {
    hideStoreClosedMessage();
    show("smmView");
    $("smmForm").reset();
    options($("smmType"), "Pilih jenis", []);
    options($("smmService"), "Pilih layanan", []);
    smmPrice();
    loadOrders("smm", $("smmOrders"));
    try {
      platforms = (await api("smm?action=platforms")).platforms;
      options($("smmPlatform"), "Pilih platform", platforms.map(p => [p.key, p.label]));
      $("smmMessage").textContent = "";
    } catch (error) { $("smmMessage").textContent = error.message; }
  }

  function pickPlatform() {
    const platform = platforms.find(p => p.key === $("smmPlatform").value);
    options($("smmType"), "Pilih jenis", (platform?.types || []).map(t => [t, t]));
    options($("smmService"), "Pilih layanan", []);
    smmRequest++;
    smmPrice();
  }

  async function pickType() {
    const request = ++smmRequest;
    const platform = $("smmPlatform").value, type = $("smmType").value;
    options($("smmService"), "Memuat...", []);
    smmPrice();
    if (!type) return;
    try {
      const data = await api("smm?" + new URLSearchParams({ action: "services", platform, type }));
      if (request !== smmRequest) return;
      services = data.services; markup = data.markup;
      options($("smmService"), "Pilih layanan",
        services.map(s => [s.id, `${s.name} — ${money(Math.ceil(s.per1000))}/1000`]));
      $("smmMessage").textContent = services.length ? "" : "Belum ada layanan untuk jenis ini.";
    } catch (error) { $("smmMessage").textContent = error.message; }
  }

  async function buySmm(event) {
    event.preventDefault();
    const id = smmId;
    const price = smmPrice();
    if (!price) return;
    smmId = id || crypto.randomUUID();
    if (!confirm(`Bayar ${money(price)} dari saldo wallet? Pastikan link/username benar dan akun tidak privat.`)) return;
    $("smmBuy").disabled = true;
    $("smmMessage").textContent = "Memproses pesanan...";
    try {
      await api("smm", { id: smmId, platform: $("smmPlatform").value, type: $("smmType").value,
        serviceId: $("smmService").value, target: $("smmTarget").value.trim(),
        quantity: Number($("smmQuantity").value), price });
      $("smmMessage").textContent = "Pesanan berhasil dibuat.";
      $("smmTarget").value = ""; $("smmQuantity").value = "";
    } catch (error) { $("smmMessage").textContent = error.message; }
    smmPrice();
    updated();
    loadOrders("smm", $("smmOrders"));
  }

  // ===== TOP UP GAME =====
  let games = [], game = null, pack = null, order = null, gameRequest = 0;

  function logo(name) {
    const logos = window.RAKXZ_GAME_LOGOS || {};
    const lower = name.toLowerCase();
    const key = Object.keys(logos).find(k => lower.includes(k));
    if (key) return logos[key];
    // Game tanpa logo: huruf awal.
    const letters = name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="#17130A"/><text x="40" y="50" font-family="sans-serif" font-size="28" font-weight="700" fill="#fff" text-anchor="middle">${letters.replace(/[<>&]/g, "")}</text></svg>`);
  }

  async function openGames() {
    hideStoreClosedMessage();
    show("gameCatalogView");
    const grid = $("gameCatalogGrid");
    grid.replaceChildren(el("p", "Memuat katalog game...", "muted"));
    loadOrders("topup", $("gameOrders"));
    try {
      games = (await api("topup?action=games")).games;
      grid.replaceChildren(...games.map(g => {
        const card = el("button", undefined, "game-card");
        card.type = "button";
        const image = el("img"); image.alt = ""; image.loading = "lazy"; image.src = logo(g.game);
        card.append(image, el("span", g.game));
        card.addEventListener("click", () => openGame(g));
        return card;
      }));
      if (!games.length) grid.replaceChildren(el("p", "Belum ada game yang tersedia.", "muted"));
    } catch (error) { grid.replaceChildren(el("p", error.message, "muted")); }
  }

  async function openGame(selectedGame) {
    const request = ++gameRequest;
    game = selectedGame; pack = null;
    show("gameTopupView");
    $("selectedGameName").textContent = game.game;
    $("selectedGameLogo").src = logo(game.game);
    $("gameAccountId").value = ""; $("gameZoneId").value = "";
    $("gameZoneField").hidden = !game.need_zone;
    $("gameProductTabs").replaceChildren();
    $("gameSelectedPack").textContent = "Pilih nominal top up.";
    $("gamePurchaseMessage").textContent = "";
    const grid = $("gamePriceGrid");
    grid.replaceChildren(el("p", "Memuat nominal...", "muted"));
    try {
      const { products } = await api("topup?" + new URLSearchParams({ action: "products", game: game.game }));
      if (request !== gameRequest) return;
      grid.replaceChildren(...products.map(p => {
        const button = el("button", undefined, "game-price-item");
        button.type = "button";
        button.append(el("span", p.name), el("strong", money(p.price)));
        button.addEventListener("click", () => checkout(p));
        return button;
      }));
      if (!products.length) grid.replaceChildren(el("p", "Belum ada nominal tersedia.", "muted"));
    } catch (error) { grid.replaceChildren(el("p", error.message, "muted")); }
  }

  async function checkout(product) {
    const target = $("gameAccountId").value.trim(), zone = $("gameZoneId").value.trim();
    const message = $("gamePurchaseMessage");
    if (target.length < 3) { message.textContent = "Masukkan ID akun game terlebih dahulu."; $("gameAccountId").focus(); return; }
    if (product.needZone && !zone) { message.textContent = "Zone ID wajib diisi."; $("gameZoneId").focus(); return; }
    const request = ++gameRequest;
    pack = product;
    $("gameSelectedPack").textContent = product.name + " · " + money(product.price);
    order = { id: crypto.randomUUID(), game: game.game, code: product.code, target, zone, price: product.price };
    let account = null;
    if (product.checkName) {
      message.textContent = "Mengecek nama akun...";
      try { account = (await api("topup", { ...order, action: "check" })).name; }
      catch (error) { if (request === gameRequest) message.textContent = error.message; return; }
      if (request !== gameRequest) return;
    }
    message.textContent = "";
    window.rakxzReceipt($("gameCheckoutReceipt"), {
      mark: false, title: "Konfirmasi Pembayaran", subtitle: "Periksa kembali sebelum membayar.",
      kind: "Rincian pesanan", totalLabel: "Total pembayaran", total: money(product.price),
      status: "Menunggu Pembayaran", tone: "wait",
      rows: [["Game", game.game], ["Nominal", product.name], ["ID Akun", target],
        ["Zone ID", product.needZone ? zone : ""], ["Nama Akun", account || ""], ["Pembayaran", "Saldo wallet"]],
      note: "Saldo akan dipotong setelah tombol Bayar ditekan."
    });
    $("gameCheckoutMessage").textContent = "";
    $("gameCheckoutPayButton").disabled = false;
    show("gameTopupPaymentView");
  }

  async function pay() {
    if (!order) return;
    const button = $("gameCheckoutPayButton"), message = $("gameCheckoutMessage");
    button.disabled = true;
    message.textContent = "Memproses pesanan...";
    try {
      await api("topup", order);
      order = null;
      updated();
      await openGames();
      alert("Pesanan berhasil dibuat. Cek statusnya di daftar pesanan.");
    } catch (error) {
      message.textContent = error.message;
      button.disabled = false;
      updated();
    }
  }

  $("openSmm")?.addEventListener("click", openSmm);
  $("openGameTopup")?.addEventListener("click", openGames);
  $("smmPlatform")?.addEventListener("change", pickPlatform);
  $("smmType")?.addEventListener("change", pickType);
  $("smmService")?.addEventListener("change", smmPrice);
  $("smmQuantity")?.addEventListener("input", smmPrice);
  $("smmTarget")?.addEventListener("input", () => { smmId = null; });
  $("smmForm")?.addEventListener("submit", buySmm);
  $("backSmm")?.addEventListener("click", () => show("homeView"));
  $("backGameHome")?.addEventListener("click", () => show("homeView"));
  $("backGameCatalog")?.addEventListener("click", () => show("gameCatalogView"));
  $("backGameCheckout")?.addEventListener("click", () => show("gameTopupView"));
  $("gameCheckoutPayButton")?.addEventListener("click", pay);
})();
