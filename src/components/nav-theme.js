// src/components/nav-theme.js
//
// Adapte la navbar (fixe) à ce qui passe dessous :
//   1. version claire au-dessus des sections sombres, activée avec
//      data-nav-theme="light" | "dark" | "auto" ("auto" mesure la luminosité
//      de l'image de la section) ;
//   2. lien de la page active en blanc (au lieu d'orange) au-dessus des fonds
//      orange ou foncés, où l'orange ne se voit plus.
//
// Tout est lu dans les positions réelles à chaque scroll. Des repères calculés
// d'avance (ScrollTrigger) se décalent dès qu'une image chargée plus haut
// change la hauteur de la page : le logo passait en blanc avant la section.

import { onWindowEvent } from "../utils/listeners.js";

const LUMINANCE_THRESHOLD = 140;
const SAMPLE_SIZE = 32;

// Fonds entièrement orange (dégradé CSS).
const ORANGE_SELECTOR = ".large-quote--content";
// Visuels lus sous le lien actif, dans l'ordre d'affichage.
const IMAGE_SELECTOR = ".what-step-banner, .cta-image-layer, .story-card--banner, .blog-card-banner";
// Blocs clairs posés sur ces visuels : l'orange s'y lit normalement.
const LIGHT_COVER_SELECTOR = ".story-card-content";
// La navbar floute ce qui passe dessous : on fait la moyenne autour du lien.
const SAMPLE_OFFSETS = [-40, 0, 40];
// Luminance (0 = noir, 1 = blanc) sous laquelle le blanc se lit mieux que
// l'orange. Deux seuils pour que le lien ne clignote pas à la limite.
const WHITE_LINK_BELOW = 0.55;
const ORANGE_LINK_ABOVE = 0.62;
const PAGE_COLOR = [251, 241, 228];

const samples = new Map(); // src -> { width, height, data } | null (en cours ou en échec)

function sampleImage(src) {
  return new Promise((resolve, reject) => {
    const proxy = new Image();
    proxy.crossOrigin = "anonymous";
    proxy.decoding = "async";
    proxy.onerror = () => reject(new Error("proxy image load error"));
    proxy.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = SAMPLE_SIZE;
        canvas.height = SAMPLE_SIZE;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(proxy, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        resolve({ width: proxy.naturalWidth, height: proxy.naturalHeight, data });
      } catch (err) {
        reject(err);
      }
    };
    proxy.src = src;
  });
}

function averageLuminance({ data }) {
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    total += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return total / (data.length / 4);
}

// La plus petite version de l'image suffit pour lire ses couleurs.
function smallestSource(img) {
  const candidates = (img.getAttribute("srcset") || "")
    .split(/,\s+/)
    .map((candidate) => candidate.trim().split(/\s+/))
    .filter(([url, width]) => url && /^\d+w$/.test(width || ""))
    .sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10));
  return candidates[0]?.[0] || img.currentSrc || img.src;
}

function getSample(img, onReady) {
  const src = smallestSource(img);
  if (!samples.has(src)) {
    samples.set(src, null);
    sampleImage(src)
      .then((sample) => {
        samples.set(src, sample);
        onReady();
      })
      .catch(() => {});
  }
  return samples.get(src);
}

function contains(rect, x, y) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

// Couleur [r, g, b, a] de l'image autour du point (x, y), en object-fit: cover.
function colorAround(img, rect, sample, x, y) {
  const [posX, posY] = getComputedStyle(img)
    .objectPosition.split(" ")
    .map((value) => (value.endsWith("%") ? parseFloat(value) / 100 : 0.5));
  const scale = Math.max(rect.width / sample.width, rect.height / sample.height);
  const width = sample.width * scale;
  const height = sample.height * scale;
  const left = rect.left + (rect.width - width) * posX;
  const top = rect.top + (rect.height - height) * posY;
  const toCell = (value) => Math.min(SAMPLE_SIZE - 1, Math.max(0, Math.floor(value * SAMPLE_SIZE)));

  const sum = [0, 0, 0, 0];
  SAMPLE_OFFSETS.forEach((dx) => {
    SAMPLE_OFFSETS.forEach((dy) => {
      const column = toCell((x + dx - left) / width);
      const row = toCell((y + dy - top) / height);
      const index = (row * SAMPLE_SIZE + column) * 4;
      const alpha = sample.data[index + 3];
      for (let i = 0; i < 3; i++) sum[i] += sample.data[index + i] * alpha;
      sum[3] += alpha;
    });
  });
  const [r, g, b, alpha] = sum;
  const divisor = alpha || 1;
  return [r / divisor, g / divisor, b / divisor, alpha / SAMPLE_OFFSETS.length ** 2];
}

function relativeLuminance([r, g, b]) {
  const linear = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function horizontallyOverlaps(rectA, rectB) {
  return rectA.left < rectB.right && rectA.right > rectB.left;
}

export function initNavTheme(root = document) {
  const nav = document.querySelector(".navbar");
  if (!nav) return;

  const bar = nav.querySelector(".navbar-left") || nav;
  const zones = [
    { el: nav.querySelector(".navbar-left"), className: "nav-light-logo", side: "left" },
    { el: nav.querySelector(".navbar-right .menu"), className: "nav-light-menu", side: "right" },
    { el: nav.querySelector(".navbar-right .button"), className: "nav-light-button", side: "right" },
  ].filter((zone) => zone.el);

  // Le menu mobile a son propre fond clair (styles/_nav.scss) : rien à adapter.
  const menu = nav.querySelector(".navbar-right .menu");
  const orangeAreas = Array.from(root.querySelectorAll(ORANGE_SELECTOR));
  const lightCovers = Array.from(root.querySelectorAll(LIGHT_COVER_SELECTOR));
  const images = Array.from(root.querySelectorAll(IMAGE_SELECTOR)).filter((el) => el.tagName === "IMG");

  const entries = Array.from(root.querySelectorAll("[data-nav-theme]"), (section) => {
    const declaredTheme = section.dataset.navTheme;
    const entry = {
      section,
      theme: declaredTheme === "auto" ? "dark" : declaredTheme,
      img: null,
      side: section.dataset.navThemeSide || null,
    };
    if (declaredTheme !== "auto") return entry;

    const imgSelector = section.dataset.navThemeImage || "img";
    entry.img = section.tagName === "IMG" ? section : section.querySelector(imgSelector);
    if (!entry.img) {
      console.warn('[NavTheme] data-nav-theme="auto" mais aucune image trouvée dans', section);
      return entry;
    }

    sampleImage(entry.img.currentSrc || entry.img.src)
      .then((sample) => {
        entry.theme = averageLuminance(sample) > LUMINANCE_THRESHOLD ? "dark" : "light";
        update();
      })
      .catch((err) => {
        console.warn("[NavTheme] Analyse de l'image impossible, fallback:", entry.theme, err);
      });
    return entry;
  });

  function updateTheme() {
    const barRect = bar.getBoundingClientRect();
    const line = barRect.top + barRect.height / 2;
    const active = [...entries].reverse().find(({ section, theme }) => {
      if (!theme) return false;
      const rect = section.getBoundingClientRect();
      return rect.top <= line && rect.bottom > line;
    });
    const isLight = active?.theme === "light";
    const imgRect = isLight && active.img ? active.img.getBoundingClientRect() : null;

    zones.forEach(({ el, className, side }) => {
      let light = isLight;
      if (isLight) {
        light = imgRect
          ? horizontallyOverlaps(el.getBoundingClientRect(), imgRect)
          : !active.side || active.side === "both" || active.side === side;
      }
      el.classList.toggle(className, light);
    });
  }

  // Luminance du fond au point donné ; null si aucun visuel suivi n'est dessous.
  function backgroundLuminance(x, y) {
    if (lightCovers.some((cover) => contains(cover.getBoundingClientRect(), x, y))) return null;

    const color = [0, 0, 0];
    let remaining = 1;

    for (let i = images.length - 1; i >= 0 && remaining > 0.05; i--) {
      const rect = images[i].getBoundingClientRect();
      const isNear = rect.width && rect.top < window.innerHeight * 2 && rect.bottom > -window.innerHeight;
      if (!isNear) continue;
      const sample = getSample(images[i], update); // chargé un écran à l'avance
      if (!sample || !contains(rect, x, y)) continue;

      const [r, g, b, a] = colorAround(images[i], rect, sample, x, y);
      const weight = remaining * (a / 255);
      color[0] += r * weight;
      color[1] += g * weight;
      color[2] += b * weight;
      remaining -= weight;
    }

    if (remaining === 1) return null;
    return relativeLuminance(color.map((value, i) => value + PAGE_COLOR[i] * remaining));
  }

  function updateCurrentLink() {
    const rect = menu?.querySelector(".w--current")?.getBoundingClientRect();
    if (!rect?.width) {
      menu?.classList.remove("nav-current-white");
      return;
    }

    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    let white = orangeAreas.some((area) => contains(area.getBoundingClientRect(), x, y));
    if (!white) {
      const luminance = backgroundLuminance(x, y);
      const limit = menu.classList.contains("nav-current-white") ? ORANGE_LINK_ABOVE : WHITE_LINK_BELOW;
      white = luminance !== null && luminance < limit;
    }
    menu.classList.toggle("nav-current-white", white);
  }

  let frame = 0;
  function update() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!owner.isConnected) return;
      updateTheme();
      updateCurrentLink();
    });
  }

  const owner = root === document ? document.querySelector('[data-barba="container"]') || document.body : root;
  onWindowEvent("scroll", owner, update, { passive: true });
  onWindowEvent("resize", owner, update);
  update();
}
