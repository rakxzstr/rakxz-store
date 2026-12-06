
export function listSkeleton(count = 3) {
  const cards = Array.from({ length: count }, () => `
    <article class="rk-skeleton-card">
      <div class="rk-skeleton-row">
        <span class="rk-skeleton rk-skeleton-line title"></span>
        <span class="rk-skeleton rk-skeleton-pill"></span>
      </div>

      <div class="rk-skeleton rk-skeleton-line medium"></div>
      <div class="rk-skeleton rk-skeleton-line"></div>
      <div class="rk-skeleton rk-skeleton-line short"></div>
      <div class="rk-skeleton rk-skeleton-block"></div>
    </article>
  `).join("");

  return `
    <div class="rk-skeleton-list" aria-hidden="true">
      ${cards}
    </div>
  `;
}

export function textSkeleton(width = "60%") {
  return `
    <span
      class="rk-skeleton rk-skeleton-inline"
      style="width:${width}"
      aria-hidden="true"
    ></span>
  `;
}
