
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Aplikasi Android versi lama (tanpa saluran RakxzApp) diminta memperbarui.
(async () => {
  if (!window.RakxzDownload || window.RakxzApp || document.getElementById("rakxzUpdateWall")) return;
  try {
    const info = await (await fetch("/api/app-version", { cache: "no-store" })).json();
    if (!(info.build > 0) || !String(info.url || "").startsWith("https://github.com/rakxzstr/")) return;
    const wall = document.createElement("div");
    wall.id = "rakxzUpdateWall";
    wall.style.cssText = "position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:24px;background:#12357a;color:#fff;font:15px/1.6 system-ui,sans-serif;text-align:center";
    const box = document.createElement("div");
    box.style.cssText = "max-width:340px";
    const add = (tag, text, css) => {
      const node = document.createElement(tag);
      node.textContent = text;
      node.style.cssText = css;
      box.appendChild(node);
      return node;
    };
    add("h2", "Wajib update aplikasi", "margin:0 0 10px;font-size:22px;color:#fff");
    add("p", "Versi " + info.version + " sudah tersedia. Unduh, lalu pasang menimpa aplikasi ini.", "margin:0 0 18px;color:#fff");
    const button = add("button", "Download pembaruan", "width:100%;min-height:50px;border:0;border-radius:12px;background:#1e88e5;color:#fff;font:700 16px system-ui,sans-serif");
    button.type = "button";
    button.onclick = () => window.RakxzDownload.postMessage(JSON.stringify({ url: info.url }));
    wall.appendChild(box);
    document.documentElement.appendChild(wall);
  } catch {}
})();

(async () => {
  if (document.getElementById("rakxzBuyerShell")) return;

  if (!window.RAKXZ_SUPABASE_URL || !window.RAKXZ_SUPABASE_KEY) {
    await new Promise((resolve, reject) => {
      const configScript = document.createElement("script");
      configScript.src = "/supabase-config.js?v=20261213";
      configScript.onload = resolve;
      configScript.onerror = () => reject(new Error("Konfigurasi Supabase gagal dimuat."));
      document.head.appendChild(configScript);
    });
  }

  const supabase =
    window.rakxzSupabaseClient ||
    window.supabaseClient ||
    createClient(
      window.RAKXZ_SUPABASE_URL,
      window.RAKXZ_SUPABASE_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

  window.rakxzSupabaseClient = supabase;

  const icons = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    cart: '<path d="M6 7h12l1 14H5L6 7Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.2-3.2a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    islamic: '<path d="M19.4 15.2A8.6 8.6 0 0 1 8.8 4.6 9.2 9.2 0 1 0 19.4 15.2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    order: '<path d="M6 2h12l3 5v14H3V7l3-5Z"/><path d="M3 7h18M8 11h8M8 15h8"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
    whatsapp: '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5Z"/>',
    telegram: '<path d="m22 3-7 18-4-8-8-4 19-6Z"/><path d="m11 13 5-5"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
    back: '<path d="m15 18-6-6 6-6"/><path d="M9 12h12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'
  };

  function icon(name) {
    return `
      <svg viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true">
        ${icons[name] || ""}
      </svg>
    `;
  }

  const style = document.createElement("style");
  style.id = "rakxzBuyerShellStyle";

  style.textContent = `
    body {
      padding-top: 78px !important;
    }

    #rakxzBuyerShell {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 66px;
      z-index: 100000;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 14px;
      background: #FFFDF5;
      border-bottom: 2px solid #000;
      box-shadow: 0 3px 0 rgba(0,0,0,.08);
      box-sizing: border-box;
    }

    #rakxzBuyerShell .rks-left,
    #rakxzBuyerShell .rks-right {
      display: flex;
      align-items: center;
      gap: 9px;
    }

    #rakxzBuyerShell .rks-brand {
      font-size: 16px;
      font-weight: 900;
      letter-spacing: 1px;
      color: #17130a;
      text-decoration: none;
      white-space: nowrap;
    }

    #rakxzBuyerShell .rks-brand span {
      color: #E63B2E;
    }

    #rakxzBuyerShell button,
    #rakxzBuyerShell a,
    #rakxzBuyerDrawer a,
    #rakxzBuyerDrawer button {
      -webkit-tap-highlight-color: transparent;
    }

    #rakxzBuyerShell .rks-menu-btn,
    #rakxzBuyerShell .rks-profile {
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      padding: 0;
      background: #FFD93D;
      border: 2px solid #000;
      border-radius: 11px;
      color: #17130a;
      text-decoration: none;
      cursor: pointer;
      flex-shrink: 0;
    }

    #rakxzBuyerShell .rks-menu-btn:active,
    #rakxzBuyerShell .rks-profile:active {
      transform: scale(.96);
    }

    #rakxzBuyerShell svg,
    #rakxzBuyerDrawer svg,
    .rks-floating-back svg {
      width: 21px;
      height: 21px;
      flex-shrink: 0;
    }

    #rakxzBuyerShell .rks-balance {
      max-width: 155px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 10px 11px;
      background: #FFD93D;
      border: 2px solid #000;
      border-radius: 11px;
      font-size: 12px;
      font-weight: 900;
      color: #17130a;
      text-decoration: none;
    }

    #rakxzBuyerDrawer {
      position: fixed;
      z-index: 99999;
      top: 66px;
      left: 0;
      width: min(290px, 70vw);
      height: calc(100dvh - 66px);
      max-height: calc(100vh - 66px);
      overflow-y: auto;
      padding: 12px;
      background: linear-gradient(
        145deg,
        #FFF0A6 0%,
        #FFD93D 55%,
        #FF9D32 100%
      );
      border: 2px solid #000;
      border-left: 0;
      border-radius: 0 0 16px 0;
      box-shadow: 5px 7px 0 rgba(0,0,0,.14);
      display: grid;
      align-content: start;
      gap: 9px;
      box-sizing: border-box;
      transform: translateX(-110%);
      visibility: hidden;
      opacity: 0;
      transition:
        transform .22s ease,
        opacity .22s ease,
        visibility .22s ease;
    }

    #rakxzBuyerDrawer.open {
      transform: translateX(0);
      visibility: visible;
      opacity: 1;
    }

    #rakxzBuyerDrawer a,
    #rakxzBuyerDrawer .rks-logout {
      min-height: 46px;
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 11px;
      border: 1.5px solid #000;
      border-radius: 10px;
      background: #FFFDF5;
      color: #17130a;
      text-decoration: none;
      font-size: 13px;
      font-weight: 850;
      box-sizing: border-box;
      transition: transform .15s ease, background .15s ease;
    }

    #rakxzBuyerDrawer a:hover {
      background: #FFF7D6;
      transform: translateX(3px);
    }

    #rakxzBuyerDrawer a:active,
    #rakxzBuyerDrawer .rks-logout:active {
      transform: scale(.98);
    }

    #rakxzBuyerDrawer .rks-menu-divider {
      height: 1px;
      margin: 5px 2px;
      background: rgba(0,0,0,.25);
    }

    #rakxzBuyerDrawer .rks-logout {
      width: 100%;
      justify-content: flex-start;
      background: #E63B2E;
      color: #fff;
      cursor: pointer;
      font-family: inherit;
    }

    #rakxzBuyerDrawer .rks-logout:hover {
      background: #c92e24;
    }

    #rakxzBuyerDrawer .rks-logout:disabled {
      opacity: .65;
      cursor: wait;
    }

    #rakxzBuyerOverlay {
      position: fixed;
      inset: 66px 0 0;
      z-index: 99998;
      background: rgba(0,0,0,.28);
      opacity: 0;
      visibility: hidden;
      transition: opacity .22s ease, visibility .22s ease;
    }

    #rakxzBuyerOverlay.open {
      opacity: 1;
      visibility: visible;
    }

    .rks-floating-back {
      position: fixed;
      left: 17px;
      bottom: max(20px, env(safe-area-inset-bottom));
      z-index: 100001;
      width: 50px;
      height: 50px;
      display: grid;
      place-items: center;
      padding: 0;
      border: 2px solid #17130A;
      border-radius: 16px;
      background: #E63B2E;
      color: #FFFDF5;
      box-shadow: 0 5px 0 #D6B52F, 0 10px 24px rgba(23,19,10,.18);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: transform .18s ease, box-shadow .18s ease;
    }
    .rks-floating-back:active {
      transform: translateY(3px);
      box-shadow: 0 2px 0 #D6B52F, 0 5px 12px rgba(23,19,10,.14);
    }
    .rks-floating-back svg { width: 23px; height: 23px; }

    @media(max-width:380px) {
      #rakxzBuyerShell .rks-brand {
        display: none;
      }

      #rakxzBuyerShell .rks-balance {
        max-width: 116px;
      }
    }

    @media(prefers-reduced-motion:reduce) {
      #rakxzBuyerDrawer,
      #rakxzBuyerDrawer a,
      #rakxzBuyerDrawer button,
      #rakxzBuyerOverlay {
        transition: none;
      }
    }
  `;

  document.head.appendChild(style);

  const responsiveStyle = document.createElement("style");
  responsiveStyle.id = "rakxzBuyerShellResponsiveStyle";
  responsiveStyle.textContent = `
    #rakxzGlobalBack.rks-floating-back {
      position:fixed!important; top:auto!important;
      bottom:max(18px,env(safe-area-inset-bottom))!important;
      left:14px!important; right:auto!important;
      width:48px!important; height:48px!important; z-index:100001!important;
    }
    @media (max-width:480px) {
      #rakxzBuyerShell {
        position:fixed!important; top:0!important; left:0!important; right:0!important;
        display:block!important; box-sizing:border-box!important;
        height:66px!important; padding:8px!important;
      }
      #rakxzBuyerShell .rks-left,
      #rakxzBuyerShell .rks-right { display:contents!important; }
      #rakxzBuyerShell .rks-menu-btn {
        position:absolute!important; left:8px!important; top:11px!important;
        width:40px!important; height:40px!important; margin:0!important;
      }
      /* Logo diperbesar dan digeser sekitar 1,5 cm ke kanan */
      #rakxzBuyerShell .rks-brand {
        position:absolute!important; left:96px!important; top:50%!important;
        transform:translateY(-50%)!important; display:block!important;
        width:max-content!important; max-width:calc(100vw - 258px)!important;
        overflow:visible!important; white-space:nowrap!important;
        font-size:clamp(20px,5.6vw,23px)!important;
        line-height:1!important; letter-spacing:0!important;
        font-weight:950!important; margin:0!important;
      }
      /* Saldo mengikuti panjang teks dan melebar ke kiri dari sisi profil */
      #rakxzBuyerShell .rks-balance {
        position:absolute!important; right:54px!important; left:auto!important;
        top:50%!important; transform:translateY(-50%)!important;
        box-sizing:border-box!important; display:flex!important;
        align-items:center!important; justify-content:center!important;
        width:max-content!important; min-width:max-content!important;
        max-width:calc(100vw - 238px)!important; height:30px!important;
        padding:4px 8px!important; margin:0!important;
        overflow:hidden!important; text-overflow:clip!important;
        white-space:nowrap!important; text-align:center!important;
        font-size:clamp(8px,2.45vw,10px)!important;
        font-weight:950!important; line-height:1!important; letter-spacing:-.15px!important;
        border-width:2px!important; border-radius:10px!important;
      }
      #rakxzBuyerShell .rks-profile {
        position:absolute!important; right:8px!important; top:11px!important;
        width:40px!important; height:40px!important; margin:0!important;
      }
      #rakxzBuyerShell .rks-menu-btn svg,
      #rakxzBuyerShell .rks-profile svg { width:22px!important; height:22px!important; }
      body { padding-top:74px!important; }
      #rakxzBuyerDrawer {
        top:66px!important; height:calc(100dvh - 66px)!important;
        max-height:calc(100vh - 66px)!important;
      }
      #rakxzBuyerOverlay { inset:66px 0 0!important; }
    }
    @media (max-width:380px) {
      #rakxzBuyerShell .rks-brand {
        left:88px!important; font-size:clamp(18px,5.1vw,20px)!important;
        max-width:calc(100vw - 232px)!important;
      }
      #rakxzBuyerShell .rks-balance {
        right:52px!important; max-width:calc(100vw - 220px)!important;
        height:28px!important; padding:3px 5px!important; font-size:8px!important; font-weight:950!important;
      }
      #rakxzBuyerShell .rks-menu-btn,
      #rakxzBuyerShell .rks-profile { width:38px!important; height:38px!important; }
    }
  `;;
  document.head.appendChild(responsiveStyle);

  const shell = document.createElement("header");
  shell.id = "rakxzBuyerShell";

  shell.innerHTML = `
    <div class="rks-left">
      <button
        class="rks-menu-btn"
        id="rakxzGlobalMenuToggle"
        type="button"
        aria-label="Buka menu"
        aria-expanded="false"
        aria-controls="rakxzBuyerDrawer">
        ${icon("menu")}
      </button>

      <a class="rks-brand" href="/dashboard">
        RAKXZ <span>STORE</span>
      </a>
    </div>

    <div class="rks-right">
      <a
        class="rks-balance"
        id="rakxzGlobalBalance"
        href="/deposit"
        aria-label="Lihat saldo dan deposit">
        Saldo: memuat...
      </a>

      <a
        class="rks-profile"
        href="/profile"
        aria-label="Profil">
        ${icon("profile")}
      </a>
    </div>
  `;

  const drawer = document.createElement("nav");
  drawer.id = "rakxzBuyerDrawer";
  drawer.setAttribute("aria-label", "Menu");

  drawer.innerHTML = `
    <a href="/dashboard">
      ${icon("dashboard")}
      <span>Dashboard</span>
    </a>

    <a href="/tools">
      ${icon("tools")}
      <span>Tools</span>
    </a>

    <a href="/tools-islamic">
      ${icon("islamic")}
      <span>Tools Islami</span>
    </a>

    <a href="/profile">
      ${icon("profile")}
      <span>Profil</span>
    </a>

    <a href="/history">
      ${icon("order")}
      <span>Riwayat Order</span>
    </a>

    <a href="/deposit">
      ${icon("wallet")}
      <span>Deposit Saldo</span>
    </a>

    <a href="/deposit-history">
      ${icon("wallet")}
      <span>Riwayat Deposit</span>
    </a>

    <a href="/download-app">
      ${icon("download")}
      <span>Download Aplikasi</span>
    </a>

    <a
      href="https://whatsapp.com/channel/0029VbCHbd59RZAaf1rMhX2v"
      target="_blank"
      rel="noopener noreferrer">
      ${icon("whatsapp")}
      <span>Saluran WhatsApp</span>
    </a>

    <a
      href="https://t.me/rakxzstr"
      target="_blank"
      rel="noopener noreferrer">
      ${icon("telegram")}
      <span>Contact Telegram</span>
    </a>

    <div class="rks-menu-divider"></div>

    <button
      class="rks-logout"
      id="rakxzBuyerLogout"
      type="button">
      ${icon("logout")}
      <span>Keluar Akun</span>
    </button>
  `;

  const overlay = document.createElement("div");
  overlay.id = "rakxzBuyerOverlay";
  overlay.setAttribute("aria-hidden", "true");

  document.body.prepend(overlay);
  document.body.prepend(drawer);
  document.body.prepend(shell);

  // Di aplikasi Android menu samping diganti menu bawah.
  if (window.RakxzDownload) addBottomNav();

  const backButton = document.createElement("button");
  backButton.id = "rakxzGlobalBack";
  backButton.className = "rks-floating-back";
  backButton.type = "button";
  backButton.setAttribute("aria-label", "Kembali ke halaman sebelumnya");
  backButton.innerHTML = icon("back");
  document.body.appendChild(backButton);

  const toggle = shell.querySelector("#rakxzGlobalMenuToggle");
  backButton.addEventListener("click", () => {
    if (typeof window.rakxzHandleGlobalBack === "function" &&
        window.rakxzHandleGlobalBack() === true) return;
    if (window.history.length > 1) window.history.back();
    else window.location.assign("/dashboard");
  });
  const logoutButton = drawer.querySelector("#rakxzBuyerLogout");

  function openMenu() {
    drawer.classList.add("open");
    overlay.classList.add("open");

    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Tutup menu");
    toggle.innerHTML = icon("close");

    document.body.style.overflow = "hidden";
  }

  function closeMenu() {
    drawer.classList.remove("open");
    overlay.classList.remove("open");

    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Buka menu");
    toggle.innerHTML = icon("menu");

    document.body.style.overflow = "";
  }

  toggle.addEventListener("click", event => {
    event.stopPropagation();

    if (drawer.classList.contains("open")) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  overlay.addEventListener("click", closeMenu);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });

  drawer.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", closeMenu);
  });

  logoutButton.addEventListener("click", async () => {
    if (logoutButton.disabled) return;

    const originalContent = logoutButton.innerHTML;

    logoutButton.disabled = true;
    logoutButton.textContent = "Keluar...";

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      sessionStorage.removeItem("rkz_active_order");

      location.replace("/login");
    } catch (error) {
      console.error("Logout gagal:", error);

      logoutButton.disabled = false;
      logoutButton.innerHTML = originalContent;

      alert("Gagal keluar dari akun. Silakan coba lagi.");
    }
  });

  function addBottomNav() {
    const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "");
    const item = (href, name, label, main) =>
      `<a href="${href}" class="${main ? "main" : ""}${path === href ? " on" : ""}" aria-label="${label}">` +
      `<i>${icon(name)}</i>${main ? "" : `<span>${label}</span>`}</a>`;
    const nav = document.createElement("nav");
    nav.id = "rk-nav";
    nav.innerHTML = item("/dashboard", "dashboard", "Dashboard") + item("/history", "order", "Riwayat") +
      item("/nokos", "cart", "NOKOS", true) + item("/deposit", "wallet", "Saldo") + item("/profile", "profile", "Akun");
    const css = document.createElement("style");
    css.textContent = `
      #rk-nav{box-sizing:border-box;position:fixed;left:10px;right:10px;bottom:8px;z-index:99990;display:flex;align-items:flex-end;height:66px;padding:0 4px 8px;border-radius:22px;background:var(--rk-card,#fff);border:1px solid var(--rk-line,#E5E9F1);box-shadow:0 8px 24px rgba(16,27,45,.14)}
      #rk-nav a{flex:1;min-width:0;line-height:14px;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:#64748b;font:600 11px system-ui,sans-serif}
      #rk-nav i{display:grid;place-items:center;width:46px;height:28px;border-radius:14px;font-style:normal}
      #rk-nav svg{width:22px;height:22px;flex:none}
      #rk-nav a.on{color:#1977e8}
      #rk-nav a.on i{background:rgba(11,95,208,.14)}
      #rk-nav a.main i{width:62px;height:62px;border-radius:50%;background:#0B5FD0;color:#fff;border:4px solid var(--rk-card,#fff);box-shadow:0 8px 18px rgba(11,95,208,.4);margin-bottom:6px}
      #rk-nav a.main svg{width:30px;height:30px}
      html body{padding-bottom:104px!important}
      html:not(#a):not(#b):not(#c):not(#d):not(#e):not(#f) body :is(#rakxzBuyerShell .rks-menu-btn,#rakxzBuyerShell .rks-profile,#rakxzBuyerDrawer,#rakxzBuyerOverlay,#rakxzGlobalBack){display:none!important}
      ${["/dashboard", "/history", "/nokos", "/deposit", "/profile"].includes(path) ? "#rk-back{display:none!important}" : ""}
    `;
    document.head.appendChild(css);
    document.body.appendChild(nav);
  }

  let balanceLoading = false;

  async function refreshBalance() {
    // Dashboard sudah memanggil API yang sama untuk profil dan saldo.
    // Hindari dua request buyer-dashboard bersamaan pada halaman ini.
    if (document.getElementById("walletBalance")) {
      const cardBalance = document.getElementById("walletBalance");
      const headerBalance = shell.querySelector("#rakxzGlobalBalance");
      if (cardBalance && headerBalance && /^Rp[0-9.]+$/.test(cardBalance.textContent.trim())) {
        headerBalance.textContent = "Saldo: " + cardBalance.textContent.trim();
      }
      return;
    }
    if (balanceLoading) return;

    balanceLoading = true;

    const balanceElement =
      shell.querySelector("#rakxzGlobalBalance");

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      const session = data?.session;

      if (!session?.access_token) {
        location.replace("/login");
        return;
      }

      // Hanya di aplikasi Android: catat alamat IP untuk keamanan akun (sekali per sesi).
      if (window.RakxzDownload && !sessionStorage.getItem("rakxz_ip_logged")) {
        sessionStorage.setItem("rakxz_ip_logged", "1");
        const model = /Android [^;]*; ([^;)]+)/.exec(navigator.userAgent)?.[1]?.replace(/ Build.*/, "");
        fetch("/api/buyer-login-activity", {
          method: "POST",
          headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ deviceName: "Aplikasi Android" + (model && model !== "K" ? " · " + model : "") })
        }).catch(() => {});
      }

      const response = await fetch(
        "/api/buyer-dashboard",
        {
          method: "GET",
          headers: {
            Authorization: "Bearer " + session.access_token
          },
          cache: "no-store"
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        location.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(
          result.error || "Gagal memuat saldo."
        );
      }

      const balance = Number(result.balance ?? result.wallet?.balance ?? result.walletBalance);

      if (!Number.isFinite(balance)) {
        throw new Error("Format saldo tidak valid.");
      }

      balanceElement.textContent =
        "Saldo: Rp" + balance.toLocaleString("id-ID");

    } catch (error) {
      console.error("Header buyer:", error);
      balanceElement.textContent = "Saldo: gagal dimuat";
    } finally {
      balanceLoading = false;
    }
  }

  refreshBalance();

  // Sinkronkan saldo header dengan saldo dashboard sebagai fallback.
  const syncDashboardBalance = () => {
    const cardBalance = document.getElementById("walletBalance");
    const headerBalance = shell.querySelector("#rakxzGlobalBalance");
    if (!cardBalance || !headerBalance) return;
    const value = cardBalance.textContent.trim();
    if (/^Rp[0-9.]+$/.test(value)) {
      headerBalance.textContent = "Saldo: " + value;
    }
  };

  const dashboardBalance = document.getElementById("walletBalance");
  if (dashboardBalance && window.MutationObserver) {
    const balanceObserver = new MutationObserver(syncDashboardBalance);
    balanceObserver.observe(dashboardBalance, { childList: true, characterData: true, subtree: true });
    syncDashboardBalance();
  }

  window.addEventListener("pageshow", refreshBalance);
  window.addEventListener("focus", refreshBalance);
  window.addEventListener(
    "rakxz:balance-updated",
    refreshBalance
  );

  supabase.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      location.replace("/login");
      return;
    }

    if (
      event === "TOKEN_REFRESHED" ||
      event === "SIGNED_IN"
    ) {
      refreshBalance();
    }
  });

  window.rakxzRefreshBalance = refreshBalance;
})();
