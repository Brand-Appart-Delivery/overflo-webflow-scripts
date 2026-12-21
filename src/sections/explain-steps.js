// src/sections/explain-steps.js
//
// Section ".explain" de la home, avec le header, dans une scène (.home-scene).
//
// Desktop : les deux sections sont empilées et restent collées en
// position: sticky pendant qu'on traverse la scène. Tout est calculé à partir
// de la position de scroll, sans capter les gestes ni recaler la page : on peut
// s'arrêter n'importe où, y compris au milieu d'une transition. Position p :
// 0 = header, 1 = première étape, 2 = deuxième… (un écran de scroll par étape).
// Le nouvel écran se dévoile du bas vers le haut, à la vitesse du scroll, sur
// l'ancien qui s'efface ; les textes défilent avec la page.
//
// Tablette/mobile (classe .is-flow, comme sur cash.app) : rien n'est épinglé, la
// page défile normalement. Chaque étape montre son écran, puis son texte en
// dessous ; seul le fond passe en fondu du beige au dégradé à l'arrivée sur les
// étapes. Mise en page : styles/_explain.scss.

import { hasScrollTrigger, BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { getControllerForElement } from "../components/decorative-videos.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { createStepIcon } from "./explain-step-icon.js";
import { getHomeHeader } from "./home-header.js";

const WIPE_RADIUS = 24;
// Le nouvel écran commence à apparaître après cette part de la transition…
const WIPE_START = 0.15;
// … et il est toujours complet avant l'arrivée sur l'étape.
const WIPE_MAX_END = 0.97;

// Mobile : le fond change quand la section arrive à cette hauteur de l'écran, et
// une vidéo démarre quand cette part de son écran est visible.
const FLOW_BACKGROUND_START = "top 65%";
const FLOW_VIDEO_VISIBLE = 0.4;

// L'icône d'une étape se remplit pendant que son texte arrive, et elle est pleine
// quand il s'arrête. Desktop : part de la transition ; mobile : hauteur d'écran.
const ICON_FILL_START = 0.55;
const ICON_FILL_END = 0.98;
const FLOW_ICON_START = "top 88%";
const FLOW_ICON_END = "top 52%";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

function createScene(section, header, stepCount) {
  const scene = document.createElement("div");
  scene.className = "home-scene";
  // Un écran par étape, plus celui qui reste collé.
  scene.style.setProperty("--home-scene-screens", header ? stepCount + 1 : stepCount);
  section.before(scene);
  // Fond du mode mobile : reste collé derrière les deux sections.
  const background = document.createElement("div");
  background.className = "home-scene-bg";
  background.setAttribute("aria-hidden", "true");
  scene.append(background);
  if (header) scene.append(header);
  scene.append(section);
  return scene;
}

function getVideoController(banner) {
  const video = banner?.querySelector("video[data-controller-id]");
  return video ? getControllerForElement(video) : null;
}

export function initExplainSteps(root = document) {
  if (!hasScrollTrigger()) return;

  const section = root.querySelector(".explain");
  if (!section || section.dataset.explainInit) return;

  const contentWrapper = section.querySelector(":scope > .explain--content");
  if (!contentWrapper) return;

  const steps = Array.from(contentWrapper.querySelectorAll(":scope > .explain-step")).map(
    (step, index) => ({
      step,
      icon: createStepIcon(step, index),
      text: step.querySelector(".explain-step--text"),
      banner: step.querySelector(".explain-step-banner"),
      isPlaying: false,
    })
  );
  if (!steps.length) return;
  section.dataset.explainInit = "1";

  const headerSection = section.previousElementSibling?.matches(".home-header")
    ? section.previousElementSibling
    : null;
  const header = getHomeHeader(headerSection);
  // Sans header, la scène commence directement sur la première étape.
  const firstPosition = headerSection ? 0 : 1;

  const scene = createScene(section, headerSection, steps.length);
  const mobileMq = maxWidthQuery(BREAKPOINTS.tablet);

  let isMobile = mobileMq.matches;
  let stepDistance = window.innerHeight;
  let isInView = true;

  function applyLayout() {
    isMobile = mobileMq.matches;
    scene.classList.toggle("is-flow", isMobile);
    steps.forEach(({ step, text, banner }, index) => {
      if (isMobile) {
        gsap.set([step, text, banner].filter(Boolean), { clearProps: "all" });
        banner?.classList.remove("is-wiping");
      } else {
        gsap.set(step, { position: "absolute", inset: 0, zIndex: index + 1 });
      }
    });
    if (isMobile) header?.render(0, 0);
  }

  function measure() {
    if (isMobile !== mobileMq.matches) applyLayout();
    if (isMobile) return;

    const transitions = steps.length - firstPosition;
    const distance = scene.offsetHeight - section.offsetHeight;
    stepDistance = transitions > 0 ? distance / transitions : distance;

    steps.forEach((entry) => {
      entry.bannerHeight = entry.banner?.offsetHeight ?? 0;
    });
    header?.measure(steps[0].banner, section);
  }

  // Part visible (0 à 1) de la bannière `index` à la position p. Le bord du
  // dévoilement avance d'un pixel par pixel scrollé.
  function getRevealed(index, position) {
    if (index >= steps.length) return 0;
    if (index + 1 <= firstPosition) return 1;
    const wipeLength = steps[index].bannerHeight / (stepDistance || 1);
    const end = Math.min(WIPE_MAX_END, WIPE_START + wipeLength);
    return clamp01((position - index - WIPE_START) / Math.max(0.01, end - WIPE_START));
  }

  function renderText(text, distanceToStep) {
    if (text) gsap.set(text, { y: -distanceToStep * stepDistance });
  }

  function renderIcon({ icon }, progress) {
    icon?.render(prefersReducedMotion() ? 1 : clamp01(progress));
  }

  function renderBanner({ banner, bannerHeight }, revealed, covered) {
    if (!banner) return;
    const radius = Math.min(WIPE_RADIUS, (bannerHeight * revealed) / 2);
    gsap.set(banner, {
      opacity: revealed > 0 ? 1 - covered : 0,
      clipPath: `inset(${(1 - revealed) * 100}% 0% 0% 0% round ${radius}px)`,
    });
  }

  // Une vidéo repart du début quand son écran apparaît, et se met en pause
  // quand il est entièrement caché ou que la scène a quitté la page.
  function syncVideo(entry, isVisible) {
    if (entry.isPlaying === isVisible) return;
    const video = getVideoController(entry.banner);
    if (!video) return;
    entry.isPlaying = isVisible;
    if (isVisible) video.replay();
    else video.pause();
  }

  function render() {
    if (!trigger || isMobile) return;
    const position = firstPosition + trigger.progress * (steps.length - firstPosition);
    const revealed = steps.map((_, index) => getRevealed(index, position));

    // Étape à l'écran : la dernière dont l'écran est au moins à moitié dévoilé.
    const activeIndex = revealed.filter((value) => value >= 0.5).length - 1;

    steps.forEach((entry, index) => {
      const covered = revealed[index + 1] ?? 0;
      renderText(entry.text, position - (index + 1));
      renderIcon(entry, (position - index - ICON_FILL_START) / (ICON_FILL_END - ICON_FILL_START));
      renderBanner(entry, revealed[index], covered);
      syncVideo(entry, isInView && revealed[index] > 0 && covered < 1);

      entry.step.style.pointerEvents = index === activeIndex ? "auto" : "none";
      // decorative-videos.js cache le bouton lecture/pause sous .is-wiping.
      entry.banner?.classList.toggle("is-wiping", index !== activeIndex);
    });

    header?.render(clamp01(position), revealed[0]);
  }

  function update() {
    measure();
    render();
  }

  let trigger = null;
  applyLayout();
  measure();
  trigger = ScrollTrigger.create({
    id: "explain-steps",
    trigger: scene,
    start: "top top",
    end: () => "+=" + (scene.offsetHeight - section.offsetHeight),
    invalidateOnRefresh: true,
    onUpdate: render,
    onRefresh: update,
  });
  render();

  ScrollTrigger.create({
    trigger: scene,
    start: "top bottom",
    end: "bottom top",
    onToggle: (self) => {
      isInView = self.isActive;
      render();
    },
  });

  // Mobile : fond en fondu, et vidéos lancées quand leur écran est visible.
  ScrollTrigger.create({
    trigger: section,
    start: FLOW_BACKGROUND_START,
    onEnter: () => scene.classList.add("is-on-steps"),
    onLeaveBack: () => scene.classList.remove("is-on-steps"),
  });

  // Mobile : l'icône de chaque étape se remplit en montant dans l'écran.
  steps.forEach((entry) => {
    if (!entry.icon) return;
    const renderFlow = ({ progress }) => isMobile && renderIcon(entry, progress);
    ScrollTrigger.create({
      trigger: entry.icon.el,
      start: FLOW_ICON_START,
      end: FLOW_ICON_END,
      onUpdate: renderFlow,
      onRefresh: renderFlow,
    });
  });

  const videoObserver = new IntersectionObserver(
    (records) => {
      if (!section.isConnected) videoObserver.disconnect();
      else if (isMobile) {
        records.forEach(({ target, isIntersecting, intersectionRatio }) => {
          const entry = steps.find(({ banner }) => banner === target);
          if (!isIntersecting) syncVideo(entry, false);
          else if (intersectionRatio >= FLOW_VIDEO_VISIBLE) syncVideo(entry, true);
        });
      }
    },
    { threshold: [0, FLOW_VIDEO_VISIBLE] }
  );
  steps.forEach(({ banner }) => banner && videoObserver.observe(banner));

  // Vidéos et images qui prennent leur taille après coup, rotation, resize.
  const resizeObserver = new ResizeObserver(() => {
    if (!section.isConnected) resizeObserver.disconnect();
    else update();
  });
  [section, headerSection, ...steps.map(({ banner }) => banner)]
    .filter(Boolean)
    .forEach((el) => resizeObserver.observe(el));

  return trigger;
}
