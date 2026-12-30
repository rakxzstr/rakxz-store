// Unduhan Tools berjalan di latar belakang: halaman tetap bisa dipakai.
// Di aplikasi (versi baru) diserahkan ke pengunduh Android; di browser ditampilkan di panel kecil.
(() => {
  const waiting = new Map(); // id -> resolve
  let count = 0;
  window.__rakxzFetched = (id, ok) => { waiting.get(id)?.(ok); waiting.delete(id); };

  const box = () => {
    let el = document.getElementById('rk-dl');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'rk-dl';
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;max-width:360px;margin-left:auto;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none';
    document.body.appendChild(el);
    return el;
  };
  const card = name => {
    const el = document.createElement('div');
    el.style.cssText = 'padding:12px 14px;border-radius:14px;background:#0f172a!important;color:#f8fafc;font:600 13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);border:1px solid #334155';
    el.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f8fafc!important"></span><b style="color:#93c5fd!important;white-space:nowrap"></b></div>' +
      '<div style="height:5px;margin-top:8px;border-radius:9px;background:#334155!important;overflow:hidden"><i style="display:block;height:100%;width:8%;background:#1e88e5!important;transition:width .2s"></i></div>';
    const [label, state] = el.querySelectorAll('span,b');
    const bar = el.querySelector('i');
    label.textContent = name;
    state.textContent = 'Mengunduh…';
    el.dataset.busy = '';
    box().appendChild(el);
    return {
      progress(done, total) {
        state.textContent = total ? Math.min(99, Math.round(done / total * 100)) + '%' : (done / 1048576).toFixed(1) + ' MB';
        bar.style.width = total ? Math.min(100, done / total * 100) + '%' : '60%';
      },
      end(text, ok) {
        delete el.dataset.busy;
        state.textContent = text;
        if (ok) bar.style.width = '100%';
        setTimeout(() => el.remove(), ok ? 4000 : 7000);
      },
    };
  };

  // Baca isi file sambil melaporkan kemajuan.
  const read = async (response, item) => {
    if (!response.body) return response.blob();
    const total = response.headers.get('content-encoding') ? 0 : Number(response.headers.get('content-length') || 0);
    const reader = response.body.getReader();
    const chunks = [];
    let done = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      chunks.push(part.value);
      done += part.value.length;
      item.progress(done, total);
    }
    return new Blob(chunks, { type: response.headers.get('content-type') || '' });
  };

  window.rakxzDownloads = {
    card,
    read,
    // true kalau pengunduh Android sudah mengambil alih.
    native(url, name) {
      if (!window.RakxzBackground || !/^https:/i.test(url)) return Promise.resolve(false);
      const id = ++count;
      return new Promise(resolve => {
        waiting.set(id, resolve);
        setTimeout(() => window.__rakxzFetched(id, false), 20000);
        window.RakxzBackground.postMessage(JSON.stringify({ id, url, name }));
      });
    },
  };
  // Menutup halaman akan membatalkan unduhan di browser, jadi ingatkan dulu.
  addEventListener('beforeunload', event => {
    if (document.querySelector('#rk-dl [data-busy]')) event.preventDefault();
  });
})();
