// src/sections/how-horizontal-scroll.js
//
// Section ".how" : slider horizontal classique. La page n'est jamais bloquée,
// les cartes ne bougent que si on les fait défiler : trackpad, doigt (défilement
// natif), glisser à la souris ou flèches du clavier.
// Le conteneur qui défile est ".how--content" (titre + cartes) à partir de
// 768 px, et ".how-list" (cartes seules) en dessous : voir _how-scroll.scss.

import { prefersReducedMotion } from "../utils/motion.js";
import { hasGsap, BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { onMediaChange, onWidthResize, onWindowEvent } from "../utils/listeners.js";
import { clamp } from "../utils/math.js";

const DRAG_THRESHOLD = 5; // px avant de considérer le geste comme un glisser
const DRAG_MOMENTUM = 0.3; // s de mouvement prolongé au relâchement
const VELOCITY_MEMORY = 100; // ms : au-delà, la souris s'est arrêtée avant de relâcher
const SETTLE_DURATION = 0.7; // s
const ENTRANCE_THRESHOLD = 0.2; // part de la section visible avant l'apparition des cartes

export function initHowHorizontalScroll(root = document) {
  const section = root.querySelector(".how");
  const content = section?.querySelector(".how--content");
  const list = section?.querySelector(".how-list");
  if (!content || !list || !hasGsap()) return;

  if (section.dataset.horizontalInit) return;
  section.dataset.horizontalInit = "1";

  const mobileMq = maxWidthQuery(BREAKPOINTS.mobile);
  let scroller = null;
  let tween = null;
  let drag = null;

  const maxScroll = () => scroller.scrollWidth - scroller.clientWidth;

  // Positions d'arrêt : le début, puis chaque carte calée sur la marge de page.
  function stops() {
    const max = maxScroll();
    const padding = parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
    const origin = scroller.getBoundingClientRect().left - scroller.scrollLeft + padding;
    const positions = Array.from(list.children, (item) =>
      clamp(item.getBoundingClientRect().left - origin, 0, max),
    );
    return [0, ...positions];
  }

  function stopMotion() {
    tween?.kill();
    tween = null;
    section.classList.remove("is-dragging");
  }

  // L'accroche CSS est coupée (.is-dragging) pendant que le script déplace le
  // slider, sinon les deux se battent.
  function settleTo(left) {
    tween?.kill();
    section.classList.add("is-dragging");
    tween = gsap.to(scroller, {
      scrollLeft: left,
      duration: prefersReducedMotion() ? 0 : SETTLE_DURATION,
      ease: "power3.out",
      onComplete: stopMotion,
    });
  }

  function update() {
    stopMotion();
    drag = null;

    const next = mobileMq.matches ? list : content;
    if (scroller && scroller !== next) {
      scroller.scrollLeft = 0;
      ["tabindex", "role", "aria-label"].forEach((name) => scroller.removeAttribute(name));
    }
    scroller = next;
    scroller.setAttribute("tabindex", "0");
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "How Overflo works, scrollable steps");
    section.classList.toggle("is-scrollable", maxScroll() > 1);
  }

  // --- Glisser à la souris (au doigt, le défilement natif suffit) -------------

  content.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      stopMotion();
      return;
    }
    if (e.button !== 0 || maxScroll() <= 1) return;
    stopMotion();
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startLeft: scroller.scrollLeft,
      lastX: e.clientX,
      lastTime: e.timeStamp,
      velocity: 0,
      active: false,
    };
  });

  onWindowEvent("pointermove", section, (e) => {
    if (!drag || e.pointerId !== drag.id) return;

    if (!drag.active) {
      if (Math.abs(e.clientX - drag.startX) < DRAG_THRESHOLD) return;
      drag.active = true;
      drag.startX = e.clientX; // pas de saut au franchissement du seuil
      content.setPointerCapture?.(drag.id);
      section.classList.add("is-dragging");
    }

    const elapsed = e.timeStamp - drag.lastTime;
    if (elapsed > 0) {
      const speed = ((drag.lastX - e.clientX) / elapsed) * 1000;
      drag.velocity = drag.velocity * 0.6 + speed * 0.4;
      drag.lastX = e.clientX;
      drag.lastTime = e.timeStamp;
    }
    scroller.scrollLeft = drag.startLeft + drag.startX - e.clientX;
  });

  function onRelease(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { active, velocity, lastTime } = drag;
    drag = null;
    if (!active) return;

    const momentum = e.timeStamp - lastTime < VELOCITY_MEMORY ? velocity * DRAG_MOMENTUM : 0;
    const aim = scroller.scrollLeft + momentum;
    settleTo(stops().reduce((best, x) => (Math.abs(x - aim) < Math.abs(best - aim) ? x : best)));
  }
  onWindowEvent("pointerup", section, onRelease);
  onWindowEvent("pointercancel", section, onRelease);

  // Sinon le navigateur emporte l'image de la carte.
  content.addEventListener("dragstart", (e) => e.preventDefault());

  // --- Trackpad et clavier ----------------------------------------------------

  // Un geste horizontal n'est presque jamais parfaitement droit : sans ça, Lenis
  // le prend pour un scroll de la page et bloque le slider. Un geste vertical
  // passe toujours à la page.
  content.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.stopPropagation();
      if (tween) stopMotion();
    },
    { passive: true },
  );

  content.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const left = scroller.scrollLeft;
    const target =
      e.key === "ArrowRight"
        ? stops().find((x) => x > left + 2)
        : stops().reverse().find((x) => x < left - 2);
    e.preventDefault();
    if (target !== undefined) settleTo(target);
  });

  // --- Apparition des cartes (une seule fois, pas sur mobile) -----------------

  if (!mobileMq.matches && !prefersReducedMotion()) {
    list.classList.add("is-waiting");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        list.classList.remove("is-waiting");
        observer.disconnect();
      },
      { threshold: ENTRANCE_THRESHOLD },
    );
    observer.observe(content);
  }

  update();
  onMediaChange(mobileMq, section, update);
  onWidthResize(section, update);
}
