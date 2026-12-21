// src/sections/explain-step-icon.js
//
// Icône de progression des étapes de la home (trois formes côte à côte). Elle
// remplace l'image fixe de Webflow par le même dessin en deux couches : la
// foncée se découvre de gauche à droite, du niveau de l'étape précédente à
// celui de l'étape. Couleurs : styles/_explain.scss.

const WIDTH = 32;
const HEIGHT = 35;
// Bord droit de la partie foncée (sur 32) avant la première étape, puis à chacune.
const LEVELS = [0, 7.27, 16, 23.27, WIDTH];

// De la plus grande à la plus petite : chacune passe devant la précédente.
const SHAPES = `
  <path d="M32 0A17.454 17.454 0 0 0 32 34.909Z"/>
  <path d="M16 2.551A16 16 0 0 0 16 32.36Z"/>
  <path d="M7.273 4.858A14.545 14.545 0 0 0 7.273 30.052Z"/>`;

function createLayer(className) {
  return `<svg class="${className}" viewBox="0 0 ${WIDTH} ${HEIGHT}" fill="currentColor" aria-hidden="true">${SHAPES}</svg>`;
}

/**
 * Remplace l'image de l'étape `index` (0 = la première).
 * Renvoie { el, render } : render(0) = niveau de l'étape d'avant, render(1) =
 * niveau de cette étape. null si l'étape n'a pas d'icône.
 */
export function createStepIcon(step, index) {
  const image = step.querySelector(".explain-step-content-top--title > img");
  if (!image || index + 1 >= LEVELS.length) return null;

  const el = document.createElement("span");
  el.className = "explain-step-icon";
  el.innerHTML = createLayer("explain-step-icon--base") + createLayer("explain-step-icon--fill");
  image.replaceWith(el);

  const fill = el.lastElementChild;
  const from = LEVELS[index];
  const to = LEVELS[index + 1];
  let lastProgress = null;

  return {
    el,
    render(progress) {
      if (progress === lastProgress) return;
      lastProgress = progress;
      const hidden = 100 - ((from + (to - from) * progress) / WIDTH) * 100;
      fill.style.clipPath = `inset(0 ${hidden.toFixed(2)}% 0 0)`;
    },
  };
}
