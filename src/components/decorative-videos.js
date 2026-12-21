// src/components/decorative-videos.js
//
// Pilote les <video data-video-trigger="…"> posées dans Webflow : chaque vidéo
// reçoit un controller (trigger / replay / reset / pause…) que les autres
// modules utilisent. Une <img data-video-source="…"> est aussi acceptée : elle
// est remplacée par une <video>.
// Référence complète : docs/VIDEO.md.

import { prefersReducedMotion } from "../utils/motion.js";
import { BREAKPOINTS, maxWidthQuery } from "../utils/env.js";

// Vidéos posées dans Webflow et pas encore branchées.
const AUTHORED_VIDEOS = "video[data-video-trigger]:not([data-controller-id])";

const controllers = new Map();
const videosById = new Map();
let autoIdCounter = 0;

const trackedButtons = new Set();
let tickerAttached = false;

const mobileMq = maxWidthQuery(BREAKPOINTS.mobile);

// En dessous de cette largeur, les vidéos défilent avec la page : le bouton
// lecture/pause est posé dans la page (absolute) au lieu de suivre la vidéo à
// l'écran (fixed), sinon il tremble pendant le scroll tactile.
const buttonInPageMq = maxWidthQuery(BREAKPOINTS.tablet);

const PRELOAD_ROOT_MARGIN = "150% 0px 150% 0px";

// Vidéo jouée d'un trait (data-video-loop="false") : elle reste sur sa
// dernière image puis repart du début (retour client : les animations doivent
// tourner en continu). data-video-once="true" la joue une seule fois.
const REPLAY_HOLD_MS = 2000;

// iOS en mode économie d'énergie refuse la lecture automatique. On réessaie un
// peu, puis on affiche la dernière image (l'écran complet, la première est
// presque vide) et on relance au premier toucher.
const PLAY_RETRY_MS = 400;
const PLAY_MAX_RETRIES = 2;
let autoplayRefused = false;

function showLastFrame(video) {
  const seek = () => {
    if (video.paused) video.currentTime = Math.max(0, video.duration - 0.05);
  };
  if (video.readyState >= 1) seek();
  else video.addEventListener("loadedmetadata", seek, { once: true });
}

function playEngagedOnFirstTouch() {
  const unlock = () => {
    ["touchend", "click", "keydown"].forEach((type) => document.removeEventListener(type, unlock, true));
    autoplayRefused = false;
    Array.from(engagedIds).forEach((id) => controllers.get(id)?.replayIfPaused());
  };
  ["touchend", "click", "keydown"].forEach((type) => document.addEventListener(type, unlock, true));
}

const engagedIds = new Set();

const primedSrcTimestamps = new Map();
const DUPLICATE_SRC_STAGGER = 400; // ms

// Les propriétés oui/non d'un composant Webflow sont publiées « True » / « False ».
const isOff = (value) => value?.toLowerCase() === "false";
const isOn = (value) => value?.toLowerCase() === "true";

function readBoolAttr(el, ...names) {
  for (const name of names) {
    const value = el.dataset[name];
    if (value !== undefined) return !isOff(value);
  }
  return true;
}

function readBoolAttrResponsive(el, baseName, mobileName) {
  if (mobileMq.matches) {
    const mobileValue = el.dataset[mobileName];
    if (mobileValue !== undefined) return !isOff(mobileValue);
  }
  const value = el.dataset[baseName];
  if (value !== undefined) return !isOff(value);
  return true;
}

function readNumberAttr(el, name, fallback) {
  const value = el.dataset[name];
  if (value === undefined) return fallback;
  const num = parseFloat(value);
  return Number.isNaN(num) ? fallback : num;
}

// Pause entre deux lectures, en ms (0 = pas de relance après la fin).
function readLoopDelay(el, { nativeLoop, hasSegment }) {
  if (el.dataset.videoLoopDelay) return readNumberAttr(el, "videoLoopDelay", 0);
  if (nativeLoop || hasSegment || isOn(el.dataset.videoOnce)) return 0;
  return REPLAY_HOLD_MS;
}

function guessVideoType(url) {
  if (!url) return null;
  const clean = url.split("?")[0].toLowerCase();
  if (clean.endsWith(".webm")) return "video/webm";
  if (clean.endsWith(".mov") || clean.endsWith(".mp4")) return 'video/mp4; codecs="hvc1"';
  return null;
}

function primeFirstFrame(video) {
  const attemptPrime = () => {
    video
      .play()
      .then(() => {
        // Déjà lancée entre-temps (vidéo visible dès le chargement, ex. hero) :
        // on ne l'arrête pas.
        if (engagedIds.has(video.dataset.controllerId)) return;
        video.pause();
        video.currentTime = 0;
      })
      .catch(() => {});
  };
  if (video.readyState >= 2) {
    attemptPrime();
  } else {
    video.addEventListener("loadeddata", attemptPrime, { once: true });
  }
}

function reloadAndPrime(video) {
  video.load();
  primeFirstFrame(video);
}

function collectVideoSrc(video) {
  const source = video.querySelector("source");
  return source?.src || video.currentSrc || video.src || null;
}

function scheduledPrime(video) {
  const src = collectVideoSrc(video);
  if (!src) {
    reloadAndPrime(video);
    return;
  }

  const lastTime = primedSrcTimestamps.get(src) || 0;
  const now = Date.now();
  const wait = Math.max(0, lastTime + DUPLICATE_SRC_STAGGER - now);

  primedSrcTimestamps.set(src, now + wait);

  if (wait > 0) {
    setTimeout(() => reloadAndPrime(video), wait);
  } else {
    reloadAndPrime(video);
  }
}

function createController(video, config, id) {
  let delayTimer = null;
  let loopDelayTimer = null;
  let isLooping = false;
  let pendingReadyPlay = null;
  let userPaused = false;
  let retryTimer = null;

  // Entre deux lectures, la vidéo est arrêtée mais compte comme « en lecture ».
  const isHolding = () => video.ended && config.loopDelay > 0 && !userPaused;

  function clearPendingReadyPlay() {
    if (pendingReadyPlay) {
      video.removeEventListener("canplay", pendingReadyPlay);
      pendingReadyPlay = null;
    }
  }

  function clearDelay() {
    clearTimeout(retryTimer);
    if (delayTimer) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
  }

  function clearLoopDelay() {
    if (loopDelayTimer) {
      clearTimeout(loopDelayTimer);
      loopDelayTimer = null;
    }
  }

  function play(retries = PLAY_MAX_RETRIES) {
    clearTimeout(retryTimer);
    video.play().catch((error) => {
      if (error.name !== "NotAllowedError") return;
      if (autoplayRefused || retries <= 0) {
        if (!autoplayRefused) playEngagedOnFirstTouch();
        autoplayRefused = true;
        showLastFrame(video);
        return;
      }
      retryTimer = setTimeout(() => {
        if (engagedIds.has(id) && video.paused && !userPaused) play(retries - 1);
      }, PLAY_RETRY_MS);
    });
  }

  function restartSegment() {
    video.currentTime = config.loopStart ?? 0;
    play();
  }

  function restartFull() {
    video.currentTime = 0;
    play();
  }

  function onTimeUpdate() {
    if (isLooping && config.loopEnd != null && video.currentTime >= config.loopEnd) {
      if (config.loopDelay > 0) {
        video.pause();
        clearLoopDelay();
        loopDelayTimer = setTimeout(() => {
          loopDelayTimer = null;
          restartSegment();
        }, config.loopDelay);
      } else {
        restartSegment();
      }
    }
  }

  function onEnded() {
    if (config.loopStart != null || config.loopEnd != null) {
      isLooping = true;
      if (config.loopDelay > 0) {
        clearLoopDelay();
        loopDelayTimer = setTimeout(() => {
          loopDelayTimer = null;
          restartSegment();
        }, config.loopDelay);
      } else {
        restartSegment();
      }
    } else if (config.loopDelay > 0) {
      clearLoopDelay();
      loopDelayTimer = setTimeout(() => {
        loopDelayTimer = null;
        restartFull();
      }, config.loopDelay);
    }
  }

  video.addEventListener("timeupdate", onTimeUpdate);
  video.addEventListener("ended", onEnded);

  // `forceRestart` : ignore l'état "ended"/replay et repart systématiquement
  // de currentTime = 0. Utilisé par replay(), pour garantir un "relance à
  // chaque fois" indépendant de la position où la vidéo en était restée
  // (contrairement à trigger(), qui ne rembobine que si video.ended).
  function doTrigger({ forceRestart = false } = {}) {
    clearDelay();
    clearLoopDelay();
    userPaused = false;
    engagedIds.add(id);

    const start = () => {
      if (forceRestart) {
        isLooping = false;
        video.currentTime = 0;
      } else if (video.ended) {
        if (!config.replay && !config.loopDelay) return;
        isLooping = false;
        video.currentTime = 0;
      }

      if (video.readyState < 3) {
        clearPendingReadyPlay();
        pendingReadyPlay = () => {
          pendingReadyPlay = null;
          play();
        };
        video.addEventListener("canplay", pendingReadyPlay, { once: true });
      }

      play();
    };

    if (config.delay > 0) {
      delayTimer = setTimeout(start, config.delay);
    } else {
      start();
    }
  }

  return {
    trigger() {
      doTrigger();
    },
    // Redémarre systématiquement depuis le début, peu importe l'état actuel
    // (en cours de lecture, en pause à mi-parcours, ou terminée).
    replay() {
      doTrigger({ forceRestart: true });
    },
    replayIfPaused() {
      if (video.paused && !userPaused) doTrigger({ forceRestart: true });
    },
    reset() {
      clearDelay();
      clearLoopDelay();
      clearPendingReadyPlay();
      isLooping = false;
      engagedIds.delete(id);
      video.pause();
      // Pas encore chargée (loin de l'écran) : rien à remettre à zéro.
      if (video.preload !== "none") reloadAndPrime(video);
    },
    close() {
      clearDelay();
      clearLoopDelay();
      clearPendingReadyPlay();
      engagedIds.delete(id);
      video.pause();
    },
    play() {
      play();
    },
    pause() {
      clearDelay();
      clearLoopDelay();
      clearPendingReadyPlay();
      engagedIds.delete(id);
      video.pause();
    },
    toggle() {
      if (this.isPlaying()) {
        userPaused = true;
        clearLoopDelay();
        // Déjà arrêtée entre deux lectures : pause() n'émet pas d'événement.
        if (video.paused) video.dispatchEvent(new Event("pause"));
        else video.pause();
      } else {
        userPaused = false;
        engagedIds.add(id);
        play();
      }
    },
    isPlaying() {
      return (!video.paused && !video.ended) || isHolding();
    },
    suspend() {
      clearDelay();
      clearLoopDelay();
      clearPendingReadyPlay();
      video.pause();
    },
    resume() {
      if (!engagedIds.has(id) || userPaused) return;

      // Si la vidéo est déjà arrivée à sa fin (lecture unique, sans replay
      // ni loop en cours), on ne relance rien : un simple changement
      // d'onglet ne doit pas remettre la vidéo à zéro.
      if (video.ended && !config.replay && !config.loopDelay && !isLooping) return;

      isLooping = isLooping && (config.loopStart != null || config.loopEnd != null);
      doTrigger();
    },
  };
}

function isVisuallyHidden(el) {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) <= 0.02 ||
      node.classList.contains("is-wiping")
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function syncButtonPositions() {
  const inPage = buttonInPageMq.matches;

  trackedButtons.forEach((entry) => {
    const { video, wrapper, button } = entry;

    if (!video.isConnected) {
      trackedButtons.delete(entry);
      return;
    }

    const rect = video.getBoundingClientRect();
    const inViewport =
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth;

    const eligible =
      inViewport && rect.width > 0 && rect.height > 0 && !isVisuallyHidden(video);

    if (eligible !== entry.eligible) {
      entry.eligible = eligible;
      button.classList.toggle("is-visible", eligible);
    }

    const x = rect.right - button.offsetWidth / 2 + 32 + (inPage ? window.scrollX : 0);
    const y = rect.bottom - button.offsetHeight / 2 - 16 + (inPage ? window.scrollY : 0);
    wrapper.style.position = inPage ? "absolute" : "fixed";
    wrapper.style.transform = `translate(${x}px, ${y}px)`;
  });
}

function startPositionSync() {
  if (tickerAttached) return;
  tickerAttached = true;
  gsap.ticker.add(syncButtonPositions);
}

function stopPositionSyncIfEmpty() {
  if (trackedButtons.size === 0 && tickerAttached) {
    gsap.ticker.remove(syncButtonPositions);
    tickerAttached = false;
  }
}

function attachPlayPauseButton(video, id, requested) {
  if (!requested) return;

  const wrapper = document.createElement("div");
  wrapper.className = "video-play-pause-wrapper";
  wrapper.style.position = "fixed";
  wrapper.style.top = "0";
  wrapper.style.left = "0";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "video-play-pause";
  button.setAttribute("aria-label", "Lecture / Pause");
  button.dataset.videoControl = id;
  button.dataset.videoAction = "toggle";
  button.dataset.videoAutoBound = "1";
  // stroke="currentColor" et non var(…) : Safari (donc tout iOS/iPadOS)
  // ignore les variables CSS dans les attributs SVG, l'icône devenait
  // invisible. La couleur vient de `color` en CSS (styles/_explain.scss).
  button.innerHTML = `
    <span class="icon-play" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 5V19L18 12L7 5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"></path></svg>
    </span>
    <span class="icon-pause" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M8 5V19" stroke="currentColor" stroke-width="2"></path><path d="M16 5V19" stroke="currentColor" stroke-width="2"></path></svg>
    </span>
  `;

  wrapper.appendChild(button);
  document.body.appendChild(wrapper);

  button.addEventListener("click", (e) => {
    e.preventDefault();
    const controller = controllers.get(id);
    controller?.toggle();
  });

  const syncPlayingState = () =>
    button.classList.toggle("is-playing", Boolean(controllers.get(id)?.isPlaying()));
  video.addEventListener("play", syncPlayingState);
  video.addEventListener("pause", syncPlayingState);
  video.addEventListener("ended", syncPlayingState);
  syncPlayingState();

  const entry = { video, wrapper, button, eligible: false };
  trackedButtons.add(entry);
  startPositionSync();
  syncButtonPositions();

  video.addEventListener(
    "error",
    () => {
      trackedButtons.delete(entry);
      wrapper.remove();
      stopPositionSyncIfEmpty();
    },
    { once: true }
  );
}

function registerExistingVideo(video) {
  const id = video.dataset.controllerId;
  if (!id || controllers.has(id)) return;

  video.muted = true;
  video.defaultMuted = true;

  const delay = readNumberAttr(video, "videoDelay", 0);
  const loopStart =
    video.dataset.videoLoopStart !== undefined ? parseFloat(video.dataset.videoLoopStart) : null;
  const loopEnd =
    video.dataset.videoLoopEnd !== undefined ? parseFloat(video.dataset.videoLoopEnd) : null;
  const loopDelay = readLoopDelay(video, {
    nativeLoop: video.loop,
    hasSegment: loopStart != null || loopEnd != null,
  });
  const replay = readBoolAttrResponsive(video, "videoReplay", "videoReplayMobile");

  if (loopDelay > 0) {
    video.loop = false;
  }

  scheduledPrime(video);

  const controller = createController(video, { delay, loopStart, loopEnd, loopDelay, replay }, id);
  controllers.set(id, controller);
  videosById.set(id, video);

  const showControls = isOn(video.dataset.videoControls);
  attachPlayPauseButton(video, id, showControls);
}

let visibilityHandlersAttached = false;

function suspendAllEngaged() {
  engagedIds.forEach((id) => {
    controllers.get(id)?.suspend();
  });
}

function resumeAllEngaged() {
  Array.from(engagedIds).forEach((id) => {
    controllers.get(id)?.resume();
  });
}

function attachVisibilityHandlers() {
  if (visibilityHandlersAttached) return;
  visibilityHandlersAttached = true;

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      suspendAllEngaged();
    } else {
      resumeAllEngaged();
    }
  });

  window.addEventListener("pageshow", (e) => {
    if (e.persisted && !document.hidden) {
      resumeAllEngaged();
    }
  });
}

// Charge une vidéo quand on approche de sa section, pas toutes au démarrage
// (plus de vingt sur la home : trop pour un téléphone). On observe la section :
// une vidéo décalée ou masquée par une animation n'est pas « visible ».
function loadWhenNear(video, load) {
  const target = video.closest("section") || video;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    },
    { rootMargin: PRELOAD_ROOT_MARGIN }
  );
  observer.observe(target);
}

// Hors écran, une vidéo qui tourne en boucle est suspendue ; elle reprend au retour.
function suspendOffscreen(video, controller) {
  const id = video.dataset.controllerId;
  let onScreen = false;
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) controller.resume();
    else controller.suspend();
  }).observe(video);
  // Scroll rapide : sa section peut la lancer alors qu'elle a déjà quitté l'écran.
  video.addEventListener("play", () => {
    if (!onScreen && engagedIds.has(id)) controller.suspend();
  });
}

export function initDecorativeVideos(root = document) {
  controllers.clear();
  videosById.clear();
  engagedIds.clear();

  trackedButtons.forEach(({ wrapper }) => wrapper.remove());
  trackedButtons.clear();
  stopPositionSyncIfEmpty();

  attachVisibilityHandlers();

  const existingVideos = Array.from(root.querySelectorAll("video[data-controller-id]"));
  existingVideos.forEach((video) => registerExistingVideo(video));

  const videos = Array.from(root.querySelectorAll(AUTHORED_VIDEOS));
  videos.forEach(setPosterFromImage);
  const images = Array.from(root.querySelectorAll("img[data-video-source]"));
  if (!videos.length && !images.length) return;
  if (prefersReducedMotion()) return;

  // Un observer par seuil de visibilité (data-video-threshold, 0 par défaut).
  const observers = new Map();
  const getVisibilityObserver = (threshold) => {
    if (observers.has(threshold)) return observers.get(threshold);
    const steps = threshold > 0 ? Array.from({ length: 11 }, (_, i) => i / 10) : [0];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;
          if (video.dataset.videoTrigger !== "visible") return;
          if (isOff(video.dataset.videoLazy)) return;

          const controller = getControllerForElement(video);

          // Seuil atteignable même pour une vidéo plus haute que l'écran.
          const rootHeight = entry.rootBounds?.height || window.innerHeight;
          const height = entry.boundingClientRect.height || 1;
          const needed = Math.min(threshold, (rootHeight * 0.9) / height);
          const visible = entry.isIntersecting && entry.intersectionRatio >= needed;

          if (visible) {
            if (video.dataset.videoInView === "1") return;
            video.dataset.videoInView = "1";
            if (controller) {
              controller.trigger();
            } else {
              video.play().catch(() => {});
            }
          } else if (!entry.isIntersecting) {
            video.dataset.videoInView = "0";
            if (controller) {
              controller.pause();
            } else {
              video.pause();
            }
          }
        });
      },
      { threshold: steps }
    );
    observers.set(threshold, observer);
    return observer;
  };

  videos.forEach((video) => setupVideo(video, getVisibilityObserver));
  images.forEach((img) => swapToVideo(img, getVisibilityObserver));
}

// Composant « Reinsurance Card » : la vidéo est posée juste avant l'image, qui
// lui sert d'affiche (cachée en CSS, voir styles/_base.scss).
function setPosterFromImage(video) {
  if (video.getAttribute("poster")) return;
  const img = video.nextElementSibling;
  if (img?.matches("img")) video.poster = img.currentSrc || img.src;
}

function attachVideoSources(video, { webmSrc, hevcSrc }) {
  if (!hevcSrc) {
    video.src = webmSrc;
    return;
  }

  const sourceHevc = document.createElement("source");
  sourceHevc.src = hevcSrc;
  sourceHevc.type = guessVideoType(hevcSrc) || 'video/mp4; codecs="hvc1"';
  video.appendChild(sourceHevc);

  const sourceWebm = document.createElement("source");
  sourceWebm.src = webmSrc;
  sourceWebm.type = guessVideoType(webmSrc) || "video/webm";
  video.appendChild(sourceWebm);
}

function swapToVideo(img, getVisibilityObserver) {
  const webmSrc = img.dataset.videoSource;
  if (!webmSrc) return;

  const video = document.createElement("video");
  video.poster = img.currentSrc || img.src;
  video.className = img.className;
  video.style.cssText = img.style.cssText;
  Object.assign(video.dataset, img.dataset);
  attachVideoSources(video, { webmSrc, hevcSrc: img.dataset.videoSourceHevc || null });

  img.replaceWith(video);
  setupVideo(video, getVisibilityObserver);
}

// Les options se lisent sur la vidéo elle-même (data-video-*).
function setupVideo(video, getVisibilityObserver) {
  const trigger = video.dataset.videoTrigger === "manual" ? "manual" : "visible";
  const autoplay = readBoolAttrResponsive(video, "videoAutoplay", "videoAutoplayMobile");
  const nativeLoopRequested = readBoolAttr(video, "videoLoop", "videoInfinite");
  const lazy = readBoolAttr(video, "videoLazy");
  const delay = readNumberAttr(video, "videoDelay", 0);
  const loopStart = readNumberAttr(video, "videoLoopStart", null);
  const loopEnd = readNumberAttr(video, "videoLoopEnd", null);
  const loopDelay = readLoopDelay(video, {
    nativeLoop: nativeLoopRequested,
    hasSegment: loopStart != null || loopEnd != null,
  });
  const replay = readBoolAttrResponsive(video, "videoReplay", "videoReplayMobile");
  const showControls = isOn(video.dataset.videoControls);
  const id = video.dataset.videoId || `video-auto-${++autoIdCounter}`;
  // Vidéo jouée d'un trait : par défaut, on attend qu'une part soit visible,
  // pour voir son début. 20 % : l'écran du hero, plus haut qu'un téléphone,
  // n'en montre pas davantage au chargement.
  const defaultThreshold = nativeLoopRequested ? 0 : 0.2;
  const threshold = Math.min(1, Math.max(0, readNumberAttr(video, "videoThreshold", defaultThreshold)));
  const visibilityObserver = getVisibilityObserver(threshold);

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "none";
  video.loop = nativeLoopRequested && loopStart == null && loopEnd == null && loopDelay <= 0;
  video.setAttribute("aria-hidden", "true");
  video.dataset.videoTrigger = trigger;
  video.dataset.controllerId = id;

  loadWhenNear(video, () => {
    video.preload = "auto";
    if (engagedIds.has(id)) return; // déjà lancée par sa section
    scheduledPrime(video);
  });

  const controller = createController(video, { delay, loopStart, loopEnd, loopDelay, replay }, id);
  controllers.set(id, controller);
  videosById.set(id, video);

  attachPlayPauseButton(video, id, showControls);

  if (trigger === "visible") {
    visibilityObserver.observe(video);

    if (autoplay) {
      video.addEventListener(
        "canplay",
        () => {
          // Pas de lecture hors écran : sinon la vidéo est finie avant
          // qu'on arrive dessus. L'observer la lance quand elle est visible.
          if (lazy && video.dataset.videoInView !== "1") return;
          controller.trigger();
        },
        { once: true }
      );
    }
  } else if (!video.closest(".explain")) {
    // sections/explain-steps.js met déjà ses vidéos en pause hors écran.
    suspendOffscreen(video, controller);
  }
}

// API publique (voir docs/VIDEO.md) : controller par data-video-id.
export function getVideoController(id) {
  return controllers.get(id);
}

export function getControllerForElement(el) {
  const id = el?.dataset?.controllerId;
  return id ? controllers.get(id) : null;
}

export function initVideoControls(root = document) {
  const buttons = Array.from(root.querySelectorAll("[data-video-control]"));

  buttons.forEach((btn) => {
    if (btn.dataset.videoAutoBound === "1") return;

    const id = btn.dataset.videoControl;
    const action = btn.dataset.videoAction || "toggle";
    const video = videosById.get(id);
    const controller = controllers.get(id);
    if (!video || !controller) return;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      controller[action]?.();
    });

    const sync = () => btn.classList.toggle("is-playing", controller.isPlaying());
    video.addEventListener("play", sync);
    video.addEventListener("pause", sync);
    sync();
  });
}