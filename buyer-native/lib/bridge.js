// Disuntikkan ke halaman situs di dalam aplikasi. Situs aslinya tidak berubah.
(() => {
  if (window.__rakxzApp) return;
  window.__rakxzApp = true;

  // Portfolio tidak ada di aplikasi.
  document.querySelectorAll('a[href="/"]').forEach(link => { link.href = '/dashboard'; });

  // Hapus item Download Aplikasi hanya dari tampilan WebView APK.
  // Tidak mengubah file atau tampilan website yang dibuka di browser biasa.
  const hideAppDownloadMenu = () => {
    document.querySelectorAll('a[href]').forEach(link => {
      let path = '';
      try {
        path = new URL(link.getAttribute('href'), location.href).pathname
          .replace(/\\.html?$/i, '')
          .replace(/\\/$/, '');
      } catch (_) {}

      const label = (link.innerText || link.textContent || '')
        .replace(/\\s+/g, ' ')
        .trim()
        .toLowerCase();

      if (path === '/download-app' || label === 'download aplikasi') {
        const item = link.closest('li, .menu-item, .nav-item, [role="menuitem"]') || link;
        item.remove();
      }
    });

    // Juga bersihkan item teks yang dibungkus elemen non-anchor oleh menu.
    document.querySelectorAll('li, .menu-item, .nav-item, [role="menuitem"]').forEach(item => {
      const label = (item.innerText || item.textContent || '')
        .replace(/\\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (label === 'download aplikasi') item.remove();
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
