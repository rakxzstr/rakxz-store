// Tema polos terang/gelap untuk halaman website di dalam aplikasi.
// Hanya warna dan bayangan: ukuran dan tata letak tidak disentuh.
(() => {
  if (window.__rakxzGlass) return;
  window.__rakxzGlass = true;

  const run = () => {
    const root = document.documentElement;
    const THEMES = {
      light: { page: '#ffffff', card: '#ffffff', tint: '#eff6ff', line: '#e2e8f0', text: '#111827', muted: '#64748b',
        floating: 'rgba(255,255,255,.97)', red: '#dc2626', green: '#15803d', blue: '#2563eb', yellow: '#b45309',
        shadow: '0 1px 3px rgba(15,23,42,.08), 0 8px 24px rgba(15,23,42,.07)' },
      dark: { page: '#0f172a', card: '#1e293b', tint: '#1e3a5f', line: '#334155', text: '#f1f5f9', muted: '#94a3b8',
        floating: 'rgba(15,23,42,.97)', red: '#fca5a5', green: '#86efac', blue: '#93c5fd', yellow: '#fde68a',
        shadow: '0 8px 24px rgba(0,0,0,.35)' },
    };
    let dark = !!window.__rakxzDark;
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
    const skip = el => SKIP.test(el.tagName) || el.closest('#rk-theme,[class*="qr" i],[id*="qr" i]');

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
        if ((color.h >= 35 && color.h <= 65) || (color.h >= 185 && color.h <= 285)) return { bg: '#2563eb', solid: true };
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
        card.innerHTML = `<b style="display:block;font-size:16px;margin-bottom:4px;color:${theme.text}!important">Tema aplikasi</b>` +
          `<span style="display:block;font-size:13px;color:${theme.muted};margin-bottom:12px">Pilih tampilan yang nyaman di mata Anda.</span>` +
          '<div style="display:flex;gap:10px">' + [['light', 'Terang'], ['dark', 'Gelap']].map(([key, label]) => {
            const on = (key === 'dark') === dark;
            return `<button type="button" data-theme="${key}" aria-pressed="${on}" style="flex:1;min-height:46px;border-radius:12px;font:700 14px inherit;font-family:inherit;` +
              `background:${on ? '#2563eb' : 'transparent'};color:${on ? '#ffffff' : theme.text};border:1px solid ${on ? '#2563eb' : theme.line}">${label}</button>`;
          }).join('') + '</div>';
        // Gaya halaman sangat kuat, jadi warna tombol pilihan dipaksa di sini.
        card.querySelectorAll('button[data-theme]').forEach(button => {
          const on = button.getAttribute('aria-pressed') === 'true';
          button.style.setProperty('background', on ? '#2563eb' : 'transparent', 'important');
          button.style.setProperty('color', on ? '#ffffff' : theme.text, 'important');
          button.style.setProperty('border', `1px solid ${on ? '#2563eb' : theme.line}`, 'important');
          button.style.setProperty('box-shadow', 'none', 'important');
        });
      };
      card.addEventListener('click', event => {
        const button = event.target.closest('button[data-theme]');
        if (!button) return;
        dark = button.dataset.theme === 'dark';
        window.__rakxzDark = dark;
        base();
        paint(document.body);
        draw();
        window.RakxzTheme?.postMessage(button.dataset.theme);
      });
      draw();
      first.parentNode.insertBefore(card, first);
    };

    // Alat yang tidak disediakan di aplikasi (chat/panggilan/story palsu dan pesan massal).
    const hidden = ['nokia', 'iqc', 'iqcdark', 'ttqc', 'qcwa', 'igstory', 'fakecall', 'ngl'];
    if (location.pathname.startsWith('/tools')) {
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

    themeCard();
    paint(document.body);
    watch();
  };

  if (document.body && document.readyState !== 'loading') run();
  else document.addEventListener('DOMContentLoaded', run, { once: true });
})();
