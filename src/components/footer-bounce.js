// src/components/footer-bounce.js
//
// Rebond de bas de page. Le grand logo du footer est coupé par le bord de la
// page : le rebond du navigateur le décollait et montrait le fond dessous. On le
// remplace par un rebond équivalent, où la page remonte avec un effet de ressort
// pendant que le logo reste en place. Le rebond du navigateur n'est coupé que
// quand le footer est à l'écran : en haut de page, rien ne change.

import { hasGsap } from "../utils/env.js";
import { prefersReducedMotion } from "../utils/motion.js";

const EARLY_MARGIN = "300px";
const MAX_LIFT = 90; // px : la page s'en approche sans jamais l'atteindre
const STIFFNESS = 170; // force du ressort
const DAMPING = 24; // freinage (26 = aucun dépassement)
const WHEEL_IMPULSE = 6; // vitesse donnée par px de molette ou de trackpad
const ARRIVAL_IMPULSE = 1.2; // part de la vitesse gardée en arrivant en bas (tactile)
const BOTTOM_TOLERANCE = 2; // px

export function initFooterBounce() {
  const footer = document.querySelector("footer.footer");
  if (!footer || footer.dataset.bounceInit || !("IntersectionObserver" in window)) return;
  footer.dataset.bounceInit = "1";

  const root = document.documentElement;
  let visible = false;
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      root.classList.toggle("no-bounce", visible);
      if (!visible) settle();
    },
    { rootMargin: EARLY_MARGIN },
  ).observe(footer);

  if (!hasGsap()) return;

  // Tout ce qui remonte ; le logo (.footer-bottom) n'en fait pas partie.
  const layers = [document.querySelector(".page-wrapper"), footer.querySelector(".footer-top")].filter(Boolean);

  let pull = 0; // étirement du ressort, sans limite ; adouci à l'affichage
  let velocity = 0;
  let running = false;
  let touchY = null; // doigt posé : dernière position

  // Page bloquée par une fenêtre ou le menu : pas de rebond derrière.
  const isActive = () => visible && !prefersReducedMotion() && !window.lenis?.isStopped;
  const isAtBottom = () => window.scrollY + window.innerHeight >= root.scrollHeight - BOTTOM_TOLERANCE;

  function draw() {
    const lift = MAX_LIFT * (1 - Math.exp(-pull / MAX_LIFT));
    layers.forEach((el) => {
      el.style.transform = lift > 0.1 ? `translate3d(0, ${-lift.toFixed(2)}px, 0)` : "";
    });
  }

  function settle() {
    pull = 0;
    velocity = 0;
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
    draw();
  }

  function tick(time, deltaMs) {
    if (touchY === null) {
      // Petits pas fixes : même mouvement à 60 et à 120 images par seconde.
      let left = Math.min(deltaMs, 64) / 1000;
      while (left > 0) {
        const dt = Math.min(left, 0.004);
        velocity += (-STIFFNESS * pull - DAMPING * velocity) * dt;
        pull += velocity * dt;
        left -= dt;
      }
      if (pull <= 0 || (pull < 0.1 && Math.abs(velocity) < 1)) {
        settle();
        return;
      }
    }
    draw();
  }

  function start() {
    if (running) return;
    running = true;
    gsap.ticker.add(tick);
  }

  // --- Molette et trackpad ----------------------------------------------------

  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaY <= 0) {
        // On repart vers le haut : la page suit tout de suite.
        if (running) velocity = Math.min(velocity, 0);
        return;
      }
      if (!isActive() || !isAtBottom()) return;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      velocity += Math.min(delta, 120) * WHEEL_IMPULSE;
      start();
    },
    { passive: true },
  );

  // --- Doigt ------------------------------------------------------------------

  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      const { clientY } = e.touches[0];
      if (touchY === null) {
        if (!isActive() || !isAtBottom()) return;
        touchY = clientY;
        start();
        return;
      }
      pull = Math.max(0, pull + touchY - clientY);
      velocity = 0;
      touchY = clientY;
    },
    { passive: true },
  );

  const releaseTouch = () => {
    touchY = null;
  };
  window.addEventListener("touchend", releaseTouch, { passive: true });
  window.addEventListener("touchcancel", releaseTouch, { passive: true });

  // Élan du doigt qui arrive en bas : la page rebondit au lieu de s'arrêter net.
  let lastY = window.scrollY;
  let lastTime = performance.now();
  let speed = 0;
  let wasAtBottom = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!visible) {
        wasAtBottom = false;
        return;
      }
      const now = performance.now();
      const elapsed = now - lastTime;
      if (elapsed > 4) {
        speed = elapsed < 100 ? ((window.scrollY - lastY) / elapsed) * 1000 : 0;
        lastY = window.scrollY;
        lastTime = now;
      }
      const atBottom = isAtBottom();
      if (atBottom && !wasAtBottom && !window.lenis && touchY === null && speed > 0 && isActive()) {
        velocity += Math.min(speed, 3000) * ARRIVAL_IMPULSE;
        start();
      }
      wasAtBottom = atBottom;
    },
    { passive: true },
  );
}
