(() => {
  const endpoint = "/api/emergency-lockdown";
  const overlayId = "rakxzEmergencyLockdown";
  const message = "Website sedang dalam perlindungan dari peretas yang ingin masuk, mohon maaf kami terpaksa mencabut semua akses login anda demi keamanan bersama";

  const logoutMarker = "rakxz_emergency_lockdown_logout";

  function clearLocalSessions() {
    try {
      for (const storage of [window.localStorage, window.sessionStorage]) {
        const keys = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (
            key &&
            (
              /supabase|^sb-.+-auth-token$/i.test(key) ||
              /admin.*(token|session)|buyer.*(token|session)/i.test(key) ||
              /(^|[-_])(access|refresh)[-_]?token($|[-_])/i.test(key)
            )
          ) keys.push(key);
        }
        keys.forEach(key => storage.removeItem(key));
      }
    } catch {}
  }

  function showLockdown() {
    try { localStorage.setItem(logoutMarker, "1"); } catch {}
    if (document.getElementById(overlayId)) return;
    const overlay = document.createElement("main");
    overlay.id = overlayId;
    overlay.setAttribute("role", "alert");
    overlay.setAttribute("aria-live", "assertive");
    overlay.innerHTML = `
      <style>
        #${overlayId}{position:fixed;z-index:2147483647;inset:0;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:radial-gradient(circle at 50% 35%,#193c63 0,#091a30 48%,#030914 100%);color:#f8fbff;font-family:Arial,Helvetica,sans-serif;text-align:center}
        #${overlayId} .emergency-card{width:min(560px,100%);padding:34px 26px;border:1px solid rgba(248,113,113,.35);border-radius:22px;background:rgba(8,20,38,.82);box-shadow:0 24px 90px rgba(0,0,0,.45)}
        #${overlayId} svg{width:82px;height:82px;color:#ff626d;margin:0 auto 20px;display:block}
        #${overlayId} h1{font-size:clamp(21px,4vw,30px);margin:0 0 14px;letter-spacing:.04em}
        #${overlayId} p{font-size:15px;line-height:1.8;color:#ffffff!important;margin:0}
        #${overlayId} .status{margin-top:24px;color:#ff9ca3;font-size:11px;font-weight:800;letter-spacing:.18em}
      </style>
      <section class="emergency-card">
        <svg viewBox="0 0 64 64" role="img" aria-label="Ikon bahaya darurat" fill="none">
          <path d="M32 5 59 54H5L32 5Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
          <path d="M32 22v15" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
          <circle cx="32" cy="45" r="2.8" fill="currentColor"/>
        </svg>
        <h1>AKSES WEBSITE DINONAKTIFKAN</h1>
        <p>${message}</p>
        <div class="status">EMERGENCY SECURITY PROTECTION</div>
      </section>`;
    document.body.appendChild(overlay);
  }

  async function checkStatus() {
    try {
      const response = await fetch(endpoint, { cache: "no-store", credentials: "omit" });
      if (!response.ok) return;
      const state = await response.json();
      if (state.active) {
        // Hapus sesi buyer (termasuk key sb-...-auth-token) dan token perangkat admin
        // pada setiap pemeriksaan selama mode perlindungan aktif.
        clearLocalSessions();
        showLockdown();
      } else {
        document.getElementById(overlayId)?.remove();
        let mustReload = false;
        try {
          mustReload = localStorage.getItem(logoutMarker) === "1";
          if (mustReload) localStorage.removeItem(logoutMarker);
        } catch {}
        // Muat ulang agar token yang masih tersimpan di memori JavaScript
        // tidak dapat dipakai kembali setelah /on.
        if (mustReload) window.location.reload();
      }
    } catch {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkStatus, { once: true });
  } else {
    checkStatus();
  }
  window.setInterval(checkStatus, 3000);
})();