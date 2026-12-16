(() => {
  if (window.__RAKXZ_SPA_ROUTER__) return;
  window.__RAKXZ_SPA_ROUTER__ = true;

  const routes = new Set([
    "/dashboard", "/dashboard.html",
    "/profile", "/profile.html",
    "/history", "/history.html",
    "/deposit", "/deposit.html",
    "/deposit-history", "/deposit-history.html"
  ]);
  let navigationId = 0;
  let navigating = false;
  let activePath = location.pathname;

  document.head.querySelectorAll("style").forEach(style => {
    style.dataset.rakxzPageStyle = "1";
  });
  document.head.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
    if (!link.href.endsWith("/style.css")) link.dataset.rakxzPageCss = "1";
  });

  function supported(url) {
    return url.origin === location.origin && routes.has(url.pathname);
  }

  function pagePath(url) {
    const map = {
      "/dashboard": "/dashboard.html",
      "/profile": "/profile.html",
      "/history": "/history.html",
      "/deposit": "/deposit.html",
      "/deposit-history": "/deposit-history.html"
    };
    return map[url.pathname] || url.pathname;
  }

  function loadScript(src, type) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      if (type === "module") script.type = "module";
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Gagal memuat " + src));
      document.body.appendChild(script);
    });
  }

  async function navigate(target, addHistory = true) {
    const url = new URL(target, location.href);
    if (!supported(url) || navigating) {
      if (!supported(url)) location.href = url.href;
      return;
    }

    if (url.pathname === activePath && url.search === location.search) {
      if (url.hash) location.hash = url.hash;
      return;
    }

    navigating = true;
    document.documentElement.classList.add("rakxz-spa-loading");

    try {
      const response = await fetch(pagePath(url), {
        credentials: "same-origin",
        headers: { "X-Requested-With": "RAKXZ-SPA" }
      });
      if (!response.ok) throw new Error("Halaman tidak tersedia");
      const html = await response.text();
      const nextDoc = new DOMParser().parseFromString(html, "text/html");
      const nextMain = nextDoc.querySelector("body main");
      const currentMain = document.querySelector("body main");
      if (!nextMain || !currentMain) throw new Error("Struktur halaman tidak didukung");

      // Ganti hanya CSS khusus halaman; stylesheet utama tetap aktif.
      document.head.querySelectorAll("style[data-rakxz-page-style]").forEach(el => el.remove());
      nextDoc.head.querySelectorAll("style").forEach(style => {
        const copy = document.createElement("style");
        copy.dataset.rakxzPageStyle = "1";
        copy.textContent = style.textContent;
        document.head.appendChild(copy);
      });

      const nextLinks = [...nextDoc.head.querySelectorAll('link[rel="stylesheet"]')]
        .map(link => new URL(link.getAttribute("href"), url).href);
      document.head.querySelectorAll('link[rel="stylesheet"][data-rakxz-page-css]').forEach(link => {
        if (!nextLinks.includes(link.href)) link.remove();
      });
      nextDoc.head.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
        const href = new URL(link.getAttribute("href"), url).href;
        if (href === new URL("/style.css", location.origin).href) return;
        if ([...document.head.querySelectorAll('link[rel="stylesheet"]')].some(existing => existing.href === href)) return;
        const copy = document.createElement("link");
        copy.rel = "stylesheet";
        copy.href = href;
        copy.dataset.rakxzPageCss = "1";
        document.head.appendChild(copy);
      });

      window.dispatchEvent(new CustomEvent("rakxz:beforeNavigate"));
      currentMain.replaceWith(nextMain);
      activePath = url.pathname;
      document.title = nextDoc.title || "RAKXZ STORE";
      const theme = nextDoc.querySelector('meta[name="theme-color"]');
      const currentTheme = document.querySelector('meta[name="theme-color"]');
      if (theme && currentTheme) currentTheme.content = theme.content;

      if (addHistory) history.pushState({ rakxzSpa: true }, "", url.pathname + url.search + url.hash);
      window.scrollTo(0, 0);

      const scripts = [...nextDoc.body.querySelectorAll("script[src]")];
      for (const oldScript of scripts) {
        const srcUrl = new URL(oldScript.getAttribute("src"), url);
        if (srcUrl.pathname.endsWith("/buyer-shell.js")) continue;
        const type = oldScript.type === "module" ? "module" : "classic";
        srcUrl.searchParams.set("rakxz_nav", String(++navigationId));
        await loadScript(srcUrl.href, type);
      }

      if (url.hash) {
        requestAnimationFrame(() => document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView());
      }
    } catch (error) {
      console.warn("[RAKXZ SPA] Navigasi memakai pemuatan biasa:", error);
      location.href = url.href;
    } finally {
      navigating = false;
      document.documentElement.classList.remove("rakxz-spa-loading");
    }
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href, location.href);
    if (!supported(url)) return;
    event.preventDefault();
    navigate(url.href);
  });

  window.addEventListener("popstate", () => {
    if (supported(new URL(location.href))) navigate(location.href, false);
    else location.reload();
  });

  window.rakxzNavigate = navigate;
})();