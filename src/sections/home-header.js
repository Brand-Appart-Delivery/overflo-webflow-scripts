// src/sections/home-header.js
//
// Header de la home. Il reste derrière la section explain (même scène sticky,
// créée par sections/explain-steps.js) et n'écoute pas le scroll lui-même :
// explain-steps appelle render() avec la position de scroll. Le contenu
// disparaît en fondu, et la forme de fond se resserre jusqu'à la bannière de
// la première étape. Rien n'est joué à durée fixe, sauf l'entrée au chargement.

import { prefersReducedMotion } from "../utils/motion.js";
import { hasGsap, BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { getControllerForElement } from "../components/decorative-videos.js";

const CONTENT_TRANSLATE_Y = 20;
// Part de la première transition au bout de laquelle le contenu a disparu.
const CONTENT_FADE_END = 0.45;

// Les écrans d'« Investing Simplified » ont leurs coins arrondis dessinés dans
// l'image (56 px sur 572 px de large), plus arrondis que le border-radius CSS
// de leur boîte (16 px). La forme de fond vise cet arrondi réel, pour que ses
// coins ne dépassent pas de ceux du téléphone à la fin de la transition.
const SCREEN_CORNER_RATIO = 56 / 572;

const controllers = new WeakMap();

export function getHomeHeader(section) {
  return section ? controllers.get(section) ?? null : null;
}

export function initHomeHeader(root = document) {
  if (!hasGsap()) return;

  const section = root.querySelector(".home-header");
  if (!section || controllers.has(section)) return;

  const contentWrapper = section.querySelector(":scope > .home-header--content");
  const contentEls = contentWrapper
    ? Array.from(
        contentWrapper.querySelectorAll(
          ".home-header--title, .home-header-banner, .home-header-content"
        )
      )
    : [];
  const shapeEl = contentWrapper?.querySelector(":scope > .home-header-bg-shape") ?? null;

  let progress = 0;
  let shapeProgress = 0;
  let shapeFrom = null;
  let shapeTo = null;
  let isContentHidden = false;

  // Entrée au chargement et fondu au scroll se multiplient : on peut scroller
  // pendant l'entrée sans que les deux animations se battent.
  const intros = contentEls.map(() => ({ value: 1, offset: 0 }));

  function renderContent() {
    const fade = 1 - gsap.utils.clamp(0, 1, progress / CONTENT_FADE_END);
    contentEls.forEach((el, index) => {
      const { value, offset } = intros[index];
      gsap.set(el, {
        opacity: value * fade,
        y: offset * (1 - value) - CONTENT_TRANSLATE_Y * (1 - fade),
      });
    });
  }

  function renderShape() {
    if (!shapeEl || !shapeFrom || !shapeTo) return;
    const mix = (key) => gsap.utils.interpolate(shapeFrom[key], shapeTo[key], shapeProgress);
    gsap.set(shapeEl, {
      position: "absolute",
      xPercent: -50,
      yPercent: -50,
      width: mix("width"),
      height: mix("height"),
      left: mix("left"),
      top: mix("top"),
      borderRadius: mix("borderRadius"),
      // Entièrement recouverte par la bannière à la fin.
      display: shapeProgress >= 1 ? "none" : "block",
    });
  }

  // Le header reste collé derrière les étapes : sa vidéo tournerait, invisible,
  // pendant toute la scène.
  function syncVideo() {
    const hidden = progress >= CONTENT_FADE_END;
    if (hidden === isContentHidden) return;
    isContentHidden = hidden;
    section.querySelectorAll("video[data-controller-id]").forEach((video) => {
      const controller = getControllerForElement(video);
      if (hidden) controller?.pause();
      else controller?.trigger();
    });
  }

  // En revenant du bas de la page, decorative-videos.js la relance dès que le
  // header rentre dans l'écran, même s'il est encore caché.
  section.addEventListener(
    "play",
    (e) => {
      if (isContentHidden) getControllerForElement(e.target)?.pause();
    },
    true
  );

  // `banner` : bannière de la première étape, `stage` : la section explain.
  // Header et explain sont collés au même point, les positions se comparent.
  function measure(banner, stage) {
    if (!shapeEl || !banner) return;

    const sectionRect = section.getBoundingClientRect();
    const contentRect = contentWrapper.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const bannerRect = banner.getBoundingClientRect();
    if (!bannerRect.width || !bannerRect.height) return;

    const aspect = bannerRect.width / bannerRect.height;
    const isWide = sectionRect.width / sectionRect.height > aspect;

    gsap.set(shapeEl, { clearProps: "borderRadius" });
    shapeFrom = {
      width: isWide ? sectionRect.width : sectionRect.height * aspect,
      height: isWide ? sectionRect.width / aspect : sectionRect.height,
      left: contentRect.width / 2,
      top: contentRect.height / 2,
      borderRadius: getComputedStyle(shapeEl).borderRadius || "0px",
    };

    const media = banner.querySelector("video, img");
    const mediaWidth = media?.getBoundingClientRect().width || bannerRect.width;
    shapeTo = {
      width: bannerRect.width,
      height: bannerRect.height,
      left:
        bannerRect.left - stageRect.left + bannerRect.width / 2 - (contentRect.left - sectionRect.left),
      top:
        bannerRect.top - stageRect.top + bannerRect.height / 2 - (contentRect.top - sectionRect.top),
      borderRadius: `${Math.round(mediaWidth * SCREEN_CORNER_RATIO)}px`,
    };
  }

  // progress : 0 = header, 1 = première étape. revealed : part visible de la
  // première bannière, que la forme suit.
  function render(nextProgress, revealed) {
    progress = nextProgress;
    shapeProgress = revealed;
    renderContent();
    renderShape();
    syncVideo();
  }

  // Entrée du contenu du header au chargement (plus douce sur mobile).
  function playLoadEntrance() {
    if (!contentEls.length || prefersReducedMotion()) return;
    const isMobile = maxWidthQuery(BREAKPOINTS.tablet).matches;

    intros.forEach((intro) => {
      intro.value = 0;
      intro.offset = isMobile ? 30 : 60;
    });
    renderContent();

    gsap.to(intros, {
      value: 1,
      duration: isMobile ? 0.8 : 1,
      ease: isMobile ? "power1.inOut" : "power3.inOut",
      stagger: isMobile ? 0.15 : 0,
      onUpdate: renderContent,
    });
  }

  controllers.set(section, { measure, render });
  playLoadEntrance();
}
