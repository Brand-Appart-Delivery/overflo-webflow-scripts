// src/components/footer-bounce.js
//
// Rebond de bas de page. Le grand logo du footer est coupé par le bord de la
// page : le rebond du navigateur le décollait et montrait le fond dessous. On le
// remplace par un rebond équivalent, où la page remonte puis revient pendant
// que le logo reste en place. Le rebond du navigateur n'est coupé que
// quand le footer est à l'écran : en haut de page, rien ne change.

import { hasGsap } from "../utils/env.js";
import { prefersReducedMotion } from "../utils/motion.js";

const EARLY_MARGIN = "300px";
const BOTTOM_TOLERANCE = 2; // px

// Mêmes réglages que le rebond des systèmes : macOS à la molette et au trackpad,
// iOS au doigt. Le retour ne dépasse jamais sa position de repos.
const WHEEL_RETURN = 12.5; // vitesse de retour (1/s)
const TOUCH_RETURN = 10.9;
const WHEEL_RESISTANCE = 14; // px de geste pour 1 px de page
const TOUCH_RESISTANCE = 0.55;
const MAX_LIFT = 90; // px : la page s'en approche sans jamais l'atteindre
const WHEEL_CARRY = 0.85; // part de la vitesse gardée en arrivant en bas
const TOUCH_CARRY = 0.6;

const FINISH_TIME = 0.17; // s : fin de course vers le bas, sans ralentir
const RELEASE_DELAY = 70; // ms sans mouvement : le geste est terminé
const NEW_GESTURE_DELAY = 140;
const FOLLOW_TIME = 0.03; // s : adoucit les crans d'une molette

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

  let lift = 0; // px : hauteur dont la page est soulevée
  let velocity = 0; // px/s
  let rate = WHEEL_RETURN;
  let running = false;
  let held = false; // le geste tire encore : pas de retour
  let goal = 0; // px : hauteur demandée par le geste
  let touchY = null; // doigt posé : dernière position

  // Page bloquée par une fenêtre ou le menu : pas de rebond derrière.
  const isActive = () => visible && !prefersReducedMotion() && !window.lenis?.isStopped;
  const isAtBottom = () => window.scrollY + window.innerHeight >= root.scrollHeight - BOTTOM_TOLERANCE;

  function draw() {
    layers.forEach((el) => {
      el.style.transform = lift > 0.1 ? `translate3d(0, ${-lift.toFixed(2)}px, 0)` : "";
    });
  }

  function settle() {
    lift = 0;
    velocity = 0;
    held = false;
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
    draw();
  }

  function tick(time, deltaMs) {
    if (held && touchY === null && performance.now() - lastWheel > RELEASE_DELAY) held = false;
    const dt = Math.min(deltaMs, 64) / 1000;
    if (held) {
      lift += (goal - lift) * (touchY === null ? 1 - Math.exp(-dt / FOLLOW_TIME) : 1);
    } else {
      // Ressort sans oscillation, calculé exactement : même mouvement quelle que
      // soit la fréquence de l'écran.
      const slope = velocity + rate * lift;
      const decay = Math.exp(-rate * dt);
      velocity = (velocity - rate * slope * dt) * decay;
      lift = (lift + slope * dt) * decay;
      if (lift < 0.1 && velocity < 5) {
        settle();
        return;
      }
    }
    draw();
  }

  // Arrivée en bas avec de la vitesse : la page continue sur sa lancée puis revient.
  function launch(speed, carry, returnRate) {
    rate = returnRate;
    held = false;
    // Le sommet du mouvement vaut vitesse / (rate × e) : on le garde sous MAX_LIFT.
    velocity = Math.min(speed * carry, MAX_LIFT * rate * Math.E);
    start();
  }

  function start() {
    if (running) return;
    running = true;
    gsap.ticker.add(tick);
  }

  // --- Molette et trackpad ----------------------------------------------------

  let lastWheel = 0;
  let lastDelta = 0;
  let lastPush = 0; // dernier événement venant des doigts, et non de l'élan
  let force = 0;
  let finishing = 0; // heure de fin prévue de la course

  // Le défilement doux met plus d'une seconde à parcourir ses derniers pixels.
  // Dès que le geste vise plus bas que la page, on termine la course à vitesse
  // constante et on enchaîne sur le rebond, sans temps mort.
  function finishScroll(lenis, extra) {
    const remaining = lenis.limit - lenis.animatedScroll;
    if (remaining <= BOTTOM_TOLERANCE) return false;
    const speed = (remaining + extra) / FINISH_TIME;
    finishing = performance.now() + FINISH_TIME * 1000 + 100;
    lenis.targetScroll = lenis.animatedScroll; // sinon Lenis se croit déjà arrivé
    lenis.scrollTo(lenis.limit, {
      duration: remaining / speed,
      easing: (t) => t,
      lock: true,
      onComplete: () => {
        finishing = 0;
        if (isActive()) launch(speed, WHEEL_CARRY, WHEEL_RETURN);
      },
    });
    return true;
  }

  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const now = performance.now();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const isNewGesture = now - lastWheel > NEW_GESTURE_DELAY || lastDelta <= 0;
      // L'élan du trackpad ne fait que faiblir ; une valeur qui remonte vient des doigts.
      if (isNewGesture || delta > lastDelta + 1.5 || (delta >= lastDelta && delta > 12)) lastPush = now;
      lastWheel = now;
      lastDelta = delta;

      if (delta <= 0) {
        // On repart vers le haut : la page suit tout de suite.
        held = false;
        velocity = Math.min(velocity, 0);
        return;
      }
      if (now < finishing || !isActive()) return;

      const { lenis } = window;
      if (lenis) {
        const extra = lenis.targetScroll + delta - lenis.limit;
        if (extra < 0) return;
        if (finishScroll(lenis, Math.min(extra, delta))) return;
      } else if (!isAtBottom()) return;

      if (now - lastPush > RELEASE_DELAY) {
        held = false; // doigts levés : le reste de l'élan ne retient pas la page
        return;
      }
      if (!held && velocity > 60) return; // le rebond de l'arrivée monte encore
      if (!held) {
        // On repart de la hauteur affichée, sans à-coup.
        force = -Math.log(1 - Math.min(lift / MAX_LIFT, 0.99)) * MAX_LIFT * WHEEL_RESISTANCE;
        held = true;
        velocity = 0;
        rate = WHEEL_RETURN;
      }
      force += delta;
      goal = MAX_LIFT * (1 - Math.exp(-force / WHEEL_RESISTANCE / MAX_LIFT));
      start();
    },
    { passive: true },
  );

  // --- Doigt ------------------------------------------------------------------

  // Plus on tire, plus la page résiste (formule d'iOS), et l'inverse.
  let pull = 0;
  const touchLiftFor = (px) => (1 - 1 / ((px * TOUCH_RESISTANCE) / window.innerHeight + 1)) * window.innerHeight;
  const touchPullFor = (px) => (window.innerHeight * (1 / (1 - px / window.innerHeight) - 1)) / TOUCH_RESISTANCE;

  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      const { clientY } = e.touches[0];
      if (touchY === null) {
        if (!isActive() || !isAtBottom()) return;
        touchY = clientY;
        pull = touchPullFor(lift);
        goal = lift;
        held = true;
        rate = TOUCH_RETURN;
        start();
        return;
      }
      pull = Math.max(0, pull + touchY - clientY);
      goal = touchLiftFor(pull);
      velocity = 0;
      touchY = clientY;
    },
    { passive: true },
  );

  const releaseTouch = () => {
    if (touchY === null) return;
    touchY = null;
    held = false;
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
        launch(speed, TOUCH_CARRY, TOUCH_RETURN);
      }
      wasAtBottom = atBottom;
    },
    { passive: true },
  );
}
