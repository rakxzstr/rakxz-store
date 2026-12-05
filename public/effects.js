
import Lenis from "https://cdn.jsdelivr.net/npm/lenis@1.3.29/+esm";

// ========================================
// RAKXZ STORE - SMOOTH SCROLL
// Scroll reveal ditangani oleh motion.js
// ========================================

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

if (!reduceMotion) {
  try {
    const lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      smoothWheel: true,
      lerp: 0.085,
      syncTouch: false
    });

    window.rakxzLenis = lenis;

    // Memudahkan script lain menggunakan Lenis
    window.dispatchEvent(
      new CustomEvent("rakxz:lenis-ready", {
        detail: { lenis }
      })
    );
  } catch (error) {
    console.error("Lenis gagal dijalankan:", error);
  }
}
