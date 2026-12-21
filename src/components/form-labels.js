// src/components/form-labels.js
// Dans Webflow, le libellé d'un champ est un simple texte au-dessus du champ
// (.input-group > .text-sm) : sans lien entre les deux, un lecteur d'écran
// n'annonce que l'exemple grisé. Relie les deux, sans changer l'apparence.

import { createIdGenerator } from "../utils/dom.js";

const nextId = createIdGenerator();

const AUTOCOMPLETE = { name: "name", email: "email" };

export function initFormLabels(root = document) {
  root.querySelectorAll(".input-group").forEach((group) => {
    const label = group.querySelector(":scope > .text-sm");
    const field = group.querySelector("input, textarea, select");
    if (!label || !field) return;

    if (!label.id) label.id = nextId("field-label");
    field.setAttribute("aria-labelledby", label.id);

    // <select> habillé par custom-select.js : c'est son bouton qui reçoit le
    // focus. Son nom = le libellé puis la valeur choisie.
    const button = group.querySelector(".custom-select-button");
    if (button) {
      const value = button.querySelector(".custom-select-button-text");
      if (value && !value.id) value.id = nextId("field-value");
      button.setAttribute("aria-labelledby", [label.id, value?.id].filter(Boolean).join(" "));
      group.querySelector(".custom-select-listbox")?.setAttribute("aria-labelledby", label.id);
    }

    const autocomplete = AUTOCOMPLETE[field.name?.toLowerCase()];
    if (autocomplete && !field.hasAttribute("autocomplete")) field.autocomplete = autocomplete;

    // Comme un vrai <label> : cliquer sur le texte place le curseur dans le champ.
    label.addEventListener("click", () => (button || field).focus());
  });
}
