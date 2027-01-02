// Tampilan bersama halaman pembeli: tema terang/gelap dan layar loading.
// Dimuat di <head> supaya halaman setengah jadi tidak pernah terlihat.
// Hanya warna dan bayangan yang diubah: ukuran dan tata letak tidak disentuh.
(() => {
  if (window.__rakxzBoot) return;
  window.__rakxzBoot = true;
  window.__rakxzGlass = true; // skrip tema di aplikasi lama tidak perlu mengecat lagi

  const root = document.documentElement;
  const inApp = !!(window.RakxzTheme || window.RakxzDownload);
  const stored = () => { try { return localStorage.getItem('rk_dark'); } catch (_) { return null; } };
  let dark = window.__rakxzDark ?? stored() === '1';
  let repaint = null;
  let redrawCard = null;

  // Aplikasi mengisi nilai ini, tombol di Profil juga.
  Object.defineProperty(window, '__rakxzDark', {
    configurable: true,
    get: () => dark,
    set: value => {
      if (!!value === dark) return;
      dark = !!value;
      try { localStorage.setItem('rk_dark', dark ? '1' : '0'); } catch (_) {}
      waitColors();
      repaint?.();
      window.RakxzTheme?.postMessage(dark ? 'dark' : 'light');
    },
  });
  try { localStorage.setItem('rk_dark', dark ? '1' : '0'); } catch (_) {}
  window.RakxzTheme?.postMessage(dark ? 'dark' : 'light');

  // ---------- Memuat: berkilau hanya di tulisan yang sedang memuat ----------
  // Tidak ada kerangka seukuran layar; halaman tanpa data (mis. portfolio) tampil biasa.
  const shimmer = document.createElement('style');
  shimmer.textContent = `
html:not(.rk-painted) body{visibility:hidden}
[data-rk-wait]{background-image:linear-gradient(100deg,var(--rk-base) 30%,var(--rk-shine) 50%,var(--rk-base) 70%)!important;background-size:220% 100%!important;animation:rk-shine 1.1s linear infinite;-webkit-text-fill-color:transparent!important;border-radius:8px}
input[data-rk-wait],select[data-rk-wait]{animation:rk-pulse 1s ease-in-out infinite}
@keyframes rk-shine{from{background-position:120% 0}to{background-position:-100% 0}}
@keyframes rk-pulse{50%{opacity:.45}}`;
  root.appendChild(shimmer);
  const separate = location.pathname.startsWith('/catatnokos'); // proyek terpisah, jangan diubah
  // Warna tema memakai !important; kilau harus lebih kuat supaya barnya tidak hilang. Catat NOKOS dibiarkan.
  if (!separate) {
    const top = 'html' + ':not(#_)'.repeat(12);
    shimmer.textContent += `
@property --rk-x{syntax:'<percentage>';inherits:false;initial-value:120%}
@keyframes rk-sweep{from{--rk-x:120%}to{--rk-x:-100%}}
${top} [data-rk-wait]:not(input):not(select){background-color:var(--rk-base)!important;background-image:linear-gradient(100deg,var(--rk-base) 30%,var(--rk-shine) 50%,var(--rk-base) 70%)!important;background-size:220% 100%!important;background-position:var(--rk-x) 0!important;background-repeat:repeat!important;background-clip:border-box!important;-webkit-background-clip:border-box!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;opacity:1!important;animation:rk-sweep 1.1s linear infinite!important}
${top} [data-rk-wait]:not(input):not(select) *{visibility:hidden!important}
@media(prefers-reduced-motion:reduce){${top} [data-rk-wait]:not(input):not(select){animation:none!important}}`;
  }
  const painted = () => root.classList.add('rk-painted');
  setTimeout(painted, 4000); // cadangan kalau halaman macet
  const waitColors = () => {
    const colors = dark
      ? { bg: '#0f172a', card: '#1e293b', line: '#334155', base: '#334155', shine: '#4b5d78' }
      : { bg: '#F4F6FA', card: '#ffffff', line: '#E5E9F1', base: '#e2e8f2', shine: '#f7f9fc' };
    for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--rk-${name}`, value);
    root.style.setProperty('background', colors.bg, 'important');
    root.toggleAttribute('data-rk-dark', dark);
  };
  waitColors();

  // Bagian yang masih menulis "Memuat..." di dalam halaman ikut berkilau.
  const markWaiting = () => {
    const waiting = separate ? /^\s*(memuat|mengambil)\b/i : /^\s*(saldo:\s*)?(memuat|mengambil)\b/i;
    for (const el of document.body.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|OPTION)$/.test(el.tagName)) continue;
      const busy = el.tagName === 'INPUT' ? waiting.test(el.placeholder)
        : el.tagName === 'SELECT' ? waiting.test(el.selectedOptions[0]?.text || '')
        : [...el.childNodes].some(node => node.nodeType === 3 && waiting.test(node.textContent));
      if (busy !== el.hasAttribute('data-rk-wait')) {
        el.toggleAttribute('data-rk-wait', busy);
        if (busy && !separate) for (const prop of ['background', 'background-color', 'background-image', 'color', '-webkit-text-fill-color']) el.style.removeProperty(prop);
      }
    }
  };
  addEventListener('DOMContentLoaded', () => {
    let queued = 0;
    const later = () => { queued ||= setTimeout(() => { queued = 0; markWaiting(); }, 80); };
    new MutationObserver(later).observe(document.body, { subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['placeholder', 'class', 'hidden'] });
    markWaiting();
  }, { once: true });

  // Hitung permintaan data yang masih berjalan.
  let pending = 0;
  let lastActivity = Date.now();
  const began = () => { pending++; lastActivity = Date.now(); };
  const ended = () => { pending = Math.max(0, pending - 1); lastActivity = Date.now(); };
  if (window.fetch) {
    const fetcher = window.fetch;
    window.fetch = function (...args) {
      began();
      return fetcher.apply(this, args).finally(ended);
    };
  }
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    began();
    this.addEventListener('loadend', ended, { once: true });
    return send.apply(this, args);
  };

  // Aplikasi diberi tahu kapan halaman sudah siap ditampilkan.
  let parsed = document.readyState !== 'loading';
  addEventListener('DOMContentLoaded', () => { parsed = true; lastActivity = Date.now(); }, { once: true });
  const started = Date.now();
  const timer = setInterval(() => {
    const age = Date.now() - started;
    if (age < 20000) {
      if (age < 300 || !parsed || pending || Date.now() - lastActivity < 250) return;
      if (!document.body || root.classList.contains('auth-checking') || document.body.classList.contains('auth-checking')) return;
    }
    clearInterval(timer);
    window.__rakxzReady = true;
    window.RakxzReady?.postMessage('ready');
  }, 100);

  // Data yang sudah pernah dimuat langsung ditampilkan saat pindah halaman,
  // lalu diganti diam-diam begitu data terbaru tiba.
  const KEEP = ['buyerName', 'walletBalance', 'orderCount', 'storeStatus', 'storeDot', 'accountEmail',
    'historyList', 'depositHistoryList', 'rakxzGlobalBalance'];
  const store = (() => { try { sessionStorage.getItem('x'); return sessionStorage; } catch { return null; } })();
  if (store && /^\/(login|register)/.test(location.pathname)) {
    Object.keys(store).filter(key => key.startsWith('rk_last:')).forEach(key => store.removeItem(key));
  } else if (store) {
    const fresh = new Set(); // sudah berisi data terbaru di halaman ini
    const shown = {};
    const keep = () => {
      for (const id of KEEP) {
        const el = document.getElementById(id);
        if (!el) continue;
        const text = el.textContent.trim();
        const key = `rk_last:${id === 'walletBalance' || id === 'rakxzGlobalBalance' ? id : location.pathname + ':' + id}`;
        const empty = id === 'storeDot' ? !/open|closed/.test(el.className)
          : /^(saldo: )?(memuat|mengambil)/i.test(text) || text === '' || text === '-' || (id === 'buyerName' && text === 'Pengguna');
        if (/gagal|tidak dapat|belum berhasil/i.test(text) || text === '—') continue;
        if (!empty) {
          if (el.innerHTML === shown[id]) continue;
          fresh.add(id);
          try { store.setItem(key, JSON.stringify([el.innerHTML, el.className])); } catch {}
        } else if (!fresh.has(id)) {
          let saved = null;
          try { saved = JSON.parse(store.getItem(key)); } catch {}
          if (saved) { el.innerHTML = saved[0]; el.className = saved[1]; shown[id] = el.innerHTML; }
        }
      }
    };
    new MutationObserver(keep).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  }

  // Kotak pesan milik situs, pengganti popup bawaan browser ("... says").
  const popup = (message, { cancel = false, input = null } = {}) => new Promise(resolve => {
    const c = dark
      ? { card: '#1e293b', text: '#f1f5f9', line: '#334155' }
      : { card: '#ffffff', text: '#101B2D', line: '#E5E9F1' };
    const make = (tag, css, text) => {
      const node = document.createElement(tag);
      node.style.cssText = css;
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const box = make('dialog', `box-sizing:border-box;width:min(340px,calc(100vw - 40px));margin:auto;padding:20px;border:1px solid ${c.line};border-radius:18px;background:${c.card};color:${c.text};box-shadow:0 20px 50px rgba(16,27,45,.3);font:14px/1.55 system-ui,sans-serif;text-align:left`);
    box.id = 'rk-dialog';
    box.appendChild(make('p', `margin:0 0 16px;color:${c.text};white-space:pre-line;overflow-wrap:anywhere`, String(message)));
    let field = null;
    if (input !== null) {
      field = make('input', `box-sizing:border-box;width:100%;margin:0 0 16px;padding:11px 12px;border:1px solid ${c.line};border-radius:12px;background:transparent;color:${c.text};font:14px system-ui,sans-serif`);
      field.value = input;
      field.readOnly = true;
      field.onfocus = () => field.select();
      box.appendChild(field);
    }
    const row = make('div', 'display:flex;gap:10px');
    const done = value => { box.close(); box.remove(); resolve(value); };
    const button = (label, main, value) => {
      const node = make('button', `flex:1;min-height:46px;border-radius:12px;font:700 14px system-ui,sans-serif;cursor:pointer;border:1px solid ${main ? '#0B5FD0' : c.line};background:${main ? '#0B5FD0' : 'transparent'};color:${main ? '#ffffff' : c.text}`, label);
      node.type = 'button';
      // Gaya halaman sangat kuat, jadi warna tombol dipaksa di sini.
      for (const [prop, val] of Object.entries({ background: main ? '#0B5FD0' : 'transparent', color: main ? '#ffffff' : c.text,
        border: `1px solid ${main ? '#0B5FD0' : c.line}`, 'box-shadow': 'none', 'text-shadow': 'none', transform: 'none', margin: '0' })) node.style.setProperty(prop, val, 'important');
      node.onclick = () => done(value);
      row.appendChild(node);
      return node;
    };
    if (cancel) button('Batal', false, false);
    const ok = button('OK', true, true);
    box.appendChild(row);
    box.addEventListener('cancel', event => { event.preventDefault(); done(false); });
    root.appendChild(box);
    box.showModal();
    ok.focus();
  });
  window.alert = message => { popup(message); };
  window.rakxzConfirm = message => popup(message, { cancel: true });
  window.rakxzCopyBox = (label, value) => popup(label, { input: value });

  // ---------- Tema ----------
  const paintTheme = () => {
    const root = document.documentElement;
    const THEMES = {
      light: { page: '#F4F6FA', card: '#ffffff', tint: '#E8F1FE', line: '#E5E9F1', text: '#101B2D', muted: '#5C6A80', primary: '#0B5FD0', hero: '#0B3D91',
        floating: 'rgba(255,255,255,.97)', red: '#dc2626', green: '#15803d', blue: '#0B5FD0', yellow: '#b45309',
        shadow: '0 1px 2px rgba(16,27,45,.04), 0 6px 16px rgba(16,27,45,.05)' },
      dark: { page: '#0f172a', card: '#1e293b', tint: '#1e3a5f', line: '#334155', text: '#f1f5f9', muted: '#94a3b8', primary: '#93c5fd', hero: '#0B3D91',
        floating: 'rgba(15,23,42,.97)', red: '#fca5a5', green: '#86efac', blue: '#93c5fd', yellow: '#fde68a',
        shadow: '0 8px 24px rgba(0,0,0,.35)' },
    };
    let theme = THEMES[dark ? 'dark' : 'light'];
    const style = document.createElement('style');
    style.id = 'rk-glass-style';
    root.appendChild(style);
    const base = () => {
      theme = THEMES[dark ? 'dark' : 'light'];
      root.style.setProperty('background', theme.page, 'important');
      document.body.style.setProperty('background', theme.page, 'important');
      style.textContent = `
        html{color-scheme:${dark ? 'dark' : 'light'}}
        body *{transition-property:transform,opacity,visibility!important;text-shadow:none!important}
        html:not(#_):not(#__):not(#___) body ::placeholder{color:${theme.muted}!important;opacity:1!important}
      `;
    };
    base();

    const parse = value => {
      const m = /rgba?\(([^)]+)\)/.exec(value || '');
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, d = max - min;
      let h = 0;
      if (d) {
        const [x, y, z] = [r / 255, g / 255, b / 255];
        h = 60 * (max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4);
      }
      return { a, h, s: d ? d / (1 - Math.abs(max + min - 1) || 1) : 0, chroma: d, lum: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 };
    };

    const changed = new Map(); // elemen -> properti yang kita ubah
    // Latar dan warna teks elemen yang sedang memuat dibiarkan, supaya kilaunya terlihat.
    const shining = (el, prop) => !separate && el.hasAttribute('data-rk-wait') && /^(background|color|-webkit-text-fill-color|text-shadow)/.test(prop);
    const SKIP = /^(IMG|VIDEO|CANVAS|IFRAME|SCRIPT|STYLE|SOURCE|BR|META|LINK)$/;
    const skip = el => SKIP.test(el.tagName) || el.closest('.acc,#rk-nav,.home-hero,.home-ico,#buy,.badge,#rk-theme,#rk-dl,#rakxzEmergencyLockdown,[class*="qr" i],[id*="qr" i]');

    const restore = el => {
      const list = changed.get(el);
      if (!list) return;
      for (const [prop, old, priority, mine] of list) {
        if (el.style.getPropertyValue(prop) !== mine) continue; // sudah diubah halaman
        if (old) el.style.setProperty(prop, old, priority); else el.style.removeProperty(prop);
      }
      el.removeAttribute('data-rk');
      changed.delete(el);
    };

    // Warna latar pengganti menurut warna asli. solid = berwarna penuh, teksnya putih.
    const surface = (el, cs) => {
      const c = parse(cs.backgroundColor);
      const gradient = cs.backgroundImage.includes('gradient') && !cs.backgroundImage.includes('url(');
      let color = c && c.a > 0.2 ? c : null;
      if (!color && gradient) color = parse(cs.backgroundImage);
      if (!color) return null;
      const full = el === document.body || (el.offsetWidth >= innerWidth * 0.98 && el.offsetHeight >= innerHeight * 0.9);
      if (color.chroma > 0.28 && color.lum < 0.93) {
        if (full) return { bg: theme.page };
        if ((color.h >= 35 && color.h <= 65) || (color.h >= 185 && color.h <= 285)) return { bg: '#0B5FD0', solid: true };
        if (color.h >= 90 && color.h <= 170) return { bg: '#15803d', solid: true };
        if (color.h < 25 || color.h > 320) return { bg: '#dc2626', solid: true };
        return { bg: theme.tint };
      }
      if (cs.position === 'fixed' || cs.position === 'sticky') return { bg: theme.floating };
      return { bg: full ? theme.page : theme.card };
    };

    const paint = scope => {
      const elements = [scope, ...scope.querySelectorAll('*')].filter(el => el.style && el !== root && !skip(el));
      elements.forEach(restore);
      // Baca semua warna asli dulu, baru diubah, supaya warisan warna tidak terbaca ganda.
      const plan = elements.map(el => {
        const cs = getComputedStyle(el);
        return { el, cs: { color: cs.color, shadow: cs.boxShadow, fill: cs.fill, stroke: cs.stroke,
          borders: ['top', 'right', 'bottom', 'left'].map(side => [side, parseFloat(cs.getPropertyValue(`border-${side}-width`)), cs.getPropertyValue(`border-${side}-color`)]) },
          look: surface(el, { position: cs.position, backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage }) };
      });
      for (const { el, look } of plan) if (look) el.setAttribute('data-rk', look.solid ? 'solid' : 'surface');

      const onSolid = el => {
        for (let n = el; n && n !== root; n = n.parentElement) {
          if (n.dataset?.rk) return n.dataset.rk === 'solid';
        }
        return false;
      };
      // Warna teks: netral jadi teks utama atau redup, warna bermakna dipertahankan ronanya.
      const ink = c => {
        if (c.chroma <= 0.3) return c.lum > 0.38 && c.lum < 0.72 ? theme.muted : theme.text;
        if (c.h < 25 || c.h > 320) return theme.red;
        if (c.h >= 90 && c.h <= 170) return theme.green;
        if (c.h >= 25 && c.h < 90) return theme.yellow;
        return theme.blue;
      };

      for (const { el, cs, look } of plan) {
        const list = [];
        const set = (prop, value) => {
          if (shining(el, prop)) return;
          const old = el.style.getPropertyValue(prop), priority = el.style.getPropertyPriority(prop);
          el.style.setProperty(prop, value, 'important');
          list.push([prop, old, priority, el.style.getPropertyValue(prop)]);
        };
        if (look) {
          set('background-color', look.bg);
          set('background-image', 'none');
        }
        const solid = onSolid(el);
        const text = parse(cs.color);
        if (text && text.a > 0.3) set('color', solid ? '#ffffff' : ink(text));
        for (const [side, width, color] of cs.borders) {
          const c = parse(color);
          if (width && c && c.a > 0.2) set(`border-${side}-color`, look?.solid ? look.bg : theme.line);
        }
        if (cs.shadow !== 'none') set('box-shadow', look ? theme.shadow : 'none');
        if (el instanceof SVGElement) {
          for (const prop of ['fill', 'stroke']) {
            const c = parse(cs[prop]);
            if (c && c.a > 0.3) set(prop, solid ? '#ffffff' : ink(c));
          }
        }
        if (list.length) changed.set(el, list);
      }
    };

    // Pengaturan tema di halaman Profil.
    const themeCard = () => {
      if (!/^\/profile(\.html)?\/?$/.test(location.pathname) || document.getElementById('rk-theme') || document.querySelector('.acc')) return;
      const first = document.querySelector('.profile-card, main section, main > div');
      if (!first) return;
      const card = document.createElement('section');
      card.id = 'rk-theme';
      const draw = () => {
        card.style.cssText = `box-sizing:border-box;margin:0 0 16px;padding:18px;border-radius:16px;font-family:inherit;` +
          `background:${theme.card};color:${theme.text};border:1px solid ${theme.line};box-shadow:${theme.shadow}`;
        card.innerHTML = `<b style="display:block;font-size:16px;margin-bottom:4px;color:${theme.text}!important">Tema tampilan</b>` +
          `<span style="display:block;font-size:13px;color:${theme.muted};margin-bottom:12px">Pilih tampilan yang nyaman di mata Anda.</span>` +
          '<div style="display:flex;gap:10px">' + [['light', 'Terang'], ['dark', 'Gelap']].map(([key, label]) => {
            const on = (key === 'dark') === dark;
            return `<button type="button" data-theme="${key}" aria-pressed="${on}" style="flex:1;min-height:46px;border-radius:12px;font:700 14px inherit;font-family:inherit;` +
              `background:${on ? '#0B5FD0' : 'transparent'};color:${on ? '#ffffff' : theme.text};border:1px solid ${on ? '#0B5FD0' : theme.line}">${label}</button>`;
          }).join('') + '</div>';
        // Gaya halaman sangat kuat, jadi warna tombol pilihan dipaksa di sini.
        card.querySelectorAll('button[data-theme]').forEach(button => {
          const on = button.getAttribute('aria-pressed') === 'true';
          button.style.setProperty('background', on ? '#0B5FD0' : 'transparent', 'important');
          button.style.setProperty('color', on ? '#ffffff' : theme.text, 'important');
          button.style.setProperty('border', `1px solid ${on ? '#0B5FD0' : theme.line}`, 'important');
          button.style.setProperty('box-shadow', 'none', 'important');
        });
      };
      card.addEventListener('click', event => {
        const button = event.target.closest('button[data-theme]');
        if (!button) return;
        window.__rakxzDark = button.dataset.theme === 'dark';
      });
      draw();
      first.parentNode.insertBefore(card, first);
      redrawCard = draw;
    };

    // Alat yang tidak disediakan di aplikasi (chat/panggilan/story palsu dan pesan massal).
    const hidden = ['nokia', 'iqc', 'iqcdark', 'ttqc', 'qcwa', 'igstory', 'fakecall', 'ngl'];
    if (inApp && location.pathname.startsWith('/tools')) {
      const hide = document.createElement('style');
      hide.textContent = hidden.map(id => `a[href="#/${id}"]`).join(',') + '{display:none!important}';
      root.appendChild(hide);
      const guard = () => { if (hidden.includes(location.hash.replace(/^#\/?/, '').split(/[/?]/)[0])) location.replace('#/'); };
      addEventListener('hashchange', guard);
      guard();
    }

    // Aksen tema Biru Safir di atas warna dasar.
    const decorate = () => {
      const set = (selector, styles) => document.querySelectorAll(selector).forEach(el => {
        for (const [prop, value] of Object.entries(styles)) if (!shining(el, prop)) el.style.setProperty(prop, value, 'important');
      });
      const ink = color => ({ color, '-webkit-text-fill-color': color });
      set('.dash-balance,.deposit-card .balance', { background: theme.hero, 'border-color': theme.hero });
      set('.dash-balance *,.deposit-card .balance *,.deposit-card .balance', ink('#ffffff'));
      set('.dash-balance *:not(.dash-deposit-btn),.deposit-card .balance *', { background: 'transparent' });
      set('.dash-balance .dash-deposit-btn', { background: '#ffffff', 'border-color': '#ffffff', ...ink('#0B3D91') });
      for (const el of document.querySelectorAll('main span,main p,main div,main small,main .eyebrow')) {
        if (el.hasAttribute('data-rk-wait') || el.closest('#rk-theme,.dash-balance,.balance,.download-hero')) continue;
        const r = el.getBoundingClientRect();
        if (!r.height || r.height >= 34 || !(parseFloat(getComputedStyle(el).letterSpacing) > 1) && !el.classList.contains('rk-badge')) continue;
        if (!el.classList.contains('rk-badge')) el.classList.add('rk-badge');
        for (const [prop, value] of Object.entries({ background: theme.tint, width: 'fit-content', ...ink(theme.primary) })) el.style.setProperty(prop, value, 'important');
      }
      set('.dash-welcome', { background: 'transparent', 'box-shadow': 'none' });
      set('.rks-brand,.rks-brand *', ink(theme.text));
      set('.rks-brand span', ink(theme.primary));
      set('.rks-menu-btn,.rks-profile', { background: theme.card, color: theme.text });
      set('.rks-menu-btn,.rks-profile', { 'border-color': theme.line });
      set('.rks-menu-btn *,.rks-profile *', { color: theme.text, stroke: theme.text });
      set('.rks-balance', { background: theme.tint, ...ink(theme.primary) });
      set('.category-icon,.dash-icon', { background: theme.tint, color: theme.primary });
      set('.category-icon svg,.dash-icon svg', { color: theme.primary });
      set('.dash-icon svg', { stroke: theme.primary });
      const main = document.querySelector('main');
      if (main && document.getElementById('rakxzGlobalBack') && !/dashboard|produk/.test(location.pathname)) {
        let back = document.getElementById('rk-back');
        if (!back) {
          back = document.createElement('a');
          back.id = 'rk-back';
          back.href = '#';
          back.textContent = '‹ Kembali';
          back.addEventListener('click', event => { event.preventDefault(); document.getElementById('rakxzGlobalBack')?.click(); });
          main.before(back);
        }
        back.style.setProperty('color', theme.primary, 'important');
      }
    };

    const queue = new Set();
    let timer;
    const observer = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === 'attributes') queue.add(r.target);
        else if ([...r.addedNodes].some(n => n.nodeType === 1)) queue.add(r.target);
      }
      if (queue.size && !timer) timer = setTimeout(flush, 50);
    });
    const watch = () => observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'hidden', 'open', 'disabled', 'aria-selected', 'aria-expanded', 'aria-pressed', 'data-rk-wait'] });
    const flush = () => {
      timer = null;
      const targets = [...queue].filter(el => el.isConnected);
      queue.clear();
      targets.filter(el => !targets.some(other => other !== el && other.contains(el))).forEach(paint);
      for (const el of changed.keys()) if (!el.isConnected) changed.delete(el);
      decorate();
    };

    repaint = () => {
      base();
      paint(document.body);
      decorate();
      redrawCard?.();
    };
    themeCard();
    paint(document.body);
    decorate();
    watch();
  };


  const start = () => {
    const layout = document.createElement('link');
    layout.rel = 'stylesheet';
    layout.href = '/safir.css?v=391';
    layout.onload = layout.onerror = () => {
      try { paintTheme(); } catch (error) { console.error(error); }
      painted();
    };
    document.head.appendChild(layout);
    if (!separate) {
      document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/halus.css?v=395' }));
    }
  };
  if (document.body && document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
