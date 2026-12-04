
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

(() => {
  if (document.getElementById("rakxzBuyerShell")) return;

  const supabase = createClient(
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

  const icons = {
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    order: '<path d="M6 2h12l3 5v14H3V7l3-5Z"/><path d="M3 7h18M8 11h8M8 15h8"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
    whatsapp: '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5Z"/>',
    telegram: '<path d="m22 3-7 18-4-8-8-4 19-6Z"/><path d="m11 13 5-5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };

  const icon = name =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</g></svg>`;

  const style = document.createElement("style");

  style.textContent = `
    body {
      padding-top: 76px !important;
    }

    #rakxzBuyerShell {
      position: fixed;
      inset: 0 0 auto;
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

    #rakxzBuyerShell button {
      cursor: pointer;
    }

    #rakxzBuyerShell .rks-menu-btn,
    #rakxzBuyerShell .rks-profile {
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      background: #FFD93D;
      border: 2px solid #000;
      border-radius: 11px;
      color: #17130a;
    }

    #rakxzBuyerShell svg {
      width: 21px;
      height: 21px;
    }

    #rakxzBuyerShell .rks-balance {
      max-width: 132px;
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
      width: min(290px, 72vw);
      padding: 11px;
      background: #FFFDF5;
      border: 2px solid #000;
      border-left: 0;
      border-radius: 0 0 16px 0;
      box-shadow: 5px 7px 0 rgba(0,0,0,.14);
      display: grid;
      gap: 8px;
      transform: translateX(-110%);
      transition: transform .2s ease;
    }

    #rakxzBuyerDrawer.open {
      transform: translateX(0);
    }

    #rakxzBuyerDrawer a {
      min-height: 48px;
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 11px;
      border: 1.5px solid #000;
      border-radius: 10px;
      background: linear-gradient(110deg,#FFD93D,#FF9D32);
      color: #17130a;
      text-decoration: none;
      font-size: 13px;
      font-weight: 850;
    }

    #rakxzBuyerDrawer a svg {
      width: 20px;
      height: 20px;
      flex: none;
    }

    @media(max-width:380px) {
      #rakxzBuyerShell .rks-brand {
        display: none;
      }

      #rakxzBuyerShell .rks-balance {
        max-width: 116px;
      }
    }
  `;

  document.head.appendChild(style);

  const shell = document.createElement("header");
  shell.id = "rakxzBuyerShell";

  shell.innerHTML = `
    <div class="rks-left">
      <button class="rks-menu-btn"
        id="rakxzGlobalMenuToggle"
        type="button"
        aria-label="Buka menu"
        aria-expanded="false">
        ${icon("menu")}
      </button>

      <a class="rks-brand" href="/dashboard.html">
        RAKXZ <span>STORE</span>
      </a>
    </div>

    <div class="rks-right">
      <a class="rks-balance"
        id="rakxzGlobalBalance"
        href="/deposit.html">
        Saldo: memuat...
      </a>

      <a class="rks-profile"
        href="/profile.html"
        aria-label="Profil">
        ${icon("profile")}
      </a>
    </div>
  `;

  const drawer = document.createElement("nav");
  drawer.id = "rakxzBuyerDrawer";

  drawer.innerHTML = `
    <a href="/dashboard.html">
      ${icon("dashboard")}
      <span>Dashboard</span>
    </a>

    <a href="/profile.html">
      ${icon("profile")}
      <span>Profil</span>
    </a>

    <a href="/history.html">
      ${icon("order")}
      <span>Riwayat Order</span>
    </a>

    <a href="/deposit-history.html">
      ${icon("wallet")}
      <span>Riwayat Deposit</span>
    </a>

    <a href="https://whatsapp.com/channel/0029VbCHbd59RZAaf1rMhX2v"
      target="_blank" rel="noopener noreferrer">
      ${icon("whatsapp")}
      <span>Saluran WhatsApp</span>
    </a>

    <a href="https://t.me/rakxzstr"
      target="_blank" rel="noopener noreferrer">
      ${icon("telegram")}
      <span>Contact Telegram</span>
    </a>
  `;

  document.body.prepend(drawer);
  document.body.prepend(shell);

  const toggle = shell.querySelector("#rakxzGlobalMenuToggle");

  function closeMenu() {
    drawer.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.innerHTML = icon("menu");
  }

  toggle.addEventListener("click", () => {
    const open = drawer.classList.toggle("open");

    toggle.setAttribute("aria-expanded", String(open));
    toggle.innerHTML = icon(open ? "close" : "menu");
  });

  document.addEventListener("click", event => {
    if (
      !drawer.contains(event.target) &&
      !toggle.contains(event.target)
    ) {
      closeMenu();
    }
  });

  drawer.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", closeMenu);
  });

  async function refreshBalance() {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      if (!data.session) {
        if (
          !location.pathname.endsWith("/login.html") &&
          !location.pathname.endsWith("/register.html")
        ) {
          location.replace("/login.html");
        }
        return;
      }

      const response = await fetch(
        "/.netlify/functions/buyer-dashboard",
        {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`
          },
          cache: "no-store"
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        location.replace("/login.html");
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Gagal memuat saldo.");
      }

      shell.querySelector("#rakxzGlobalBalance").textContent =
        "Saldo: Rp" +
        Number(result.balance || 0).toLocaleString("id-ID");

    } catch (error) {
      console.error("Header buyer:", error);

      shell.querySelector("#rakxzGlobalBalance").textContent =
        "Saldo: --";
    }
  }

  refreshBalance();

  window.addEventListener("pageshow", refreshBalance);

  window.addEventListener("rakxz:balance-updated", refreshBalance);

  supabase.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      location.replace("/login.html");
    }

    if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") {
      refreshBalance();
    }
  });
})();
