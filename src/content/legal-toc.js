// src/content/legal-toc.js
// Pages légales (sections numérotées .container-steps) : crée le sommaire à
// gauche du texte, à partir des titres .steps-item-title. Mêmes classes et même
// comportement que le sommaire des articles. Mise en page : styles/_legal.scss.

import { buildToc } from "./article-toc.js";

const MIN_SECTIONS = 3;
const BOTTOM_MARGIN = 72; // px gardés libres sous l'entrée active

export function initLegalToc(root = document) {
  const container = root.querySelector(".container-steps");
  if (!container || container.querySelector(".legal-toc")) return;

  const headings = Array.from(container.querySelectorAll(".steps-item-title"));
  if (headings.length < MIN_SECTIONS) return;

  const aside = document.createElement("aside");
  aside.className = "legal-toc";
  aside.setAttribute("aria-label", "Page sidebar");
  aside.innerHTML = `
    <div class="article-toc--mobile">
      <label for="legal-toc-select" class="sr-only">Jump to section</label>
      <select id="legal-toc-select" class="input-selector text-sm w-select"></select>
    </div>
    <div class="article-toc">
      <h2 class="text-bold">Table of Contents</h2>
      <nav aria-label="Table of contents" class="article-toc-list"></nav>
    </div>`;
  container.prepend(aside);

  const toc = aside.querySelector(".article-toc");
  const list = aside.querySelector(".article-toc-list");

  buildToc({
    list,
    select: aside.querySelector("select"),
    headings,
    // Sommaire plus haut que l'écran : il remonte au fil de la lecture pour
    // garder l'entrée active visible (pas de barre de défilement propre).
    onActive(link) {
      const stickyTop = parseFloat(getComputedStyle(aside).top) || 0;
      const linkBottom = link.getBoundingClientRect().bottom - toc.getBoundingClientRect().top;
      // En fin de page, le sommaire remonte déjà avec le contenu.
      const top = Math.min(stickyTop, aside.getBoundingClientRect().top);
      const hidden = top + linkBottom + BOTTOM_MARGIN - window.innerHeight;
      const maxShift = Math.max(0, stickyTop + toc.offsetHeight + BOTTOM_MARGIN / 2 - window.innerHeight);
      toc.style.transform = `translateY(${-Math.min(Math.max(0, hidden), maxShift)}px)`;
    },
  });
}
