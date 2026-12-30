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
      loaderColors();
      waitColors();
      repaint?.();
      window.RakxzTheme?.postMessage(dark ? 'dark' : 'light');
    },
  });
  try { localStorage.setItem('rk_dark', dark ? '1' : '0'); } catch (_) {}
  window.RakxzTheme?.postMessage(dark ? 'dark' : 'light');

  // ---------- Layar loading ----------
  const loader = document.createElement('div');
  loader.id = 'rk-loader';
  loader.setAttribute('role', 'status');
  loader.setAttribute('aria-label', 'Memuat halaman');
  loader.innerHTML = `<style>
#rk-loader{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:var(--rk-bg)!important;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;transition:opacity .35s ease}
#rk-loader.rk-out{opacity:0;pointer-events:none}
#rk-loader *{box-sizing:border-box;margin:0;padding:0}
#rk-loader .rk-gyro{position:relative;width:176px;height:176px}
#rk-loader svg{position:absolute;inset:0;width:100%;height:100%;fill:none;overflow:visible}
#rk-loader .rk-hex{transform-origin:88px 88px;animation:rk-spin 9s linear infinite}
#rk-loader .rk-rings{transform-origin:88px 88px;animation:rk-spin 6s linear infinite reverse}
#rk-loader .rk-logo{position:absolute;left:56px;top:56px;width:64px;height:64px;border-radius:18px;animation:rk-beat 1.4s ease-in-out infinite}
#rk-loader .rk-name{display:flex;gap:1px;font-size:20px;font-weight:800;letter-spacing:2px;color:var(--rk-text)!important;perspective:300px}
#rk-loader .rk-name b{color:inherit!important;font-weight:800;white-space:pre;animation:rk-flip 2.2s ease-in-out infinite}
#rk-loader .rk-eq{display:flex;align-items:center;gap:6px;height:22px}
#rk-loader .rk-eq i{display:block;width:6px;height:22px;border-radius:6px;background:#1e88e5!important;animation:rk-eq .9s ease-in-out infinite}
#rk-loader .rk-slow{display:none;flex-direction:column;align-items:center;gap:10px;padding:0 24px;text-align:center;font-size:13px;color:var(--rk-text)!important}
#rk-loader.rk-late .rk-slow{display:flex}
#rk-loader button{min-width:190px;min-height:44px;border-radius:12px;border:1px solid #1e88e5;font:700 14px system-ui,sans-serif;cursor:pointer;background:#1e88e5!important;color:#fff!important}
#rk-loader button+button{background:transparent!important;color:var(--rk-text)!important}
@keyframes rk-spin{to{transform:rotate(360deg)}}
@keyframes rk-beat{50%{transform:scale(1.1)}}
@keyframes rk-flip{0%,55%,100%{transform:rotateY(0)}30%{transform:rotateY(360deg);color:#1e88e5}}
@keyframes rk-eq{0%,100%{transform:scaleY(.3);opacity:.45}50%{transform:scaleY(1);opacity:1}}
</style>
<div class="rk-gyro">
  <svg viewBox="0 0 176 176">
    <polygon class="rk-hex" points="88,4 160.7,46 160.7,130 88,172 15.3,130 15.3,46" stroke="#64b5f6" stroke-width="1.5" stroke-dasharray="26 16" opacity=".7"/>
    <g class="rk-rings">${[0, 60, 120].map((angle, i) => `<g transform="rotate(${angle} 88 88)">
      <ellipse cx="88" cy="88" rx="76" ry="29" stroke="#1e88e5" stroke-width="1.6" opacity=".45"/>
      <circle r="5" fill="#1e88e5"><animateMotion dur="${(1.5 + i * 0.35).toFixed(2)}s" repeatCount="indefinite" path="M164 88A76 29 0 1 1 12 88A76 29 0 1 1 164 88"/></circle></g>`).join('')}</g>
  </svg>
  <img class="rk-logo" src="/images/app-logo.png" alt="">
</div>
<div class="rk-name">${[...'RAKXZ STORE'].map((c, i) => `<b style="animation-delay:${(i * 0.09).toFixed(2)}s">${c}</b>`).join('')}</div>
<div class="rk-eq">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i style="animation-delay:${(i * 0.1).toFixed(1)}s"></i>`).join('')}</div>
<div class="rk-slow">
  <span>Koneksi sedang lambat, halaman masih dimuat.</span>
  <button type="button" data-rk="reload">Muat ulang</button>
  <button type="button" data-rk="show">Tampilkan sekarang</button>
</div>`;
  const loaderColors = () => {
    loader.style.setProperty('--rk-bg', dark ? '#0f172a' : '#ffffff');
    loader.style.setProperty('--rk-text', dark ? '#f1f5f9' : '#111827');
    root.style.setProperty('background', dark ? '#0f172a' : '#ffffff', 'important');
  };
  // Animasi penuh hanya saat website atau aplikasi baru dibuka.
  // Pindah halaman sesudahnya memakai kerangka berkilau di tiap kolom.
  let opening = true;
  try { opening = !sessionStorage.getItem('rk_opened'); } catch (_) {}

  const shimmer = document.createElement('style');
  shimmer.textContent = `
#rk-sk{position:fixed;inset:0;z-index:2147482000;overflow:hidden;background:var(--rk-bg)}
#rk-sk .rk-box{position:absolute;box-sizing:border-box;overflow:hidden;background:var(--rk-card);border:1px solid var(--rk-line)}
#rk-sk .rk-box i{position:absolute;left:12px;height:10px;border-radius:6px}
#rk-sk .rk-box i,#rk-sk .rk-box.rk-solid,[data-rk-wait]{background-image:linear-gradient(100deg,var(--rk-base) 30%,var(--rk-shine) 50%,var(--rk-base) 70%)!important;background-size:220% 100%!important;animation:rk-shine 1.1s linear infinite}
[data-rk-wait]{-webkit-text-fill-color:transparent!important;border-radius:8px}
input[data-rk-wait],select[data-rk-wait]{animation:rk-pulse 1s ease-in-out infinite}
#rk-sk .rk-slow{position:absolute;left:16px;right:16px;bottom:16px;display:none;justify-content:center;gap:10px}
#rk-sk.rk-late .rk-slow{display:flex}
#rk-sk button{min-height:44px;padding:0 18px;border-radius:12px;border:0;background:#1e88e5;color:#fff;font:700 14px system-ui,sans-serif}
@keyframes rk-shine{from{background-position:120% 0}to{background-position:-100% 0}}
@keyframes rk-pulse{50%{opacity:.45}}`;
  root.appendChild(shimmer);
  const waitColors = () => {
    const colors = dark
      ? { bg: '#0f172a', card: '#1e293b', line: '#334155', base: '#334155', shine: '#4b5d78' }
      : { bg: '#ffffff', card: '#ffffff', line: '#e2e8f0', base: '#e6ebf2', shine: '#f7f9fc' };
    for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--rk-${name}`, value);
  };

  const sketch = document.createElement('div');
  sketch.id = 'rk-sk';
  sketch.setAttribute('role', 'status');
  sketch.setAttribute('aria-label', 'Memuat halaman');
  sketch.innerHTML = '<div></div><div class="rk-slow"><button type="button" data-rk="reload">Muat ulang</button><button type="button" data-rk="show">Tampilkan</button></div>';

  const isColumn = el => {
    const cs = getComputedStyle(el);
    const fill = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor)?.[1].split(/[\s,/]+/).filter(Boolean);
    return parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== 'none' ||
      (!!fill && Number(fill[3] ?? 1) > 0.2 && el !== document.body);
  };
  const columns = () => {
    const found = [];
    const walk = el => {
      for (const child of el.children) {
        if (/^(SCRIPT|STYLE|TEMPLATE|LINK)$/.test(child.tagName)) continue;
        const r = child.getBoundingClientRect();
        const cs = getComputedStyle(child);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
        const visible = r.width >= 40 && r.height >= 28 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
        if (visible && isColumn(child)) {
          const before = found.length;
          if (r.height > innerHeight * 0.5) walk(child);
          if (found.length === before) found.push([r.left, r.top, r.width, Math.min(r.height, innerHeight - r.top), parseFloat(cs.borderTopLeftRadius) || 0]);
        } else {
          walk(child);
        }
        if (found.length > 40) return;
      }
    };
    if (document.body) walk(document.body);
    return found;
  };
  let drawn = '';
  const draw = () => {
    let list = columns();
    if (!list.length) {
      const w = innerWidth - 32;
      list = [[16, 14, w, 44, 12], [16, 80, w, 130, 16], [16, 226, w, 96, 16], [16, 338, w, 160, 16]];
    }
    const key = JSON.stringify(list);
    if (key === drawn) return;
    drawn = key;
    sketch.firstChild.innerHTML = list.map(([x, y, w, h, radius]) => {
      const place = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${Math.min(Math.max(radius, 10), 24)}px`;
      if (h < 64) return `<div class="rk-box rk-solid" style="${place}"></div>`;
      const lines = [[16, 45], [36, 70], [56, 55]].filter(([top]) => top + 20 < h)
        .map(([top, width]) => `<i style="top:${top}px;width:${width}%"></i>`).join('');
      return `<div class="rk-box" style="${place}">${lines}</div>`;
    }).join('');
  };

  loaderColors();
  waitColors();
  if (opening) root.appendChild(loader);
  else {
    root.appendChild(sketch);
    draw();
  }

  // Bagian yang masih menulis "Memuat..." di dalam halaman ikut berkilau.
  const markWaiting = () => {
    const waiting = /^\s*(memuat|mengambil)\b/i;
    for (const el of document.body.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|OPTION)$/.test(el.tagName)) continue;
      const busy = el.tagName === 'INPUT' ? waiting.test(el.placeholder)
        : el.tagName === 'SELECT' ? waiting.test(el.selectedOptions[0]?.text || '')
        : [...el.childNodes].some(node => node.nodeType === 3 && waiting.test(node.textContent));
      if (busy !== el.hasAttribute('data-rk-wait')) el.toggleAttribute('data-rk-wait', busy);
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

  let parsed = document.readyState !== 'loading';
  addEventListener('DOMContentLoaded', () => { parsed = true; lastActivity = Date.now(); }, { once: true });
  let loaded = document.readyState === 'complete';
  let done = false;
  addEventListener('load', () => { loaded = true; lastActivity = Date.now(); });
  const started = Date.now();
  // Hanya gambar yang terlihat di layar yang ditunggu.
  const imagesReady = () => [...document.images].every(image =>
    image.complete || image.loading === 'lazy' || image.getBoundingClientRect().top > innerHeight);

  const reveal = () => {
    if (done) return;
    done = true;
    clearInterval(timer);
    try { repaint?.(); } catch (error) { console.error(error); }
    try { sessionStorage.setItem('rk_opened', '1'); } catch (_) {}
    if (opening) {
      loader.classList.add('rk-out');
      setTimeout(() => loader.remove(), 350);
    } else {
      sketch.remove();
    }
    window.__rakxzReady = true;
    window.RakxzReady?.postMessage('ready');
  };
  const timer = setInterval(() => {
    const age = Date.now() - started;
    if (age > 20000) (opening ? loader : sketch).classList.add('rk-late');
    if (!opening && parsed) draw();
    if (age < (opening ? 900 : 300)) return;
    if (!(opening ? loaded : parsed) || pending || Date.now() - lastActivity < 250) return;
    const checking = root.classList.contains('auth-checking') ||
      (location.pathname.startsWith('/store') && document.body?.classList.contains('auth-checking'));
    if (!document.body || checking || !imagesReady()) return;
    if (opening && document.fonts && document.fonts.status === 'loading') return;
    reveal();
  }, 100);
  for (const layer of [loader, sketch]) {
    layer.addEventListener('click', event => {
      const action = event.target.closest('button')?.dataset.rk;
      if (action === 'reload') location.reload();
      if (action === 'show') reveal();
    });
  }

  // ---------- Tema ----------
  const paintTheme = () => {
    const root = document.documentElement;
    const THEMES = {
      light: { page: '#ffffff', card: '#ffffff', tint: '#eff6ff', line: '#e2e8f0', text: '#111827', muted: '#64748b',
        floating: 'rgba(255,255,255,.97)', red: '#dc2626', green: '#15803d', blue: '#1976d2', yellow: '#b45309',
        shadow: '0 1px 3px rgba(15,23,42,.08), 0 8px 24px rgba(15,23,42,.07)' },
      dark: { page: '#0f172a', card: '#1e293b', tint: '#1e3a5f', line: '#334155', text: '#f1f5f9', muted: '#94a3b8',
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
    const SKIP = /^(IMG|VIDEO|CANVAS|IFRAME|SCRIPT|STYLE|SOURCE|BR|META|LINK)$/;
    const skip = el => SKIP.test(el.tagName) || el.closest('#rk-theme,#rk-loader,#rk-sk,#rk-dl,#rakxzEmergencyLockdown,[class*="qr" i],[id*="qr" i]');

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
        if ((color.h >= 35 && color.h <= 65) || (color.h >= 185 && color.h <= 285)) return { bg: '#1e88e5', solid: true };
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
      if (!/^\/profile(\.html)?\/?$/.test(location.pathname) || document.getElementById('rk-theme')) return;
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
              `background:${on ? '#1e88e5' : 'transparent'};color:${on ? '#ffffff' : theme.text};border:1px solid ${on ? '#1e88e5' : theme.line}">${label}</button>`;
          }).join('') + '</div>';
        // Gaya halaman sangat kuat, jadi warna tombol pilihan dipaksa di sini.
        card.querySelectorAll('button[data-theme]').forEach(button => {
          const on = button.getAttribute('aria-pressed') === 'true';
          button.style.setProperty('background', on ? '#1e88e5' : 'transparent', 'important');
          button.style.setProperty('color', on ? '#ffffff' : theme.text, 'important');
          button.style.setProperty('border', `1px solid ${on ? '#1e88e5' : theme.line}`, 'important');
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
      attributeFilter: ['class', 'hidden', 'open', 'disabled', 'aria-selected', 'aria-expanded', 'aria-pressed'] });
    const flush = () => {
      timer = null;
      const targets = [...queue].filter(el => el.isConnected);
      queue.clear();
      targets.filter(el => !targets.some(other => other !== el && other.contains(el))).forEach(paint);
      for (const el of changed.keys()) if (!el.isConnected) changed.delete(el);
    };

    repaint = () => {
      base();
      paint(document.body);
      redrawCard?.();
    };
    themeCard();
    paint(document.body);
    watch();
  };


  const start = () => { try { paintTheme(); } catch (error) { console.error(error); } };
  if (document.body && document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
