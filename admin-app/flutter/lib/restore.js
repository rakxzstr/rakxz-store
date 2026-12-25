// Disuntikkan ke panel admin: mengingat menu, tab, dan posisi scroll terakhir.
(() => {
  if (window.__rakxzRestore) return;
  window.__rakxzRestore = true;
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const set = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const scrollKey = () => 'app_scroll:' + location.pathname + location.hash + ':' + (get('app_view') || '') + ':' + (get('app_tab') || '');
  let restoring = true;

  // Hanya ketukan asli pengguna yang direkam.
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const view = event.target.closest('[data-admin-view]');
    if (view) set('app_view', view.dataset.adminView);
    const tab = event.target.closest('.tabs .tab');
    if (tab && tab.id) set('app_tab', tab.id);
    if (event.target.closest('#logout')) { set('app_view', ''); set('app_tab', ''); }
  }, true);

  let timer;
  addEventListener('scroll', () => {
    if (restoring) return;
    clearTimeout(timer);
    timer = setTimeout(() => set(scrollKey(), String(Math.round(scrollY))), 200);
  }, { passive: true });

  const stop = () => { restoring = false; };
  addEventListener('touchstart', stop, { once: true, passive: true });

  // Dashboard bisa kembali ke menu utama saat data selesai dimuat, jadi diperiksa beberapa kali.
  const started = Date.now();
  const apply = () => {
    if (!restoring) return;
    const dashboard = document.getElementById('dashboard');
    const view = get('app_view');
    if (dashboard && !dashboard.classList.contains('hidden') && view) {
      const panel = document.getElementById(view);
      if (panel && !panel.classList.contains('active')) {
        document.querySelector('#adminMenu [data-admin-view="' + CSS.escape(view) + '"]')?.click();
      }
    }
    const tab = get('app_tab') && document.getElementById(get('app_tab'));
    if (tab && !tab.classList.contains('active')) tab.click();
    const y = Number(get(scrollKey()) || 0);
    if (y && Math.abs(scrollY - y) > 4) window.scrollTo(0, y);
    if (Date.now() - started < 8000) setTimeout(apply, 300);
    else restoring = false;
  };
  setTimeout(apply, 100);
})();
