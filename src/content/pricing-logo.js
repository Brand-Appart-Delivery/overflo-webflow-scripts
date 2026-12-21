// src/content/pricing-logo.js
// Pricing, tableau comparatif : le titre « Overflo » est remplacé par le logo
// (copié depuis la navbar). Le texte reste lu par les lecteurs d'écran.

export function initPricingLogo(root = document) {
  const logo = document.querySelector(".navbar-logo svg");
  if (!logo) return;

  root.querySelectorAll(".pricing-table-item > :is(h2, h3, h4)").forEach((title) => {
    if (title.textContent.trim() !== "Overflo" || title.querySelector("svg")) return;

    const label = document.createElement("span");
    label.className = "sr-only";
    label.textContent = "Overflo";

    const svg = logo.cloneNode(true);
    svg.removeAttribute("width");
    svg.setAttribute("class", "pricing-table-logo");
    svg.setAttribute("aria-hidden", "true");

    title.replaceChildren(label, svg);
  });
}
