// src/sections/large-quote.js
//
// ".large-quote" : la citation est découpée en lignes visuelles qui se
// remplissent l'une après l'autre pendant que le texte traverse l'écran. La
// section n'est jamais épinglée : la progression suit le scroll, avec un léger
// lissage.

import { prefersReducedMotion, onMotionPreferenceChange } from "../utils/motion.js";
import { hasScrollTrigger, BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { onMediaChange, onWidthResize } from "../utils/listeners.js";

const SMOOTH_EASE = 0.15;

function splitIntoWordTokens(html) {
  const withMarkers = html.replace(/<br\s*\/?>/gi, " \n ");
  const div = document.createElement("div");
  div.innerHTML = withMarkers;
  const text = div.textContent || "";
  return text.split(/\s+/).filter(Boolean);
}

function detectVisualLines(measureEl, tokens) {
  measureEl.innerHTML = "";
  const wordEls = [];

  tokens.forEach((token) => {
    if (token === "\n") {
      wordEls.push({ forcedBreak: true });
      return;
    }
    const span = document.createElement("span");
    span.className = "large-quote-word";
    span.textContent = token;
    measureEl.appendChild(span);
    measureEl.appendChild(document.createTextNode(" "));
    wordEls.push({ el: span, forcedBreak: false });
  });

  const lines = [];
  let currentWords = [];
  let currentTop = null;
  let forceBreak = false;

  wordEls.forEach((w) => {
    if (w.forcedBreak) {
      forceBreak = true;
      return;
    }
    const top = w.el.offsetTop;
    if (currentTop === null) {
      currentTop = top;
      currentWords.push(w.el.textContent);
    } else if (top !== currentTop || forceBreak) {
      lines.push(currentWords.join(" "));
      currentWords = [w.el.textContent];
      currentTop = top;
      forceBreak = false;
    } else {
      currentWords.push(w.el.textContent);
    }
  });
  if (currentWords.length) lines.push(currentWords.join(" "));

  return lines;
}

export function initLargeQuoteReveal(root = document) {
  if (!hasScrollTrigger()) return;

  const section = root.querySelector(".large-quote");
  const textEl = root.querySelector(".large-quote-text");
  if (!section || !textEl) return;

  if (textEl.dataset.revealInit) return;
  textEl.dataset.revealInit = "1";

  const originalHTML = textEl.innerHTML;
  const tokens = splitIntoWordTokens(originalHTML);

  textEl.classList.add("large-quote-text-lines");

  const mobileMq = maxWidthQuery(BREAKPOINTS.mobile);

  let st = null;
  let overlays = [];
  let total = 0;

  function updateOverlays(progress) {
    overlays.forEach((overlay, index) => {
      const segmentStart = index / total;
      const segmentEnd = (index + 1) / total;
      const raw = (progress - segmentStart) / (segmentEnd - segmentStart);
      const lineProgress = Math.min(1, Math.max(0, raw));
      overlay.style.setProperty("--reveal", `${lineProgress * 100}%`);
    });
  }

  function applyStaticState() {
    overlays.forEach((overlay) => {
      overlay.style.setProperty("--reveal", "100%");
    });
  }

  function rebuildLines() {
    const lineStrings = detectVisualLines(textEl, tokens);

    textEl.innerHTML = "";
    overlays = lineStrings.map((line) => {
      const lineWrap = document.createElement("div");
      lineWrap.className = "large-quote-line-wrap";

      const base = document.createElement("div");
      base.className = "large-quote-text-base";
      base.textContent = line;

      const overlay = document.createElement("div");
      overlay.className = "large-quote-text-reveal";
      overlay.setAttribute("aria-hidden", "true");
      overlay.textContent = line;

      lineWrap.appendChild(base);
      lineWrap.appendChild(overlay);
      textEl.appendChild(lineWrap);

      return overlay;
    });
    total = overlays.length;
  }

  function createScrollAnimation() {
    let targetProgress = 0;
    let currentProgress = 0;
    let rafId = null;

    function tick() {
      currentProgress += (targetProgress - currentProgress) * SMOOTH_EASE;
      // Arrivé à la cible : on s'arrête (sinon le masque est redessiné à
      // chaque image, même section hors écran).
      const settled = Math.abs(targetProgress - currentProgress) < 0.001;
      if (settled) currentProgress = targetProgress;
      updateOverlays(currentProgress);
      rafId = settled ? null : requestAnimationFrame(tick);
    }
    updateOverlays(0);

    const trigger = ScrollTrigger.create({
      id: "large-quote-reveal",
      // Desktop : la section fait un écran de haut, on suit donc le texte.
      trigger: mobileMq.matches ? section : textEl,
      start: mobileMq.matches ? "top 70%" : "top 85%",
      end: mobileMq.matches ? "bottom 70%" : "bottom 55%",
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        targetProgress = self.progress;
        if (!rafId) rafId = requestAnimationFrame(tick);
      },
      onKill: () => {
        if (rafId) cancelAnimationFrame(rafId);
      },
    });

    return trigger;
  }

  function setup() {
    if (st) {
      st.kill();
      st = null;
    }
    if (!total) return;

    if (prefersReducedMotion()) {
      applyStaticState();
    } else {
      st = createScrollAnimation();
      ScrollTrigger.refresh();
    }
  }

  rebuildLines();
  setup();
  onMotionPreferenceChange(setup, section);
  onMediaChange(mobileMq, section, setup);

  // Les retours à la ligne dépendent de la largeur : on redécoupe.
  onWidthResize(section, () => {
    if (!section.isConnected) return;
    rebuildLines();
    setup();
  });

  // … et de la taille de police : main.css ou la police web peuvent arriver
  // après ce premier découpage (sinon les lignes restent calculées sur
  // l'ancienne taille). On ne redécoupe que si la taille a vraiment changé.
  const layoutKey = () => `${getComputedStyle(textEl).fontSize}|${textEl.clientWidth}`;
  let lastLayoutKey = layoutKey();
  let observer = null;
  function rebuildIfFontChanged() {
    if (!section.isConnected) {
      observer?.disconnect();
      return;
    }
    const key = layoutKey();
    if (key === lastLayoutKey) return;
    lastLayoutKey = key;
    rebuildLines();
    setup();
  }
  if ("ResizeObserver" in window) {
    observer = new ResizeObserver(rebuildIfFontChanged);
    observer.observe(textEl);
  }
  document.fonts?.ready.then(rebuildIfFontChanged);

  return st;
}