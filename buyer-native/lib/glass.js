// Tema glassmorphism untuk halaman website di dalam aplikasi.
// Hanya warna, bayangan, dan animasi: ukuran dan tata letak tidak disentuh.
(() => {
  if (window.__rakxzGlass) return;
  window.__rakxzGlass = true;

  const run = () => {
    const root = document.documentElement;
    // Gaya halaman memakai selektor sangat kuat, jadi latar dasar dipasang langsung.
    root.style.setProperty('background', '#d7f0fd', 'important');
    document.body.style.setProperty('background', 'transparent', 'important');
    const style = document.createElement('style');
    style.id = 'rk-glass-style';
    style.textContent = `
      html{background:#d7f0fd!important;color-scheme:light}
      body{background:transparent!important}
      body *{transition-property:transform,opacity,visibility!important;text-shadow:none!important}
      ::placeholder{color:#5b7488!important;opacity:1!important}
      #rk-bg{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
      #rk-bg i{position:absolute;display:block;border-radius:50%;will-change:transform}
      #rk-bg .orb{width:70vmax;height:70vmax}
      #rk-bg .o1{left:-34vmax;top:-26vmax;background:rgba(125,211,252,.45);animation:rk-a 14s ease-in-out infinite alternate}
      #rk-bg .o2{right:-42vmax;top:28vh;background:rgba(186,230,253,.75);animation:rk-b 18s ease-in-out infinite alternate}
      #rk-bg .o3{left:-30vmax;bottom:-42vmax;background:rgba(56,189,248,.28);animation:rk-a 22s ease-in-out infinite alternate-reverse}
      #rk-bg .grid{inset:0;border-radius:0;opacity:.13;background-color:transparent;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34'%3E%3Cpath d='M34 0H0V34' fill='none' stroke='%230284c7'/%3E%3C/svg%3E")}
      #rk-bg .scan{left:0;right:0;top:-4px;height:2px;border-radius:0;background:rgba(14,165,233,.45);animation:rk-scan 7s linear infinite}
      #rk-bg .dot{width:5px;height:5px;bottom:-10px;background:#0ea5e9;animation:rk-up linear infinite}
      .rk-ripple{position:fixed;z-index:2147483647;width:90px;height:90px;margin:-45px 0 0 -45px;border-radius:50%;pointer-events:none;border:2px solid #0ea5e9;animation:rk-ripple .55s ease-out forwards}
      @keyframes rk-a{to{transform:translate3d(18vmax,12vmax,0) scale(1.15)}}
      @keyframes rk-b{to{transform:translate3d(-16vmax,18vmax,0) scale(.85)}}
      @keyframes rk-scan{to{transform:translate3d(0,160vh,0)}}
      @keyframes rk-up{0%{transform:translate3d(0,0,0);opacity:0}15%{opacity:.9}100%{transform:translate3d(30px,-105vh,0);opacity:0}}
      @keyframes rk-ripple{from{transform:scale(.15);opacity:1}to{transform:scale(1.2);opacity:0}}
      @media (prefers-reduced-motion:reduce){#rk-bg i,.rk-ripple{animation:none!important}}
    `;
    root.appendChild(style);

    const bg = document.createElement('div');
    bg.id = 'rk-bg';
    bg.setAttribute('aria-hidden', 'true');
    const add = (cls, css) => { const i = document.createElement('i'); i.className = cls; if (css) i.style.cssText = css; bg.appendChild(i); };
    ['orb o1', 'orb o2', 'orb o3', 'grid', 'scan'].forEach(c => add(c));
    for (let n = 0; n < 12; n++) add('dot', `left:${(n * 83) % 100}%;animation-duration:${9 + (n % 5) * 2}s;animation-delay:-${(n * 17) % 13}s`);
    root.appendChild(bg);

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
    const skip = el => SKIP.test(el.tagName) || el.closest('#rk-bg,[class*="qr" i],[id*="qr" i]');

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

    // Warna latar pengganti menurut warna asli.
    const surface = (el, cs) => {
      const c = parse(cs.backgroundColor);
      const gradient = cs.backgroundImage.includes('gradient') && !cs.backgroundImage.includes('url(');
      let base = c && c.a > 0.2 ? c : null;
      if (!base && gradient) base = parse(cs.backgroundImage);
      if (!base) return null;
      const floating = cs.position === 'fixed' || cs.position === 'sticky';
      const colorful = base.chroma > 0.28 && base.lum < 0.93;
      if (colorful) {
        // Warna datar tanpa gradasi. Kuning dan biru website jadi biru muda.
        if ((base.h >= 35 && base.h <= 65) || (base.h >= 185 && base.h <= 285)) return { bg: '#7dd3fc', ink: true };
        if (base.h >= 90 && base.h <= 170) return { bg: '#86efac', ink: true };
        if (base.h < 25 || base.h > 320) return { bg: '#e0364c', white: true };
        return { bg: 'rgba(125,211,252,.45)', ink: true };
      }
      if (floating) return { bg: 'rgba(240,250,255,.92)', blur: true };
      if (el === document.body || (el.offsetWidth >= innerWidth * 0.98 && el.offsetHeight >= innerHeight * 0.9)) return { bg: 'transparent' };
      if (base.lum > 0.6) return { bg: 'rgba(255,255,255,.62)' };
      return { bg: '#0c4a6e', white: true };
    };

    const paint = scope => {
      const elements = [scope, ...scope.querySelectorAll('*')].filter(el => el.style && el !== root && !skip(el));
      elements.forEach(restore);
      // Baca semua warna asli dulu, baru diubah, supaya warisan warna tidak terbaca ganda.
      const plan = elements.map(el => {
        const cs = getComputedStyle(el);
        return { el, cs: { color: cs.color, position: cs.position, shadow: cs.boxShadow, fill: cs.fill, stroke: cs.stroke,
          borders: ['top', 'right', 'bottom', 'left'].map(side => [side, parseFloat(cs.getPropertyValue(`border-${side}-width`)), cs.getPropertyValue(`border-${side}-color`)]) },
          look: surface(el, cs) };
      });
      // Latar gelap atau merah butuh teks putih.
      const whiteBg = new Set(plan.filter(p => p.look?.white).map(p => p.el));
      const onDark = el => {
        for (let n = el; n && n !== root; n = n.parentElement) {
          if (whiteBg.has(n) || n.dataset?.rk === 'dark') return true;
          if (n.dataset?.rk === 'light') return false;
        }
        return false;
      };
      for (const { el, look } of plan) if (look && look.bg !== 'transparent') el.setAttribute('data-rk', look.white ? 'dark' : 'light');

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
          if (look.blur) { set('backdrop-filter', 'blur(14px)'); set('-webkit-backdrop-filter', 'blur(14px)'); }
        }
        const dark = onDark(el);
        const text = parse(cs.color);
        if (dark) set('color', '#ffffff');
        else if (text && text.a > 0.3) {
          // Teks putih di atas biru muda sulit dibaca, jadi digelapkan.
          if (text.lum > 0.75) set('color', '#06283d');
          else if (text.chroma > 0.3 && text.h >= 185 && text.h <= 285) set('color', '#0369a1');
        }
        for (const [side, width, color] of cs.borders) {
          const c = parse(color);
          if (width && c && c.a > 0.2 && (c.chroma < 0.28 || c.lum < 0.2)) set(`border-${side}-color`, 'rgba(2,132,199,.34)');
        }
        if (cs.shadow !== 'none') set('box-shadow', look ? '0 10px 26px rgba(3,105,161,.16), inset 0 1px 0 rgba(255,255,255,.9)' : '0 5px 14px rgba(3,105,161,.14)');
        if (el instanceof SVGElement) {
          for (const prop of ['fill', 'stroke']) {
            const c = parse(cs[prop]);
            if (!c || c.a <= 0.3) continue;
            if (dark) set(prop, '#ffffff');
            else if (c.lum > 0.75) set(prop, '#06283d');
          }
        }
        if (list.length) changed.set(el, list);
      }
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

    paint(document.body);
    watch();

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      [...document.querySelectorAll('[data-rk]')].filter(el => getComputedStyle(el).position !== 'fixed').slice(0, 14)
        .forEach((el, i) => el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: i * 45, fill: 'backwards', easing: 'ease-out' }));
      document.addEventListener('pointerdown', event => {
        if (!event.target.closest('a,button,[role="button"],.tile,select,summary')) return;
        const ring = document.createElement('span');
        ring.className = 'rk-ripple';
        ring.style.cssText = `left:${event.clientX}px;top:${event.clientY}px`;
        root.appendChild(ring);
        setTimeout(() => ring.remove(), 600);
      }, { passive: true, capture: true });
    }
  };

  if (document.body && document.readyState !== 'loading') run();
  else document.addEventListener('DOMContentLoaded', run, { once: true });
})();
