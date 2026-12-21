// src/content/article-toc.js
// Sommaire (liste + <select> mobile) construit à partir de titres, avec la
// section en cours surlignée au scroll. Utilisé par les articles (titres de
// plus haut niveau, ci-dessous) et les pages légales (content/legal-toc.js).

import { slugify } from "../utils/text.js";
import { HEADER_SCROLL_OFFSET } from "../utils/scroll.js";
import { hasScrollTrigger } from "../utils/env.js";

const ACTIVE_LINE = 130; // px depuis le haut de l'écran

export function initArticleToc(root = document) {
  const tocList = root.querySelector(".article-toc-list");
  const tocSelect = root.querySelector("[data-toc-select]");
  const contentText = root.querySelector(".article-content-text");
  if (!tocList || !contentText) return;

  const allHeadings = Array.from(contentText.querySelectorAll("h1, h2, h3, h4, h5, h6"));
  if (!allHeadings.length) return;

  const topLevel = Math.min(...allHeadings.map((h) => parseInt(h.tagName[1], 10)));
  const headings = allHeadings.filter((h) => parseInt(h.tagName[1], 10) === topLevel);

  buildToc({ list: tocList, select: tocSelect, headings });
}

// onActive(link) : appelé quand la section en cours change.
export function buildToc({ list: tocList, select: tocSelect, headings, onActive }) {
  if (!headings.length) return;

  const template = tocList.querySelector(".article-toc-item");
  tocList.innerHTML = "";
  if (tocSelect) tocSelect.innerHTML = "";

  const entries = headings.map((heading, index) => {
    if (!heading.id) {
      heading.id = slugify(heading.textContent) || `section-${index}`;
    }

    let link;
    if (template) {
      link = template.cloneNode(true);
    } else {
      link = document.createElement("a");
      link.className = "article-toc-item w-inline-block";
      const textDiv = document.createElement("div");
      textDiv.className = "article-toc-item--text";
      link.appendChild(textDiv);
    }

    link.href = `#${heading.id}`;
    const text = heading.textContent.trim();
    const textEl = link.querySelector(".article-toc-item--text") || link;
    textEl.textContent = text;
    link.title = text; // titre complet au survol, si l'entrée est coupée

    tocList.appendChild(link);

    let option;
    if (tocSelect) {
      option = new Option(text, heading.id);
      tocSelect.appendChild(option);
    }

    return { heading, link, option };
  });

  let currentEntry = null;

  function setActive(activeEntry) {
    if (activeEntry === currentEntry) return;
    currentEntry = activeEntry;
    entries.forEach(({ link, option }) => {
      const isActive = link === activeEntry?.link;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
      if (option) option.selected = option === activeEntry?.option;
    });
    if (activeEntry) onActive?.(activeEntry.link);
  }

  function scrollToHeading(heading) {
    if (window.lenis) {
      window.lenis.scrollTo(heading, { offset: -HEADER_SCROLL_OFFSET });
    } else {
      heading.scrollIntoView({ behavior: "smooth" });
    }
  }

  entries.forEach(({ heading, link }) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      // Webflow lance sinon son propre défilement vers l'ancre, en même temps.
      e.stopPropagation();
      if (link.classList.contains("is-active")) return;
      scrollToHeading(heading);
    });
  });

  tocSelect?.addEventListener("change", () => {
    const entry = entries.find((e) => e.heading.id === tocSelect.value);
    if (entry) scrollToHeading(entry.heading);
  });

  if (!hasScrollTrigger()) return;

  const triggers = entries.map((entry, index) => {
    const next = entries[index + 1]?.heading;
    return {
      entry,
      trigger: ScrollTrigger.create({
        trigger: entry.heading,
        start: `top ${ACTIVE_LINE}`,
        endTrigger: next || document.body,
        end: next ? `top ${ACTIVE_LINE}` : "bottom bottom",
        onToggle: recompute,
      }),
    };
  });

  function recompute() {
    const active = triggers.find((t) => t.trigger.isActive);
    if (active) {
      setActive(active.entry);
      return;
    }

    const scrollY = window.scrollY;
    const first = triggers[0];
    const last = triggers[triggers.length - 1];
    const isBeforeFirst = first && scrollY < first.trigger.start;

    setActive(isBeforeFirst ? first.entry : (last?.entry ?? null));
  }

  recompute();
}