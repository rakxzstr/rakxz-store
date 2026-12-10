
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

(() => {
  if (document.getElementById("rakxzBuyerShell")) return;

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
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    order: '<path d="M6 2h12l3 5v14H3V7l3-5Z"/><path d="M3 7h18M8 11h8M8 15h8"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
    whatsapp: '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5Z"/>',
    telegram: '<path d="m22 3-7 18-4-8-8-4 19-6Z"/><path d="m11 13 5-5"/>',
    islamic: '<path d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5 8.8 8.8 0 1 0 20.5 14.2Z"/><path d="m17.5 3 .55 1.55L19.6 5.1l-1.55.55L17.5 7.2l-.55-1.55L15.4 5.1l1.55-.55L17.5 3Z"/>',
    tools: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L3.5 17.5a2.1 2.1 0 0 0 3 3l5.3-5.3a4.5 4.5 0 0 0 5.9-5.9l-2.5 2.5-3-3 2.5-2.5Z"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>'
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
      background: rgba(255,255,255,.96);
      border-bottom: 1px solid #CBD5E1;
      box-shadow: 0 5px 20px rgba(15,23,42,.08);
      backdrop-filter: blur(14px);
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
      color: #0B1220;
      text-decoration: none;
      white-space: nowrap;
    }

    #rakxzBuyerShell .rks-brand span {
      color: #1D4ED8;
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
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      border-radius: 11px;
      color: #1D4ED8;
      text-decoration: none;
      cursor: pointer;
      flex-shrink: 0;
      transition: .2s ease;
    }

    #rakxzBuyerShell .rks-menu-btn:hover,
    #rakxzBuyerShell .rks-profile:hover {
      background: #DBEAFE;
      transform: translateY(-2px);
    }

    #rakxzBuyerShell .rks-menu-btn:active,
    #rakxzBuyerShell .rks-profile:active {
      transform: scale(.96);
    }

    #rakxzBuyerShell svg,
    #rakxzBuyerDrawer svg {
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
      background: #1D4ED8;
      border: 1px solid #3B82F6;
      border-radius: 11px;
      font-size: 12px;
      font-weight: 900;
      color: #FFFFFF;
      text-decoration: none;
      transition: .2s ease;
    }

    #rakxzBuyerShell .rks-balance:hover {
      background: #3B82F6;
      transform: translateY(-2px);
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
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-left: 0;
      border-radius: 0 0 16px 0;
      box-shadow: 5px 7px 25px rgba(15,23,42,.12);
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
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      background: #FFFFFF;
      color: #0B1220;
      text-decoration: none;
      font-size: 13px;
      font-weight: 850;
      box-sizing: border-box;
      transition: transform .15s ease, background .15s ease;
    }

    #rakxzBuyerDrawer a:hover {
      background: #DBEAFE;
      border-color: #3B82F6;
      transform: translateX(3px);
    }

    #rakxzBuyerDrawer a:active,
    #rakxzBuyerDrawer .rks-logout:active {
      transform: scale(.98);
    }

    #rakxzBuyerDrawer .rks-menu-divider {
      height: 1px;
      margin: 5px 2px;
      background: #CBD5E1;
    }

    #rakxzBuyerDrawer .rks-logout {
      width: 100%;
      justify-content: flex-start;
      background: #DC2626;
      border-color: #DC2626;
      color: #FFFFFF;
      cursor: pointer;
      font-family: inherit;
    }

    #rakxzBuyerDrawer .rks-logout:hover {
      background: #B91C1C;
      border-color: #B91C1C;
    }

    #rakxzBuyerDrawer .rks-logout:disabled {
      opacity: .65;
      cursor: wait;
    }

    #rakxzBuyerOverlay {
      position: fixed;
      inset: 66px 0 0;
      z-index: 99998;
      background: rgba(11,18,32,.45);
      backdrop-filter: blur(2px);
      opacity: 0;
      visibility: hidden;
      transition: opacity .22s ease, visibility .22s ease;
    }

    #rakxzBuyerOverlay.open {
      opacity: 1;
      visibility: visible;
    }

    @media(max-width:380px) {
      #rakxzBuyerShell .rks-brand {
        display: none;
      }

      #rakxzBuyerShell .rks-balance {
        max-width: 116px;
      }
    }

    /* Pemutar musik global buyer */
    body.rks-has-global-player{
      padding-top:160px !important;
    }
    #rakxzGlobalMusicPlayer{
      position:fixed;z-index:100001;top:74px;left:16px;right:16px;bottom:auto;
      width:min(430px,calc(100% - 32px));margin-left:auto;margin-right:auto;
      display:none;align-items:center;gap:11px;padding:10px 12px;
      border:1px solid #BFDBFE;border-radius:16px;background:rgba(255,255,255,.97);
      box-shadow:0 12px 35px rgba(15,23,42,.2);backdrop-filter:blur(14px);
      box-sizing:border-box;color:#0B1220;
    }
    #rakxzGlobalMusicPlayer.visible{display:flex}
    #rakxzGlobalMusicPlayer .rks-music-cover{
      width:46px;height:46px;flex:0 0 46px;object-fit:cover;border-radius:10px;background:#DBEAFE;
    }
    #rakxzGlobalMusicPlayer .rks-music-info{min-width:0;flex:1;display:grid;gap:4px}
    #rakxzGlobalMusicPlayer .rks-music-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:900}
    #rakxzGlobalMusicPlayer .rks-music-artist{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#64748B;font-size:10px}
    #rakxzGlobalMusicPlayer .rks-music-status{color:#1D4ED8;font-size:9px;font-weight:800}
    #rakxzGlobalMusicPlayer .rks-music-credit{color:#64748B;font-size:8px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #rakxzGlobalMusicPlayer button{
      width:36px;height:36px;flex:0 0 36px;display:grid;place-items:center;
      border:0;border-radius:10px;background:#1D4ED8;color:#fff;font-size:15px;font-weight:900;cursor:pointer;
    }
    #rakxzGlobalMusicPlayer .rks-music-close{width:28px;height:28px;flex-basis:28px;background:#EFF6FF;color:#1D4ED8;font-size:18px}
    @media(max-width:420px){
      #rakxzGlobalMusicPlayer{top:74px;left:10px;right:10px;bottom:auto;width:auto;padding:8px}
      #rakxzGlobalMusicPlayer .rks-music-cover{width:40px;height:40px;flex-basis:40px}
    }
    @media(prefers-reduced-motion:reduce) {
      #rakxzBuyerDrawer,
      #rakxzBuyerDrawer a,
      #rakxzBuyerDrawer button,
      #rakxzBuyerOverlay,
      #rakxzBuyerShell a,
      #rakxzBuyerShell button {
        transition: none !important;
      }
    }
  `;

  document.head.appendChild(style);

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

    <a href="/store">
      ${icon("order")}
      <span>Belanja Produk</span>
    </a>

    <a href="/tools">
      ${icon("tools")}
      <span>TOOLS</span>
    </a>

    <a href="/tools-islamic">
      ${icon("islamic")}
      <span>TOOLS ISLAMIC</span>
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

    <a href="/live-chat">
      ${icon("telegram")}
      <span>Live Chat</span>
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

  // Pemutar audio tetap tersedia pada seluruh halaman buyer.
  const musicPlayer = document.createElement("section");
  musicPlayer.id = "rakxzGlobalMusicPlayer";
  musicPlayer.setAttribute("aria-label", "Pemutar musik");
  musicPlayer.innerHTML = `
    <img class="rks-music-cover" alt="Sampul lagu">
    <div class="rks-music-info">
      <div class="rks-music-title">Tidak ada lagu diputar</div>
      <div class="rks-music-artist">RAKXZ MUSIC</div>
      <div class="rks-music-status" aria-live="polite">Pemutar musik global</div>
      <div class="rks-music-credit">Music via Audius — audius.co</div>
    </div>
    <button class="rks-music-toggle" type="button" aria-label="Putar atau jeda">▶</button>
    <button class="rks-music-close" type="button" aria-label="Hentikan musik">×</button>
  `;
  const globalMusicAudio = document.createElement("audio");
  globalMusicAudio.preload = "auto";
  globalMusicAudio.setAttribute("playsinline", "");
  globalMusicAudio.setAttribute("webkit-playsinline", "");
  globalMusicAudio.hidden = true;
  musicPlayer.appendChild(globalMusicAudio);
  document.body.appendChild(musicPlayer);

  const musicToggle = musicPlayer.querySelector(".rks-music-toggle");
  const musicCover = musicPlayer.querySelector(".rks-music-cover");
  const musicTitle = musicPlayer.querySelector(".rks-music-title");
  const musicArtist = musicPlayer.querySelector(".rks-music-artist");
  const musicStatus = musicPlayer.querySelector(".rks-music-status");
  const musicCredit = musicPlayer.querySelector(".rks-music-credit");
  const MUSIC_STORAGE_KEY = "rakxz_global_music_state_audius";
  let musicTrack = null;
  let lastMusicSave = 0;

  function saveGlobalMusicState(shouldPlay = !globalMusicAudio.paused) {
    if (!musicTrack) return;
    try {
      localStorage.setItem(MUSIC_STORAGE_KEY, JSON.stringify({
        ...musicTrack,
        currentTime: Number(globalMusicAudio.currentTime || 0),
        shouldPlay: Boolean(shouldPlay)
      }));
    } catch (error) {
      console.warn("Tidak dapat menyimpan status musik:", error);
    }
  }

  function updateMusicMediaSession() {
    if (!("mediaSession" in navigator) || !musicTrack) return;

    try {
      if ("MediaMetadata" in window) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: musicTrack.title || "Lagu diputar",
          artist: musicTrack.artist || "RAKXZ MUSIC",
          album: "RAKXZ STORE MUSIC",
          artwork: musicTrack.artwork ? [
            { src: musicTrack.artwork, sizes: "96x96", type: "image/jpeg" },
            { src: musicTrack.artwork, sizes: "256x256", type: "image/jpeg" },
            { src: musicTrack.artwork, sizes: "512x512", type: "image/jpeg" }
          ] : []
        });
      }

      navigator.mediaSession.setActionHandler("play", () => startGlobalMusic());
      navigator.mediaSession.setActionHandler("pause", () => globalMusicAudio.pause());
      navigator.mediaSession.setActionHandler("stop", () => globalMusicAudio.pause());
      navigator.mediaSession.setActionHandler("seekbackward", details => {
        globalMusicAudio.currentTime = Math.max(
          0,
          globalMusicAudio.currentTime - (details.seekOffset || 10)
        );
      });
      navigator.mediaSession.setActionHandler("seekforward", details => {
        if (Number.isFinite(globalMusicAudio.duration)) {
          globalMusicAudio.currentTime = Math.min(
            globalMusicAudio.duration,
            globalMusicAudio.currentTime + (details.seekOffset || 10)
          );
        }
      });
    } catch (error) {
      console.warn("Media Session tidak tersedia sepenuhnya:", error);
    }
  }

  function syncMusicPlaybackState(playing) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch (_) {}
  }

  function renderGlobalMusic(playing) {
    musicPlayer.classList.add("visible");
    updateMusicMediaSession();
    syncMusicPlaybackState(playing);
    document.body.classList.add("rks-has-global-player");
    musicTitle.textContent = musicTrack?.title || "Lagu diputar";
    musicArtist.textContent = musicTrack?.artist || "RAKXZ MUSIC";
    musicCredit.textContent = musicTrack?.credit || "Music via Audius — audius.co";
    musicCover.src = musicTrack?.artwork || "";
    musicCover.style.visibility = musicTrack?.artwork ? "visible" : "hidden";
    musicToggle.textContent = playing ? "Ⅱ" : "▶";
    musicToggle.setAttribute("aria-label", playing ? "Jeda musik" : "Lanjutkan musik");
    musicStatus.textContent = playing ? "Sedang diputar" : "Dijeda · tekan putar untuk melanjutkan";
  }

  async function startGlobalMusic() {
    try {
      await globalMusicAudio.play();
      renderGlobalMusic(true);
      saveGlobalMusicState(true);
      return true;
    } catch (error) {
      renderGlobalMusic(false);
      musicStatus.textContent = "Tekan ▶ untuk melanjutkan musik";
      saveGlobalMusicState(false);
      return false;
    }
  }

  async function playGlobalTrack(track) {
    if (!track?.url) return false;
    const sameTrack = musicTrack?.url === track.url;
    if (sameTrack && !globalMusicAudio.paused) {
      globalMusicAudio.pause();
      return false;
    }
    if (sameTrack && globalMusicAudio.paused) {
      return await startGlobalMusic();
    }

    musicTrack = {
      url: track.url,
      title: track.title || "Tanpa judul",
      artist: track.artist || "Artis tidak diketahui",
      artwork: track.artwork || "",
      credit: track.credit || "Music via Audius — audius.co"
    };
    globalMusicAudio.pause();
    globalMusicAudio.src = musicTrack.url;
    globalMusicAudio.currentTime = 0;
    renderGlobalMusic(false);
    musicStatus.textContent = "Memuat lagu...";
    saveGlobalMusicState(true);
    return await startGlobalMusic();
  }

  musicToggle.addEventListener("click", async () => {
    if (globalMusicAudio.paused) {
      await startGlobalMusic();
    } else {
      globalMusicAudio.pause();
    }
  });

  musicPlayer.querySelector(".rks-music-close").addEventListener("click", () => {
    globalMusicAudio.pause();
    globalMusicAudio.removeAttribute("src");
    globalMusicAudio.load();
    musicTrack = null;
    localStorage.removeItem(MUSIC_STORAGE_KEY);
    musicPlayer.classList.remove("visible");
    document.body.classList.remove("rks-has-global-player");
  });

  globalMusicAudio.addEventListener("play", () => renderGlobalMusic(true));
  globalMusicAudio.addEventListener("pause", () => {
    if (musicTrack) {
      renderGlobalMusic(false);
      saveGlobalMusicState(false);
    }
  });
  globalMusicAudio.addEventListener("ended", () => {
    if (musicTrack) {
      renderGlobalMusic(false);
      musicStatus.textContent = "Lagu selesai";
      saveGlobalMusicState(false);
    }
  });
  globalMusicAudio.addEventListener("timeupdate", () => {
    const now = Date.now();
    if (now - lastMusicSave > 2000) {
      lastMusicSave = now;
      saveGlobalMusicState(!globalMusicAudio.paused);
    }
  });

  window.rakxzMusicPlayer = {
    audio: globalMusicAudio,
    playTrack: playGlobalTrack,
    pause: () => globalMusicAudio.pause(),
    resume: startGlobalMusic
  };

  try {
    const savedMusic = JSON.parse(localStorage.getItem(MUSIC_STORAGE_KEY) || "null");
    if (savedMusic?.url) {
      musicTrack = {
        url: savedMusic.url,
        title: savedMusic.title || "Lagu tersimpan",
        artist: savedMusic.artist || "RAKXZ MUSIC",
        artwork: savedMusic.artwork || "",
        credit: savedMusic.credit || "Music via Audius — audius.co"
      };
      globalMusicAudio.src = musicTrack.url;
      renderGlobalMusic(false);
      const restorePosition = () => {
        if (Number.isFinite(Number(savedMusic.currentTime))) {
          try { globalMusicAudio.currentTime = Math.max(0, Number(savedMusic.currentTime)); } catch (_) {}
        }
        if (savedMusic.shouldPlay) startGlobalMusic();
      };
      globalMusicAudio.addEventListener("loadedmetadata", restorePosition, { once: true });
      if (globalMusicAudio.readyState >= 1) restorePosition();
    } else if (savedMusic?.url) {
      localStorage.removeItem(MUSIC_STORAGE_KEY);
    }
  } catch (error) {
    console.warn("Status musik tersimpan tidak dapat dipulihkan:", error);
  }

  window.addEventListener("pagehide", () => saveGlobalMusicState(!globalMusicAudio.paused));

  const toggle = shell.querySelector("#rakxzGlobalMenuToggle");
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

      localStorage.removeItem("rakxz_live_chat_session");
      sessionStorage.removeItem("rkz_active_order");

      location.replace("/login");
    } catch (error) {
      console.error("Logout gagal:", error);

      logoutButton.disabled = false;
      logoutButton.innerHTML = originalContent;

      alert("Gagal keluar dari akun. Silakan coba lagi.");
    }
  });

  let balanceLoading = false;
  let balanceCacheKey = "";
  const BALANCE_CACHE_TTL = 30 * 1000;

  function showCachedBalance() {
    if (!balanceCacheKey) return false;

    try {
      const cached = JSON.parse(
        sessionStorage.getItem(balanceCacheKey) || "null"
      );

      if (
        !cached ||
        !Number.isFinite(Number(cached.balance)) ||
        !Number.isFinite(Number(cached.savedAt))
      ) return false;

      const balanceElement = shell.querySelector("#rakxzGlobalBalance");
      balanceElement.textContent =
        "Saldo: Rp" + Number(cached.balance).toLocaleString("id-ID");

      return Date.now() - cached.savedAt < BALANCE_CACHE_TTL;
    } catch (_) {
      return false;
    }
  }

  async function refreshBalance(force = false) {
    if (balanceLoading) return;

    balanceLoading = true;
    const balanceElement = shell.querySelector("#rakxzGlobalBalance");

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      const session = data?.session;

      if (!session?.access_token) {
        location.replace("/login");
        return;
      }

      // Cache dipisahkan per akun agar saldo tidak tertukar saat ganti akun.
      balanceCacheKey = "rakxz_buyer_balance_" + session.user.id;

      const cacheIsFresh = showCachedBalance();
      if (cacheIsFresh && !force) return;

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
        throw new Error(result.error || "Gagal memuat saldo.");
      }

      const balance = Number(result.balance);

      if (!Number.isFinite(balance)) {
        throw new Error("Format saldo tidak valid.");
      }

      balanceElement.textContent =
        "Saldo: Rp" + balance.toLocaleString("id-ID");

      try {
        sessionStorage.setItem(balanceCacheKey, JSON.stringify({
          balance,
          savedAt: Date.now()
        }));
      } catch (_) {}
    } catch (error) {
      console.error("Header buyer:", error);

      // Jika cache tersedia, pertahankan saldo terakhir saat jaringan bermasalah.
      if (!balanceCacheKey || !showCachedBalance()) {
        balanceElement.textContent = "Saldo: --";
      }
    } finally {
      balanceLoading = false;
    }
  }

  refreshBalance();

  // Navigasi antarhalaman memakai cache; saldo hanya disegarkan jika cache usang.
  window.addEventListener("pageshow", () => refreshBalance());
  window.addEventListener("focus", () => refreshBalance());
  window.addEventListener("rakxz:balance-updated", () => refreshBalance(true));

  supabase.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      Object.keys(sessionStorage)
        .filter(key => key.startsWith("rakxz_buyer_balance_"))
        .forEach(key => sessionStorage.removeItem(key));
      location.replace("/login");
      return;
    }

    if (event === "SIGNED_IN") {
      refreshBalance(true);
    }
  });


})();
