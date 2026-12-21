// src/utils/env.js
// Vérifications d'environnement et breakpoints partagés par tous les modules.

export const hasGsap = () => typeof gsap !== "undefined";
export const hasScrollTrigger = () => typeof ScrollTrigger !== "undefined";

// Mêmes valeurs que les breakpoints Webflow (mobile portrait / paysage / tablette).
export const BREAKPOINTS = {
  phone: 479,
  mobile: 767,
  tablet: 992,
};

export function maxWidthQuery(px) {
  return window.matchMedia(`(max-width: ${px}px)`);
}

export function hasFinePointer() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}
