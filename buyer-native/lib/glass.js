// Tema glassmorphism untuk halaman website di dalam aplikasi.
// Hanya warna, bayangan, dan animasi: ukuran dan tata letak tidak disentuh.
(() => {
  if (window.__rakxzGlass) return;
  window.__rakxzGlass = true;

  const run = () => {
    const root = document.documentElement;
    // Gaya halaman memakai selektor sangat kuat, jadi latar dasar dipasang langsung.
    root.style.setProperty('background', '#153e8a', 'important');
    document.body.style.setProperty('background', 'transparent', 'important');
    const style = document.createElement('style');
    style.id = 'rk-glass-style';
    style.textContent = `
      html{background:#153e8a!important;color-scheme:dark}
      body{background:transparent!important}
      body *{transition-property:transform,opacity,visibility!important;text-shadow:none!important}
      html:not(#_):not(#__):not(#___) body ::placeholder{color:#b4ccf0!important;opacity:1!important}
      #rk-bg{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none}
      .rk-ripple{position:fixed;z-index:2147483647;width:90px;height:90px;margin:-45px 0 0 -45px;border-radius:50%;pointer-events:none;border:2px solid #cfe4ff;animation:rk-ripple .55s ease-out forwards}
      @keyframes rk-ripple{from{transform:scale(.15);opacity:1}to{transform:scale(1.2);opacity:0}}
      @media (prefers-reduced-motion:reduce){.rk-ripple{animation:none!important}}
    `;
    root.appendChild(style);

    // Latar "tata surya": planet-planet mengorbit planet bercincin, dengan bintang berkelip.
    const bg = document.createElement('canvas');
    bg.id = 'rk-bg';
    bg.setAttribute('aria-hidden', 'true');
    root.appendChild(bg);
    const ctx = bg.getContext('2d');
    let W = 0, H = 0;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      bg.width = W * ratio; bg.height = H * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const TAU = Math.PI * 2;
    const frac = v => v - Math.floor(v);
    const circle = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    // jari-jari orbit, ukuran planet, putaran per 24 detik, posisi awal, warna, warna bayangan
    const PLANETS = [
      [0.27, 0.022, 4, 0.0, '#ffd48a', '#e09b45'],
      [0.39, 0.034, 3, 2.2, '#8fd0ff', '#4a93e0'],
      [0.52, 0.027, 2, 4.1, '#ff9d8a', '#d85f55'],
      [0.66, 0.046, 1, 1.1, '#b9e4c9', '#68ad8a']];
    const FLAT = 0.42, LEAN = -0.3;
    const planet = (x, y, r, color, shade) => {
      circle(x, y, r * 1.9, 'rgba(156,201,255,.12)');
      circle(x, y, r, shade);
      circle(x - r * 0.22, y - r * 0.22, r * 0.74, color);
      circle(x - r * 0.38, y - r * 0.4, r * 0.2, 'rgba(255,255,255,.75)');
    };
    const draw = t => { // t: 0..1, satu putaran 24 detik
      ctx.clearRect(0, 0, W, H);
      for (let n = 0; n < 46; n++) { // bintang berkelip
        const glow = 0.5 + 0.5 * Math.sin(t * TAU * 8 + n * 2.4);
        circle(W * frac(n * 0.618 + 0.05), H * frac(n * 0.414 + 0.02), 0.6 + glow, `rgba(224,242,255,${0.12 + 0.45 * glow})`);
      }
      const cx = W / 2, cy = H * 0.42, core = W * 0.13;
      const point = (radius, a) => {
        const x = W * radius * Math.cos(a), y = W * radius * FLAT * Math.sin(a);
        return [cx + x * Math.cos(LEAN) - y * Math.sin(LEAN), cy + x * Math.sin(LEAN) + y * Math.cos(LEAN)];
      };
      PLANETS.forEach(([radius]) => {
        ctx.strokeStyle = 'rgba(156,201,255,.24)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(cx, cy, W * radius, W * radius * FLAT, LEAN, 0, TAU); ctx.stroke();
      });
      const moving = PLANETS.map(([radius, size, speed, start, color, shade]) => {
        const a = t * TAU * speed + start;
        return { radius, a, r: W * size, color, shade, front: Math.sin(a) >= 0 };
      });
      const show = body => {
        for (let k = 14; k >= 1; k--) { // ekor cahaya
          const [x, y] = point(body.radius, body.a - k * 0.045);
          circle(x, y, body.r * (1 - k / 16) * 0.55, `rgba(224,242,255,${0.34 * (1 - k / 15)})`);
        }
        const [x, y] = point(body.radius, body.a);
        planet(x, y, body.r, body.color, body.shade);
        if (body.radius > 0.6) { // bulan
          const m = t * TAU * 8;
          circle(x + body.r * 1.9 * Math.cos(m), y + body.r * 0.9 * Math.sin(m), body.r * 0.26, '#e0f2ff');
        }
      };
      const ring = (from, to) => {
        ctx.strokeStyle = 'rgba(224,242,255,.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(cx, cy, core * 1.75, core * 0.5, LEAN, from, to); ctx.stroke();
        ctx.strokeStyle = 'rgba(156,201,255,.35)'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(cx, cy, core * 1.48, core * 0.42, LEAN, from, to); ctx.stroke();
      };
      moving.filter(p => !p.front).forEach(show);
      ring(Math.PI, TAU);
      circle(cx, cy, core * 1.35, 'rgba(96,165,250,.16)');
      circle(cx, cy, core, '#2f6fd0');
      circle(cx - core * 0.16, cy - core * 0.16, core * 0.8, '#4f97ee');
      circle(cx - core * 0.34, cy - core * 0.36, core * 0.3, 'rgba(255,255,255,.35)');
      ring(0, Math.PI);
      moving.filter(p => p.front).forEach(show);
    };
    resize();
    addEventListener('resize', resize);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let last = 0;
    const loop = now => { // 30 fps cukup dan hemat baterai
      if (now - last >= 33) { last = now; draw(frac(now / 24000)); }
      if (!reduced.matches) requestAnimationFrame(loop);
    };
    draw(0);
    if (!reduced.matches) requestAnimationFrame(loop);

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
        // Warna datar tanpa gradasi. Kuning dan biru website jadi biru terang.
        if ((base.h >= 35 && base.h <= 65) || (base.h >= 185 && base.h <= 285)) return { bg: '#2f7de8' };
        if (base.h >= 90 && base.h <= 170) return { bg: '#15803d' };
        if (base.h < 25 || base.h > 320) return { bg: '#d92d48' };
        return { bg: 'rgba(96,165,250,.34)' };
      }
      if (floating) return { bg: 'rgba(17,50,116,.95)', blur: true };
      if (el === document.body || (el.offsetWidth >= innerWidth * 0.98 && el.offsetHeight >= innerHeight * 0.9)) return { bg: 'transparent' };
      if (base.lum > 0.6) return { bg: 'rgba(36,90,180,.55)' };
      return { bg: 'rgba(9,32,84,.62)' };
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
      for (const { el, look } of plan) if (look && look.bg !== 'transparent') el.setAttribute('data-rk', 'dark');

      // Semua permukaan gelap, jadi teks gelap dibuat terang dengan rona yang sama.
      const light = c => {
        if (c.chroma <= 0.3) return '#ffffff';
        if (c.h < 25 || c.h > 320) return '#ffb3bd';
        if (c.h >= 90 && c.h <= 170) return '#a7f3c0';
        if (c.h >= 25 && c.h < 90) return '#fde68a';
        return '#cfe4ff';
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
          if (look.blur) { set('backdrop-filter', 'blur(14px)'); set('-webkit-backdrop-filter', 'blur(14px)'); }
        }
        const text = parse(cs.color);
        if (text && text.a > 0.3 && text.lum < 0.82) set('color', light(text));
        for (const [side, width, color] of cs.borders) {
          const c = parse(color);
          if (width && c && c.a > 0.2 && (c.chroma < 0.28 || c.lum < 0.5)) set(`border-${side}-color`, 'rgba(156,201,255,.42)');
        }
        if (cs.shadow !== 'none') set('box-shadow', look ? '0 10px 26px rgba(3,14,45,.35), inset 0 1px 0 rgba(255,255,255,.14)' : '0 5px 14px rgba(3,14,45,.3)');
        if (el instanceof SVGElement) {
          for (const prop of ['fill', 'stroke']) {
            const c = parse(cs[prop]);
            if (c && c.a > 0.3 && c.lum < 0.82) set(prop, light(c));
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
