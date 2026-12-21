// src/animations/cta-line.js
// CTA de bas de page : à l'arrivée sur le bloc, la ligne blanche se trace de
// gauche à droite ; chaque point apparaît à son passage, avec la photo au-dessus.
// Au survol d'une photo ou de son point, la photo grandit et zoome légèrement.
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

const HOVER_FRAME_SCALE = 1.05; // le cadre
const HOVER_IMAGE_SCALE = 1.03; // l'image dans son cadre
const HOVER_DURATION = 0.6;
const HOVER_EASE = "power2.out";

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

// Survol de 0 à 1. La photo est une simple image, sans cadre autour : elle grandit
// du total (cadre × zoom) et un masque arrondi la recoupe à la taille du cadre.
function applyHover({ photo, hover, radius }) {
  const zoom = 1 + (HOVER_IMAGE_SCALE - 1) * hover.progress;
  const frame = 1 + (HOVER_FRAME_SCALE - 1) * hover.progress;
  gsap.set(photo, { scale: frame * zoom });
  photo.style.clipPath = hover.progress
    ? `inset(${(1 - 1 / zoom) * 50}% round calc(${radius} / ${zoom}))`
    : "";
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
      photo: photos[index],
      radius: photos[index] ? getComputedStyle(photos[index]).borderTopLeftRadius : "0px",
      hover: { progress: 0 },
      length: 0,
      shown: false,
      ready: false, // apparition terminée : le survol peut agir
      hovered: false,
    }));
    const dots = points.map((point) => point.dot);

    gsap.set(stroke, { strokeDasharray: total, strokeDashoffset: total });
    gsap.set(dots, { scale: 0, transformOrigin: "50% 50%" });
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
      gsap.to(point.hover, {
        progress: point.hovered ? 1 : 0,
        duration: HOVER_DURATION,
        ease: HOVER_EASE,
        overwrite: true,
        onUpdate: () => applyHover(point),
      });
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

    points.filter((point) => point.photo).forEach(bindHover);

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
          gsap.set(point.photo, { transformOrigin: "50% 50%" });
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
      gsap.killTweensOf([...dots, ...photos, ...points.map((point) => point.hover)]);
      gsap.set(stroke, { clearProps: "strokeDasharray,strokeDashoffset" });
      gsap.set(dots, { scale: 1 });
      gsap.set(photos, { autoAlpha: 1, scale: 1, y: 0, clearProps: "clipPath" });
      points.forEach((point) => {
        point.shown = true;
        point.ready = false;
        point.hover.progress = 0;
      });
    }, cta);
  });
}
