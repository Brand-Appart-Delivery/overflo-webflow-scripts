// src/animations/cta-line.js
// CTA de bas de page : à l'arrivée sur le bloc, la ligne blanche se trace de
// gauche à droite ; chaque point apparaît à son passage, avec la photo au-dessus.
// Au survol d'une photo ou de son point, les deux réagissent ensemble.
//
// Webflow : .cta-image-layer.is-line > .cta-line--stage > SVG (.cta-line-stroke,
// .cta-line-dot) + photos .cta-line--photo, dans le même ordre que les points.
// Sans JS ou en animations réduites, tout est visible d'emblée.

import { prefersReducedMotion, onMotionPreferenceChange } from "../utils/motion.js";
import { hasGsap, hasScrollTrigger } from "../utils/env.js";

const START = "top 50%";
const LINE_EASE = "sine.inOut";
// Durée du tracé selon la largeur visible, pour garder la même allure partout.
const DURATION_MIN = 2;
const DURATION_MAX = 2.8;
const DURATION_PER_PX = 0.0018;

const DOT_DURATION = 0.5;
const PHOTO_DURATION = 0.7;
const PHOTO_DELAY = 0.08;
const POP_EASE = "back.out(1.5)";

const HOVER_PHOTO_SCALE = 1.12;
const HOVER_DOT_SCALE = 1.25;
const HOVER_RING_SCALE = 1.8;

// Longueur du tracé à l'abscisse x (la ligne avance toujours vers la droite).
function lengthAtX(path, total, x) {
  let low = 0;
  let high = total;
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (path.getPointAtLength(middle).x < x) low = middle;
    else high = middle;
  }
  return high;
}

// Abscisse d'un point dans le repère de la ligne. Sur téléphone, le SVG replace
// les points en CSS : on lit donc la position réelle, pas l'attribut.
function dotX(path, dot) {
  return path.getCTM().inverse().multiply(dot.getCTM()).e;
}

export function initCtaLine(root = document) {
  if (!hasGsap() || !hasScrollTrigger() || prefersReducedMotion()) return;

  root.querySelectorAll(".cta-section--content").forEach((cta) => {
    const svg = cta.querySelector(".cta-line--stage svg");
    const stroke = svg?.querySelector(".cta-line-stroke");
    const path = stroke?.querySelector("path");
    if (!path || cta.dataset.ctaLineInit) return;
    cta.dataset.ctaLineInit = "1";

    const photos = Array.from(cta.querySelectorAll(".cta-line--photo"));
    const total = path.getTotalLength();
    const points = Array.from(svg.querySelectorAll(".cta-line-dot"), (dot, index) => ({
      group: dot,
      dot: dot.firstElementChild,
      circles: Array.from(dot.querySelectorAll("circle")), // [anneau, point]
      photo: photos[index],
      length: 0,
      shown: false,
      ready: false, // apparition terminée : le survol peut agir
      hovered: false,
    }));
    const dots = points.map((point) => point.dot);
    const circles = points.flatMap((point) => point.circles);

    gsap.set(stroke, { strokeDasharray: total, strokeDashoffset: total });
    gsap.set(dots, { scale: 0, transformOrigin: "50% 50%" });
    gsap.set(circles, { transformOrigin: "50% 50%" });
    // Chaque photo sort de son point : vers le haut, ou vers le bas si elle est dessous.
    points.forEach(({ photo, group }) => {
      if (!photo) return;
      const rect = photo.getBoundingClientRect();
      const below = rect.top + rect.height / 2 > group.getScreenCTM().f;
      gsap.set(photo, {
        autoAlpha: 0,
        scale: 0.6,
        y: below ? -14 : 14,
        transformOrigin: below ? "50% 0%" : "50% 100%",
      });
    });

    function renderHover(point) {
      if (!point.ready) return;
      const { hovered } = point;
      const [ring, core] = point.circles;
      const motion = hovered
        ? { duration: 0.45, ease: "back.out(2)", overwrite: "auto" }
        : { duration: 0.4, ease: "power2.out", overwrite: "auto" };
      gsap.to(point.photo, { scale: hovered ? HOVER_PHOTO_SCALE : 1, ...motion });
      gsap.to(core, { scale: hovered ? HOVER_DOT_SCALE : 1, ...motion });
      gsap.to(ring, { scale: hovered ? HOVER_RING_SCALE : 1, ...motion });
    }

    function bindHover(point) {
      [point.photo, point.dot].forEach((element) => {
        element.addEventListener("pointerenter", (event) => {
          if (event.pointerType !== "mouse") return;
          point.hovered = true;
          renderHover(point);
        });
        element.addEventListener("pointerleave", () => {
          if (!point.hovered) return;
          point.hovered = false;
          renderHover(point);
        });
      });
    }

    points.filter((point) => point.photo && point.circles.length === 2).forEach(bindHover);

    function show(point) {
      point.shown = true;
      gsap.to(point.dot, { scale: 1, duration: DOT_DURATION, ease: POP_EASE });
      if (!point.photo) return;
      gsap.to(point.photo, { autoAlpha: 1, duration: 0.3, delay: PHOTO_DELAY, ease: "power1.out" });
      gsap.to(point.photo, {
        scale: 1,
        y: 0,
        duration: PHOTO_DURATION,
        delay: PHOTO_DELAY,
        ease: POP_EASE,
        onComplete() {
          point.ready = true;
          if (point.hovered) renderHover(point);
        },
      });
    }

    function finish() {
      gsap.set(stroke, { clearProps: "strokeDasharray,strokeDashoffset" });
      points.filter((point) => !point.shown).forEach(show);
    }

    let tween = null;

    function play() {
      // La ligne dépasse largement du bloc : on ne trace que la partie visible.
      const ctaRect = cta.getBoundingClientRect();
      const svgRect = svg.getBoundingClientRect();
      const toX = (px) => ((px - svgRect.left) / svgRect.width) * svg.viewBox.baseVal.width;
      const front = { length: lengthAtX(path, total, toX(ctaRect.left)) };
      points.forEach((point) => (point.length = lengthAtX(path, total, dotX(path, point.group))));

      tween = gsap.to(front, {
        length: lengthAtX(path, total, toX(ctaRect.right)),
        duration: gsap.utils.clamp(DURATION_MIN, DURATION_MAX, ctaRect.width * DURATION_PER_PX),
        ease: LINE_EASE,
        onUpdate() {
          stroke.style.strokeDashoffset = total - front.length;
          points.forEach((point) => {
            if (!point.shown && point.length <= front.length) show(point);
          });
        },
        onComplete: finish,
      });
    }

    const trigger = ScrollTrigger.create({ trigger: cta, start: START, once: true, onEnter: play });

    onMotionPreferenceChange((reduced) => {
      if (!reduced) return;
      trigger.kill();
      tween?.kill();
      gsap.killTweensOf([...dots, ...circles, ...photos]);
      gsap.set(stroke, { clearProps: "strokeDasharray,strokeDashoffset" });
      gsap.set([...dots, ...circles], { scale: 1 });
      gsap.set(photos, { autoAlpha: 1, scale: 1, y: 0 });
      points.forEach((point) => {
        point.shown = true;
        point.ready = false;
      });
    }, cta);
  });
}
