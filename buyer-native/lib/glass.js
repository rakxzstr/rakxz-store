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
      #rk-bg{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none}
      .rk-ripple{position:fixed;z-index:2147483647;width:90px;height:90px;margin:-45px 0 0 -45px;border-radius:50%;pointer-events:none;border:2px solid #0ea5e9;animation:rk-ripple .55s ease-out forwards}
      @keyframes rk-ripple{from{transform:scale(.15);opacity:1}to{transform:scale(1.2);opacity:0}}
      @media (prefers-reduced-motion:reduce){.rk-ripple{animation:none!important}}
    `;
    root.appendChild(style);

    // Latar rapi: kisi halus, cahaya berjalan di garis kisi, busur di sudut, dan ombak lembut. Warna datar.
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
    const TAU = Math.PI * 2, STEP = 36;
    const frac = v => v - Math.floor(v);
    const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const circle = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    const arc = (x, y, r, from, to, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, r, from, to); ctx.stroke();
    };
    const draw = t => { // t: 0..1, satu putaran 24 detik
      ctx.clearRect(0, 0, W, H);
      const left = (W % STEP) / 2;
      for (let x = left; x <= W; x += STEP) rect(x, 0, 1, H, 'rgba(2,132,199,.09)');
      for (let y = STEP; y < H; y += STEP) rect(0, y, W, 1, 'rgba(2,132,199,.09)');
      for (let x = left; x <= W; x += STEP * 2)
        for (let y = STEP; y < H; y += STEP * 2) circle(x + 0.5, y + 0.5, 1.6, 'rgba(2,132,199,.28)');
      const columns = Math.floor(W / STEP);
      [0.2, 0.5, 0.8].forEach((place, n) => { // tiga cahaya, bergiliran teratur
        const x = left + STEP * Math.round(columns * place);
        const head = frac(t * 3 + n / 3) * (H + 160);
        for (let k = 0; k < 14; k++) rect(x - 0.5, head - (k + 1) * 9, 2, 9, `rgba(2,132,199,${0.55 * (1 - k / 14)})`);
        circle(x + 0.5, head, 3, '#0ea5e9');
      });
      [0.3, 0.45, 0.6].forEach((size, n) => { // busur di sudut kanan atas
        const r = W * size, sweep = Math.PI / 2 + (0.5 - 0.5 * Math.cos(t * TAU * 2 + n * 0.9)) * (Math.PI / 2 - 0.5);
        arc(W, 0, r, Math.PI / 2, Math.PI, 'rgba(2,132,199,.14)', 1.5);
        arc(W, 0, r, sweep, sweep + 0.5, 'rgba(2,132,199,.55)', 3);
      });
      [[0.80, 16, 1, 1, 0, 0.20], [0.85, 20, 1.3, -1, 2, 0.26], [0.91, 14, 1.6, 2, 4, 0.34]]
        .forEach(([level, height, waves, speed, shift, alpha]) => { // ombak
          const crest = x => H * level + height * Math.sin(x / W * TAU * waves + t * TAU * speed + shift);
          ctx.beginPath();
          for (let x = 0; x < W + 8; x += 8) x ? ctx.lineTo(x, crest(x)) : ctx.moveTo(x, crest(x));
          ctx.strokeStyle = `rgba(2,132,199,${alpha + 0.12})`; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.lineTo(W + 8, H); ctx.lineTo(0, H); ctx.closePath();
          ctx.fillStyle = `rgba(125,211,252,${alpha})`; ctx.fill();
        });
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
        // Warna datar tanpa gradasi. Kuning dan biru website jadi biru muda.
        if ((base.h >= 35 && base.h <= 65) || (base.h >= 185 && base.h <= 285)) return { bg: '#7dd3fc', ink: true };
        if (base.h >= 90 && base.h <= 170) return { bg: '#86efac', ink: true };
        if (base.h < 25 || base.h > 320) return { bg: '#e0364c', white: true };
        return { bg: 'rgba(125,211,252,.45)', ink: true };
      }
      if (floating) return { bg: 'rgba(240,250,255,.92)', blur: true };
      if (el === document.body || (el.offsetWidth >= innerWidth * 0.98 && el.offsetHeight >= innerHeight * 0.9)) return { bg: 'transparent' };
      if (base.lum > 0.6) return { bg: 'rgba(255,255,255,.55)' };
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
