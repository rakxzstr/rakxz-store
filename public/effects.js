
import { animate, inView, hover } from "https://cdn.jsdelivr.net/npm/motion@14.14.0/+esm";
import Lenis from "https://cdn.jsdelivr.net/npm/lenis@1.3.29/+esm";

// ==================================================
// LENIS - SMOOTH SCROLL
// ==================================================

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

let lenis = null;

try {
  lenis = new Lenis({
    autoRaf: true,
    anchors: true,
    smoothWheel: true,
    lerp: reduceMotion ? 1 : 0.085,
    respectReducedMotion: true
  });

  window.rakxzLenis = lenis;
} catch (error) {
  console.error("Lenis gagal dijalankan:", error);
}

// ==================================================
// MOTION - ANIMASI MASUK CARD
// ==================================================

function setupCardAnimations() {
  if (reduceMotion) return;

  const selectors = [
    ".panel",
    ".category-bar",
    ".history-home",
    ".plan"
  ];

  const cards = document.querySelectorAll(selectors.join(","));

  cards.forEach((element, index) => {
    element.style.opacity = "0";

    inView(
      element,
      () => {
        animate(
          element,
          {
            opacity: [0, 1],
            y: [24, 0]
          },
          {
            duration: 0.65,
            delay: Math.min(index * 0.06, 0.3),
            ease: "easeOut"
          }
        );

        return () => {};
      },
      {
        amount: 0.12
      }
    );
  });
}

// ==================================================
// MOTION - HOVER CARD
// ==================================================

function setupCardHover() {
  if (reduceMotion) return;

  hover(
    ".category-bar, .history-home, .plan",
    element => {
      animate(
        element,
        {
          scale: 1.025
        },
        {
          duration: 0.2,
          ease: "easeOut"
        }
      );

      return () => {
        animate(
          element,
          {
            scale: 1
          },
          {
            duration: 0.2,
            ease: "easeOut"
          }
        );
      };
    }
  );
}

// ==================================================
// INISIALISASI
// ==================================================

function initializeEffects() {
  setupCardAnimations();
  setupCardHover();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeEffects,
    { once: true }
  );
} else {
  initializeEffects();
}
