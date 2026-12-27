// Disuntikkan ke halaman situs di dalam aplikasi. Situs aslinya tidak berubah.
(() => {
  if (window.__rakxzApp) return;
  window.__rakxzApp = true;

  // Portfolio tidak ada di aplikasi.
  document.querySelectorAll('a[href="/"]').forEach(link => { link.href = '/dashboard'; });

  // Sembunyikan menu Download Aplikasi hanya di WebView APK.
  // File website tidak diubah; aturan ini hanya berjalan dari bridge native.
  const hideAppDownloadMenu = () => {
    document.querySelectorAll('a[href]').forEach(link => {
      const path = new URL(link.href, location.href).pathname.replace(/\\.html?$/i, '').replace(/\\/$/, '');
      const label = (link.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
      if (path === '/download-app' || label === 'download aplikasi') {
        const item = link.closest('li, .menu-item, .nav-item') || link;
        item.style.setProperty('display', 'none', 'important');
      }
    });
  };
  hideAppDownloadMenu();
  new MutationObserver(hideAppDownloadMenu).observe(document.documentElement, {
    childList: true, subtree: true
  });

  // WebView tidak bisa mengunduh sendiri: kirim isi file ke aplikasi untuk disimpan.
  const send = async (url, name) => {
    try {
      const blob = await (await fetch(url)).blob();
      const reader = new FileReader();
      reader.onload = () => RakxzDownload.postMessage(JSON.stringify({ name, data: String(reader.result).split(',')[1] }));
      reader.readAsDataURL(blob);
    } catch {
      RakxzDownload.postMessage(JSON.stringify({ name, url }));
    }
  };
  const handle = link => {
    if (!link || !link.hasAttribute('download') || !window.RakxzDownload) return false;
    send(link.href, link.getAttribute('download') || 'unduhan');
    return true;
  };
  document.addEventListener('click', event => {
    if (handle(event.target.closest('a[download]'))) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && handle(this)) return;
    return click.call(this);
  };
})();
