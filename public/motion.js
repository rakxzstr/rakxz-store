
(() => {
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (reduceMotion) return;

  document.documentElement.classList.add("rk-motion-ready");

  const elements = document.querySelectorAll(
    ".dash-welcome, .dash-balance, .dash-stat, .dash-link, " +
    ".dash-store, .panel, .category-bar, .history-home, " +
    ".plan, .order-card"
  );

  if (!("IntersectionObserver" in window)) {
    elements.forEach(el => el.classList.add("rk-visible"));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("rk-visible");
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.08,
    rootMargin: "0px 0px -25px 0px"
  });

  elements.forEach((element, index) => {
    element.classList.add("rk-reveal");
    element.style.setProperty(
      "--rk-delay",
      `${Math.min(index % 6, 5) * 65}ms`
    );
    observer.observe(element);
  });
})();
