// src/sections/zoom-reveal.js
//
// Section ".zoom" : l'écran principal reste centré pendant que les cartes
// "outils" en sortent. Desktop : les cartes sortent au fil du scroll pendant
// que la section monte à l'écran (jamais épinglée), avec un tilt à la souris. Tablette/mobile : les cartes se
// posent directement sur l'écran, l'une après l'autre, dans une entrée jouée une
// fois. Les vidéos (data-video-trigger="manual") démarrent au reveal et se
// réinitialisent quand on remonte au-dessus de la section.

import { prefersReducedMotion, onMotionPreferenceChange } from "../utils/motion.js";
import { hasScrollTrigger, BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { onMediaChange, onWindowEvent } from "../utils/listeners.js";
import { getControllerForElement } from "../components/decorative-videos.js";

const PARALLAX_STRENGTH = 3;
const TILT_STRENGTH = 0.6;
const MOUSE_EASE = 0.08;

// Entrée des cartes « outils » : elles sortent du centre en ligne droite,
// comme avant, mais l'une après l'autre (stagger) au lieu de toutes ensemble
// (retours client 009 / 065).
const TOOL_SPAN = 0.42; // part de la progression occupée par chaque carte
const TOOL_VIDEO_AT = 0.98; // la vidéo d'une carte démarre quand elle est posée
// Desktop : début et fin de la sortie des cartes, selon la place du haut de la
// section dans l'écran. À la fin, la scène entière est visible et centrée.
const DESKTOP_START = "top 60%";
const DESKTOP_END = "top -15%";

// Tablette/mobile : les cartes chevauchent le téléphone. Au lieu de sortir de
// derrière lui (elles sembleraient traverser l'écran), elles apparaissent devant,
// tout près de leur place. L'entrée a sa propre durée : arrêter de scroller ne
// laisse pas de carte à moitié transparente.
const MOBILE_ENTER_START = "top 65%";
const MOBILE_ENTER_DURATION = 1.8;
const MOBILE_ENTER_FROM = 0.8; // part du trajet déjà faite quand la carte apparaît
const MOBILE_ENTER_SCALE = 0.85;

// Tablette : même composition que sur desktop (cartes autour du téléphone), juste
// agrandie pour occuper la largeur.
const TABLET_STAGE_SCALE = 1.35;

// Mobile : la scène est agrandie davantage (Webflow l'agrandit déjà de 1,3) et
// les cartes sont rapprochées pour rester dans l'écran, de part et d'autre du
// téléphone.
const MOBILE_STAGE_SCALE = 1.46;
const MOBILE_SPREAD_X = 0.85;
const MOBILE_EDGE_MARGIN = 16; // px gardés entre une carte et le bord de l'écran (8px du bloc)

// Tablette et mobile : part du téléphone visible, le reste est coupé par le bas
// de la section, comme sur desktop en 1440×900.
const PHONE_VISIBLE = 0.9;

// La scène (écran + cartes) est dessinée en pixels pour un écran 1440×900.
// Sur un écran plus grand, elle est agrandie d'autant pour garder la même
// place à l'écran (sinon elle paraît petite et flotte en bas de la section).
const STAGE_REF_WIDTH = 1440;
const STAGE_REF_HEIGHT = 900;
const STAGE_MAX_SCALE = 1.8;

function readTranslate(el) {
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === "none") return { x: 0, y: 0 };
  const matrix = new DOMMatrixReadOnly(transform);
  return { x: matrix.m41, y: matrix.m42 };
}

function getRevealVideoControllers(section) {
  return Array.from(section.querySelectorAll('[data-video-trigger="manual"]'))
    .map((el) => getControllerForElement(el))
    .filter(Boolean);
}

function getMainVideoController(main) {
  return getControllerForElement(main);
}

function getToolsVideoControllers(section) {
  return Array.from(section.querySelectorAll('.zoom-content--tools[data-video-trigger="manual"]'))
    .map((el) => getControllerForElement(el))
    .filter(Boolean);
}

export function initZoomReveal(root = document) {
  if (!hasScrollTrigger()) return;

  const section = root.querySelector(".zoom");
  if (!section) return;

  if (section.dataset.zoomInit) return;
  section.dataset.zoomInit = "1";

  const content = section.querySelector(".zoom-content");
  const main = section.querySelector(".zoom-content--main");
  const tools = Array.from(section.querySelectorAll(".zoom-content--tools"));
  if (!content || !main || !tools.length) return;

  const mobileEase = gsap.parseEase("power2.out");
  const mainDepth = parseFloat(main.dataset.zoomOffset) || 0;
  // Positions en part de la largeur de la scène (Webflow les donne en cqw) : elles
  // restent justes quand la fenêtre change de taille.
  const stageWidth = content.offsetWidth || 1;
  const toolData = tools.map((tool) => {
    const translate = readTranslate(tool);
    const w = tool.offsetWidth;
    const h = tool.offsetHeight;
    const offset = {
      x: (translate.x + w / 2) / stageWidth,
      y: (translate.y + h / 2) / stageWidth,
    };
    return {
      offset,
      depth: parseFloat(tool.dataset.zoomOffset) || 1,
      angle: Math.atan2(offset.y, offset.x),
      // Ordre choisi dans Webflow : data-zoom-order="1", "2"… sur la carte.
      order: parseFloat(tool.dataset.zoomOrder),
      rank: 0,
    };
  });

  // Ordre d'apparition : d'abord les cartes qui ont un data-zoom-order (du plus
  // petit au plus grand), puis les autres dans le sens des aiguilles d'une
  // montre en partant du haut.
  const clockwise = (data) => (data.angle + Math.PI * 2.5) % (Math.PI * 2);
  toolData
    .map((data, index) => ({ index, data }))
    .sort((p, q) => {
      const po = Number.isFinite(p.data.order) ? p.data.order : Infinity;
      const qo = Number.isFinite(q.data.order) ? q.data.order : Infinity;
      if (po !== qo) return po - qo;
      return clockwise(p.data) - clockwise(q.data);
    })
    .forEach(({ index }, rank) => {
      toolData[index].rank = rank;
    });

  function getToolOffset(index) {
    const { offset } = toolData[index];
    const width = content.offsetWidth;
    return { x: offset.x * width, y: offset.y * width };
  }

  function toolLocalProgress(index, progress) {
    const count = tools.length;
    const start = count > 1 ? (toolData[index].rank * (1 - TOOL_SPAN)) / (count - 1) : 0;
    return Math.min(1, Math.max(0, (progress - start) / TOOL_SPAN));
  }

  gsap.set(main, { zIndex: 5 });
  gsap.set(tools, {
    xPercent: -50,
    yPercent: -50,
    x: 0,
    y: 0,
    scale: 0.4,
    opacity: 0,
    zIndex: 1,
    transformPerspective: 1000,
  });

  const mobileMq = maxWidthQuery(BREAKPOINTS.tablet); // tablette comprise
  const phoneMq = maxWidthQuery(BREAKPOINTS.mobile);

  let st = null;
  let mainVideoTrigger = null;
  let toolsResetTrigger = null;
  let rafId = null;
  let mouseController = null;
  let mobileProgress = 0;
  let mobileHalfWidth = Infinity; // mis à jour par applyStageScale() en mobile
  let toolsTriggerTimeouts = [];

  const toolsVideoState = {
    revealed: false,
    controllers: [],
  };

  function stopMouseLoop() {
    if (mouseController) {
      mouseController.abort();
      mouseController = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function clearToolsTriggerTimeouts() {
    toolsTriggerTimeouts.forEach((id) => clearTimeout(id));
    toolsTriggerTimeouts = [];
  }

  function getToolsControllers() {
    if (!toolsVideoState.controllers.length) {
      toolsVideoState.controllers = getToolsVideoControllers(section);
    }
    return toolsVideoState.controllers;
  }

  function resetToolsVideos() {
    if (!triggeredTools.size) return;
    triggeredTools.clear();
    clearToolsTriggerTimeouts();
    getToolsControllers().forEach((c) => c.reset());
  }

  function resetRevealVideos() {
    clearToolsTriggerTimeouts();
    toolsVideoState.revealed = false;
    triggeredTools.clear();
    getRevealVideoControllers(section).forEach((c) => c.reset());
  }

  function updateToolsProgress(progress, mouseX = 0, mouseY = 0) {
    gsap.set(main, {
      rotateY: mouseX * TILT_STRENGTH * mainDepth * progress,
      rotateX: -mouseY * TILT_STRENGTH * mainDepth * progress,
    });

    const isMobile = mobileMq.matches;
    tools.forEach((tool, index) => {
      const { depth } = toolData[index];
      const offset = getToolOffset(index);
      let targetX = offset.x;
      let targetY = offset.y;
      if (isMobile) {
        // Position finale resserrée en largeur et gardée dans l'écran.
        const maxX = Math.max(0, mobileHalfWidth - tool.offsetWidth / 2);
        const isPhone = phoneMq.matches;
        targetX = Math.max(-maxX, Math.min(maxX, offset.x * (isPhone ? MOBILE_SPREAD_X : 1)));
      }

      // Progression propre à la carte : elle sort du centre en ligne droite.
      const linear = toolLocalProgress(index, progress);
      const local = isMobile ? mobileEase(linear) : linear;
      const travel = isMobile ? MOBILE_ENTER_FROM + (1 - MOBILE_ENTER_FROM) * local : local;
      const scaleFrom = isMobile ? MOBILE_ENTER_SCALE : 0.4;
      const x = targetX * travel + mouseX * PARALLAX_STRENGTH * depth;
      const y = targetY * travel + mouseY * PARALLAX_STRENGTH * depth;

      // Le tilt d'entrée a été retiré : seul le tilt lié à la souris subsiste.
      const mouseRotateY = mouseX * TILT_STRENGTH * depth * local;
      const mouseRotateX = -mouseY * TILT_STRENGTH * depth * local;

      gsap.set(tool, {
        x,
        y,
        rotateX: mouseRotateX,
        rotateY: mouseRotateY,
        scale: scaleFrom + (1 - scaleFrom) * local,
        opacity: local,
        zIndex: isMobile ? 6 : 1, // le téléphone est à 5
      });
    });
  }

  // Vidéo d'une carte : elle démarre quand la carte arrive à sa place.
  const triggeredTools = new Set();
  function syncToolVideos(progress) {
    tools.forEach((tool, index) => {
      if (triggeredTools.has(tool) || toolLocalProgress(index, progress) < TOOL_VIDEO_AT) return;
      const controller =
        getControllerForElement(tool) ||
        getControllerForElement(tool.querySelector("video[data-controller-id]"));
      if (!controller) return;
      triggeredTools.add(tool);
      controller.trigger();
    });
  }

  function applyStaticState() {
    content.style.perspective = "none";
    gsap.set(main, { rotateX: 0, rotateY: 0 });
    tools.forEach((tool, index) => {
      const offset = getToolOffset(index);
      gsap.set(tool, {
        x: offset.x,
        y: offset.y,
        rotateX: 0,
        rotateY: 0,
        rotation: 0,
        scale: 1,
        opacity: 1,
      });
    });
  }

  function createScrollAndMouseAnimation() {
    content.style.perspective = "1400px";

    let progress = 0;
    let mouseX = 0;
    let mouseY = 0;
    let curMouseX = 0;
    let curMouseY = 0;

    function syncToolsVideos(p) {
      syncToolVideos(p);
    }

    function tick() {
      updateToolsProgress(progress, curMouseX, curMouseY);
    }

    const trigger = ScrollTrigger.create({
      id: "zoom-reveal",
      trigger: section,
      start: DESKTOP_START,
      end: DESKTOP_END,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progress = self.progress;
        tick();
        syncToolsVideos(progress);
      },
    });

    function onMouseMove(e) {
      const rect = section.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      mouseX = Math.max(-0.5, Math.min(0.5, relX));
      mouseY = Math.max(-0.5, Math.min(0.5, relY));
    }

    mouseController = new AbortController();
    window.addEventListener("mousemove", onMouseMove, { signal: mouseController.signal });

    function raf() {
      if (!section.isConnected) {
        stopMouseLoop();
        return;
      }
      // Rien à redessiner quand la souris est immobile (ou absente : tablette) ;
      // le scroll, lui, redessine dans onUpdate.
      if (Math.abs(mouseX - curMouseX) > 0.0005 || Math.abs(mouseY - curMouseY) > 0.0005) {
        curMouseX += (mouseX - curMouseX) * MOUSE_EASE;
        curMouseY += (mouseY - curMouseY) * MOUSE_EASE;
        tick();
      }
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return trigger;
  }

  function setupMainVideoTrigger() {
    let mainRevealed = false;
    let mainController = null;

    function getController() {
      if (!mainController) {
        mainController = getMainVideoController(main);
      }
      return mainController;
    }

    return ScrollTrigger.create({
      id: "zoom-reveal-main-video-trigger",
      trigger: section,
      start: "top center",
      onEnter: () => {
        if (mainRevealed) return;
        mainRevealed = true;
        const c = getController();
        if (c) c.trigger();
      },
      onLeaveBack: () => {
        if (!mainRevealed) return;
        mainRevealed = false;
        const c = getController();
        if (c) c.reset();
      },
    });
  }

  function setupToolsVideoResetTrigger() {
    return ScrollTrigger.create({
      id: "zoom-reveal-tools-video-reset",
      trigger: section,
      start: "top bottom",
      onLeaveBack: () => resetToolsVideos(),
    });
  }

  // Mobile / tablette : l'entrée se joue quand la scène arrive à l'écran, et se
  // remet à zéro quand on remonte au-dessus de la section.
  function createMobileEnterAnimation() {
    content.style.perspective = "1400px";
    const state = { progress: 0 };
    let tween = null;

    function draw() {
      mobileProgress = state.progress;
      updateToolsProgress(mobileProgress);
      syncToolVideos(mobileProgress);
    }

    function rewind() {
      tween?.kill();
      state.progress = 0;
      draw();
    }
    rewind();

    toolsResetTrigger = ScrollTrigger.create({
      id: "zoom-reveal-mobile-reset",
      trigger: section,
      start: "top bottom",
      onLeaveBack: () => {
        rewind();
        resetRevealVideos();
      },
    });

    return ScrollTrigger.create({
      id: "zoom-reveal-mobile-enter",
      trigger: content,
      start: MOBILE_ENTER_START,
      onEnter: () => {
        getMainVideoController(main)?.trigger();
        if (state.progress > 0) return; // déjà jouée ou en cours
        tween = gsap.to(state, {
          progress: 1,
          duration: MOBILE_ENTER_DURATION,
          ease: "none",
          onUpdate: draw,
        });
      },
      onKill: () => tween?.kill(),
    });
  }

  function setup() {
    if (st) {
      st.kill();
      st = null;
    }
    if (mainVideoTrigger) {
      mainVideoTrigger.kill();
      mainVideoTrigger = null;
    }
    if (toolsResetTrigger) {
      toolsResetTrigger.kill();
      toolsResetTrigger = null;
    }
    stopMouseLoop();
    resetRevealVideos();

    if (prefersReducedMotion()) {
      applyStaticState();
    } else if (mobileMq.matches) {
      st = createMobileEnterAnimation();
    } else {
      st = createScrollAndMouseAnimation();
      mainVideoTrigger = setupMainVideoTrigger();
      toolsResetTrigger = setupToolsVideoResetTrigger();
    }
  }

  // Desktop uniquement ; la propriété CSS `scale` se cumule avec les
  // transformations GSAP des cartes sans les écraser.
  function applyStageScale() {
    content.style.scale = "";
    content.style.translate = "";
    content.style.marginBottom = "";
    content.style.transformOrigin = "";
    if (mobileMq.matches) {
      content.style.transformOrigin = "50% 0%";
      const isPhone = phoneMq.matches;
      content.style.scale = String(isPhone ? MOBILE_STAGE_SCALE : TABLET_STAGE_SCALE);
      const rect = content.getBoundingClientRect();
      const layoutWidth = content.offsetWidth || 1;
      const visualScale = rect.width / layoutWidth; // scale Webflow × le nôtre
      // Demi-largeur d'écran disponible, en coordonnées de la scène.
      mobileHalfWidth = (window.innerWidth / 2 - MOBILE_EDGE_MARGIN) / (visualScale || 1);
      // Le scale ne change pas la mise en page : on réserve la hauteur affichée,
      // en coupant le bas du téléphone.
      if (rect.height > 50) {
        const phoneTop = main.offsetTop * visualScale;
        const phoneHeight = main.offsetHeight * visualScale;
        const margin = phoneTop + phoneHeight * PHONE_VISIBLE - content.offsetHeight;
        content.style.marginBottom = `${Math.round(margin)}px`;
      }
      return;
    }

    const ratio = Math.min(
      window.innerWidth / STAGE_REF_WIDTH,
      window.innerHeight / STAGE_REF_HEIGHT,
    );
    const scale = Math.min(STAGE_MAX_SCALE, Math.max(1, ratio));
    if (scale <= 1) return;

    // La scène est calée en bas de la section : elle grandit vers le haut
    // depuis le bas, ce qui garde aussi la même part du téléphone coupée en
    // bas (volontaire) qu'en 1440×900.
    content.style.transformOrigin = "50% 100%";
    content.style.scale = String(Math.round(scale * 1000) / 1000);
  }

  // Remet la scène et les cartes à la taille de la fenêtre.
  function updateStage() {
    applyStageScale();
    if (prefersReducedMotion()) applyStaticState();
    else if (st) updateToolsProgress(mobileMq.matches ? mobileProgress : st.progress);
  }

  applyStageScale();
  setup();
  onMotionPreferenceChange(setup, section);
  onMediaChange(mobileMq, section, () => {
    applyStageScale();
    setup();
  });

  let stageResizeTimer;
  onWindowEvent("resize", section, () => {
    clearTimeout(stageResizeTimer);
    stageResizeTimer = setTimeout(updateStage, 150);
  });
  onWindowEvent("load", section, updateStage);
  // Après chaque refresh, la mise en page est stable (images chargées, pins posés).
  function onStageRefresh() {
    if (!section.isConnected) {
      ScrollTrigger.removeEventListener("refresh", onStageRefresh);
      return;
    }
    updateStage();
  }
  ScrollTrigger.addEventListener("refresh", onStageRefresh);

  return st;
}