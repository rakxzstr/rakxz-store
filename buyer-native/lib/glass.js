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

    // Latar "jaringan digital": simpul terhubung, heksagon, jalur data, dan radar. Warna datar.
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
    const line = (points, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    };
    const draw = t => { // t: 0..1, satu putaran 24 detik
      ctx.clearRect(0, 0, W, H);
      circle(W * (0.05 + 0.2 * Math.sin(t * TAU)), H * 0.08, W * 0.5, 'rgba(125,211,252,.35)');
      circle(W * (1.02 - 0.2 * Math.sin(t * TAU)), H * 0.6, W * 0.58, 'rgba(186,230,253,.65)');
      for (let n = 0; n < 3; n++) { // radar
        const p = frac(t * 6 + n / 3);
        ctx.strokeStyle = `rgba(2,132,199,${0.42 * (1 - p)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(W * 0.86, H * 0.2, W * 0.55 * p, 0, TAU); ctx.stroke();
      }
      for (let n = 0; n < 6; n++) { // heksagon berputar
        const x = W * frac(n * 0.381 + 0.1) + 18 * Math.sin(t * TAU * 2 + n);
        const y = H * frac(n * 0.618 + 0.15) + 24 * Math.cos(t * TAU * 3 + n * 2);
        const r = 16 + (n % 3) * 11, turn = t * TAU * (n % 2 ? 2 : -2);
        const hex = Array.from({ length: 7 }, (_, k) => [x + r * Math.cos(turn + k * TAU / 6), y + r * Math.sin(turn + k * TAU / 6)]);
        line(hex, 'rgba(2,132,199,.46)', 1.5);
      }
      const nodes = Array.from({ length: 24 }, (_, n) => [
        W * frac(n * 0.618 + 0.07) + 26 * Math.sin(t * TAU * (1 + n % 3) + n),
        H * frac(n * 0.414 + 0.03) + 32 * Math.cos(t * TAU * (1 + n % 2) + n * 1.7)]);
      const reach = W * 0.3;
      nodes.forEach((a, i) => nodes.slice(i + 1).forEach(b => {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d < reach) line([a, b], `rgba(2,132,199,${0.48 * (1 - d / reach)})`, 1);
      }));
      nodes.forEach(([x, y], n) => circle(x, y, 2 + (n % 4 === 0 ? 1.5 : 0), 'rgba(2,132,199,.72)'));
      for (let n = 0; n < 4; n++) { // jalur data dengan paket yang berjalan
        const y = H * (0.18 + n * 0.22), bend = W * (0.3 + 0.12 * n), drop = n % 2 ? -46 : 46;
        const path = [[0, y], [bend, y], [bend + 46, y + drop], [W, y + drop]];
        line(path, 'rgba(2,132,199,.24)', 1.5);
        const at = u => {
          const lengths = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]));
          let left = u * lengths.reduce((a, b) => a + b, 0);
          for (let i = 0; i < lengths.length; i++) {
            if (left <= lengths[i]) return path[i].map((v, k) => v + (path[i + 1][k] - v) * left / lengths[i]);
            left -= lengths[i];
          }
          return path[path.length - 1];
        };
        const head = frac(t * (4 + n) + n * 0.27);
        for (let k = 0; k < 6; k++) {
          const [x, yy] = at(Math.max(0, head - k * 0.018));
          circle(x, yy, 3.4 - k * 0.45, `rgba(14,165,233,${0.9 - k * 0.14})`);
        }
      }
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
