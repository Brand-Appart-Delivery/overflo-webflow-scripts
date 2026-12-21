(() => {
  // src/core/webflow.js
  function onWebflowReady(fn) {
    window.Webflow || (window.Webflow = []);
    window.Webflow.push(fn);
  }
  function restartWebflowInteractions() {
    var _a, _b, _c, _d;
    try {
      (_a = window.Webflow) == null ? void 0 : _a.destroy();
      (_b = window.Webflow) == null ? void 0 : _b.ready();
      (_d = (_c = window.Webflow) == null ? void 0 : _c.require("ix2")) == null ? void 0 : _d.init();
    } catch (e) {
      console.warn("[Barba] Erreur reinitWebflowIX2", e);
    }
  }

  // src/utils/env.js
  var hasGsap = () => typeof gsap !== "undefined";
  var hasScrollTrigger = () => typeof ScrollTrigger !== "undefined";
  var BREAKPOINTS = {
    mobile: 767,
    tablet: 992
  };
  function maxWidthQuery(px) {
    return window.matchMedia(`(max-width: ${px}px)`);
  }
  function hasFinePointer() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  // src/core/lenis.js
  function initLenis() {
    if (typeof Lenis === "undefined") return;
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
    const withScrollTrigger = hasGsap() && hasScrollTrigger();
    if (hasScrollTrigger()) {
      ScrollTrigger.config({
        autoRefreshEvents: "visibilitychange,DOMContentLoaded,load",
        ignoreMobileResize: true
      });
    }
    if (maxWidthQuery(BREAKPOINTS.mobile).matches) {
      if (withScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        let lastWidth2 = window.innerWidth;
        let timer;
        window.addEventListener("resize", () => {
          if (window.innerWidth === lastWidth2) return;
          lastWidth2 = window.innerWidth;
          clearTimeout(timer);
          timer = setTimeout(() => ScrollTrigger.refresh(), 200);
        });
      }
      return;
    }
    const lenis = new Lenis({
      duration: 1.2,
      smoothWheel: true,
      touchMultiplier: 2
    });
    window.lenis = lenis;
    if ("ResizeObserver" in window) {
      let raf;
      new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          lenis.resize();
          if (hasScrollTrigger()) ScrollTrigger.refresh();
        });
      }).observe(document.documentElement);
    }
    if (withScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1e3));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
    window.addEventListener("load", () => {
      lenis.resize();
      if (hasScrollTrigger()) ScrollTrigger.refresh();
    });
  }

  // src/utils/motion.js
  var query = window.matchMedia("(prefers-reduced-motion: reduce)");
  function prefersReducedMotion() {
    return query.matches;
  }
  function onMotionPreferenceChange(callback, owner = null) {
    const handler = (e) => {
      if (owner && !owner.isConnected) {
        query.removeEventListener("change", handler);
        return;
      }
      callback(e.matches);
    };
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }

  // src/utils/dom.js
  function createIdGenerator() {
    let counter = 0;
    return (prefix) => {
      counter += 1;
      return `${prefix}-${counter}`;
    };
  }
  var FOCUSABLE_CHILDREN = "a, button, [tabindex]";
  function waitForImages(container) {
    const pending = Array.from(container.querySelectorAll("img")).filter((img) => !img.complete);
    if (!pending.length) return Promise.resolve();
    return Promise.all(
      pending.map(
        (img) => new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        })
      )
    );
  }

  // src/components/collapse.js
  var OPEN_ICON_SVG = `<div class="icon"><div class="icon"><svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4.16797V15.8346" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path><path d="M4.16797 10H15.8346" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div></div>`;
  var CLOSE_ICON_SVG = `<div class="icon"><div class="icon"><svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.16797 10H15.8346" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div></div>`;
  var COLLAPSE_BLOCK_REGEX = /(?:<p>)?\[collapse\](?:<\/p>)?([\s\S]*?)(?:<p>)?\[\/collapse\](?:<\/p>)?/gi;
  var QUESTION_REGEX = /(?:<p>)?\[q\]([\s\S]*?)\[\/q\](?:<\/p>)?/gi;
  var OPEN_DURATION = 0.5;
  var CLOSE_DURATION = 0.45;
  var EASE = "power2.inOut";
  var nextId = createIdGenerator();
  function buildCollapseItem(question, answerHTML) {
    const questionId = nextId("collapse-question");
    const answerId = nextId("collapse-answer");
    return `
        <div class="collapse-item">
          <h3 data-skip-normalize>
            <div class="collapse-item-top">
              <div class="collapse-item-question">${question}</div>
              <a href="#" class="collapse-item-action w-inline-block" id="${questionId}" aria-controls="${answerId}" aria-expanded="false" role="button" tabindex="0">
                <div class="collapse-item-open icon-xs">${OPEN_ICON_SVG}</div>
                <div class="collapse-item-close icon-xs">${CLOSE_ICON_SVG}</div>
              </a>
            </div>
          </h3>
          <div class="collapse-item-content" id="${answerId}" aria-labelledby="${questionId}" role="region" aria-hidden="true">
            <div class="collapse-item-answer w-richtext">${answerHTML}</div>
          </div>
        </div>
      `;
  }
  function initRichTextCollapse(root = document) {
    const contentEl = root.querySelector(".article-content-text") || root;
    if (!COLLAPSE_BLOCK_REGEX.test(contentEl.innerHTML)) return;
    COLLAPSE_BLOCK_REGEX.lastIndex = 0;
    contentEl.innerHTML = contentEl.innerHTML.replace(COLLAPSE_BLOCK_REGEX, (match, body) => {
      const parts = body.split(QUESTION_REGEX);
      let itemsHTML = "";
      for (let i = 1; i < parts.length; i += 2) {
        const question = (parts[i] || "").trim();
        const answerHTML = (parts[i + 1] || "").trim();
        if (!question) continue;
        itemsHTML += buildCollapseItem(question, answerHTML);
      }
      return `<div class="rt-collapse-list">${itemsHTML}</div>`;
    });
  }
  function ensureAccessibleMarkup(item) {
    const row = item.querySelector(".collapse-item-top");
    const trigger = item.querySelector(".collapse-item-action") || row;
    const content = item.querySelector(".collapse-item-content");
    if (!trigger || !content) return { trigger: null, content: null };
    const isOpen2 = item.classList.contains("is-open");
    if (!trigger.id) trigger.id = nextId("collapse-question");
    if (!content.id) content.id = nextId("collapse-answer");
    trigger.setAttribute("aria-controls", content.id);
    content.setAttribute("aria-labelledby", trigger.id);
    if (!content.hasAttribute("role")) content.setAttribute("role", "region");
    if (!trigger.hasAttribute("aria-expanded")) {
      trigger.setAttribute("aria-expanded", isOpen2 ? "true" : "false");
    }
    if (!content.hasAttribute("aria-hidden")) {
      content.setAttribute("aria-hidden", isOpen2 ? "false" : "true");
    }
    if (trigger.tagName !== "BUTTON") {
      if (!trigger.hasAttribute("role")) trigger.setAttribute("role", "button");
      if (!trigger.hasAttribute("tabindex")) trigger.tabIndex = 0;
    }
    if (row && row !== trigger) {
      row.removeAttribute("role");
      row.removeAttribute("tabindex");
      row.removeAttribute("aria-expanded");
    }
    return { trigger, content };
  }
  function setExpanded(item, trigger, content, expanded, duration) {
    item.classList.toggle("is-open", expanded);
    trigger.setAttribute("aria-expanded", expanded ? "true" : "false");
    content.setAttribute("aria-hidden", expanded ? "false" : "true");
    const openIcon = item.querySelector(".collapse-item-open");
    const closeIcon = item.querySelector(".collapse-item-close");
    if (openIcon) openIcon.style.display = expanded ? "none" : "flex";
    if (closeIcon) closeIcon.style.display = expanded ? "flex" : "none";
    content.querySelectorAll("a, button, [tabindex]").forEach((el) => {
      el.tabIndex = expanded ? 0 : -1;
    });
    gsap.killTweensOf(content);
    if (expanded) {
      gsap.set(content, { height: "auto" });
      const target = content.scrollHeight;
      gsap.fromTo(
        content,
        { height: 0 },
        {
          height: target,
          duration,
          ease: EASE,
          overwrite: true,
          onComplete: () => gsap.set(content, { height: "auto" })
        }
      );
    } else {
      gsap.set(content, { height: content.scrollHeight });
      gsap.to(content, { height: 0, duration, ease: EASE, overwrite: true });
    }
  }
  function toggleItem(row) {
    const item = row.closest(".collapse-item");
    if (!item) return;
    const { trigger, content } = ensureAccessibleMarkup(item);
    if (!trigger || !content) return;
    const reduced = prefersReducedMotion();
    const closeDuration = reduced ? 0 : CLOSE_DURATION;
    const isOpen2 = item.classList.contains("is-open");
    document.querySelectorAll(".collapse-item.is-open").forEach((openItem) => {
      if (openItem === item) return;
      const other = ensureAccessibleMarkup(openItem);
      if (other.trigger && other.content) {
        setExpanded(openItem, other.trigger, other.content, false, closeDuration);
      }
    });
    setExpanded(item, trigger, content, !isOpen2, isOpen2 ? closeDuration : reduced ? 0 : OPEN_DURATION);
  }
  function initCollapse() {
    document.querySelectorAll(".collapse-item").forEach((item) => {
      const { trigger, content } = ensureAccessibleMarkup(item);
      if (trigger && content && !item.classList.contains("is-open")) {
        gsap.set(content, { height: 0 });
      }
    });
    document.addEventListener("click", (e) => {
      const row = e.target.closest(".collapse-item-top");
      if (!row) return;
      e.preventDefault();
      toggleItem(row);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== " ") return;
      const row = e.target.closest(".collapse-item-top");
      if (!row) return;
      e.preventDefault();
      toggleItem(row);
    });
  }

  // src/components/decorative-videos.js
  var controllers = /* @__PURE__ */ new Map();
  var videosById = /* @__PURE__ */ new Map();
  var autoIdCounter = 0;
  var trackedButtons = /* @__PURE__ */ new Set();
  var tickerAttached = false;
  var mobileMq = maxWidthQuery(BREAKPOINTS.mobile);
  var buttonInPageMq = maxWidthQuery(BREAKPOINTS.tablet);
  var PRELOAD_ROOT_MARGIN = "150% 0px 150% 0px";
  var REPLAY_HOLD_MS = 2e3;
  var PLAY_RETRY_MS = 400;
  var PLAY_MAX_RETRIES = 2;
  var autoplayRefused = false;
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
      Array.from(engagedIds).forEach((id) => {
        var _a;
        return (_a = controllers.get(id)) == null ? void 0 : _a.replayIfPaused();
      });
    };
    ["touchend", "click", "keydown"].forEach((type) => document.addEventListener(type, unlock, true));
  }
  var engagedIds = /* @__PURE__ */ new Set();
  var primedSrcTimestamps = /* @__PURE__ */ new Map();
  var DUPLICATE_SRC_STAGGER = 400;
  function readBoolAttr(el, ...names) {
    for (const name of names) {
      const value = el.dataset[name];
      if (value !== void 0) return value !== "false";
    }
    return true;
  }
  function readBoolAttrResponsive(el, baseName, mobileName) {
    if (mobileMq.matches) {
      const mobileValue = el.dataset[mobileName];
      if (mobileValue !== void 0) return mobileValue !== "false";
    }
    const value = el.dataset[baseName];
    if (value !== void 0) return value !== "false";
    return true;
  }
  function readNumberAttr(el, name, fallback) {
    const value = el.dataset[name];
    if (value === void 0) return fallback;
    const num = parseFloat(value);
    return Number.isNaN(num) ? fallback : num;
  }
  function readLoopDelay(el, { nativeLoop, hasSegment }) {
    if (el.dataset.videoLoopDelay !== void 0) return readNumberAttr(el, "videoLoopDelay", 0);
    if (nativeLoop || hasSegment || el.dataset.videoOnce === "true") return 0;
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
      video.play().then(() => {
        if (engagedIds.has(video.dataset.controllerId)) return;
        video.pause();
        video.currentTime = 0;
      }).catch(() => {
      });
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
    return (source == null ? void 0 : source.src) || video.currentSrc || video.src || null;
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
      var _a;
      video.currentTime = (_a = config.loopStart) != null ? _a : 0;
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
          if (video.paused) video.dispatchEvent(new Event("pause"));
          else video.pause();
        } else {
          userPaused = false;
          engagedIds.add(id);
          play();
        }
      },
      isPlaying() {
        return !video.paused && !video.ended || isHolding();
      },
      suspend() {
        clearDelay();
        clearLoopDelay();
        clearPendingReadyPlay();
        video.pause();
      },
      resume() {
        if (!engagedIds.has(id) || userPaused) return;
        if (video.ended && !config.replay && !config.loopDelay && !isLooping) return;
        isLooping = isLooping && (config.loopStart != null || config.loopEnd != null);
        doTrigger();
      }
    };
  }
  function isVisuallyHidden(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) <= 0.02 || node.classList.contains("is-wiping")) {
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
      const inViewport = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
      const eligible = inViewport && rect.width > 0 && rect.height > 0 && !isVisuallyHidden(video);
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
      controller == null ? void 0 : controller.toggle();
    });
    const syncPlayingState = () => {
      var _a;
      return button.classList.toggle("is-playing", Boolean((_a = controllers.get(id)) == null ? void 0 : _a.isPlaying()));
    };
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
    const loopStart = video.dataset.videoLoopStart !== void 0 ? parseFloat(video.dataset.videoLoopStart) : null;
    const loopEnd = video.dataset.videoLoopEnd !== void 0 ? parseFloat(video.dataset.videoLoopEnd) : null;
    const loopDelay = readLoopDelay(video, {
      nativeLoop: video.loop,
      hasSegment: loopStart != null || loopEnd != null
    });
    const replay = readBoolAttrResponsive(video, "videoReplay", "videoReplayMobile");
    if (loopDelay > 0) {
      video.loop = false;
    }
    scheduledPrime(video);
    const controller = createController(video, { delay, loopStart, loopEnd, loopDelay, replay }, id);
    controllers.set(id, controller);
    videosById.set(id, video);
    const showControls = video.dataset.videoControls === "true";
    attachPlayPauseButton(video, id, showControls);
  }
  var visibilityHandlersAttached = false;
  function suspendAllEngaged() {
    engagedIds.forEach((id) => {
      var _a;
      (_a = controllers.get(id)) == null ? void 0 : _a.suspend();
    });
  }
  function resumeAllEngaged() {
    Array.from(engagedIds).forEach((id) => {
      var _a;
      (_a = controllers.get(id)) == null ? void 0 : _a.resume();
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
  function suspendOffscreen(video, controller) {
    const id = video.dataset.controllerId;
    let onScreen = false;
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) controller.resume();
      else controller.suspend();
    }).observe(video);
    video.addEventListener("play", () => {
      if (!onScreen && engagedIds.has(id)) controller.suspend();
    });
  }
  function initDecorativeVideos(root = document) {
    controllers.clear();
    videosById.clear();
    engagedIds.clear();
    trackedButtons.forEach(({ wrapper }) => wrapper.remove());
    trackedButtons.clear();
    stopPositionSyncIfEmpty();
    attachVisibilityHandlers();
    const existingVideos = Array.from(root.querySelectorAll("video[data-controller-id]"));
    existingVideos.forEach((video) => registerExistingVideo(video));
    const images = Array.from(root.querySelectorAll("img[data-video-source]"));
    if (!images.length) return;
    if (prefersReducedMotion()) return;
    const observers = /* @__PURE__ */ new Map();
    const getVisibilityObserver = (threshold) => {
      if (observers.has(threshold)) return observers.get(threshold);
      const steps = threshold > 0 ? Array.from({ length: 11 }, (_, i) => i / 10) : [0];
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            var _a;
            const video = entry.target;
            if (video.dataset.videoTrigger !== "visible") return;
            if (video.dataset.videoLazy === "false") return;
            const controller = getControllerForElement(video);
            const rootHeight = ((_a = entry.rootBounds) == null ? void 0 : _a.height) || window.innerHeight;
            const height = entry.boundingClientRect.height || 1;
            const needed = Math.min(threshold, rootHeight * 0.9 / height);
            const visible = entry.isIntersecting && entry.intersectionRatio >= needed;
            if (visible) {
              if (video.dataset.videoInView === "1") return;
              video.dataset.videoInView = "1";
              if (controller) {
                controller.trigger();
              } else {
                video.play().catch(() => {
                });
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
    images.forEach((img) => swapToVideo(img, getVisibilityObserver));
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
    const hevcSrc = img.dataset.videoSourceHevc || null;
    const trigger = img.dataset.videoTrigger === "manual" ? "manual" : "visible";
    const autoplay = readBoolAttrResponsive(img, "videoAutoplay", "videoAutoplayMobile");
    const nativeLoopRequested = readBoolAttr(img, "videoLoop", "videoInfinite");
    const lazy = readBoolAttr(img, "videoLazy");
    const delay = readNumberAttr(img, "videoDelay", 0);
    const loopStart = img.dataset.videoLoopStart !== void 0 ? parseFloat(img.dataset.videoLoopStart) : null;
    const loopEnd = img.dataset.videoLoopEnd !== void 0 ? parseFloat(img.dataset.videoLoopEnd) : null;
    const loopDelay = readLoopDelay(img, {
      nativeLoop: nativeLoopRequested,
      hasSegment: loopStart != null || loopEnd != null
    });
    const replay = readBoolAttrResponsive(img, "videoReplay", "videoReplayMobile");
    const showControls = img.dataset.videoControls === "true";
    const id = img.dataset.videoId || `video-auto-${++autoIdCounter}`;
    const defaultThreshold = nativeLoopRequested ? 0 : 0.2;
    const threshold = Math.min(1, Math.max(0, readNumberAttr(img, "videoThreshold", defaultThreshold)));
    const visibilityObserver = getVisibilityObserver(threshold);
    const video = document.createElement("video");
    video.poster = img.currentSrc || img.src;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    video.dataset.videoTrigger = trigger;
    video.dataset.videoLazy = String(lazy);
    video.dataset.controllerId = id;
    video.loop = nativeLoopRequested && loopStart == null && loopEnd == null && loopDelay <= 0;
    video.className = img.className;
    video.style.cssText = img.style.cssText;
    Object.entries(img.dataset).forEach(([key, value]) => {
      if (key.startsWith("video")) return;
      video.dataset[key] = value;
    });
    attachVideoSources(video, { webmSrc, hevcSrc });
    video.preload = "none";
    video.addEventListener("error", () => {
      controllers.delete(id);
      videosById.delete(id);
      engagedIds.delete(id);
      if (trigger === "visible") visibilityObserver.unobserve(video);
      video.replaceWith(img);
    });
    img.replaceWith(video);
    loadWhenNear(video, () => {
      video.preload = "auto";
      if (engagedIds.has(id)) return;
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
            if (lazy && video.dataset.videoInView !== "1") return;
            controller.trigger();
          },
          { once: true }
        );
      }
    } else if (!video.closest(".explain")) {
      suspendOffscreen(video, controller);
    }
  }
  function getControllerForElement(el) {
    var _a;
    const id = (_a = el == null ? void 0 : el.dataset) == null ? void 0 : _a.controllerId;
    return id ? controllers.get(id) : null;
  }
  function initVideoControls(root = document) {
    const buttons = Array.from(root.querySelectorAll("[data-video-control]"));
    buttons.forEach((btn) => {
      if (btn.dataset.videoAutoBound === "1") return;
      const id = btn.dataset.videoControl;
      const action = btn.dataset.videoAction || "toggle";
      const video = videosById.get(id);
      const controller = controllers.get(id);
      if (!video || !controller) return;
      btn.addEventListener("click", (e) => {
        var _a;
        e.preventDefault();
        (_a = controller[action]) == null ? void 0 : _a.call(controller);
      });
      const sync = () => btn.classList.toggle("is-playing", controller.isPlaying());
      video.addEventListener("play", sync);
      video.addEventListener("pause", sync);
      sync();
    });
  }

  // src/content/rich-text-table.js
  var TABLE_BLOCK_REGEX = /(?:<p>)?\[table(\s+split)?(?:\s+caption="([^"]*)")?\](?:<\/p>)?([\s\S]*?)(?:<p>)?\[\/table\](?:<\/p>)?/gi;
  function cleanRow(line) {
    return line.split(",").map((cell) => cell.trim());
  }
  function initRichTextTable(root = document) {
    const contentEl = root.querySelector(".article-content-text");
    if (!contentEl) return;
    if (!TABLE_BLOCK_REGEX.test(contentEl.innerHTML)) return;
    TABLE_BLOCK_REGEX.lastIndex = 0;
    contentEl.innerHTML = contentEl.innerHTML.replace(
      TABLE_BLOCK_REGEX,
      (match, splitFlag, caption, body) => {
        const useSplit = Boolean(splitFlag);
        const rows = body.replace(/<\/p>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").split("\n").map((line) => line.trim()).filter(Boolean).map(cleanRow);
        if (!rows.length) return match;
        const [headerRow, ...bodyRows] = rows;
        const theadHTML = `<tr>${headerRow.map((cell) => `<th scope="col">${cell}</th>`).join("")}</tr>`;
        const tbodyHTML = bodyRows.map((row) => {
          if (!useSplit) {
            return `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
          }
          const [rowHeader, ...rest] = row;
          const cellsHTML = rest.map((cell) => `<td>${cell}</td>`).join("");
          return `<tr><th scope="row">${rowHeader}</th>${cellsHTML}</tr>`;
        }).join("");
        const captionText = (caption || "").trim();
        const captionHTML = captionText ? `<caption>${captionText}</caption>` : `<caption class="sr-only">Data table</caption>`;
        return `
        <div class="rt-table-wrap">
          <table class="rt-table${useSplit ? " rt-table--split" : ""}">
            ${captionHTML}
            <thead>${theadHTML}</thead>
            <tbody>${tbodyHTML}</tbody>
          </table>
        </div>
      `;
      }
    );
  }

  // src/content/rich-text-steps.js
  var STEPS_BLOCK_REGEX = /(?:<p>)?\[steps\](?:<\/p>)?([\s\S]*?)(?:<p>)?\[\/steps\](?:<\/p>)?/gi;
  var STEP_TITLE_REGEX = /(?:<p>)?\[step\]([\s\S]*?)\[\/step\](?:<\/p>)?/gi;
  function initRichTextSteps(root = document) {
    const contentEl = root.querySelector(".article-content-text") || root;
    if (!STEPS_BLOCK_REGEX.test(contentEl.innerHTML)) return;
    STEPS_BLOCK_REGEX.lastIndex = 0;
    contentEl.innerHTML = contentEl.innerHTML.replace(STEPS_BLOCK_REGEX, (match, body) => {
      const parts = body.split(STEP_TITLE_REGEX);
      let itemsHTML = "";
      let stepNumber = 0;
      for (let i = 1; i < parts.length; i += 2) {
        const title = (parts[i] || "").trim();
        const descriptionHTML = (parts[i + 1] || "").trim();
        if (!title) continue;
        stepNumber++;
        itemsHTML += `
        <li class="rt-step">
          <div class="rt-step-number" aria-hidden="true">${stepNumber}</div>
          <div class="rt-step-content">
            <h3 class="rt-step-heading" data-skip-normalize>${title}</h3>
            ${descriptionHTML}
          </div>
        </li>
      `;
      }
      return `<ol class="rt-steps-list" role="list">${itemsHTML}</ol>`;
    });
  }

  // src/content/heading-normalize.js
  function normalizeHeadings(root = document, { startLevel = 2 } = {}) {
    const container = root.querySelector(".article-content-text");
    if (!container) return;
    const headings = Array.from(
      container.querySelectorAll("h1, h2, h3, h4, h5, h6")
    ).filter((h) => !h.hasAttribute("data-skip-normalize"));
    if (!headings.length) return;
    headings.forEach((heading) => {
      const originalLevel = Number(heading.tagName[1]);
      heading.classList.add(`rt-heading-${originalLevel}`);
    });
    const usedLevels = [...new Set(headings.map((h) => Number(h.tagName[1])))].sort((a, b) => a - b);
    const levelMap = {};
    usedLevels.forEach((level, index) => {
      levelMap[level] = Math.min(startLevel + index, 6);
    });
    headings.forEach((heading) => {
      const currentLevel = Number(heading.tagName[1]);
      const newLevel = levelMap[currentLevel];
      if (newLevel === currentLevel) return;
      const replacement = document.createElement(`h${newLevel}`);
      Array.from(heading.attributes).forEach((attr) => {
        replacement.setAttribute(attr.name, attr.value);
      });
      replacement.innerHTML = heading.innerHTML;
      heading.replaceWith(replacement);
    });
  }

  // src/content/date-format.js
  var DATE_PATTERN = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
  var MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  function formatDates(root = document) {
    root.querySelectorAll("[data-date-format]").forEach((el) => {
      const text = el.textContent.trim();
      const match = text.match(DATE_PATTERN);
      if (!match) return;
      const [, day, month, year] = match;
      const monthName = MONTHS[Number(month) - 1];
      if (!monthName) return;
      el.textContent = `${Number(day)} ${monthName} ${year}`;
    });
  }

  // src/utils/listeners.js
  function onMediaChange(mediaQuery, owner, callback) {
    const handler = (event) => {
      if (!owner.isConnected) {
        mediaQuery.removeEventListener("change", handler);
        return;
      }
      callback(event);
    };
    mediaQuery.addEventListener("change", handler);
  }
  function onWindowEvent(type, owner, callback, options) {
    const handler = (event) => {
      if (!owner.isConnected) {
        window.removeEventListener(type, handler, options);
        return;
      }
      callback(event);
    };
    window.addEventListener(type, handler, options);
  }
  function onWidthResize(owner, callback, delay = 150) {
    let timer;
    let lastWidth2 = window.innerWidth;
    onWindowEvent("resize", owner, () => {
      if (window.innerWidth === lastWidth2) return;
      lastWidth2 = window.innerWidth;
      clearTimeout(timer);
      timer = setTimeout(callback, delay);
    });
  }

  // src/components/nav.js
  var FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function isCurrentPage(link) {
    const trim = (path) => path.replace(/\/+$/, "");
    const url = new URL(link.href, window.location.href);
    return url.origin === window.location.origin && trim(url.pathname) === trim(window.location.pathname);
  }
  var SECTION_BY_FOLDER = { blogs: "/resources", helps: "/help" };
  function markActiveMenuLink() {
    const section = SECTION_BY_FOLDER[window.location.pathname.split("/")[1]];
    document.querySelectorAll(".navbar-content--mobile .menu-link").forEach((link) => {
      link.classList.toggle("is-active", isCurrentPage(link) || link.getAttribute("href") === section);
    });
  }
  function initNav(root = document) {
    markActiveMenuLink();
    const navbar = root.querySelector(".navbar");
    const toggle = root.querySelector(".navbar-toggle");
    const panel = root.querySelector("#mobile-menu, .navbar-content--mobile");
    if (!navbar || !toggle || !panel) return;
    if (navbar.dataset.navInit) return;
    navbar.dataset.navInit = "1";
    let isOpen2 = false;
    let lastFocused = null;
    panel.inert = true;
    panel.setAttribute("aria-hidden", "true");
    if (!panel.hasAttribute("tabindex")) panel.tabIndex = -1;
    gsap.set(panel, { display: "flex", height: 0, overflow: "hidden" });
    function getFocusableInPanel() {
      return Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR));
    }
    function setExpanded2(expanded) {
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.setAttribute("aria-label", expanded ? "Close menu" : "Open menu");
    }
    function animatePanel(expand) {
      const reduced = prefersReducedMotion();
      const duration = reduced ? 0 : 0.4;
      gsap.killTweensOf(panel);
      if (expand) {
        const target = panel.scrollHeight;
        gsap.fromTo(
          panel,
          { height: 0 },
          {
            height: target,
            duration,
            ease: "power2.inOut",
            onComplete: () => gsap.set(panel, { height: "auto" })
          }
        );
      } else {
        gsap.set(panel, { height: panel.scrollHeight });
        gsap.to(panel, { height: 0, duration, ease: "power2.inOut" });
      }
    }
    function openMenu() {
      var _a;
      if (isOpen2) return;
      isOpen2 = true;
      lastFocused = document.activeElement;
      navbar.classList.add("is-open");
      panel.inert = false;
      panel.removeAttribute("aria-hidden");
      setExpanded2(true);
      animatePanel(true);
      (_a = window.lenis) == null ? void 0 : _a.stop();
      panel.focus({ preventScroll: true });
      document.addEventListener("keydown", onKeydown);
      document.addEventListener("pointerdown", onOutsidePointerDown, true);
    }
    function closeMenu({ restoreFocus = true } = {}) {
      var _a;
      if (!isOpen2) return;
      isOpen2 = false;
      navbar.classList.remove("is-open");
      panel.setAttribute("aria-hidden", "true");
      panel.inert = true;
      setExpanded2(false);
      animatePanel(false);
      (_a = window.lenis) == null ? void 0 : _a.start();
      document.removeEventListener("keydown", onKeydown);
      document.removeEventListener("pointerdown", onOutsidePointerDown, true);
      if (restoreFocus) {
        (lastFocused || toggle).focus();
      }
    }
    const SWALLOW_CLICK_MS = 600;
    function onOutsidePointerDown(e) {
      if (panel.contains(e.target) || toggle.contains(e.target)) return;
      closeMenu({ restoreFocus: false });
      function swallowClick(clickEvent) {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
      }
      document.addEventListener("click", swallowClick, { capture: true, once: true });
      setTimeout(() => {
        document.removeEventListener("click", swallowClick, { capture: true });
      }, SWALLOW_CLICK_MS);
    }
    function onKeydown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu();
        return;
      }
      if (e.key !== "Tab") return;
      const focusable = getFocusableInPanel();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    toggle.addEventListener("click", (e) => {
      e.preventDefault();
      if (isOpen2) closeMenu();
      else openMenu();
    });
    onMediaChange(maxWidthQuery(BREAKPOINTS.mobile), navbar, ({ matches }) => {
      if (matches || !isOpen2) return;
      closeMenu({ restoreFocus: false });
      gsap.killTweensOf(panel);
      gsap.set(panel, { height: 0 });
    });
    panel.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => closeMenu({ restoreFocus: false }));
    });
    navbar.addEventListener(
      "click",
      (e) => {
        const logo = e.target.closest("a.navbar-logo[href]");
        if (logo && navbar.contains(logo) && isCurrentPage(logo)) {
          e.preventDefault();
          e.stopPropagation();
          window.location.reload();
          return;
        }
        const link = e.target.closest("a.w--current");
        if (!link || !navbar.contains(link) || link.closest(".navbar-toggle")) return;
        e.preventDefault();
        e.stopPropagation();
        if (panel.contains(link)) closeMenu({ restoreFocus: false });
      },
      true
    );
  }

  // src/components/nav-theme.js
  var LUMINANCE_THRESHOLD = 140;
  var SAMPLE_SIZE = 32;
  var ORANGE_SELECTOR = ".large-quote--content";
  var IMAGE_SELECTOR = ".cta-image-layer, .story-card--banner, .blog-card-banner";
  var LIGHT_COVER_SELECTOR = ".story-card-content";
  var SAMPLE_OFFSETS = [-40, 0, 40];
  var WHITE_LINK_BELOW = 0.55;
  var ORANGE_LINK_ABOVE = 0.62;
  var PAGE_COLOR = [251, 241, 228];
  var samples = /* @__PURE__ */ new Map();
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
  function smallestSource(img) {
    var _a;
    const candidates = (img.getAttribute("srcset") || "").split(/,\s+/).map((candidate) => candidate.trim().split(/\s+/)).filter(([url, width]) => url && /^\d+w$/.test(width || "")).sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10));
    return ((_a = candidates[0]) == null ? void 0 : _a[0]) || img.currentSrc || img.src;
  }
  function getSample(img, onReady) {
    const src = smallestSource(img);
    if (!samples.has(src)) {
      samples.set(src, null);
      sampleImage(src).then((sample) => {
        samples.set(src, sample);
        onReady();
      }).catch(() => {
      });
    }
    return samples.get(src);
  }
  function contains(rect, x, y) {
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }
  function colorAround(img, rect, sample, x, y) {
    const [posX, posY] = getComputedStyle(img).objectPosition.split(" ").map((value) => value.endsWith("%") ? parseFloat(value) / 100 : 0.5);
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
        const alpha2 = sample.data[index + 3];
        for (let i = 0; i < 3; i++) sum[i] += sample.data[index + i] * alpha2;
        sum[3] += alpha2;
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
  function initNavTheme(root = document) {
    const nav = document.querySelector(".navbar");
    if (!nav) return;
    const bar = nav.querySelector(".navbar-left") || nav;
    const zones = [
      { el: nav.querySelector(".navbar-left"), className: "nav-light-logo", side: "left" },
      { el: nav.querySelector(".navbar-right .menu"), className: "nav-light-menu", side: "right" },
      { el: nav.querySelector(".navbar-right .button"), className: "nav-light-button", side: "right" }
    ].filter((zone) => zone.el);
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
        side: section.dataset.navThemeSide || null
      };
      if (declaredTheme !== "auto") return entry;
      const imgSelector = section.dataset.navThemeImage || "img";
      entry.img = section.tagName === "IMG" ? section : section.querySelector(imgSelector);
      if (!entry.img) {
        console.warn('[NavTheme] data-nav-theme="auto" mais aucune image trouv\xE9e dans', section);
        return entry;
      }
      sampleImage(entry.img.currentSrc || entry.img.src).then((sample) => {
        entry.theme = averageLuminance(sample) > LUMINANCE_THRESHOLD ? "dark" : "light";
        update();
      }).catch((err) => {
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
      const isLight = (active == null ? void 0 : active.theme) === "light";
      const imgRect = isLight && active.img ? active.img.getBoundingClientRect() : null;
      zones.forEach(({ el, className, side }) => {
        let light = isLight;
        if (isLight) {
          light = imgRect ? horizontallyOverlaps(el.getBoundingClientRect(), imgRect) : !active.side || active.side === "both" || active.side === side;
        }
        el.classList.toggle(className, light);
      });
    }
    function backgroundLuminance(x, y) {
      if (lightCovers.some((cover) => contains(cover.getBoundingClientRect(), x, y))) return null;
      const color = [0, 0, 0];
      let remaining = 1;
      for (let i = images.length - 1; i >= 0 && remaining > 0.05; i--) {
        const rect = images[i].getBoundingClientRect();
        const isNear = rect.width && rect.top < window.innerHeight * 2 && rect.bottom > -window.innerHeight;
        if (!isNear) continue;
        const sample = getSample(images[i], update);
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
      var _a;
      const rect = (_a = menu == null ? void 0 : menu.querySelector(".w--current")) == null ? void 0 : _a.getBoundingClientRect();
      if (!(rect == null ? void 0 : rect.width)) {
        menu == null ? void 0 : menu.classList.remove("nav-current-white");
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

  // src/animations/cta-parallax.js
  function initCtaParallax(root = document) {
    const ctaSections = Array.from(root.querySelectorAll(".cta-section--content"));
    if (!ctaSections.length) return;
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
    const setups = [];
    ctaSections.forEach((cta) => {
      if (cta.dataset.parallax === "false") return;
      const layers = Array.from(cta.querySelectorAll(".cta-image-layer"));
      if (!layers.length) return;
      const parallaxLayers = layers.filter(
        (layer) => layer.dataset.speed !== void 0
      );
      const tweens = [];
      function applyLayerBounds() {
        const isMobile = mobileMq2.matches;
        if (isMobile) {
          layers.forEach((layer) => {
            gsap.set(layer, {
              width: "110%",
              height: "110%",
              maxWidth: "none",
              left: "-5%",
              top: "auto",
              bottom: "0%",
              objectPosition: "center 100%"
              // Force le focus sur le bas du visuel
            });
          });
        } else {
          layers.forEach((layer) => {
            gsap.set(layer, {
              width: "115%",
              height: "115%",
              maxWidth: "none",
              left: "-7.5%",
              top: "-7.5%",
              bottom: "auto",
              objectPosition: "70% center"
            });
          });
        }
      }
      function applyStaticState() {
        tweens.forEach((tween) => {
          var _a;
          return (_a = tween.scrollTrigger) == null ? void 0 : _a.kill();
        });
        tweens.forEach((tween) => tween.kill());
        tweens.length = 0;
        gsap.set(parallaxLayers, { yPercent: 0, scale: 1 });
      }
      function createParallax() {
        applyStaticState();
        const isMobile = mobileMq2.matches;
        parallaxLayers.forEach((layer) => {
          const speed = parseFloat(layer.dataset.speed) || 0.5;
          const moveAmount = isMobile ? 18 * speed : 35 * speed;
          const targetScale = isMobile ? 1.01 : 1.05;
          const tween = gsap.fromTo(
            layer,
            { yPercent: 0, scale: 1 },
            {
              yPercent: moveAmount,
              scale: targetScale,
              ease: "none",
              scrollTrigger: {
                trigger: cta,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.3
              }
            }
          );
          tweens.push(tween);
        });
      }
      function setup(reduced) {
        applyLayerBounds();
        if (reduced) {
          applyStaticState();
        } else {
          createParallax();
        }
      }
      setup(prefersReducedMotion());
      setups.push(setup);
      onMediaChange(mobileMq2, cta, () => {
        setup(prefersReducedMotion());
      });
    });
    if (setups.length) {
      onMotionPreferenceChange((reduced) => {
        setups.forEach((setup) => setup(reduced));
      }, ctaSections[0]);
    }
  }

  // src/animations/hero-parallax.js
  function initHeroParallax(root = document) {
    const hero = root.querySelector(".hero-section");
    const layers = root.querySelectorAll(".hero-image-layer");
    if (!hero || !layers.length) return;
    const speeds = [0.25, 0.45, 0.65, 0.85];
    const tweens = [];
    function applyStaticState() {
      tweens.forEach((tween) => {
        var _a;
        return (_a = tween.scrollTrigger) == null ? void 0 : _a.kill();
      });
      tweens.forEach((tween) => tween.kill());
      tweens.length = 0;
      gsap.set(layers, { yPercent: 0, scale: 1 });
    }
    function createParallax() {
      layers.forEach((layer, index) => {
        const speed = speeds[index] || 0.5;
        const tween = gsap.fromTo(
          layer,
          { yPercent: 0, scale: 1 },
          {
            yPercent: 40 * speed,
            scale: 1.15,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.3
            }
          }
        );
        tweens.push(tween);
      });
    }
    function setup(reduced) {
      if (reduced) {
        applyStaticState();
      } else {
        createParallax();
      }
    }
    setup(prefersReducedMotion());
    onMotionPreferenceChange(setup, hero);
  }

  // src/animations/banner-parallax.js
  var PARALLAX_STRENGTH = 12;
  function initBannerParallax(root, { sectionSelector, bannerSelector, initFlag }) {
    if (!hasGsap() || !hasScrollTrigger()) return;
    const section = root.querySelector(sectionSelector);
    if (!section) return;
    if (section.dataset[initFlag]) return;
    section.dataset[initFlag] = "1";
    const banner = section.querySelector(bannerSelector);
    if (!banner) return;
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
    const amplitude = PARALLAX_STRENGTH * (parseFloat(banner.dataset.speed) || 1) * 0.5;
    let tween = null;
    function setup() {
      var _a;
      if (tween) {
        (_a = tween.scrollTrigger) == null ? void 0 : _a.kill();
        tween.kill();
        tween = null;
      }
      if (prefersReducedMotion() || mobileMq2.matches) {
        gsap.set(banner, { yPercent: 0 });
        return;
      }
      tween = gsap.fromTo(
        banner,
        { yPercent: amplitude },
        {
          yPercent: -amplitude,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.3
          }
        }
      );
    }
    setup();
    onMotionPreferenceChange(setup, section);
    onMediaChange(mobileMq2, section, () => {
      setup();
      ScrollTrigger.refresh();
    });
  }
  function initFocusParallax(root = document) {
    initBannerParallax(root, {
      sectionSelector: ".focus",
      bannerSelector: ".focus-content--banner",
      initFlag: "focusParallaxInit"
    });
  }

  // src/components/button-hover.js
  var HIDDEN_Y = 102;
  var DURATION = 0.5;
  var EASE2 = "expo.out";
  var COLOR_DELAY = 0.1;
  function bindButton(button, circle) {
    let circleTween;
    let colorDelay;
    gsap.set(circle, { display: "block", yPercent: HIDDEN_Y });
    button.addEventListener("mouseenter", () => {
      colorDelay == null ? void 0 : colorDelay.kill();
      button.classList.add("is-hover");
      circleTween == null ? void 0 : circleTween.kill();
      if (prefersReducedMotion()) {
        gsap.set(circle, { yPercent: 0 });
        return;
      }
      circleTween = gsap.to(circle, { yPercent: 0, duration: DURATION, ease: EASE2 });
    });
    button.addEventListener("mouseleave", () => {
      circleTween == null ? void 0 : circleTween.kill();
      if (prefersReducedMotion()) {
        gsap.set(circle, { yPercent: HIDDEN_Y });
        button.classList.remove("is-hover");
        return;
      }
      circleTween = gsap.to(circle, { yPercent: HIDDEN_Y, duration: DURATION, ease: EASE2 });
      colorDelay = gsap.delayedCall(COLOR_DELAY, () => button.classList.remove("is-hover"));
    });
  }
  function initButtonHover(root = document) {
    root.querySelectorAll(".button").forEach((button) => {
      if (button.getAttribute("data-hover") === "false") return;
      const circle = button.querySelector(".button-bg-circle");
      if (circle) bindButton(button, circle);
    });
  }

  // src/utils/text.js
  function normalizeText(str) {
    return (str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function slugify(text) {
    return normalizeText(text).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  // src/utils/scroll.js
  var HEADER_SCROLL_OFFSET = 124;
  function refreshScroll() {
    var _a;
    if (hasScrollTrigger()) ScrollTrigger.refresh();
    (_a = window.lenis) == null ? void 0 : _a.resize();
  }
  function lockPageScroll() {
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  function unlockPageScroll() {
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  }

  // src/content/blog-filter.js
  var SEARCH_DEBOUNCE_MS = 120;
  function populateCategorySelect(root, select) {
    if (!select) return;
    const source = root.querySelector("[data-category-source]");
    if (!source) {
      console.warn("[BlogFilter] [data-category-source] introuvable \u2014 select laiss\xE9 tel quel");
      return;
    }
    const slugEls = source.querySelectorAll("[data-category-slug]");
    if (!slugEls.length) {
      console.warn("[BlogFilter] [data-category-source] trouv\xE9 mais aucun [data-category-slug] dedans");
    }
    select.innerHTML = "";
    select.appendChild(new Option("All categories", "all"));
    slugEls.forEach((el) => {
      var _a, _b, _c;
      const slug = el.dataset.categorySlug;
      const name = ((_b = (_a = el.querySelector("[data-category-name]")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim()) || ((_c = el.textContent) == null ? void 0 : _c.trim());
      if (!slug || !name) return;
      select.appendChild(new Option(name, slug));
    });
    source.style.display = "none";
  }
  function initBlogFilter(root = document) {
    const form = root.querySelector("[data-blog-filter-form]");
    if (!form) return;
    const searchInput = form.querySelector("[data-blog-search]");
    const categorySelect = form.querySelector("[data-blog-category]");
    const listWrapper = root.querySelector("[data-blog-list]");
    const items = listWrapper ? listWrapper.querySelectorAll(".w-dyn-item") : [];
    const emptyState = root.querySelector("[data-filter-empty]");
    populateCategorySelect(root, categorySelect);
    const categoryFromUrl = new URLSearchParams(window.location.search).get("category");
    if (categoryFromUrl && categorySelect) {
      categorySelect.value = categoryFromUrl;
    }
    if (!listWrapper) {
      console.warn("[BlogFilter] [data-blog-list] introuvable \u2014 filtre inactif");
      return;
    }
    if (!items.length) return;
    form.addEventListener("submit", (e) => e.preventDefault());
    searchInput == null ? void 0 : searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchInput.blur();
      }
    });
    function filter() {
      const query2 = normalizeText(searchInput == null ? void 0 : searchInput.value);
      const category = (categorySelect == null ? void 0 : categorySelect.value) || "all";
      let visibleCount = 0;
      items.forEach((item) => {
        var _a, _b;
        const card = item.querySelector(".blog-card");
        if (!card) return;
        const title = normalizeText((_a = card.querySelector(".blog-card-title")) == null ? void 0 : _a.textContent);
        const description = normalizeText((_b = card.querySelector(".blog-card-description")) == null ? void 0 : _b.textContent);
        const itemCategories = (card.dataset.category || "").split(/\s+/).filter(Boolean);
        const matchesSearch = !query2 || title.includes(query2) || description.includes(query2);
        const matchesCategory = category === "all" || itemCategories.includes(category);
        const visible = matchesSearch && matchesCategory;
        item.style.display = visible ? "" : "none";
        if (visible) visibleCount++;
      });
      const hasResults = visibleCount > 0;
      listWrapper.setAttribute("aria-hidden", hasResults ? "false" : "true");
      if (emptyState) {
        emptyState.style.display = hasResults ? "none" : "flex";
      }
      refreshScroll();
    }
    let debounceId;
    searchInput == null ? void 0 : searchInput.addEventListener("input", () => {
      clearTimeout(debounceId);
      debounceId = setTimeout(filter, SEARCH_DEBOUNCE_MS);
    });
    categorySelect == null ? void 0 : categorySelect.addEventListener("change", filter);
    filter();
  }

  // src/components/custom-select.js
  var CHEVRON_SVG = `<svg class="custom-select-chevron" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function closeAllExcept(except) {
    document.querySelectorAll(".custom-select.is-open").forEach((el) => {
      if (el !== except) closeSelect(el);
    });
  }
  function closeSelect(wrapper) {
    const button = wrapper.querySelector(".custom-select-button");
    const listbox = wrapper.querySelector(".custom-select-listbox");
    wrapper.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
    listbox.hidden = true;
  }
  function openSelect(wrapper) {
    closeAllExcept(wrapper);
    const button = wrapper.querySelector(".custom-select-button");
    const listbox = wrapper.querySelector(".custom-select-listbox");
    wrapper.classList.add("is-open");
    button.setAttribute("aria-expanded", "true");
    listbox.hidden = false;
    const active = listbox.querySelector('[aria-selected="true"]') || listbox.querySelector("li");
    active == null ? void 0 : active.focus();
  }
  function setButtonText(button, text) {
    const span = button.querySelector(".custom-select-button-text");
    if (span) span.textContent = text;
  }
  function selectOption(wrapper, select, option) {
    const button = wrapper.querySelector(".custom-select-button");
    const listbox = wrapper.querySelector(".custom-select-listbox");
    listbox.querySelectorAll("li").forEach((li) => li.setAttribute("aria-selected", "false"));
    option.setAttribute("aria-selected", "true");
    setButtonText(button, option.textContent);
    if (select.value !== option.dataset.value) {
      select.value = option.dataset.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    closeSelect(wrapper);
    button.focus();
  }
  function syncFromSelect(wrapper, select) {
    const button = wrapper.querySelector(".custom-select-button");
    const listbox = wrapper.querySelector(".custom-select-listbox");
    const current = select.options[select.selectedIndex];
    setButtonText(button, current ? current.textContent : "");
    listbox.querySelectorAll("li").forEach((li) => {
      li.setAttribute("aria-selected", li.dataset.value === select.value ? "true" : "false");
    });
  }
  function buildListbox(select) {
    const listbox = document.createElement("ul");
    listbox.className = "custom-select-listbox";
    listbox.setAttribute("role", "listbox");
    listbox.hidden = true;
    Array.from(select.options).forEach((opt) => {
      const li = document.createElement("li");
      li.className = "text-sm";
      li.setAttribute("role", "option");
      li.setAttribute("tabindex", "-1");
      li.dataset.value = opt.value;
      li.setAttribute("aria-selected", opt.selected ? "true" : "false");
      li.textContent = opt.textContent;
      listbox.appendChild(li);
    });
    return listbox;
  }
  function enhanceSelect(select) {
    if (select.dataset.customSelectInit) return;
    select.dataset.customSelectInit = "1";
    if (!select.options.length) return;
    const wrapper = document.createElement("div");
    wrapper.className = "custom-select";
    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);
    select.classList.add("custom-select-native-hidden");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "custom-select-button text-sm";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    const current = select.options[select.selectedIndex];
    button.innerHTML = `<span class="custom-select-button-text">${current ? current.textContent : ""}</span>${CHEVRON_SVG}`;
    const listbox = buildListbox(select);
    wrapper.appendChild(button);
    wrapper.appendChild(listbox);
    button.addEventListener("click", () => {
      wrapper.classList.contains("is-open") ? closeSelect(wrapper) : openSelect(wrapper);
    });
    listbox.addEventListener("click", (e) => {
      const li = e.target.closest("li");
      if (li) selectOption(wrapper, select, li);
    });
    listbox.addEventListener("keydown", (e) => {
      var _a, _b;
      const items = Array.from(listbox.querySelectorAll("li"));
      const index = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        (_a = items[Math.min(index + 1, items.length - 1)]) == null ? void 0 : _a.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        (_b = items[Math.max(index - 1, 0)]) == null ? void 0 : _b.focus();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (document.activeElement.tagName === "LI") {
          selectOption(wrapper, select, document.activeElement);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSelect(wrapper);
        button.focus();
      } else if (e.key === "Tab") {
        closeSelect(wrapper);
      }
    });
    select.addEventListener("change", () => syncFromSelect(wrapper, select));
  }
  function initCustomSelects(root = document) {
    const selects = root.querySelectorAll("select:not(.custom-select-native-hidden)");
    selects.forEach(enhanceSelect);
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".custom-select")) closeAllExcept(null);
  });

  // src/components/social-share.js
  function openSharePopup(shareUrl) {
    window.open(shareUrl, "share", "width=600,height=500,noopener,noreferrer");
  }
  function initSocialShare(root = document) {
    const row = root.querySelector(".social-row");
    if (!row) return;
    row.querySelectorAll("[data-share]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        var _a;
        e.preventDefault();
        const url = window.location.href;
        const title = document.title;
        const type = btn.dataset.share;
        switch (type) {
          case "link":
            (_a = navigator.clipboard) == null ? void 0 : _a.writeText(url).then(() => {
              btn.classList.add("is-copied");
              setTimeout(() => btn.classList.remove("is-copied"), 1500);
            });
            break;
          case "facebook":
            openSharePopup(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
            break;
          case "twitter":
            openSharePopup(
              `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
            );
            break;
          case "linkedin":
            openSharePopup(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`);
            break;
          default:
            console.warn(`[SocialShare] data-share="${type}" inconnu`);
        }
      });
    });
  }

  // src/components/label-links.js
  function initLabelLinks(root = document) {
    root.querySelectorAll(".label[data-category]").forEach((label) => {
      const slug = label.dataset.category;
      if (!slug || !label.href) return;
      const url = new URL(label.href, window.location.origin);
      url.searchParams.set("category", slug);
      label.href = url.toString();
    });
  }

  // src/content/article-toc.js
  var ACTIVE_LINE = 130;
  function initArticleToc(root = document) {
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
  function buildToc({ list: tocList, select: tocSelect, headings, onActive }) {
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
      link.title = text;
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
        const isActive = link === (activeEntry == null ? void 0 : activeEntry.link);
        link.classList.toggle("is-active", isActive);
        if (isActive) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
        if (option) option.selected = option === (activeEntry == null ? void 0 : activeEntry.option);
      });
      if (activeEntry) onActive == null ? void 0 : onActive(activeEntry.link);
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
        e.stopPropagation();
        if (link.classList.contains("is-active")) return;
        scrollToHeading(heading);
      });
    });
    tocSelect == null ? void 0 : tocSelect.addEventListener("change", () => {
      const entry = entries.find((e) => e.heading.id === tocSelect.value);
      if (entry) scrollToHeading(entry.heading);
    });
    if (!hasScrollTrigger()) return;
    const triggers = entries.map((entry, index) => {
      var _a;
      const next = (_a = entries[index + 1]) == null ? void 0 : _a.heading;
      return {
        entry,
        trigger: ScrollTrigger.create({
          trigger: entry.heading,
          start: `top ${ACTIVE_LINE}`,
          endTrigger: next || document.body,
          end: next ? `top ${ACTIVE_LINE}` : "bottom bottom",
          onToggle: recompute
        })
      };
    });
    function recompute() {
      var _a;
      const active = triggers.find((t) => t.trigger.isActive);
      if (active) {
        setActive(active.entry);
        return;
      }
      const scrollY = window.scrollY;
      const first = triggers[0];
      const last = triggers[triggers.length - 1];
      const isBeforeFirst = first && scrollY < first.trigger.start;
      setActive(isBeforeFirst ? first.entry : (_a = last == null ? void 0 : last.entry) != null ? _a : null);
    }
    recompute();
  }

  // src/content/legal-toc.js
  var MIN_SECTIONS = 3;
  var BOTTOM_MARGIN = 72;
  function initLegalToc(root = document) {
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
        const top = Math.min(stickyTop, aside.getBoundingClientRect().top);
        const hidden = top + linkBottom + BOTTOM_MARGIN - window.innerHeight;
        const maxShift = Math.max(0, stickyTop + toc.offsetHeight + BOTTOM_MARGIN / 2 - window.innerHeight);
        toc.style.transform = `translateY(${-Math.min(Math.max(0, hidden), maxShift)}px)`;
      }
    });
  }

  // src/components/footer-bounce.js
  var EARLY_MARGIN = "300px";
  var BOTTOM_TOLERANCE = 2;
  var WHEEL_RETURN = 12.5;
  var TOUCH_RETURN = 10.9;
  var WHEEL_RESISTANCE = 14;
  var TOUCH_RESISTANCE = 0.55;
  var MAX_LIFT = 90;
  var WHEEL_CARRY = 0.85;
  var TOUCH_CARRY = 0.6;
  var FINISH_TIME = 0.17;
  var RELEASE_DELAY = 70;
  var NEW_GESTURE_DELAY = 140;
  var FOLLOW_TIME = 0.03;
  function initFooterBounce() {
    const footer = document.querySelector("footer.footer");
    if (!footer || footer.dataset.bounceInit || !("IntersectionObserver" in window)) return;
    footer.dataset.bounceInit = "1";
    const root = document.documentElement;
    let visible = false;
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        root.classList.toggle("no-bounce", visible);
        if (!visible) settle();
      },
      { rootMargin: EARLY_MARGIN }
    ).observe(footer);
    if (!hasGsap()) return;
    const layers = [document.querySelector(".page-wrapper"), footer.querySelector(".footer-top")].filter(Boolean);
    let lift = 0;
    let velocity = 0;
    let rate = WHEEL_RETURN;
    let running = false;
    let held = false;
    let goal = 0;
    let touchY2 = null;
    const isActive = () => {
      var _a;
      return visible && !prefersReducedMotion() && !((_a = window.lenis) == null ? void 0 : _a.isStopped);
    };
    const isAtBottom = () => window.scrollY + window.innerHeight >= root.scrollHeight - BOTTOM_TOLERANCE;
    function draw() {
      layers.forEach((el) => {
        el.style.transform = lift > 0.1 ? `translate3d(0, ${-lift.toFixed(2)}px, 0)` : "";
      });
    }
    function settle() {
      lift = 0;
      velocity = 0;
      held = false;
      if (!running) return;
      running = false;
      gsap.ticker.remove(tick);
      draw();
    }
    function tick(time, deltaMs) {
      if (held && touchY2 === null && performance.now() - lastWheel > RELEASE_DELAY) held = false;
      const dt = Math.min(deltaMs, 64) / 1e3;
      if (held) {
        lift += (goal - lift) * (touchY2 === null ? 1 - Math.exp(-dt / FOLLOW_TIME) : 1);
      } else {
        const slope = velocity + rate * lift;
        const decay = Math.exp(-rate * dt);
        velocity = (velocity - rate * slope * dt) * decay;
        lift = (lift + slope * dt) * decay;
        if (lift < 0.1 && velocity < 5) {
          settle();
          return;
        }
      }
      draw();
    }
    function launch(speed2, carry, returnRate) {
      rate = returnRate;
      held = false;
      velocity = Math.min(speed2 * carry, MAX_LIFT * rate * Math.E);
      start();
    }
    function start() {
      if (running) return;
      running = true;
      gsap.ticker.add(tick);
    }
    let lastWheel = 0;
    let lastDelta = 0;
    let lastPush = 0;
    let force = 0;
    let finishing = 0;
    function finishScroll(lenis, extra) {
      const remaining = lenis.limit - lenis.animatedScroll;
      if (remaining <= BOTTOM_TOLERANCE) return false;
      const speed2 = (remaining + extra) / FINISH_TIME;
      finishing = performance.now() + FINISH_TIME * 1e3 + 100;
      lenis.targetScroll = lenis.animatedScroll;
      lenis.scrollTo(lenis.limit, {
        duration: remaining / speed2,
        easing: (t) => t,
        lock: true,
        onComplete: () => {
          finishing = 0;
          if (isActive()) launch(speed2, WHEEL_CARRY, WHEEL_RETURN);
        }
      });
      return true;
    }
    window.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        const now = performance.now();
        const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const isNewGesture = now - lastWheel > NEW_GESTURE_DELAY || lastDelta <= 0;
        if (isNewGesture || delta > lastDelta + 1.5 || delta >= lastDelta && delta > 12) lastPush = now;
        lastWheel = now;
        lastDelta = delta;
        if (delta <= 0) {
          held = false;
          velocity = Math.min(velocity, 0);
          return;
        }
        if (now < finishing || !isActive()) return;
        const { lenis } = window;
        if (lenis) {
          const extra = lenis.targetScroll + delta - lenis.limit;
          if (extra < 0) return;
          if (finishScroll(lenis, Math.min(extra, delta))) return;
        } else if (!isAtBottom()) return;
        if (now - lastPush > RELEASE_DELAY) {
          held = false;
          return;
        }
        if (!held && velocity > 60) return;
        if (!held) {
          force = -Math.log(1 - Math.min(lift / MAX_LIFT, 0.99)) * MAX_LIFT * WHEEL_RESISTANCE;
          held = true;
          velocity = 0;
          rate = WHEEL_RETURN;
        }
        force += delta;
        goal = MAX_LIFT * (1 - Math.exp(-force / WHEEL_RESISTANCE / MAX_LIFT));
        start();
      },
      { passive: true }
    );
    let pull = 0;
    const touchLiftFor = (px) => (1 - 1 / (px * TOUCH_RESISTANCE / window.innerHeight + 1)) * window.innerHeight;
    const touchPullFor = (px) => window.innerHeight * (1 / (1 - px / window.innerHeight) - 1) / TOUCH_RESISTANCE;
    window.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1) return;
        const { clientY } = e.touches[0];
        if (touchY2 === null) {
          if (!isActive() || !isAtBottom()) return;
          touchY2 = clientY;
          pull = touchPullFor(lift);
          goal = lift;
          held = true;
          rate = TOUCH_RETURN;
          start();
          return;
        }
        pull = Math.max(0, pull + touchY2 - clientY);
        goal = touchLiftFor(pull);
        velocity = 0;
        touchY2 = clientY;
      },
      { passive: true }
    );
    const releaseTouch = () => {
      if (touchY2 === null) return;
      touchY2 = null;
      held = false;
    };
    window.addEventListener("touchend", releaseTouch, { passive: true });
    window.addEventListener("touchcancel", releaseTouch, { passive: true });
    let lastY = window.scrollY;
    let lastTime = performance.now();
    let speed = 0;
    let wasAtBottom = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!visible) {
          wasAtBottom = false;
          return;
        }
        const now = performance.now();
        const elapsed = now - lastTime;
        if (elapsed > 4) {
          speed = elapsed < 100 ? (window.scrollY - lastY) / elapsed * 1e3 : 0;
          lastY = window.scrollY;
          lastTime = now;
        }
        const atBottom = isAtBottom();
        if (atBottom && !wasAtBottom && !window.lenis && touchY2 === null && speed > 0 && isActive()) {
          launch(speed, TOUCH_CARRY, TOUCH_RETURN);
        }
        wasAtBottom = atBottom;
      },
      { passive: true }
    );
  }

  // src/components/logo-marquee.js
  var SPEED_PX_PER_SEC = 40;
  var STAGGER_FRACTION = 0.35;
  function initRow(wrapper, index) {
    let track = wrapper.querySelector(".logo-marquee-track");
    const originalList = track ? track.querySelector(".social-proof-slider") : wrapper.querySelector(".social-proof-slider");
    if (!originalList) return;
    if (!track) {
      track = document.createElement("div");
      track.className = "logo-marquee-track";
      wrapper.appendChild(track);
      track.appendChild(originalList);
    }
    originalList.removeAttribute("aria-hidden");
    function ensureEnoughWidth() {
      if (prefersReducedMotion()) {
        Array.from(track.querySelectorAll(".social-proof-slider")).forEach((el, i) => {
          if (i > 0) el.remove();
        });
        track.style.animation = "none";
        track.style.transform = "none";
        return;
      }
      track.style.animation = "";
      const viewportWidth = wrapper.offsetWidth;
      const trackGap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const cycleWidth = originalList.offsetWidth + trackGap;
      if (!cycleWidth) return;
      let guard = 0;
      while (track.scrollWidth < viewportWidth * 2 && guard < 30) {
        const clone = originalList.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        track.appendChild(clone);
        guard++;
      }
      const duration = cycleWidth / SPEED_PX_PER_SEC;
      track.style.setProperty("--marquee-distance", `${cycleWidth}px`);
      track.style.animationDuration = `${duration}s`;
      track.style.animationDelay = `-${index * STAGGER_FRACTION * duration}s`;
    }
    ensureEnoughWidth();
    if (document.readyState !== "complete") {
      window.addEventListener("load", ensureEnoughWidth, { once: true });
    }
    let resizeTimer;
    onWindowEvent("resize", wrapper, () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(ensureEnoughWidth, 200);
    });
    onMotionPreferenceChange(ensureEnoughWidth, wrapper);
  }
  function initLogoMarquee(root = document) {
    var _a;
    const wrappers = root.querySelectorAll(".social-proof-slider--wrapper");
    const region = (_a = wrappers[0]) == null ? void 0 : _a.closest(".social-proof--right");
    if (region && !region.hasAttribute("aria-label")) {
      region.setAttribute("role", "region");
      region.setAttribute("aria-label", "Partner logos");
    }
    wrappers.forEach((wrapper, index) => initRow(wrapper, index));
  }

  // src/components/testimonials-tabs.js
  var nextId2 = createIdGenerator();
  function initTestimonialsTabs(root = document) {
    const items = root.querySelectorAll(".testimonials-item[data-testimonials]");
    const buttons = root.querySelectorAll(".testimonials-menu-button[data-testimonials]");
    if (!items.length || !buttons.length) return;
    const menuList = root.querySelector(".testimonials-menu-list");
    if (menuList) {
      menuList.setAttribute("role", "tablist");
      menuList.setAttribute("aria-label", "Partner testimonials");
    }
    const pairs = Array.from(buttons).map((btn) => {
      var _a, _b, _c;
      const key = btn.dataset.testimonials;
      const item = Array.from(items).find((it) => it.dataset.testimonials === key);
      if (!item) return null;
      const tabId = btn.id || nextId2("testimonial-tab");
      const panelId = item.id || nextId2("testimonial-panel");
      btn.id = tabId;
      item.id = panelId;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-controls", panelId);
      item.setAttribute("role", "tabpanel");
      item.setAttribute("aria-labelledby", tabId);
      const companyName = ((_c = (_b = (_a = item.querySelector(".testimonials-item-footer-row")) == null ? void 0 : _a.lastElementChild) == null ? void 0 : _b.textContent) == null ? void 0 : _c.trim()) || key;
      if (!btn.getAttribute("aria-label")) {
        btn.setAttribute("aria-label", `View testimonial from ${companyName}`);
      }
      return { key, btn, item };
    }).filter(Boolean);
    function showTestimonial(key, { moveFocus = false } = {}) {
      pairs.forEach(({ key: itemKey, btn, item }) => {
        const isActive = itemKey === key;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-hidden", isActive ? "false" : "true");
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
        btn.tabIndex = isActive ? 0 : -1;
        if (isActive && moveFocus) btn.focus();
      });
    }
    pairs.forEach(({ key, btn }) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        showTestimonial(key);
      });
    });
    if (menuList) {
      menuList.addEventListener("keydown", (e) => {
        const currentIndex = pairs.findIndex(({ btn }) => btn === document.activeElement);
        if (currentIndex === -1) return;
        let nextIndex = null;
        if (e.key === "ArrowRight") nextIndex = (currentIndex + 1) % pairs.length;
        else if (e.key === "ArrowLeft") nextIndex = (currentIndex - 1 + pairs.length) % pairs.length;
        else if (e.key === "Home") nextIndex = 0;
        else if (e.key === "End") nextIndex = pairs.length - 1;
        if (nextIndex === null) return;
        e.preventDefault();
        showTestimonial(pairs[nextIndex].key, { moveFocus: true });
      });
    }
    const firstItem = items[0];
    showTestimonial(firstItem.dataset.testimonials);
    firstItem.parentElement.classList.add("is-stacked");
  }

  // src/utils/math.js
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function circularDiff(index, active, count) {
    let diff = index - active;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  }

  // src/utils/star-rating.js
  var DEFAULT_OPTIONS = {
    starSelector: ".stars-list > .icon-xs",
    fillSelector: ".star-icon-fill",
    starsListSelector: ".stars-list",
    ratingAttrSelector: "[data-rating]",
    maxStars: 5
  };
  function getCardRating(card, options) {
    var _a, _b;
    const ratingHost = card.querySelector(options.ratingAttrSelector) || (((_a = card.matches) == null ? void 0 : _a.call(card, options.ratingAttrSelector)) ? card : null) || card;
    const raw = parseFloat((_b = ratingHost.dataset) == null ? void 0 : _b.rating);
    if (Number.isNaN(raw)) return options.maxStars;
    return Math.min(options.maxStars, Math.max(0, raw));
  }
  function applyStarRatings(cards, userOptions = {}) {
    const options = { ...DEFAULT_OPTIONS, ...userOptions };
    const cardList = Array.from(cards);
    cardList.forEach((card) => {
      const rating = getCardRating(card, options);
      const stars = Array.from(card.querySelectorAll(options.starSelector));
      stars.forEach((starEl, index) => {
        const fillEl = starEl.querySelector(options.fillSelector);
        if (!fillEl) return;
        const fillPercent = Math.round(
          Math.max(0, Math.min(1, rating - index)) * 100
        );
        fillEl.style.clipPath = `inset(0 ${100 - fillPercent}% 0 0)`;
      });
      const starsList = card.querySelector(options.starsListSelector);
      if (starsList) {
        const formatted = Number.isInteger(rating) ? rating.toString() : rating.toFixed(1);
        starsList.setAttribute(
          "aria-label",
          `Rating: ${formatted} out of ${options.maxStars} stars`
        );
        starsList.setAttribute("role", "img");
      }
    });
  }

  // src/components/carousel.js
  var DOT_SPACING = 14;
  function labelIconButton(button, label) {
    if (!button) return;
    button.setAttribute("aria-label", label);
    button.querySelectorAll("svg").forEach((svg) => svg.setAttribute("aria-hidden", "true"));
  }
  function setupCarouselA11y({
    section,
    list,
    items,
    heading,
    headingId,
    prevBtn,
    nextBtn,
    prevLabel,
    nextLabel,
    liveRegionClass
  }) {
    if (heading) {
      if (!heading.id) heading.id = headingId;
      section.setAttribute("aria-labelledby", heading.id);
    }
    section.setAttribute("role", "region");
    section.setAttribute("aria-roledescription", "carrousel");
    list.setAttribute("role", "list");
    items.forEach((item) => {
      item.setAttribute("role", "listitem");
      item.setAttribute("aria-roledescription", "diapositive");
    });
    labelIconButton(prevBtn, prevLabel);
    labelIconButton(nextBtn, nextLabel);
    let liveRegion = section.querySelector(`.${liveRegionClass}`);
    if (!liveRegion) {
      liveRegion = document.createElement("div");
      liveRegion.className = `${liveRegionClass} sr-only`;
      liveRegion.setAttribute("aria-live", "polite");
      liveRegion.setAttribute("aria-atomic", "true");
      section.appendChild(liveRegion);
    }
    return liveRegion;
  }
  function createDots(wrapper, { count, className, groupLabel, dotLabel, onSelect }) {
    if (!wrapper) return [];
    wrapper.innerHTML = "";
    wrapper.setAttribute("role", "tablist");
    wrapper.setAttribute("aria-label", groupLabel);
    return Array.from({ length: count }, (_, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = className;
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", dotLabel(index));
      dot.addEventListener("click", () => onSelect(index));
      wrapper.appendChild(dot);
      return dot;
    });
  }
  function renderDots(dots, activeIndex, { duration, ease, instant = false }) {
    const total = dots.length;
    dots.forEach((dot, index) => {
      const diff = circularDiff(index, activeIndex, total);
      const distance = Math.abs(diff);
      const isActive = distance === 0;
      const isVisible = distance <= 1;
      const vars = { x: diff * DOT_SPACING, xPercent: -50, yPercent: -50, opacity: isVisible ? 1 : 0 };
      gsap.killTweensOf(dot);
      if (instant) {
        gsap.set(dot, vars);
      } else {
        gsap.to(dot, { ...vars, duration, ease, overwrite: true });
      }
      dot.style.pointerEvents = isVisible ? "auto" : "none";
      dot.classList.toggle("is-active", isActive);
      dot.setAttribute("aria-selected", isActive ? "true" : "false");
      dot.tabIndex = isVisible ? 0 : -1;
      if (isActive) {
        dot.setAttribute("aria-current", "true");
      } else {
        dot.removeAttribute("aria-current");
      }
    });
  }
  function setSlideVisibility(item, isVisible) {
    item.setAttribute("aria-hidden", isVisible ? "false" : "true");
    item.querySelectorAll(FOCUSABLE_CHILDREN).forEach((el) => {
      el.tabIndex = isVisible ? 0 : -1;
    });
  }

  // src/components/slider-testimonials.js
  var DRAG_COMMIT_THRESHOLD = 60;
  var DRAG_DIRECTION_LOCK = 10;
  var DRAG_MAX_OFFSET_RATIO = 1.4;
  var DRAG_RESISTANCE = 0.35;
  var DRAG_FORCE_COMMIT_RATIO = 2.2;
  var CONTENT_HIDE_BUFFER = 16;
  var STAR_STAGGER = 0.06;
  var ADJACENT_SCALE = 0.85;
  var HOVER_SCALE_BOOST = 1.01;
  var HOVER_DURATION = 0.3;
  var SPACING_RATIO = 0.28;
  var getDuration = () => prefersReducedMotion() ? 0 : 0.6;
  var getEase = () => prefersReducedMotion() ? "none" : "power3.out";
  function initSliderTestimonials(root = document) {
    const section = root.querySelector(".slider");
    if (!section) return;
    const track = section.querySelector(".slider-box-list");
    const items = track ? Array.from(track.querySelectorAll(".slider-box-item")) : [];
    if (!track || !items.length) return;
    if (section.dataset.sliderInit) return;
    section.dataset.sliderInit = "1";
    const dotsWrapper = section.querySelector(".slider-dots");
    const [prevBtn, nextBtn] = section.querySelectorAll(".slider-header .row .icon-button");
    const dragArea = section.querySelector(".slider-box") || track;
    const total = items.length;
    let activeIndex = 0;
    let cardWidth = items[0].getBoundingClientRect().width || 224;
    let spacing = cardWidth * SPACING_RATIO;
    const isDragEnabled = () => !prefersReducedMotion();
    const lastDistance = /* @__PURE__ */ new WeakMap();
    const wasActiveMap = /* @__PURE__ */ new WeakMap();
    const contents = items.map((item) => item.querySelector(".rating-content"));
    const cards = items.map((item) => item.querySelector(".rating-card"));
    const starIcons = items.map((item) => Array.from(item.querySelectorAll(".stars-list > .icon-xs")));
    let contentOffsets = items.map(() => 0);
    function layoutTop(el, ancestor) {
      let top = 0;
      for (let node = el; node && node !== ancestor; node = node.offsetParent) top += node.offsetTop;
      return top;
    }
    function computeContentOffsets() {
      contentOffsets = items.map((item, index) => {
        const content = contents[index];
        const card = cards[index];
        if (!content || !card) return 0;
        const distance = layoutTop(card, item) + card.offsetHeight - layoutTop(content, item) + CONTENT_HIDE_BUFFER;
        return Math.max(distance, 0);
      });
    }
    const liveRegion = setupCarouselA11y({
      section,
      list: track,
      items,
      heading: section.querySelector("h2"),
      headingId: "slider-testimonials-heading",
      prevBtn,
      nextBtn,
      prevLabel: "T\xE9moignage pr\xE9c\xE9dent",
      nextLabel: "T\xE9moignage suivant",
      liveRegionClass: "slider-live-region"
    });
    const dots = createDots(dotsWrapper, {
      count: total,
      className: "slider-dot",
      groupLabel: "S\xE9lection du t\xE9moignage",
      dotLabel: (index) => `Go to testimonial ${index + 1} of ${total}`,
      onSelect: (index) => goTo(index)
    });
    function renderCard(item, index, instant, duration, ease) {
      var _a;
      const diff = circularDiff(index, activeIndex, total);
      const distance = Math.abs(diff);
      const previousDistance = (_a = lastDistance.get(item)) != null ? _a : distance;
      const becomingMoreCentral = distance < previousDistance;
      const becomingCenter = distance === 0 && previousDistance > 0;
      lastDistance.set(item, distance);
      const x = diff * spacing;
      const scale = distance === 0 ? 1 : ADJACENT_SCALE;
      const opacity = distance === 0 ? 1 : distance === 1 ? 0.9 : 0;
      const rotateY = distance === 0 ? 0 : diff > 0 ? -14 : 14;
      const z = distance === 0 ? 0 : -60;
      const isVisible = distance <= 1;
      const isActive = distance === 0;
      const zIndex = 10 - distance;
      gsap.killTweensOf(item);
      if (instant) {
        gsap.set(item, { x, xPercent: -50, yPercent: -50, y: 0, scale, opacity, rotateY, z });
        item.style.zIndex = zIndex;
      } else if (becomingCenter) {
        const currentX = gsap.getProperty(item, "x") || 0;
        const sideSign = currentX !== 0 ? Math.sign(currentX) : diff !== 0 ? Math.sign(diff) : 1;
        gsap.to(item, {
          keyframes: {
            "40%": { x: currentX + sideSign * spacing * 0.35, z: 60, rotateY: 0 },
            "100%": { x, xPercent: -50, yPercent: -50, y: 0, scale, opacity, rotateY, z }
          },
          duration,
          ease,
          overwrite: true,
          onStart: () => {
            item.style.zIndex = zIndex;
          }
        });
      } else {
        const toVars = {
          x,
          xPercent: -50,
          yPercent: -50,
          y: 0,
          scale,
          rotateY,
          z,
          duration,
          ease,
          overwrite: true,
          onStart: () => {
            if (becomingMoreCentral) item.style.zIndex = zIndex;
          },
          onComplete: () => {
            if (!becomingMoreCentral) item.style.zIndex = zIndex;
          }
        };
        if (isVisible) {
          toVars.opacity = opacity;
        } else {
          gsap.set(item, { opacity });
        }
        gsap.to(item, toVars);
      }
      item.style.pointerEvents = isVisible ? "auto" : "none";
      item.style.cursor = isActive ? isDragEnabled() ? "grab" : "" : !isVisible ? "" : "pointer";
      item.classList.toggle("is-active", isActive);
      setSlideVisibility(item, isVisible);
      renderCardContent(item, index, isActive, instant, duration, ease);
      wasActiveMap.set(item, isActive);
    }
    function renderCardContent(item, index, isActive, instant, duration, ease) {
      var _a;
      const content = contents[index];
      if (!content) return;
      const stars = starIcons[index];
      const previouslyActive = (_a = wasActiveMap.get(item)) != null ? _a : false;
      const hiddenY = contentOffsets[index] || 0;
      gsap.killTweensOf(content);
      if (stars.length) gsap.killTweensOf(stars);
      if (instant) {
        gsap.set(content, { y: isActive ? 0 : hiddenY });
        if (stars.length) {
          gsap.set(stars, { opacity: isActive ? 1 : 0, scale: isActive ? 1 : 0 });
        }
      } else if (isActive && !previouslyActive) {
        const tl = gsap.timeline();
        tl.fromTo(content, { y: hiddenY }, { y: 0, duration, ease });
        if (stars.length) {
          tl.fromTo(
            stars,
            { opacity: 0, scale: 0 },
            { opacity: 1, scale: 1, duration: duration * 0.5, ease: "back.out(1.7)", stagger: STAR_STAGGER },
            duration * 0.35
          );
        }
      } else if (!isActive && previouslyActive) {
        const tl = gsap.timeline();
        if (stars.length) {
          tl.to(stars, {
            opacity: 0,
            scale: 0,
            duration: duration * 0.3,
            ease: "power1.in",
            stagger: { each: STAR_STAGGER * 0.5, from: "end" }
          });
        }
        tl.to(content, { y: hiddenY, duration, ease }, stars.length ? duration * 0.15 : 0);
      }
    }
    function render(instant = false) {
      const duration = getDuration();
      const ease = getEase();
      items.forEach((item, index) => renderCard(item, index, instant, duration, ease));
      renderDots(dots, activeIndex, { duration, ease, instant });
      liveRegion.textContent = `T\xE9moignage ${activeIndex + 1} sur ${total}`;
    }
    function goTo(index) {
      activeIndex = (index % total + total) % total;
      render();
    }
    prevBtn == null ? void 0 : prevBtn.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(activeIndex + 1);
    });
    nextBtn == null ? void 0 : nextBtn.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(activeIndex - 1);
    });
    const finePointer = hasFinePointer();
    let suppressNextClick = false;
    function hoverScale(item, index, scale) {
      if (prefersReducedMotion()) return;
      if (Math.abs(circularDiff(index, activeIndex, total)) !== 1) return;
      gsap.to(item, { scale, duration: HOVER_DURATION, ease: "power2.out", overwrite: "auto" });
    }
    items.forEach((item, index) => {
      item.addEventListener("click", () => {
        if (suppressNextClick) {
          suppressNextClick = false;
          return;
        }
        if (index !== activeIndex) goTo(index);
      });
      if (!finePointer) return;
      item.addEventListener("mouseenter", () => hoverScale(item, index, ADJACENT_SCALE * HOVER_SCALE_BOOST));
      item.addEventListener("mouseleave", () => hoverScale(item, index, ADJACENT_SCALE));
    });
    section.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(activeIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(activeIndex + 1);
      }
    });
    let dragState = null;
    function clampDragDelta(delta) {
      const max = spacing * DRAG_MAX_OFFSET_RATIO;
      if (Math.abs(delta) <= max) return delta;
      const overflow = Math.abs(delta) - max;
      return Math.sign(delta) * (max + overflow * DRAG_RESISTANCE);
    }
    function commitDrag(pointerId, deltaX) {
      var _a;
      dragArea.style.cursor = isDragEnabled() ? "grab" : "";
      unlockPageScroll();
      document.body.style.userSelect = "";
      suppressNextClick = true;
      (_a = dragArea.releasePointerCapture) == null ? void 0 : _a.call(dragArea, pointerId);
      if (Math.abs(deltaX) >= DRAG_COMMIT_THRESHOLD) {
        goTo(deltaX < 0 ? activeIndex + 1 : activeIndex - 1);
      } else {
        render();
      }
    }
    function onPointerDown(e) {
      if (!isDragEnabled()) return;
      dragArea.style.cursor = "grabbing";
      dragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        deltaX: 0,
        deltaY: 0,
        locked: null
      };
    }
    function onPointerMove(e) {
      var _a;
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      dragState.deltaX = e.clientX - dragState.startX;
      dragState.deltaY = e.clientY - dragState.startY;
      if (dragState.locked === null) {
        if (Math.abs(dragState.deltaX) > DRAG_DIRECTION_LOCK) {
          dragState.locked = "x";
          (_a = dragArea.setPointerCapture) == null ? void 0 : _a.call(dragArea, dragState.pointerId);
          items.forEach((item) => gsap.killTweensOf(item));
          lockPageScroll();
          document.body.style.userSelect = "none";
        } else if (Math.abs(dragState.deltaY) > DRAG_DIRECTION_LOCK) {
          dragState = null;
          return;
        } else {
          return;
        }
      }
      e.preventDefault();
      if (Math.abs(dragState.deltaX) >= spacing * DRAG_FORCE_COMMIT_RATIO) {
        const { pointerId, deltaX } = dragState;
        dragState = null;
        commitDrag(pointerId, deltaX);
        return;
      }
      gsap.set(items[activeIndex], { x: clampDragDelta(dragState.deltaX), xPercent: -50, yPercent: -50 });
    }
    function onPointerUp(e) {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      const { pointerId, deltaX, locked } = dragState;
      dragState = null;
      if (locked !== "x") {
        dragArea.style.cursor = isDragEnabled() ? "grab" : "";
        return;
      }
      commitDrag(pointerId, deltaX);
    }
    dragArea.addEventListener("pointerdown", onPointerDown);
    onWindowEvent("pointermove", section, onPointerMove, { passive: false });
    onWindowEvent("pointerup", section, onPointerUp);
    onWindowEvent("pointercancel", section, onPointerUp);
    onWidthResize(section, () => {
      cardWidth = items[0].getBoundingClientRect().width || cardWidth;
      spacing = cardWidth * SPACING_RATIO;
      computeContentOffsets();
      render(true);
    });
    gsap.set(items, { x: 0, xPercent: -50, yPercent: -50, y: 0 });
    gsap.set(contents, { y: 0 });
    starIcons.forEach((stars) => {
      if (stars.length) gsap.set(stars, { opacity: 1, scale: 1 });
    });
    applyStarRatings(items);
    computeContentOffsets();
    render(true);
  }

  // src/components/duo-slider.js
  var STEP_OFFSET = 8;
  var DEPTH_SCALE = [1, 0.9, 0.78];
  var DEPTH_BG = ["#ffffff", "#f4f4f4", "#ededed"];
  var THROW_DISTANCE = 600;
  var THROW_ROTATION = 14;
  var THROW_ROTATE_Y = 35;
  var THROW_LIFT = 90;
  var THROW_STAGGER = 0.18;
  var DRAG_COMMIT_THRESHOLD2 = 70;
  var DRAG_DIRECTION_LOCK2 = 10;
  var DRAG_ROTATION_FACTOR = 0.04;
  var DRAG_SCALE_BOOST = 1.04;
  var HOVER_SCALE_BOOST2 = 1.04;
  var HOVER_DURATION2 = 0.3;
  var getDuration2 = () => prefersReducedMotion() ? 0 : 0.6;
  var getEase2 = () => prefersReducedMotion() ? "none" : "power3.inOut";
  function initDuoSlider(root = document) {
    var _a;
    const section = root.querySelector(".duo-slider");
    if (!section) return;
    const list = section.querySelector(".duo-slider-list");
    const items = list ? Array.from(list.querySelectorAll(".duo-slider-item")) : [];
    if (!list || !items.length) return;
    if (section.dataset.duoSliderInit) return;
    section.dataset.duoSliderInit = "1";
    const dotsWrapper = section.querySelector(".duo-slider-dots");
    const [prevBtn, nextBtn] = section.querySelectorAll(".duo-slider-footer .row .icon-button");
    const total = items.length;
    let activeIndex = 0;
    let isAnimating = false;
    let pendingIndex = null;
    let lastThrowSide = 1;
    const finePointer = hasFinePointer();
    const isDragEnabled = () => !prefersReducedMotion();
    const cards = items.map((item) => ({
      item,
      card: item.querySelector(".logo-card") || item,
      wasActive: item.classList.contains("is-active")
    }));
    const liveRegion = setupCarouselA11y({
      section,
      list,
      items,
      heading: (_a = section.closest(".duo")) == null ? void 0 : _a.querySelector(".duo-header--title"),
      headingId: "duo-slider-heading",
      prevBtn,
      nextBtn,
      prevLabel: "Partenaire pr\xE9c\xE9dent",
      nextLabel: "Partenaire suivant",
      liveRegionClass: "duo-slider-live-region"
    });
    const dots = createDots(dotsWrapper, {
      count: total,
      className: "duo-slider-dot",
      groupLabel: "S\xE9lection du partenaire",
      dotLabel: (index) => `Aller au partenaire ${index + 1} sur ${total}`,
      onSelect: (index) => goTo(index)
    });
    function announceActiveItem() {
      var _a2, _b, _c;
      const label = ((_c = (_b = (_a2 = items[activeIndex]) == null ? void 0 : _a2.querySelector(".logo-card--title")) == null ? void 0 : _b.textContent) == null ? void 0 : _c.trim()) || `partenaire ${activeIndex + 1}`;
      liveRegion.textContent = `${label}, ${activeIndex + 1} sur ${total}`;
    }
    function setupLayout() {
      list.style.height = `${items[0].offsetHeight + STEP_OFFSET * 2}px`;
      gsap.set(dots, { xPercent: -50, yPercent: -50 });
    }
    function styleForDepth(n) {
      if (n <= 2) {
        return {
          top: STEP_OFFSET * (2 - n),
          scale: DEPTH_SCALE[n],
          opacity: 1,
          background: DEPTH_BG[n],
          zIndex: total - n
        };
      }
      return {
        top: -STEP_OFFSET * (n - 2),
        scale: Math.max(DEPTH_SCALE[2] - (n - 2) * 0.08, 0.5),
        opacity: 0,
        background: DEPTH_BG[2],
        zIndex: total - n
      };
    }
    function currentForwardDist(index) {
      const diff = circularDiff(index, activeIndex, total);
      return diff < 0 ? total + diff : diff;
    }
    function throwCard(item, target, throwSide, prevDist, onDone) {
      const throwX = THROW_DISTANCE * throwSide;
      const throwRotate = THROW_ROTATION * throwSide;
      const throwRotateY = THROW_ROTATE_Y * throwSide;
      lastThrowSide = throwSide;
      gsap.to(item, {
        keyframes: {
          "60%": {
            x: throwX * 0.6,
            y: -THROW_LIFT,
            rotate: throwRotate * 0.6,
            rotateY: throwRotateY * 0.6,
            scale: 1.05,
            ease: "power1.out"
          },
          "100%": {
            x: throwX,
            y: THROW_LIFT * 0.3,
            rotate: throwRotate,
            rotateY: throwRotateY,
            scale: 1.02,
            ease: "power1.in"
          }
        },
        duration: getDuration2(),
        delay: prevDist * THROW_STAGGER,
        overwrite: true,
        onComplete: () => {
          gsap.set(item, {
            top: target.top,
            x: 0,
            xPercent: -50,
            y: 0,
            rotate: 0,
            rotateY: 0,
            scale: target.scale,
            opacity: target.opacity
          });
          item.style.zIndex = target.zIndex;
          onDone();
        }
      });
    }
    function bringCardBack(item, target, onDone) {
      const entranceX = THROW_DISTANCE * lastThrowSide;
      const entranceRotate = THROW_ROTATION * lastThrowSide;
      const entranceRotateY = THROW_ROTATE_Y * lastThrowSide;
      gsap.set(item, {
        top: target.top,
        x: entranceX,
        xPercent: -50,
        y: THROW_LIFT * 0.3,
        rotate: entranceRotate,
        rotateY: entranceRotateY,
        scale: 1.02,
        opacity: 1
      });
      gsap.to(item, {
        keyframes: {
          "40%": {
            x: entranceX * 0.6,
            y: -THROW_LIFT,
            rotate: entranceRotate * 0.6,
            rotateY: entranceRotateY * 0.6,
            scale: 1.05,
            ease: "power1.out"
          },
          "100%": {
            x: 0,
            xPercent: -50,
            y: 0,
            rotate: 0,
            rotateY: 0,
            scale: target.scale,
            ease: "power1.in"
          }
        },
        duration: getDuration2(),
        overwrite: true,
        onComplete: () => {
          item.style.zIndex = target.zIndex;
          onDone();
        }
      });
    }
    function render(animate = true, direction = 1, throwSide = 1, prevDistByIndex = null) {
      if (animate) isAnimating = true;
      const duration = getDuration2();
      const ease = getEase2();
      const targetPrevDist = prevDistByIndex ? prevDistByIndex[activeIndex] : null;
      let completed = 0;
      function onOneComplete() {
        completed++;
        if (completed < cards.length) return;
        isAnimating = false;
        if (pendingIndex !== null) {
          const next = pendingIndex;
          pendingIndex = null;
          goTo(next);
        }
      }
      cards.forEach((entry) => {
        const { item, card } = entry;
        const index = items.indexOf(item);
        const forwardDist = currentForwardDist(index);
        const target = styleForDepth(forwardDist);
        const isActive = forwardDist === 0;
        const isVisible = forwardDist <= 2;
        const prevDist = prevDistByIndex ? prevDistByIndex[index] : null;
        const isBeingThrown = direction >= 0 && !isActive && prevDist !== null && targetPrevDist !== null && prevDist < targetPrevDist && prevDist <= 2;
        const isBecomingActive = direction < 0 && isActive && !entry.wasActive;
        entry.wasActive = isActive;
        item.classList.toggle("is-active", isActive);
        item.style.pointerEvents = isVisible ? "auto" : "none";
        item.style.cursor = isActive ? isDragEnabled() ? "grab" : "" : !isVisible ? "" : "pointer";
        item.style.zIndex = isBeingThrown ? total + 10 - prevDist : isBecomingActive ? total + 1 : target.zIndex;
        setSlideVisibility(item, isVisible);
        gsap.killTweensOf(item);
        gsap.killTweensOf(card);
        if (!animate) {
          gsap.set(item, {
            top: target.top,
            x: 0,
            xPercent: -50,
            rotate: 0,
            scale: target.scale,
            opacity: target.opacity
          });
          gsap.set(card, { backgroundColor: target.background });
          return;
        }
        if (isBeingThrown) {
          throwCard(item, target, throwSide, prevDist, onOneComplete);
        } else if (isBecomingActive) {
          bringCardBack(item, target, onOneComplete);
        } else {
          gsap.to(item, {
            top: target.top,
            xPercent: -50,
            scale: target.scale,
            opacity: target.opacity,
            duration,
            ease,
            overwrite: true,
            onComplete: onOneComplete
          });
        }
        gsap.to(card, { backgroundColor: target.background, duration, ease, overwrite: true });
      });
      renderDots(dots, activeIndex, { duration, ease });
      announceActiveItem();
    }
    function goTo(index, { throwSide = 1 } = {}) {
      const target = (index % total + total) % total;
      if (isAnimating) {
        pendingIndex = target;
        return;
      }
      const dirDiff = circularDiff(target, activeIndex, total);
      const direction = dirDiff === 0 ? 1 : Math.sign(dirDiff);
      const prevDistByIndex = items.map((_, i) => currentForwardDist(i));
      activeIndex = target;
      render(true, direction, throwSide, prevDistByIndex);
    }
    prevBtn == null ? void 0 : prevBtn.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(activeIndex - 1);
    });
    nextBtn == null ? void 0 : nextBtn.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(activeIndex + 1);
    });
    section.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(activeIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(activeIndex + 1);
      }
    });
    let suppressNextClick = false;
    function hoverScale(item, index, boost) {
      if (prefersReducedMotion()) return;
      const dist = currentForwardDist(index);
      if (dist === 0 || dist > 2) return;
      gsap.to(item, {
        scale: styleForDepth(dist).scale * boost,
        duration: HOVER_DURATION2,
        ease: "power2.out",
        overwrite: "auto"
      });
    }
    items.forEach((item, index) => {
      item.addEventListener("click", () => {
        if (suppressNextClick) {
          suppressNextClick = false;
          return;
        }
        if (currentForwardDist(index) === 0) return;
        goTo(index);
      });
      if (!finePointer) return;
      item.addEventListener("mouseenter", () => hoverScale(item, index, HOVER_SCALE_BOOST2));
      item.addEventListener("mouseleave", () => hoverScale(item, index, 1));
    });
    let dragState = null;
    function onPointerDown(e) {
      if (!isDragEnabled() || isAnimating) return;
      const item = e.target.closest(".duo-slider-item.is-active");
      if (!item) return;
      item.style.cursor = "grabbing";
      if (!prefersReducedMotion()) {
        gsap.to(item, { scale: DRAG_SCALE_BOOST, duration: 0.15, ease: "power2.out", overwrite: "auto" });
      }
      dragState = {
        pointerId: e.pointerId,
        item,
        startX: e.clientX,
        startY: e.clientY,
        deltaX: 0,
        deltaY: 0,
        locked: null
      };
    }
    function onPointerMove(e) {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      dragState.deltaX = e.clientX - dragState.startX;
      dragState.deltaY = e.clientY - dragState.startY;
      if (dragState.locked === null) {
        if (Math.abs(dragState.deltaX) > DRAG_DIRECTION_LOCK2) {
          dragState.locked = "x";
          dragState.item.setPointerCapture(dragState.pointerId);
          lockPageScroll();
          document.body.style.userSelect = "none";
        } else if (Math.abs(dragState.deltaY) > DRAG_DIRECTION_LOCK2) {
          dragState = null;
          return;
        } else {
          return;
        }
      }
      e.preventDefault();
      dragState.item.style.zIndex = total + 1;
      gsap.set(dragState.item, {
        x: dragState.deltaX,
        y: dragState.deltaY * 0.2,
        xPercent: -50,
        rotate: dragState.deltaX * DRAG_ROTATION_FACTOR
      });
    }
    function onPointerUp(e) {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      const { item, deltaX, locked } = dragState;
      dragState = null;
      item.style.cursor = isDragEnabled() ? "grab" : "";
      if (locked !== "x") {
        if (!prefersReducedMotion()) {
          gsap.to(item, { scale: 1, duration: 0.15, ease: "power2.out", overwrite: "auto" });
        }
        return;
      }
      unlockPageScroll();
      document.body.style.userSelect = "";
      suppressNextClick = true;
      if (Math.abs(deltaX) >= DRAG_COMMIT_THRESHOLD2) {
        goTo(activeIndex + 1, { throwSide: Math.sign(deltaX) });
      } else {
        gsap.to(item, { x: 0, y: 0, rotate: 0, scale: 1, xPercent: -50, duration: 0.3, ease: "power2.out" });
      }
    }
    list.addEventListener("pointerdown", onPointerDown);
    onWindowEvent("pointermove", section, onPointerMove, { passive: false });
    onWindowEvent("pointerup", section, onPointerUp);
    onWindowEvent("pointercancel", section, onPointerUp);
    onWidthResize(section, setupLayout);
    setupLayout();
    render(false);
  }

  // src/animations/product-header-reveal.js
  var START_DELAY = 0.5;
  var ENTER_OFFSET = 40;
  var STAGE_DELAY = 0.45;
  var INNER_STAGGER = 0.2;
  var ITEM_DURATION = 1.1;
  var ITEM_EASE = "power3.out";
  var VIDEO_TRIGGER_OFFSET = 0.15;
  var VIDEO_TRIGGER_MIN_GAP = 0.15;
  var PARALLAX_STRENGTH2 = 60;
  var SIDE_SELECTOR = ".home-header--title, .home-header-content";
  function initProductHeaderReveal(root = document) {
    if (!hasGsap()) return;
    const section = root.querySelector(".product-header");
    if (!section) return;
    if (section.dataset.headerRevealInit) return;
    section.dataset.headerRevealInit = "1";
    const items = Array.from(
      section.querySelectorAll(".product-header-list-item")
    );
    if (!items.length) return;
    const centerIndex = Math.floor((items.length - 1) / 2);
    const groups = /* @__PURE__ */ new Map();
    items.forEach((item, index) => {
      const distance = Math.abs(index - centerIndex);
      if (!groups.has(distance)) groups.set(distance, []);
      groups.get(distance).push(item);
    });
    const orderedGroups = Array.from(groups.keys()).sort((a, b) => a - b).map((distance) => groups.get(distance));
    function getVisualLevel(item) {
      const match = Array.from(item.classList).find((cls) => /^level-\d+$/.test(cls));
      if (!match) return 0;
      return parseInt(match.split("-")[1], 10) || 0;
    }
    function getVideoEl(item) {
      return item.querySelector("video[data-controller-id]");
    }
    function getVideoForItem(item) {
      const video = getVideoEl(item);
      return video ? getControllerForElement(video) : null;
    }
    function applyStaticState() {
      items.forEach((item) => {
        item.style.opacity = "1";
        const controller = getVideoForItem(item);
        controller == null ? void 0 : controller.trigger();
      });
    }
    function playReveal() {
      const tl = gsap.timeline({ delay: START_DELAY });
      const basePositions = [];
      orderedGroups.forEach((group, stageIndex) => {
        group.forEach((item, innerIndex) => {
          basePositions.push({
            item,
            position: stageIndex * STAGE_DELAY + innerIndex * INNER_STAGGER
          });
        });
      });
      let lastTriggerPosition = -Infinity;
      const videoTriggerPositions = /* @__PURE__ */ new Map();
      basePositions.forEach(({ item, position }) => {
        const video = getVideoEl(item);
        if (!video) return;
        let triggerPosition = position + VIDEO_TRIGGER_OFFSET;
        triggerPosition = Math.max(triggerPosition, lastTriggerPosition + VIDEO_TRIGGER_MIN_GAP);
        lastTriggerPosition = triggerPosition;
        videoTriggerPositions.set(item, triggerPosition);
      });
      basePositions.forEach(({ item, position }) => {
        const restY = gsap.getProperty(item, "y");
        tl.fromTo(
          item,
          { y: restY + ENTER_OFFSET, opacity: 0 },
          { y: restY, opacity: 1, duration: ITEM_DURATION, ease: ITEM_EASE },
          position
        );
        const controller = getVideoForItem(item);
        if (controller) {
          const triggerPosition = videoTriggerPositions.get(item);
          tl.call(() => controller.trigger(), null, triggerPosition);
        }
      });
      return tl;
    }
    let parallaxTrigger = null;
    function setupParallax() {
      if (!hasScrollTrigger()) return null;
      const parallaxTargets = items.map((item) => {
        const level = getVisualLevel(item);
        const amplitude = level * PARALLAX_STRENGTH2;
        const restY = gsap.getProperty(item, "y") || 0;
        return { item, amplitude, restY };
      }).filter((entry) => entry.amplitude !== 0);
      if (!parallaxTargets.length) return null;
      return ScrollTrigger.create({
        id: "product-header-parallax",
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.6,
        onUpdate: (self) => {
          const offset = self.progress - 0.5;
          parallaxTargets.forEach(({ item, amplitude, restY }) => {
            gsap.set(item, { y: restY + offset * amplitude });
          });
        }
      });
    }
    function teardownParallax() {
      if (parallaxTrigger) {
        parallaxTrigger.kill();
        parallaxTrigger = null;
      }
    }
    function setup() {
      teardownParallax();
      if (prefersReducedMotion()) {
        applyStaticState();
        return;
      }
      parallaxTrigger = setupParallax();
    }
    const sideEls = Array.from(section.querySelectorAll(SIDE_SELECTOR));
    function playSideEntrance() {
      if (!sideEls.length) return;
      const isMobile = maxWidthQuery(BREAKPOINTS.tablet).matches;
      gsap.set(sideEls, { willChange: "transform, opacity" });
      gsap.fromTo(
        sideEls,
        { y: isMobile ? 30 : 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: isMobile ? 0.8 : 1,
          ease: isMobile ? "power1.inOut" : "power3.inOut",
          stagger: isMobile ? 0.15 : 0,
          onComplete: () => gsap.set(sideEls, { willChange: "auto" })
        }
      );
    }
    if (prefersReducedMotion()) {
      gsap.set(sideEls, { opacity: 1, y: 0 });
      applyStaticState();
    } else {
      playSideEntrance();
      gsap.set(items, { opacity: 0 });
      const tl = playReveal();
      tl.eventCallback("onComplete", () => {
        parallaxTrigger = setupParallax();
      });
    }
    onMotionPreferenceChange(setup, section);
  }

  // src/utils/scroll-reveal.js
  var ENTER_OFFSET2 = 28;
  var ITEM_DURATION2 = 0.6;
  var ITEM_STAGGER = 0.12;
  var ITEM_EASE2 = "power2.out";
  function initFadeUpReveal(root, {
    sectionSelector = null,
    itemSelector,
    initFlag,
    start = "top 80%",
    offset = ENTER_OFFSET2,
    duration = ITEM_DURATION2,
    stagger = ITEM_STAGGER
  }) {
    if (!hasGsap() || !hasScrollTrigger()) return;
    const section = sectionSelector ? root.querySelector(sectionSelector) : root === document ? document.body : root;
    if (!section) return;
    if (section.dataset[initFlag]) return;
    section.dataset[initFlag] = "1";
    const items = Array.from(section.querySelectorAll(itemSelector));
    if (!items.length) return;
    if (prefersReducedMotion()) {
      gsap.set(items, { opacity: 1, y: 0 });
      return;
    }
    gsap.set(items, { opacity: 0, y: offset });
    ScrollTrigger.batch(items, {
      start,
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration,
          ease: ITEM_EASE2,
          stagger: { each: stagger, grid: "auto", from: "start" }
        });
      }
    });
  }

  // src/animations/fade-reveals.js
  var FADE_REVEALS = [
    { sectionSelector: ".reinsurance", itemSelector: ".reinsurance-card, .icon-card", initFlag: "reinsuranceRevealInit" },
    { sectionSelector: ".trio", itemSelector: ".reinsurance-card", initFlag: "trioRevealInit" },
    { sectionSelector: ".bento", itemSelector: ".reinsurance-card", initFlag: "bentoRevealInit" },
    { sectionSelector: ".blog-news", itemSelector: ".blog-card", initFlag: "blogNewsRevealInit" },
    { sectionSelector: ".blog-list", itemSelector: ".blog-card", initFlag: "blogListRevealInit" },
    { sectionSelector: ".latest-article-wrapper", itemSelector: ".blog-card", initFlag: "latestArticleRevealInit" },
    { sectionSelector: ".help-center--content", itemSelector: ".help-card", initFlag: "helpCardsRevealInit" },
    // Les accordéons sont dans plein de sections : recherche sur toute la page.
    { itemSelector: ".collapse-item", initFlag: "collapseItemsRevealInit", start: "bottom bottom" }
  ];
  function initFadeReveals(root = document) {
    FADE_REVEALS.forEach((options) => initFadeUpReveal(root, options));
  }

  // src/animations/pricing-stars.js
  var STAR_STAGGER2 = 0.06;
  var STAR_DURATION = 0.6;
  function initPricingStars(root = document) {
    const cards = root.querySelectorAll(".pricing-table-item.secondary");
    if (!cards.length) return;
    applyStarRatings(cards);
    if (!hasGsap() || !hasScrollTrigger()) return;
    const starsLists = Array.from(root.querySelectorAll(".pricing-table-item.secondary .stars-list"));
    if (!starsLists.length) return;
    starsLists.forEach((list) => {
      if (list.dataset.starsPopInit) return;
      list.dataset.starsPopInit = "1";
      const stars = Array.from(list.querySelectorAll(".icon-xs"));
      if (!stars.length) return;
      gsap.set(stars, { opacity: 0, scale: 0 });
      ScrollTrigger.create({
        trigger: list,
        start: "top 80%",
        once: true,
        onEnter: () => {
          gsap.to(stars, {
            opacity: 1,
            scale: 1,
            duration: STAR_DURATION * 0.5,
            ease: "back.out(1.7)",
            stagger: STAR_STAGGER2
          });
        }
      });
    });
  }

  // src/content/pricing-logo.js
  function initPricingLogo(root = document) {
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

  // src/content/help-quick-answer.js
  var SCROLL_DELAY = 500;
  var SCROLL_DURATION = 1.8;
  function smoothScrollFallback(targetY, duration) {
    const startY = window.scrollY;
    const distance = targetY - startY;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / 1e3 / duration, 1);
      window.scrollTo(0, startY + distance * easeInOutCubic(progress));
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function scrollToTarget(el) {
    if (window.lenis) {
      window.lenis.scrollTo(el, {
        offset: -HEADER_SCROLL_OFFSET,
        duration: SCROLL_DURATION,
        easing: easeInOutCubic
      });
    } else {
      const y = el.getBoundingClientRect().top + window.scrollY - HEADER_SCROLL_OFFSET;
      smoothScrollFallback(y, SCROLL_DURATION);
    }
  }
  function initHelpQuestionLinks(root) {
    root.querySelectorAll(".help-card").forEach((card) => {
      const detailsLink = card.querySelector('a[href^="/helps/"]');
      if (!detailsLink) return;
      const baseHref = detailsLink.getAttribute("href");
      card.querySelectorAll(".ask-item[data-ask-slug]").forEach((item) => {
        const slug = item.dataset.askSlug;
        if (slug) item.setAttribute("href", `${baseHref}?question=${slug}`);
      });
    });
  }
  function focusQuickAnswerFromUrl(root) {
    const questionSlug = new URLSearchParams(window.location.search).get("question");
    if (!questionSlug) return;
    const target = root.querySelector(`.collapse-item[data-ask-slug="${CSS.escape(questionSlug)}"]`);
    if (!target) return;
    const action = target.querySelector(".collapse-item-action");
    if (action && action.getAttribute("aria-expanded") !== "true") {
      action.click();
    }
    setTimeout(() => scrollToTarget(target), SCROLL_DELAY);
  }
  function initHelpQuickAnswer(root = document) {
    initHelpQuestionLinks(root);
    focusQuickAnswerFromUrl(root);
  }

  // src/animations/story-reveal.js
  var CONTENT_HIDE_BUFFER2 = 16;
  var DURATION2 = 0.8;
  var EASE3 = "power3.out";
  var STAGGER = 0.18;
  function initStoryReveal(root = document) {
    if (!hasGsap() || !hasScrollTrigger()) return;
    const section = root.querySelector(".story--content");
    if (!section) return;
    if (section.dataset.storyRevealInit) return;
    section.dataset.storyRevealInit = "1";
    const cards = Array.from(section.querySelectorAll(".story-card"));
    if (!cards.length) return;
    const contents = cards.map((card) => card.querySelector(".story-card-content"));
    function computeOffsets() {
      return cards.map((card, index) => {
        const content = contents[index];
        if (!content) return 0;
        const cardRect = card.getBoundingClientRect();
        const contentTop = content.getBoundingClientRect().top - (gsap.getProperty(content, "y") || 0);
        const distance = cardRect.bottom - contentTop + CONTENT_HIDE_BUFFER2;
        return Math.max(distance, 0);
      });
    }
    const revealed = /* @__PURE__ */ new Set();
    if (prefersReducedMotion()) {
      contents.forEach((content) => {
        if (content) gsap.set(content, { y: 0 });
      });
      return;
    }
    function applyHiddenState() {
      const offsets = computeOffsets();
      contents.forEach((content, index) => {
        if (content && !revealed.has(cards[index])) gsap.set(content, { y: offsets[index] });
      });
    }
    applyHiddenState();
    cards.forEach((card) => {
      const img = card.querySelector(".story-card--banner");
      if (img && !img.complete) {
        img.addEventListener("load", applyHiddenState, { once: true });
      }
    });
    function contentsOf(batch) {
      return batch.map((card) => contents[cards.indexOf(card)]).filter(Boolean);
    }
    function reveal(batch) {
      batch.forEach((card) => revealed.add(card));
      gsap.to(contentsOf(batch), {
        y: 0,
        duration: DURATION2,
        ease: EASE3,
        stagger: STAGGER,
        overwrite: true
      });
    }
    function hide(batch, { animate = false } = {}) {
      batch.forEach((card) => revealed.delete(card));
      const offsets = computeOffsets();
      batch.forEach((card) => {
        const index = cards.indexOf(card);
        const content = contents[index];
        if (!content) return;
        if (animate) {
          gsap.to(content, { y: offsets[index], duration: DURATION2 / 2, ease: "power2.in", overwrite: true });
        } else {
          gsap.killTweensOf(content);
          gsap.set(content, { y: offsets[index] });
        }
      });
    }
    ScrollTrigger.batch(cards, {
      start: "top 65%",
      end: "bottom top",
      onEnter: reveal,
      onEnterBack: reveal,
      onLeave: (batch) => hide(batch),
      onLeaveBack: (batch) => hide(batch, { animate: true })
    });
    let resizeTimer;
    onWindowEvent("resize", section, () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(applyHiddenState, 150);
    });
  }

  // src/embeds/tilt-stack.js
  var TILT_STRENGTH = 8;
  var PARALLAX_STRENGTH3 = 10;
  var MOUSE_EASE = 0.12;
  var SHADOW_BLUR = 5;
  var SHADOW_BASE_Y = 1.5;
  var SHADOW_COLOR = "rgba(30, 41, 59, 0.04)";
  var SHADOW_OFFSET_STRENGTH = 14;
  var ENTRANCE_DISTANCE = 28;
  var ENTRANCE_DURATION = 0.7;
  var ENTRANCE_STAGGER = 0.08;
  var ENTRANCE_EASE = "power3.out";
  function readDepth(layer, index, total) {
    const explicit = parseFloat(layer.dataset.tiltDepth);
    if (!Number.isNaN(explicit)) return explicit;
    return (index + 1) / total;
  }
  function applyShadow(layer, depth, tiltX = 0, tiltY = 0) {
    const offsetX = -tiltX * SHADOW_OFFSET_STRENGTH * depth;
    const offsetY = SHADOW_BASE_Y * depth - tiltY * SHADOW_OFFSET_STRENGTH * depth;
    layer.style.filter = `drop-shadow(${offsetX}px ${offsetY}px ${SHADOW_BLUR}px ${SHADOW_COLOR})`;
  }
  function computeCenterInwardOffset(layer, container, maxDistance) {
    const layerRect = layer.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const layerCenterX = layerRect.left + layerRect.width / 2;
    const layerCenterY = layerRect.top + layerRect.height / 2;
    const containerCenterX = containerRect.left + containerRect.width / 2;
    const containerCenterY = containerRect.top + containerRect.height / 2;
    const dx = containerCenterX - layerCenterX;
    const dy = containerCenterY - layerCenterY;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return { x: 0, y: 0 };
    const clamped = Math.min(distance, maxDistance);
    const scale = clamped / distance;
    return { x: dx * scale, y: dy * scale };
  }
  function mountTiltStack(container) {
    const layers = Array.from(container.querySelectorAll(":scope > img, :scope > video"));
    if (!layers.length) return;
    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }
    const layerData = layers.map((layer, index) => {
      const wrapper = document.createElement("div");
      wrapper.style.position = "absolute";
      wrapper.style.inset = "0";
      wrapper.style.pointerEvents = "none";
      layer.parentNode.insertBefore(wrapper, layer);
      wrapper.appendChild(layer);
      gsap.set(wrapper, { transformPerspective: 800 });
      const shadowAttr = layer.dataset.tiltShadow;
      const hasShadow = shadowAttr === "true" || shadowAttr !== "false" && index > 0;
      return {
        layer,
        wrapper,
        depth: readDepth(layer, index, layers.length),
        hasShadow
      };
    });
    const videoLayers = layers.filter((layer) => layer.tagName === "VIDEO");
    const card = container.closest(".reinsurance-card") || container;
    let reduced = prefersReducedMotion();
    let interactive = hasFinePointer();
    function applyRestPose() {
      layerData.forEach(({ wrapper, layer, depth, hasShadow }) => {
        gsap.set(wrapper, { x: 0, y: 0, rotateX: 0, rotateY: 0 });
        if (hasShadow) applyShadow(layer, depth, 0, 0);
      });
    }
    applyRestPose();
    let mouseX = 0;
    let mouseY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = null;
    function onMouseMove(e) {
      const rect = card.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      mouseX = Math.max(-1, Math.min(1, relX * 2));
      mouseY = Math.max(-1, Math.min(1, relY * 2));
    }
    function onMouseLeave() {
      mouseX = 0;
      mouseY = 0;
    }
    function tick() {
      if (!container.isConnected) {
        if (rafId) cancelAnimationFrame(rafId);
        return;
      }
      curX += (mouseX - curX) * MOUSE_EASE;
      curY += (mouseY - curY) * MOUSE_EASE;
      layerData.forEach(({ wrapper, layer, depth, hasShadow }) => {
        gsap.set(wrapper, {
          x: curX * PARALLAX_STRENGTH3 * depth,
          y: curY * PARALLAX_STRENGTH3 * depth,
          rotateY: curX * TILT_STRENGTH * depth,
          rotateX: -curY * TILT_STRENGTH * depth
        });
        if (hasShadow) applyShadow(layer, depth, curX, curY);
      });
      rafId = requestAnimationFrame(tick);
    }
    function startTiltLoop() {
      if (reduced || !interactive) return;
      const controller = new AbortController();
      card.addEventListener("mousemove", onMouseMove, { signal: controller.signal });
      card.addEventListener("mouseleave", onMouseLeave, { signal: controller.signal });
      rafId = requestAnimationFrame(tick);
    }
    function playEntrance() {
      videoLayers.forEach((layer) => {
        const videoController = getControllerForElement(layer);
        videoController == null ? void 0 : videoController.trigger();
      });
      if (reduced) {
        applyRestPose();
        startTiltLoop();
        return;
      }
      const tl = gsap.timeline({ onComplete: startTiltLoop });
      layerData.forEach(({ wrapper, layer, depth }, index) => {
        const inward = computeCenterInwardOffset(layer, container, ENTRANCE_DISTANCE * Math.max(depth, 0.3));
        gsap.set(wrapper, { x: inward.x, y: inward.y, rotateX: 0, rotateY: 0 });
        tl.to(
          wrapper,
          { x: 0, y: 0, duration: ENTRANCE_DURATION, ease: ENTRANCE_EASE },
          index * ENTRANCE_STAGGER
        );
      });
    }
    if (hasScrollTrigger()) {
      ScrollTrigger.create({
        trigger: card,
        start: "top 65%",
        once: true,
        onEnter: playEntrance
      });
    } else {
      startTiltLoop();
    }
    onMotionPreferenceChange((value) => {
      reduced = value;
      if (reduced) {
        applyRestPose();
      }
    }, container);
  }

  // src/embeds/carousel-loop.js
  var SPEED_PX_PER_SECOND = 40;
  var ROW_OFFSET_RATIO = 0.15;
  var MIN_WIDTH_RATIO = 1.5;
  function duplicateUntilWideEnough(row, minWidth) {
    const originalChildren = Array.from(row.children);
    if (!originalChildren.length) return;
    let guard = 0;
    while (row.scrollWidth < minWidth && guard < 20) {
      originalChildren.forEach((child) => row.appendChild(child.cloneNode(true)));
      guard += 1;
    }
  }
  function setupRow(row, containerWidth) {
    duplicateUntilWideEnough(row, containerWidth * MIN_WIDTH_RATIO);
    const safeSet = Array.from(row.children);
    safeSet.forEach((child) => row.appendChild(child.cloneNode(true)));
    return row.scrollWidth / 2;
  }
  function mountCarouselLoop(container) {
    const list = container.classList.contains("bento-embed-3--list") ? container : container.querySelector(".bento-embed-3--list");
    if (!list) return;
    const rows = Array.from(list.querySelectorAll(":scope > .bento-embed-3--row"));
    if (!rows.length) return;
    const containerWidth = container.offsetWidth || list.offsetWidth || 600;
    const entries = [];
    function initRow2(row, index) {
      waitForImages(row).then(() => {
        const loopWidth = setupRow(row, containerWidth);
        if (!loopWidth) return;
        gsap.set(row, { x: 0 });
        if (prefersReducedMotion()) return;
        const duration = loopWidth / SPEED_PX_PER_SECOND;
        const tl = gsap.timeline({ repeat: -1 }).to(row, {
          x: -loopWidth,
          duration,
          ease: "none"
        });
        if (index > 0) {
          tl.progress(index * ROW_OFFSET_RATIO % 1);
        }
        entries.push({ row, tl });
      });
    }
    rows.forEach((row, index) => initRow2(row, index));
    if (typeof IntersectionObserver !== "undefined") {
      const observer = new IntersectionObserver(
        (obsEntries) => {
          obsEntries.forEach((obsEntry) => {
            entries.forEach(({ tl }) => {
              if (obsEntry.isIntersecting) tl.play();
              else tl.pause();
            });
          });
        },
        { threshold: 0 }
      );
      observer.observe(container);
    }
    onMotionPreferenceChange((reduced) => {
      entries.forEach(({ row, tl }) => {
        if (reduced) {
          tl.pause();
          gsap.set(row, { x: 0 });
        } else {
          tl.play();
        }
      });
    }, container);
  }

  // src/embeds/index.js
  var registry = {
    "tilt-stack": mountTiltStack,
    "carousel-loop": mountCarouselLoop
  };
  function initEmbeds(root = document) {
    const placeholders = Array.from(root.querySelectorAll("[data-embed]"));
    placeholders.forEach((el) => {
      if (el.dataset.embedInit) return;
      const type = el.dataset.embed;
      const mount = registry[type];
      if (!mount) {
        console.warn(`[embeds] Type inconnu pour data-embed="${type}"`, el);
        return;
      }
      el.dataset.embedInit = "1";
      mount(el);
    });
  }

  // src/schema/utils.js
  function hasBarbaNamespace(root, name) {
    var _a, _b;
    return Boolean(
      ((_a = root == null ? void 0 : root.dataset) == null ? void 0 : _a.barbaNamespace) === name || ((_b = root == null ? void 0 : root.querySelector) == null ? void 0 : _b.call(root, `[data-barba-namespace="${name}"]`))
    );
  }
  function pathnameStartsWith(prefix) {
    return window.location.pathname.startsWith(prefix);
  }
  function isRealUrl(url) {
    return Boolean(url) && url !== "#" && !url.startsWith("#");
  }
  function parseDmyDate(text) {
    const value = (text || "").trim();
    const numeric = value.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
    if (numeric) {
      const [, day, month, year] = numeric;
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    const written = value.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
    if (written) {
      const [, day, monthName, year] = written;
      const monthIndex = MONTHS.findIndex((m) => m.toLowerCase() === monthName.toLowerCase());
      if (monthIndex === -1) return null;
      return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    return null;
  }
  function getBreadcrumbEntities(root, selector = ".breadcrumbs") {
    var _a, _b;
    const nav = root.querySelector(selector);
    if (!nav) return [];
    const items = Array.from(nav.querySelectorAll("a")).map((a) => ({
      name: a.textContent.trim(),
      url: a.href
    }));
    const activeText = (_b = (_a = nav.querySelector(".breadcrumbs-active")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim();
    if (activeText) items.push({ name: activeText, url: window.location.href });
    return items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url
    }));
  }
  function getFaqEntities(root, scopeSelector) {
    const scope = scopeSelector ? root.querySelector(scopeSelector) : root;
    if (!scope) return [];
    return Array.from(scope.querySelectorAll(".collapse-item")).map((item) => {
      var _a, _b, _c, _d;
      const question = (_b = (_a = item.querySelector(".collapse-item-question")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim();
      const answer = (_d = (_c = item.querySelector(".collapse-item-answer")) == null ? void 0 : _c.textContent) == null ? void 0 : _d.trim();
      if (!question || !answer) return null;
      return {
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer }
      };
    }).filter(Boolean);
  }
  function injectGraph(graph) {
    var _a;
    (_a = document.getElementById("schema-dynamic")) == null ? void 0 : _a.remove();
    if (!graph.length) return;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "schema-dynamic";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    document.head.appendChild(script);
  }

  // src/schema/builders.js
  var ORG_REF = { "@type": "Organization", name: "Overflo", url: "https://www.overflo.com" };
  var APP_RATING = {
    ratingValue: null,
    ratingCount: null
  };
  function buildSoftwareAppSchema(root) {
    var _a, _b;
    const links = Array.from(root.querySelectorAll("a")).filter(
      (a) => {
        var _a2;
        return (_a2 = a.textContent) == null ? void 0 : _a2.trim().match(/^(App Store|Google Play)$/i);
      }
    );
    const appStoreUrl = (_a = links.find((a) => /app store/i.test(a.textContent))) == null ? void 0 : _a.href;
    const googlePlayUrl = (_b = links.find((a) => /google play/i.test(a.textContent))) == null ? void 0 : _b.href;
    if (!isRealUrl(appStoreUrl) && !isRealUrl(googlePlayUrl)) return [];
    const entity = {
      "@type": "SoftwareApplication",
      name: "Overflo",
      applicationCategory: "FinanceApplication",
      operatingSystem: isRealUrl(appStoreUrl) && isRealUrl(googlePlayUrl) ? "iOS, Android" : isRealUrl(appStoreUrl) ? "iOS" : "Android"
    };
    if (typeof APP_RATING.ratingValue === "number" && typeof APP_RATING.ratingCount === "number" && APP_RATING.ratingCount > 0) {
      entity.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: String(APP_RATING.ratingValue),
        ratingCount: String(APP_RATING.ratingCount)
      };
    }
    return [entity];
  }
  function buildProductSchema() {
    return [
      {
        "@type": "Service",
        name: "Overflo",
        serviceType: "Investment management",
        description: "Overflo is an investment companion designed to help you start confidently, stay consistent, and build wealth over time, using a diversified approach.",
        provider: ORG_REF,
        areaServed: "GB",
        url: "https://www.overflo.com/product"
      }
    ];
  }
  function buildPricingSchema(root) {
    const service = {
      "@type": "Service",
      name: "Overflo",
      serviceType: "Investment management",
      description: "Simple, transparent pricing for guided investing with Overflo \u2014 no hidden fees, no unnecessary complexity.",
      provider: ORG_REF,
      url: "https://www.overflo.com/pricing"
    };
    const offers = Array.from(root.querySelectorAll(".showcase-box-item")).map((item) => {
      var _a, _b, _c, _d;
      const label = ((_b = (_a = item.querySelector("div")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim()) || "";
      const amountText = (_d = (_c = item.querySelector(".text-xl")) == null ? void 0 : _c.textContent) == null ? void 0 : _d.trim();
      if (!amountText) return null;
      return {
        "@type": "Offer",
        name: label,
        price: amountText.replace(/[£$€,\s]/g, ""),
        priceCurrency: "GBP"
      };
    }).filter(Boolean);
    if (offers.length) service.offers = offers;
    const entities = [service];
    const faqEntities = getFaqEntities(root, ".quick-answer");
    if (faqEntities.length) {
      entities.push({ "@type": "FAQPage", mainEntity: faqEntities });
    }
    return entities;
  }
  function buildPartnerSchema(root) {
    const aboutPage = {
      "@type": "AboutPage",
      name: "Overflo Partners \u2014 Trusted infrastructure",
      description: "How Overflo helps keep your investments secure through regulated brokerage, custodial and infrastructure partners.",
      about: ORG_REF,
      url: "https://www.overflo.com/partner"
    };
    const partnerNames = Array.from(
      root.querySelectorAll('.social-proof-slider:not([aria-hidden="true"]) .social-proof-logo')
    ).map((el) => {
      var _a, _b;
      return (_b = (_a = el.querySelector(".text-center")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim();
    }).filter(Boolean);
    const uniqueNames = [...new Set(partnerNames)];
    const entities = [aboutPage];
    if (uniqueNames.length >= 2) {
      entities.push({
        "@type": "ItemList",
        name: "Overflo infrastructure partners",
        itemListElement: uniqueNames.map((name, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name
        }))
      });
    }
    return entities;
  }
  function buildBlogListSchema(root) {
    const blog = {
      "@type": "Blog",
      name: "Overflo Blog and resources",
      url: "https://www.overflo.com/resources"
    };
    const seenUrls = /* @__PURE__ */ new Set();
    const posts = Array.from(root.querySelectorAll(".blog-card")).map((card) => {
      var _a, _b, _c, _d;
      const url = card.href;
      if (!url || seenUrls.has(url)) return null;
      const headline = (_b = (_a = card.querySelector(".blog-card-title")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim();
      if (!headline) return null;
      const image = (_c = card.querySelector(".blog-card-banner")) == null ? void 0 : _c.src;
      const dateText = (_d = card.querySelector(".blog-card-content--top > div:not(.label)")) == null ? void 0 : _d.textContent;
      const datePublished = parseDmyDate(dateText);
      seenUrls.add(url);
      const post = { "@type": "BlogPosting", headline, url };
      if (image) post.image = image;
      if (datePublished) post.datePublished = datePublished;
      return post;
    }).filter(Boolean);
    if (posts.length) blog.blogPost = posts;
    return [blog];
  }
  function buildArticleSchema(root) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const headline = (_b = (_a = root.querySelector("#article-title")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim();
    if (!headline) return [];
    const image = (_c = root.querySelector(".article-header-image")) == null ? void 0 : _c.src;
    const dateText = (_d = root.querySelector(".article-infos > div:not(.label-link)")) == null ? void 0 : _d.textContent;
    const datePublished = parseDmyDate(dateText);
    const authorName = (_f = (_e = root.querySelector(".user-card-title")) == null ? void 0 : _e.textContent) == null ? void 0 : _f.trim();
    const description = (_h = (_g = root.querySelector(".article-header .text-center:not(.header-title)")) == null ? void 0 : _g.textContent) == null ? void 0 : _h.trim();
    const post = {
      "@type": "BlogPosting",
      headline,
      url: window.location.href,
      mainEntityOfPage: window.location.href
    };
    if (image) post.image = image;
    if (datePublished) post.datePublished = datePublished;
    if (description) post.description = description;
    if (authorName) post.author = { "@type": "Person", name: authorName };
    const entities = [post];
    const breadcrumbItems = getBreadcrumbEntities(root);
    if (breadcrumbItems.length) {
      entities.push({ "@type": "BreadcrumbList", itemListElement: breadcrumbItems });
    }
    return entities;
  }
  function buildHelpListSchema() {
    return [];
  }
  function buildHelpDetailSchema(root) {
    const entities = [];
    const faqEntities = getFaqEntities(root);
    if (faqEntities.length) {
      entities.push({ "@type": "FAQPage", mainEntity: faqEntities });
    }
    const breadcrumbItems = getBreadcrumbEntities(root);
    if (breadcrumbItems.length) {
      entities.push({ "@type": "BreadcrumbList", itemListElement: breadcrumbItems });
    }
    return entities;
  }

  // src/schema/registry.js
  var PAGE_BUILDERS = [
    { test: (root) => hasBarbaNamespace(root, "Product"), build: buildProductSchema },
    { test: (root) => hasBarbaNamespace(root, "Pricing"), build: buildPricingSchema },
    { test: (root) => hasBarbaNamespace(root, "Partner"), build: buildPartnerSchema },
    { test: (root) => hasBarbaNamespace(root, "Resources"), build: buildBlogListSchema },
    { test: () => pathnameStartsWith("/blogs/"), build: buildArticleSchema },
    { test: (root) => hasBarbaNamespace(root, "Help"), build: buildHelpListSchema },
    { test: () => pathnameStartsWith("/helps/"), build: buildHelpDetailSchema }
  ];

  // src/schema/index.js
  function runSchema(root = document) {
    var _a, _b;
    const graph = [
      ...buildSoftwareAppSchema(root),
      ...(_b = (_a = PAGE_BUILDERS.find((entry) => entry.test(root))) == null ? void 0 : _a.build(root)) != null ? _b : []
    ];
    injectGraph(graph);
  }

  // src/sections/home-header.js
  var CONTENT_TRANSLATE_Y = 20;
  var CONTENT_FADE_END = 0.45;
  var SCREEN_CORNER_RATIO = 56 / 572;
  var controllers2 = /* @__PURE__ */ new WeakMap();
  function getHomeHeader(section) {
    var _a;
    return section ? (_a = controllers2.get(section)) != null ? _a : null : null;
  }
  function initHomeHeader(root = document) {
    var _a;
    if (!hasGsap()) return;
    const section = root.querySelector(".home-header");
    if (!section || controllers2.has(section)) return;
    const contentWrapper = section.querySelector(":scope > .home-header--content");
    const contentEls = contentWrapper ? Array.from(
      contentWrapper.querySelectorAll(
        ".home-header--title, .home-header-banner, .home-header-content"
      )
    ) : [];
    const shapeEl = (_a = contentWrapper == null ? void 0 : contentWrapper.querySelector(":scope > .home-header-bg-shape")) != null ? _a : null;
    let progress = 0;
    let shapeProgress = 0;
    let shapeFrom = null;
    let shapeTo = null;
    let isContentHidden = false;
    const intros = contentEls.map(() => ({ value: 1, offset: 0 }));
    function renderContent() {
      const fade = 1 - gsap.utils.clamp(0, 1, progress / CONTENT_FADE_END);
      contentEls.forEach((el, index) => {
        const { value, offset } = intros[index];
        gsap.set(el, {
          opacity: value * fade,
          y: offset * (1 - value) - CONTENT_TRANSLATE_Y * (1 - fade)
        });
      });
    }
    function renderShape() {
      if (!shapeEl || !shapeFrom || !shapeTo) return;
      const mix = (key) => gsap.utils.interpolate(shapeFrom[key], shapeTo[key], shapeProgress);
      gsap.set(shapeEl, {
        position: "absolute",
        xPercent: -50,
        yPercent: -50,
        width: mix("width"),
        height: mix("height"),
        left: mix("left"),
        top: mix("top"),
        borderRadius: mix("borderRadius"),
        // Entièrement recouverte par la bannière à la fin.
        display: shapeProgress >= 1 ? "none" : "block"
      });
    }
    function syncVideo() {
      const hidden = progress >= CONTENT_FADE_END;
      if (hidden === isContentHidden) return;
      isContentHidden = hidden;
      section.querySelectorAll("video[data-controller-id]").forEach((video) => {
        const controller = getControllerForElement(video);
        if (hidden) controller == null ? void 0 : controller.pause();
        else controller == null ? void 0 : controller.trigger();
      });
    }
    section.addEventListener(
      "play",
      (e) => {
        var _a2;
        if (isContentHidden) (_a2 = getControllerForElement(e.target)) == null ? void 0 : _a2.pause();
      },
      true
    );
    function measure(banner, stage) {
      if (!shapeEl || !banner) return;
      const sectionRect = section.getBoundingClientRect();
      const contentRect = contentWrapper.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const bannerRect = banner.getBoundingClientRect();
      if (!bannerRect.width || !bannerRect.height) return;
      const aspect = bannerRect.width / bannerRect.height;
      const isWide = sectionRect.width / sectionRect.height > aspect;
      gsap.set(shapeEl, { clearProps: "borderRadius" });
      shapeFrom = {
        width: isWide ? sectionRect.width : sectionRect.height * aspect,
        height: isWide ? sectionRect.width / aspect : sectionRect.height,
        left: contentRect.width / 2,
        top: contentRect.height / 2,
        borderRadius: getComputedStyle(shapeEl).borderRadius || "0px"
      };
      const media = banner.querySelector("video, img");
      const mediaWidth = (media == null ? void 0 : media.getBoundingClientRect().width) || bannerRect.width;
      shapeTo = {
        width: bannerRect.width,
        height: bannerRect.height,
        left: bannerRect.left - stageRect.left + bannerRect.width / 2 - (contentRect.left - sectionRect.left),
        top: bannerRect.top - stageRect.top + bannerRect.height / 2 - (contentRect.top - sectionRect.top),
        borderRadius: `${Math.round(mediaWidth * SCREEN_CORNER_RATIO)}px`
      };
    }
    function render(nextProgress, revealed) {
      progress = nextProgress;
      shapeProgress = revealed;
      renderContent();
      renderShape();
      syncVideo();
    }
    function playLoadEntrance() {
      if (!contentEls.length || prefersReducedMotion()) return;
      const isMobile = maxWidthQuery(BREAKPOINTS.tablet).matches;
      intros.forEach((intro) => {
        intro.value = 0;
        intro.offset = isMobile ? 30 : 60;
      });
      renderContent();
      gsap.to(intros, {
        value: 1,
        duration: isMobile ? 0.8 : 1,
        ease: isMobile ? "power1.inOut" : "power3.inOut",
        stagger: isMobile ? 0.15 : 0,
        onUpdate: renderContent
      });
    }
    controllers2.set(section, { measure, render });
    playLoadEntrance();
  }

  // src/sections/large-quote.js
  var SMOOTH_EASE = 0.15;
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
  function initLargeQuoteReveal(root = document) {
    var _a;
    if (!hasScrollTrigger()) return;
    const section = root.querySelector(".large-quote");
    const textEl = root.querySelector(".large-quote-text");
    if (!section || !textEl) return;
    if (textEl.dataset.revealInit) return;
    textEl.dataset.revealInit = "1";
    const originalHTML = textEl.innerHTML;
    const tokens = splitIntoWordTokens(originalHTML);
    textEl.classList.add("large-quote-text-lines");
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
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
        const settled = Math.abs(targetProgress - currentProgress) < 1e-3;
        if (settled) currentProgress = targetProgress;
        updateOverlays(currentProgress);
        rafId = settled ? null : requestAnimationFrame(tick);
      }
      updateOverlays(0);
      const trigger = ScrollTrigger.create({
        id: "large-quote-reveal",
        // Desktop : la section fait un écran de haut, on suit donc le texte.
        trigger: mobileMq2.matches ? section : textEl,
        start: mobileMq2.matches ? "top 70%" : "top 85%",
        end: mobileMq2.matches ? "bottom 70%" : "bottom 55%",
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          targetProgress = self.progress;
          if (!rafId) rafId = requestAnimationFrame(tick);
        },
        onKill: () => {
          if (rafId) cancelAnimationFrame(rafId);
        }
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
    onMediaChange(mobileMq2, section, setup);
    onWidthResize(section, () => {
      if (!section.isConnected) return;
      rebuildLines();
      setup();
    });
    const layoutKey = () => `${getComputedStyle(textEl).fontSize}|${textEl.clientWidth}`;
    let lastLayoutKey = layoutKey();
    let observer = null;
    function rebuildIfFontChanged() {
      if (!section.isConnected) {
        observer == null ? void 0 : observer.disconnect();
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
    (_a = document.fonts) == null ? void 0 : _a.ready.then(rebuildIfFontChanged);
    return st;
  }

  // src/utils/viewport-resize.js
  var DEBOUNCE_MS = 150;
  var lastWidth = window.innerWidth;
  var debounceTimer = null;
  var listeners = /* @__PURE__ */ new Set();
  function notify() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const widthChanged = width !== lastWidth;
    listeners.forEach((entry) => {
      if (entry.owner && !entry.owner.isConnected) {
        listeners.delete(entry);
        return;
      }
      if (entry.widthOnly && !widthChanged) return;
      entry.callback({ width, height });
    });
    lastWidth = width;
  }
  window.addEventListener("resize", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(notify, DEBOUNCE_MS);
  });
  function onViewportResize(callback, { widthOnly = true, owner = null } = {}) {
    const entry = { callback, widthOnly, owner };
    listeners.add(entry);
    return () => listeners.delete(entry);
  }

  // src/sections/why-cards-converge.js
  var DESKTOP_SCALE = 1;
  var MOBILE_SCALE = 0.52;
  var FINAL_ROTATE_RANGE = 22;
  var MIN_ROTATE_ABS = 6;
  var DESKTOP_EXCLUSION_MARGIN = 32;
  var CARD_GAP = 24;
  var OFFSCREEN_ALLOWANCE = 0.33;
  var ENTRY_DURATION = 1;
  var ENTRY_STAGGER = 0.08;
  var ENTRY_EASE = "back.out(1.4)";
  var STAR_STAGGER3 = 0.06;
  var STAR_POP_DURATION = 0.4;
  var STAR_DELAY_AFTER_CARD = 0.25;
  var QUADRANTS = [
    { sx: -1, sy: -1 },
    { sx: 1, sy: -1 },
    { sx: -1, sy: 1 },
    { sx: 1, sy: 1 }
  ];
  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }
  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function pickDispersedRotations(total, range) {
    if (total <= 0) return [];
    let negCount = Math.floor(total / 2);
    let posCount = total - negCount;
    if (total % 2 === 1 && Math.random() < 0.5) {
      [negCount, posCount] = [posCount, negCount];
    }
    function bucketsFor(count, sign) {
      if (count === 0) return [];
      const lo = MIN_ROTATE_ABS;
      const hi = range;
      const step = (hi - lo) / count;
      const values = [];
      for (let i = 0; i < count; i++) {
        const bucketMin = lo + i * step;
        const bucketMax = bucketMin + step;
        values.push(sign * randomBetween(bucketMin, bucketMax));
      }
      return values;
    }
    return shuffle([...bucketsFor(negCount, -1), ...bucketsFor(posCount, 1)]);
  }
  function assignQuadrants(total) {
    const assignment = [];
    while (assignment.length < total) {
      assignment.push(...shuffle(QUADRANTS));
    }
    return shuffle(assignment.slice(0, total));
  }
  function rotatedHalfExtents(halfW, halfH, rotateDeg) {
    const rad = rotateDeg * Math.PI / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    return {
      halfW: halfW * cos + halfH * sin,
      halfH: halfW * sin + halfH * cos
    };
  }
  function rectsOverlap(ax, ay, aHalfW, aHalfH, bx, by, bHalfW, bHalfH) {
    return Math.abs(ax - bx) < aHalfW + bHalfW && Math.abs(ay - by) < aHalfH + bHalfH;
  }
  function totalOverlap(x, y, halfW, halfH, placed) {
    let sum = 0;
    for (const p of placed) {
      const overlapX = halfW + p.halfW - Math.abs(x - p.x);
      const overlapY = halfH + p.halfH - Math.abs(y - p.y);
      if (overlapX > 0 && overlapY > 0) {
        sum += overlapX * overlapY;
      }
    }
    return sum;
  }
  function trySafeAxisPosition(range0, range1, center, safeMin) {
    const lo = Math.min(range0, range1);
    const hi = Math.max(range0, range1);
    const leftHi = Math.min(hi, center - safeMin);
    const rightLo = Math.max(lo, center + safeMin);
    const candidates = [];
    if (leftHi >= lo) candidates.push([lo, leftHi]);
    if (hi >= rightLo) candidates.push([rightLo, hi]);
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  function sampleSafeInRange(xRange, yRange, exclusion, cardHalfW, cardHalfH) {
    if (!exclusion) {
      return {
        x: randomBetween(xRange[0], xRange[1]),
        y: randomBetween(yRange[0], yRange[1])
      };
    }
    const xSafeMin = exclusion.halfW + cardHalfW;
    const ySafeMin = exclusion.halfH + cardHalfH;
    const xSafe = trySafeAxisPosition(xRange[0], xRange[1], exclusion.x, xSafeMin);
    const ySafe = trySafeAxisPosition(yRange[0], yRange[1], exclusion.y, ySafeMin);
    if (!xSafe && !ySafe) return null;
    const xRoom = xSafe ? xSafe[1] - xSafe[0] : -Infinity;
    const yRoom = ySafe ? ySafe[1] - ySafe[0] : -Infinity;
    if (xSafe && (!ySafe || xRoom >= yRoom)) {
      return {
        x: randomBetween(xSafe[0], xSafe[1]),
        y: randomBetween(yRange[0], yRange[1])
      };
    }
    return {
      x: randomBetween(xRange[0], xRange[1]),
      y: randomBetween(ySafe[0], ySafe[1])
    };
  }
  function computeDesktopCardTargets(section, header, items, scale, rotations, quadrants) {
    const sectionRect = section.getBoundingClientRect();
    const centerX = sectionRect.left + sectionRect.width / 2;
    const centerY = sectionRect.top + sectionRect.height / 2;
    const halfW = sectionRect.width / 2;
    const halfH = sectionRect.height / 2;
    let exclusion = null;
    if (header) {
      const headerRect = header.getBoundingClientRect();
      exclusion = {
        x: headerRect.left + headerRect.width / 2 - centerX,
        y: headerRect.top + headerRect.height / 2 - centerY,
        halfW: headerRect.width / 2 + DESKTOP_EXCLUSION_MARGIN,
        halfH: headerRect.height / 2 + DESKTOP_EXCLUSION_MARGIN
      };
    }
    const placed = [];
    const targets = [];
    Array.from(items).forEach((item, index) => {
      const rotate = rotations[index];
      const quadrant = quadrants[index];
      const baseHalfW = item.offsetWidth * scale / 2;
      const baseHalfH = item.offsetHeight * scale / 2;
      const rotated = rotatedHalfExtents(baseHalfW, baseHalfH, rotate);
      const cardHalfW = rotated.halfW;
      const cardHalfH = rotated.halfH;
      const gapHalfW = cardHalfW + CARD_GAP / 2;
      const gapHalfH = cardHalfH + CARD_GAP / 2;
      const maxX = Math.max(0, halfW - cardHalfW * (1 - 2 * OFFSCREEN_ALLOWANCE));
      const maxY = Math.max(0, halfH - cardHalfH * (1 - 2 * OFFSCREEN_ALLOWANCE));
      const hardXRange = [-maxX, maxX];
      const hardYRange = [-maxY, maxY];
      const xRangeFull = quadrant.sx < 0 ? [-maxX, 0] : [0, maxX];
      const yRangeFull = quadrant.sy < 0 ? [-maxY, 0] : [0, maxY];
      let bestX = 0;
      let bestY = 0;
      let bestScore = Infinity;
      for (let attempt = 0; attempt < 40; attempt++) {
        const sample = sampleSafeInRange(xRangeFull, yRangeFull, exclusion, cardHalfW, cardHalfH) || sampleSafeInRange(hardXRange, hardYRange, exclusion, cardHalfW, cardHalfH) || { x: randomBetween(hardXRange[0], hardXRange[1]), y: randomBetween(hardYRange[0], hardYRange[1]) };
        const { x, y } = sample;
        const overlapsHeader = exclusion && rectsOverlap(x, y, cardHalfW, cardHalfH, exclusion.x, exclusion.y, exclusion.halfW, exclusion.halfH);
        const overlapsCard = placed.some((p) => rectsOverlap(x, y, gapHalfW, gapHalfH, p.x, p.y, p.halfW, p.halfH));
        if (!overlapsHeader && !overlapsCard) {
          bestX = x;
          bestY = y;
          break;
        }
        const score = totalOverlap(x, y, gapHalfW, gapHalfH, placed) + (overlapsHeader ? 1e9 : 0);
        if (score < bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
      placed.push({ x: bestX, y: bestY, halfW: gapHalfW, halfH: gapHalfH });
      targets.push({ x: bestX, y: bestY, rotate });
    });
    return targets;
  }
  function computeMobileCardTargets(section, header, items, scale, rotations) {
    var _a, _b;
    const sectionRect = section.getBoundingClientRect();
    const list = section.querySelector(".why-list");
    const listRect = list ? list.getBoundingClientRect() : sectionRect;
    const headerRect = header.getBoundingClientRect();
    const listCenterY = listRect.top + listRect.height / 2;
    const headerTopFromOrigin = headerRect.top - listCenterY;
    const headerBottomFromOrigin = headerRect.bottom - listCenterY;
    const sectionTopFromOrigin = sectionRect.top - listCenterY;
    const sectionBottomFromOrigin = sectionRect.bottom - listCenterY;
    const rawHalfH = (((_a = items[0]) == null ? void 0 : _a.offsetHeight) || 265) / 2;
    const rawHalfW = (((_b = items[0]) == null ? void 0 : _b.offsetWidth) || 196) / 2;
    const renderedHalfH = rawHalfH * scale;
    const renderedHalfW = rawHalfW * scale;
    const maxCutH = renderedHalfH * (2 * OFFSCREEN_ALLOWANCE);
    const minTopScreen = sectionTopFromOrigin + renderedHalfH - maxCutH;
    const maxBottomScreen = sectionBottomFromOrigin - renderedHalfH + maxCutH;
    const maxAboveHeaderScreen = headerTopFromOrigin - renderedHalfH - 16;
    const minBelowHeaderScreen = headerBottomFromOrigin + renderedHalfH + 16;
    const yUpperLimit = Math.min(maxAboveHeaderScreen, maxAboveHeaderScreen) / scale;
    const yUpperMin = minTopScreen / scale;
    const yLowerLimit = minBelowHeaderScreen / scale;
    const yLowerMax = maxBottomScreen / scale;
    const maxCutW = renderedHalfW * (2 * OFFSCREEN_ALLOWANCE);
    const maxHorizontalScreen = sectionRect.width / 2 - renderedHalfW + maxCutW;
    const xLimit = maxHorizontalScreen / scale;
    const slots = [
      // 0: Haut gauche
      {
        x: -xLimit * 0.75,
        y: clamp(yUpperLimit - 15 / scale, yUpperMin, yUpperLimit)
      },
      // 1: Haut droite
      {
        x: xLimit * 0.72,
        y: clamp(yUpperLimit, yUpperMin, yUpperLimit)
      },
      // 2: Haut fond (peut couper le bord supérieur jusqu'au tiers)
      {
        x: 0,
        y: clamp(yUpperLimit - 60 / scale, yUpperMin, yUpperLimit - 25 / scale)
      },
      // 3: Bas gauche
      {
        x: -xLimit * 0.72,
        y: clamp(yLowerLimit + 10 / scale, yLowerLimit, yLowerMax)
      },
      // 4: Bas droite (peut couper le bord inférieur jusqu'au tiers)
      {
        x: xLimit * 0.75,
        y: clamp(yLowerLimit + 55 / scale, yLowerLimit, yLowerMax)
      }
    ];
    return Array.from(items).map((_, index) => {
      const slot = slots[index % slots.length];
      return {
        x: clamp(slot.x + randomBetween(-8, 8), -xLimit, xLimit),
        y: slot.y,
        rotate: rotations[index]
      };
    });
  }
  function computeCardTargets(section, header, items, scale, rotations, quadrants) {
    const isMobile = window.innerWidth <= BREAKPOINTS.mobile;
    if (isMobile && header) {
      return computeMobileCardTargets(section, header, items, scale, rotations);
    }
    return computeDesktopCardTargets(section, header, items, scale, rotations, quadrants);
  }
  function initWhyCardsConverge(root = document) {
    if (!hasScrollTrigger()) return;
    const section = root.querySelector(".why");
    const items = root.querySelectorAll(".why-list .collection-item");
    if (!section || !items.length) return;
    if (section.dataset.convergeInit) return;
    section.dataset.convergeInit = "1";
    applyStarRatings(items);
    const header = section.querySelector(".why-header");
    const starIcons = Array.from(items).map(
      (item) => Array.from(item.querySelectorAll(".stars-list > .icon-xs"))
    );
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
    let st = null;
    let arrivalTimeline = null;
    let hasPlayed = false;
    let currentScale = DESKTOP_SCALE;
    let lastRotations = null;
    let lastQuadrants = null;
    function setStarsRevealed(index, revealed, instant = false) {
      const stars = starIcons[index];
      if (!stars.length) return;
      gsap.killTweensOf(stars);
      if (instant) {
        gsap.set(stars, { opacity: revealed ? 1 : 0, scale: revealed ? 1 : 0 });
        return;
      }
      gsap.fromTo(
        stars,
        { opacity: 0, scale: 0 },
        {
          opacity: 1,
          scale: 1,
          duration: STAR_POP_DURATION,
          ease: "back.out(1.7)",
          stagger: STAR_STAGGER3
        }
      );
    }
    function hideCardsInitial() {
      items.forEach((item, index) => {
        item.style.transform = "translate(-50%, -50%) scale(0.2) translate(0px, 0px) rotate(0deg)";
        item.style.setProperty("opacity", "0", "important");
        setStarsRevealed(index, false, true);
      });
    }
    function applyStaticState(scale) {
      currentScale = scale;
      const rotations = pickDispersedRotations(items.length, FINAL_ROTATE_RANGE);
      const quadrants = assignQuadrants(items.length);
      lastRotations = rotations;
      lastQuadrants = quadrants;
      const targets = computeCardTargets(
        section,
        header,
        items,
        scale,
        rotations,
        quadrants
      );
      items.forEach((item, index) => {
        const target = targets[index];
        item.style.transform = `translate(-50%, -50%) scale(${scale}) translate(${target.x}px, ${target.y}px) rotate(${target.rotate}deg)`;
        item.style.setProperty("opacity", "1", "important");
        setStarsRevealed(index, true, true);
      });
    }
    function playArrival(scale) {
      if (hasPlayed) return;
      hasPlayed = true;
      currentScale = scale;
      if (arrivalTimeline) arrivalTimeline.kill();
      const rotations = pickDispersedRotations(items.length, FINAL_ROTATE_RANGE);
      const quadrants = assignQuadrants(items.length);
      lastRotations = rotations;
      lastQuadrants = quadrants;
      const targets = computeCardTargets(
        section,
        header,
        items,
        scale,
        rotations,
        quadrants
      );
      const tl = gsap.timeline();
      arrivalTimeline = tl;
      items.forEach((item, index) => {
        const target = targets[index];
        const proxy = { x: 0, y: 0, scale: 0.2, rotate: 0, opacity: 0 };
        tl.to(
          proxy,
          {
            x: target.x,
            y: target.y,
            scale,
            rotate: target.rotate,
            opacity: 1,
            duration: ENTRY_DURATION,
            ease: ENTRY_EASE,
            onUpdate: () => {
              item.style.transform = `translate(-50%, -50%) scale(${proxy.scale}) translate(${proxy.x}px, ${proxy.y}px) rotate(${proxy.rotate}deg)`;
              item.style.setProperty("opacity", `${proxy.opacity}`, "important");
            }
          },
          index * ENTRY_STAGGER
        );
        tl.call(
          () => setStarsRevealed(index, true),
          [],
          index * ENTRY_STAGGER + ENTRY_DURATION * STAR_DELAY_AFTER_CARD
        );
      });
    }
    function repositionCards() {
      if (!lastRotations || !lastQuadrants) return;
      if (arrivalTimeline && arrivalTimeline.isActive()) return;
      const targets = computeCardTargets(
        section,
        header,
        items,
        currentScale,
        lastRotations,
        lastQuadrants
      );
      items.forEach((item, index) => {
        const target = targets[index];
        item.style.transform = `translate(-50%, -50%) scale(${currentScale}) translate(${target.x}px, ${target.y}px) rotate(${target.rotate}deg)`;
      });
    }
    function setup() {
      if (st) {
        st.kill();
        st = null;
      }
      if (arrivalTimeline) {
        arrivalTimeline.kill();
        arrivalTimeline = null;
      }
      hasPlayed = false;
      const scale = mobileMq2.matches ? MOBILE_SCALE : DESKTOP_SCALE;
      if (prefersReducedMotion()) {
        applyStaticState(scale);
        return;
      }
      hideCardsInitial();
      st = ScrollTrigger.create({
        id: "why-cards-converge-enter",
        trigger: section,
        start: "top 80%",
        once: true,
        onEnter: () => playArrival(scale)
      });
    }
    setup();
    onMotionPreferenceChange(setup, section);
    onMediaChange(mobileMq2, section, setup);
    onViewportResize(repositionCards, { owner: section });
    return st;
  }

  // src/sections/how-horizontal-scroll.js
  var DRAG_THRESHOLD = 5;
  var DRAG_MOMENTUM = 0.3;
  var VELOCITY_MEMORY = 100;
  var SETTLE_DURATION = 0.7;
  var ENTRANCE_THRESHOLD = 0.2;
  function initHowHorizontalScroll(root = document) {
    const section = root.querySelector(".how");
    const content = section == null ? void 0 : section.querySelector(".how--content");
    const list = section == null ? void 0 : section.querySelector(".how-list");
    if (!content || !list || !hasGsap()) return;
    if (section.dataset.horizontalInit) return;
    section.dataset.horizontalInit = "1";
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
    let scroller = null;
    let tween = null;
    let drag = null;
    const maxScroll = () => scroller.scrollWidth - scroller.clientWidth;
    function stops() {
      const max = maxScroll();
      const padding = parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
      const origin = scroller.getBoundingClientRect().left - scroller.scrollLeft + padding;
      const positions = Array.from(
        list.children,
        (item) => clamp(item.getBoundingClientRect().left - origin, 0, max)
      );
      return [0, ...positions];
    }
    function stopMotion() {
      tween == null ? void 0 : tween.kill();
      tween = null;
      section.classList.remove("is-dragging");
    }
    function settleTo(left) {
      tween == null ? void 0 : tween.kill();
      section.classList.add("is-dragging");
      tween = gsap.to(scroller, {
        scrollLeft: left,
        duration: prefersReducedMotion() ? 0 : SETTLE_DURATION,
        ease: "power3.out",
        onComplete: stopMotion
      });
    }
    function update() {
      stopMotion();
      drag = null;
      const next = mobileMq2.matches ? list : content;
      if (scroller && scroller !== next) {
        scroller.scrollLeft = 0;
        ["tabindex", "role", "aria-label"].forEach((name) => scroller.removeAttribute(name));
      }
      scroller = next;
      scroller.setAttribute("tabindex", "0");
      scroller.setAttribute("role", "region");
      scroller.setAttribute("aria-label", "How Overflo works, scrollable steps");
      section.classList.toggle("is-scrollable", maxScroll() > 1);
    }
    content.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") {
        stopMotion();
        return;
      }
      if (e.button !== 0 || maxScroll() <= 1) return;
      stopMotion();
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startLeft: scroller.scrollLeft,
        lastX: e.clientX,
        lastTime: e.timeStamp,
        velocity: 0,
        active: false
      };
    });
    onWindowEvent("pointermove", section, (e) => {
      var _a;
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.active) {
        if (Math.abs(e.clientX - drag.startX) < DRAG_THRESHOLD) return;
        drag.active = true;
        drag.startX = e.clientX;
        (_a = content.setPointerCapture) == null ? void 0 : _a.call(content, drag.id);
        section.classList.add("is-dragging");
      }
      const elapsed = e.timeStamp - drag.lastTime;
      if (elapsed > 0) {
        const speed = (drag.lastX - e.clientX) / elapsed * 1e3;
        drag.velocity = drag.velocity * 0.6 + speed * 0.4;
        drag.lastX = e.clientX;
        drag.lastTime = e.timeStamp;
      }
      scroller.scrollLeft = drag.startLeft + drag.startX - e.clientX;
    });
    function onRelease(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const { active, velocity, lastTime } = drag;
      drag = null;
      if (!active) return;
      const momentum = e.timeStamp - lastTime < VELOCITY_MEMORY ? velocity * DRAG_MOMENTUM : 0;
      const aim = scroller.scrollLeft + momentum;
      settleTo(stops().reduce((best, x) => Math.abs(x - aim) < Math.abs(best - aim) ? x : best));
    }
    onWindowEvent("pointerup", section, onRelease);
    onWindowEvent("pointercancel", section, onRelease);
    content.addEventListener("dragstart", (e) => e.preventDefault());
    content.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.stopPropagation();
        if (tween) stopMotion();
      },
      { passive: true }
    );
    content.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const left = scroller.scrollLeft;
      const target = e.key === "ArrowRight" ? stops().find((x) => x > left + 2) : stops().reverse().find((x) => x < left - 2);
      e.preventDefault();
      if (target !== void 0) settleTo(target);
    });
    if (!mobileMq2.matches && !prefersReducedMotion()) {
      list.classList.add("is-waiting");
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          list.classList.remove("is-waiting");
          observer.disconnect();
        },
        { threshold: ENTRANCE_THRESHOLD }
      );
      observer.observe(content);
    }
    update();
    onMediaChange(mobileMq2, section, update);
    onWidthResize(section, update);
  }

  // src/sections/what-steps-crossfade.js
  var FADE_DURATION = 0.4;
  function initWhatStepsCrossfade(root = document) {
    if (!hasScrollTrigger()) return;
    const section = root.querySelector(".what");
    if (!section) return;
    if (section.dataset.crossfadeInit) return;
    section.dataset.crossfadeInit = "1";
    const banners = Array.from(
      root.querySelectorAll(".what-step-banner[data-what-step]")
    );
    const textGroups = Array.from(
      root.querySelectorAll(".what-step-text-group[data-what-step]")
    );
    const progressBars = Array.from(
      root.querySelectorAll(".what-step-progress-bar--during")
    );
    const total = banners.length;
    if (!total) return;
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.mobile);
    let st = null;
    let currentActiveIndex = -1;
    let queueTarget = 0;
    let activeTimeline = null;
    let reduced = prefersReducedMotion();
    function setBarHeight(bar, percent, instant = false) {
      if (instant) {
        bar.style.transition = "none";
        bar.style.height = `${percent * 100}%`;
        bar.offsetHeight;
        bar.style.transition = "";
      } else {
        bar.style.height = `${percent * 100}%`;
      }
    }
    function applyStaticState() {
      if (activeTimeline) {
        activeTimeline.kill();
        activeTimeline = null;
      }
      banners.forEach((banner, index) => {
        gsap.killTweensOf(banner);
        banner.style.display = index === total - 1 ? "block" : "none";
        gsap.set(banner, { opacity: 1 });
      });
      textGroups.forEach((group, index) => {
        group.style.display = index === total - 1 ? "block" : "none";
      });
      progressBars.forEach((bar) => {
        setBarHeight(bar, 1, true);
      });
      currentActiveIndex = total - 1;
      queueTarget = total - 1;
    }
    function setTextInstant(activeIndex) {
      textGroups.forEach((group, index) => {
        group.style.display = index === activeIndex ? "block" : "none";
      });
    }
    function setBannersInstant(activeIndex) {
      banners.forEach((banner, index) => {
        gsap.killTweensOf(banner);
        banner.style.display = index === activeIndex ? "block" : "none";
        gsap.set(banner, { opacity: 1 });
      });
    }
    function buildCrossfadeTimeline(activeIndex) {
      const tl = gsap.timeline({
        onComplete: () => {
          activeTimeline = null;
          if (queueTarget !== currentActiveIndex) {
            const dir = queueTarget > currentActiveIndex ? 1 : -1;
            stepToward(currentActiveIndex + dir);
          }
        }
      });
      banners.forEach((banner, index) => {
        const isActive = index === activeIndex;
        if (isActive) {
          tl.set(banner, { display: "block" }, 0);
          tl.fromTo(
            banner,
            { opacity: 0 },
            { opacity: 1, duration: FADE_DURATION, ease: "power1.out" },
            0
          );
        } else if (banner.style.display !== "none" || gsap.getProperty(banner, "opacity") > 0) {
          tl.to(banner, { opacity: 0, duration: FADE_DURATION, ease: "power1.out" }, 0);
          tl.set(banner, { display: "none" }, FADE_DURATION);
        }
      });
      return tl;
    }
    function stepToward(nextIndex) {
      if (activeTimeline) {
        activeTimeline.kill();
        activeTimeline = null;
      }
      currentActiveIndex = nextIndex;
      setTextInstant(nextIndex);
      activeTimeline = buildCrossfadeTimeline(nextIndex);
    }
    function updateStep(progress, immediate = false) {
      const rawStep = progress * total;
      const targetIndex = Math.min(total - 1, Math.floor(rawStep));
      const localProgress = rawStep - targetIndex;
      queueTarget = targetIndex;
      if (immediate) {
        currentActiveIndex = targetIndex;
        setTextInstant(targetIndex);
        setBannersInstant(targetIndex);
      } else if (!activeTimeline && targetIndex !== currentActiveIndex) {
        const dir = targetIndex > currentActiveIndex ? 1 : -1;
        stepToward(currentActiveIndex + dir);
      }
      progressBars.forEach((bar, index) => {
        let barProgress = 0;
        if (index < targetIndex) {
          barProgress = 1;
        } else if (index === targetIndex) {
          barProgress = localProgress;
        }
        setBarHeight(bar, barProgress, immediate);
      });
    }
    function createScrollAnimation() {
      currentActiveIndex = -1;
      queueTarget = 0;
      activeTimeline = null;
      const trigger = ScrollTrigger.create({
        id: "what-steps-crossfade",
        trigger: section,
        start: "top top+=1",
        end: () => "+=" + total * window.innerHeight * 0.8,
        pin: true,
        pinType: mobileMq2.matches ? "fixed" : "transform",
        pinSpacing: true,
        scrub: 0.5,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => updateStep(self.progress)
      });
      updateStep(trigger.progress, true);
      return trigger;
    }
    function setup(value) {
      reduced = value;
      if (st) {
        st.kill();
        st = null;
      }
      if (reduced) {
        applyStaticState();
      } else {
        st = createScrollAnimation();
      }
    }
    setup(prefersReducedMotion());
    onMotionPreferenceChange(setup, section);
    onMediaChange(mobileMq2, section, () => setup(reduced));
    return st;
  }

  // src/sections/zoom-reveal.js
  var PARALLAX_STRENGTH4 = 3;
  var TILT_STRENGTH2 = 0.6;
  var MOUSE_EASE2 = 0.08;
  var TOOL_SPAN = 0.42;
  var TOOL_VIDEO_AT = 0.98;
  var DESKTOP_START = "top 60%";
  var DESKTOP_END = "top -15%";
  var MOBILE_ENTER_START = "top 65%";
  var MOBILE_ENTER_DURATION = 1.8;
  var MOBILE_ENTER_FROM = 0.8;
  var MOBILE_ENTER_SCALE = 0.85;
  var TABLET_STAGE_SCALE = 1.35;
  var MOBILE_STAGE_SCALE = 1.46;
  var MOBILE_SPREAD_X = 0.85;
  var MOBILE_EDGE_MARGIN = 16;
  var PHONE_VISIBLE = 0.9;
  var STAGE_REF_WIDTH = 1440;
  var STAGE_REF_HEIGHT = 900;
  var STAGE_MAX_SCALE = 1.8;
  function readTranslate(el) {
    const transform = getComputedStyle(el).transform;
    if (!transform || transform === "none") return { x: 0, y: 0 };
    const matrix = new DOMMatrixReadOnly(transform);
    return { x: matrix.m41, y: matrix.m42 };
  }
  function getRevealVideoControllers(section) {
    return Array.from(section.querySelectorAll('[data-video-trigger="manual"]')).map((el) => getControllerForElement(el)).filter(Boolean);
  }
  function getMainVideoController(main) {
    return getControllerForElement(main);
  }
  function getToolsVideoControllers(section) {
    return Array.from(section.querySelectorAll('.zoom-content--tools[data-video-trigger="manual"]')).map((el) => getControllerForElement(el)).filter(Boolean);
  }
  function initZoomReveal(root = document) {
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
    const stageWidth = content.offsetWidth || 1;
    const toolData = tools.map((tool) => {
      const translate = readTranslate(tool);
      const w = tool.offsetWidth;
      const h = tool.offsetHeight;
      const offset = {
        x: (translate.x + w / 2) / stageWidth,
        y: (translate.y + h / 2) / stageWidth
      };
      return {
        offset,
        depth: parseFloat(tool.dataset.zoomOffset) || 1,
        angle: Math.atan2(offset.y, offset.x),
        // Ordre choisi dans Webflow : data-zoom-order="1", "2"… sur la carte.
        order: parseFloat(tool.dataset.zoomOrder),
        rank: 0
      };
    });
    const clockwise = (data) => (data.angle + Math.PI * 2.5) % (Math.PI * 2);
    toolData.map((data, index) => ({ index, data })).sort((p, q) => {
      const po = Number.isFinite(p.data.order) ? p.data.order : Infinity;
      const qo = Number.isFinite(q.data.order) ? q.data.order : Infinity;
      if (po !== qo) return po - qo;
      return clockwise(p.data) - clockwise(q.data);
    }).forEach(({ index }, rank) => {
      toolData[index].rank = rank;
    });
    function getToolOffset(index) {
      const { offset } = toolData[index];
      const width = content.offsetWidth;
      return { x: offset.x * width, y: offset.y * width };
    }
    function toolLocalProgress(index, progress) {
      const count = tools.length;
      const start = count > 1 ? toolData[index].rank * (1 - TOOL_SPAN) / (count - 1) : 0;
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
      transformPerspective: 1e3
    });
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.tablet);
    const phoneMq = maxWidthQuery(BREAKPOINTS.mobile);
    let st = null;
    let mainVideoTrigger = null;
    let toolsResetTrigger = null;
    let rafId = null;
    let mouseController = null;
    let mobileProgress = 0;
    let mobileHalfWidth = Infinity;
    let toolsTriggerTimeouts = [];
    const toolsVideoState = {
      revealed: false,
      controllers: []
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
        rotateY: mouseX * TILT_STRENGTH2 * mainDepth * progress,
        rotateX: -mouseY * TILT_STRENGTH2 * mainDepth * progress
      });
      const isMobile = mobileMq2.matches;
      tools.forEach((tool, index) => {
        const { depth } = toolData[index];
        const offset = getToolOffset(index);
        let targetX = offset.x;
        let targetY = offset.y;
        if (isMobile) {
          const maxX = Math.max(0, mobileHalfWidth - tool.offsetWidth / 2);
          const isPhone = phoneMq.matches;
          targetX = Math.max(-maxX, Math.min(maxX, offset.x * (isPhone ? MOBILE_SPREAD_X : 1)));
        }
        const linear = toolLocalProgress(index, progress);
        const local = isMobile ? mobileEase(linear) : linear;
        const travel = isMobile ? MOBILE_ENTER_FROM + (1 - MOBILE_ENTER_FROM) * local : local;
        const scaleFrom = isMobile ? MOBILE_ENTER_SCALE : 0.4;
        const x = targetX * travel + mouseX * PARALLAX_STRENGTH4 * depth;
        const y = targetY * travel + mouseY * PARALLAX_STRENGTH4 * depth;
        const mouseRotateY = mouseX * TILT_STRENGTH2 * depth * local;
        const mouseRotateX = -mouseY * TILT_STRENGTH2 * depth * local;
        gsap.set(tool, {
          x,
          y,
          rotateX: mouseRotateX,
          rotateY: mouseRotateY,
          scale: scaleFrom + (1 - scaleFrom) * local,
          opacity: local,
          zIndex: isMobile ? 6 : 1
          // le téléphone est à 5
        });
      });
    }
    const triggeredTools = /* @__PURE__ */ new Set();
    function syncToolVideos(progress) {
      tools.forEach((tool, index) => {
        if (triggeredTools.has(tool) || toolLocalProgress(index, progress) < TOOL_VIDEO_AT) return;
        const controller = getControllerForElement(tool) || getControllerForElement(tool.querySelector("video[data-controller-id]"));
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
          opacity: 1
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
        }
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
        if (Math.abs(mouseX - curMouseX) > 5e-4 || Math.abs(mouseY - curMouseY) > 5e-4) {
          curMouseX += (mouseX - curMouseX) * MOUSE_EASE2;
          curMouseY += (mouseY - curMouseY) * MOUSE_EASE2;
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
        }
      });
    }
    function setupToolsVideoResetTrigger() {
      return ScrollTrigger.create({
        id: "zoom-reveal-tools-video-reset",
        trigger: section,
        start: "top bottom",
        onLeaveBack: () => resetToolsVideos()
      });
    }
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
        tween == null ? void 0 : tween.kill();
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
        }
      });
      return ScrollTrigger.create({
        id: "zoom-reveal-mobile-enter",
        trigger: content,
        start: MOBILE_ENTER_START,
        onEnter: () => {
          var _a;
          (_a = getMainVideoController(main)) == null ? void 0 : _a.trigger();
          if (state.progress > 0) return;
          tween = gsap.to(state, {
            progress: 1,
            duration: MOBILE_ENTER_DURATION,
            ease: "none",
            onUpdate: draw
          });
        },
        onKill: () => tween == null ? void 0 : tween.kill()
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
      } else if (mobileMq2.matches) {
        st = createMobileEnterAnimation();
      } else {
        st = createScrollAndMouseAnimation();
        mainVideoTrigger = setupMainVideoTrigger();
        toolsResetTrigger = setupToolsVideoResetTrigger();
      }
    }
    function applyStageScale() {
      content.style.scale = "";
      content.style.translate = "";
      content.style.marginBottom = "";
      content.style.transformOrigin = "";
      if (mobileMq2.matches) {
        content.style.transformOrigin = "50% 0%";
        const isPhone = phoneMq.matches;
        content.style.scale = String(isPhone ? MOBILE_STAGE_SCALE : TABLET_STAGE_SCALE);
        const rect = content.getBoundingClientRect();
        const layoutWidth = content.offsetWidth || 1;
        const visualScale = rect.width / layoutWidth;
        mobileHalfWidth = (window.innerWidth / 2 - MOBILE_EDGE_MARGIN) / (visualScale || 1);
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
        window.innerHeight / STAGE_REF_HEIGHT
      );
      const scale = Math.min(STAGE_MAX_SCALE, Math.max(1, ratio));
      if (scale <= 1) return;
      content.style.transformOrigin = "50% 100%";
      content.style.scale = String(Math.round(scale * 1e3) / 1e3);
    }
    function updateStage() {
      applyStageScale();
      if (prefersReducedMotion()) applyStaticState();
      else if (st) updateToolsProgress(mobileMq2.matches ? mobileProgress : st.progress);
    }
    applyStageScale();
    setup();
    onMotionPreferenceChange(setup, section);
    onMediaChange(mobileMq2, section, () => {
      applyStageScale();
      setup();
    });
    let stageResizeTimer;
    onWindowEvent("resize", section, () => {
      clearTimeout(stageResizeTimer);
      stageResizeTimer = setTimeout(updateStage, 150);
    });
    onWindowEvent("load", section, updateStage);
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

  // src/sections/explain-step-icon.js
  var WIDTH = 32;
  var HEIGHT = 35;
  var LEVELS = [0, 7.27, 16, 23.27, WIDTH];
  var SHAPES = `
  <path d="M32 0A17.454 17.454 0 0 0 32 34.909Z"/>
  <path d="M16 2.551A16 16 0 0 0 16 32.36Z"/>
  <path d="M7.273 4.858A14.545 14.545 0 0 0 7.273 30.052Z"/>`;
  function createLayer(className) {
    return `<svg class="${className}" viewBox="0 0 ${WIDTH} ${HEIGHT}" fill="currentColor" aria-hidden="true">${SHAPES}</svg>`;
  }
  function createStepIcon(step, index) {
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
        const hidden = 100 - (from + (to - from) * progress) / WIDTH * 100;
        fill.style.clipPath = `inset(0 ${hidden.toFixed(2)}% 0 0)`;
      }
    };
  }

  // src/sections/explain-steps.js
  var WIPE_RADIUS = 24;
  var WIPE_START = 0.15;
  var WIPE_MAX_END = 0.97;
  var FLOW_BACKGROUND_START = "top 65%";
  var FLOW_VIDEO_VISIBLE = 0.4;
  var ICON_FILL_START = 0.55;
  var ICON_FILL_END = 0.98;
  var FLOW_ICON_START = "top 88%";
  var FLOW_ICON_END = "top 52%";
  var clamp01 = (value) => Math.max(0, Math.min(1, value));
  function createScene(section, header, stepCount) {
    const scene = document.createElement("div");
    scene.className = "home-scene";
    scene.style.setProperty("--home-scene-screens", header ? stepCount + 1 : stepCount);
    section.before(scene);
    const background = document.createElement("div");
    background.className = "home-scene-bg";
    background.setAttribute("aria-hidden", "true");
    scene.append(background);
    if (header) scene.append(header);
    scene.append(section);
    return scene;
  }
  function getVideoController(banner) {
    const video = banner == null ? void 0 : banner.querySelector("video[data-controller-id]");
    return video ? getControllerForElement(video) : null;
  }
  function initExplainSteps(root = document) {
    var _a;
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
        isPlaying: false
      })
    );
    if (!steps.length) return;
    section.dataset.explainInit = "1";
    const headerSection = ((_a = section.previousElementSibling) == null ? void 0 : _a.matches(".home-header")) ? section.previousElementSibling : null;
    const header = getHomeHeader(headerSection);
    const firstPosition = headerSection ? 0 : 1;
    const scene = createScene(section, headerSection, steps.length);
    const mobileMq2 = maxWidthQuery(BREAKPOINTS.tablet);
    let isMobile = mobileMq2.matches;
    let stepDistance = window.innerHeight;
    let isInView = true;
    function applyLayout() {
      isMobile = mobileMq2.matches;
      scene.classList.toggle("is-flow", isMobile);
      steps.forEach(({ step, text, banner }, index) => {
        if (isMobile) {
          gsap.set([step, text, banner].filter(Boolean), { clearProps: "all" });
          banner == null ? void 0 : banner.classList.remove("is-wiping");
        } else {
          gsap.set(step, { position: "absolute", inset: 0, zIndex: index + 1 });
        }
      });
      if (isMobile) header == null ? void 0 : header.render(0, 0);
    }
    function measure() {
      if (isMobile !== mobileMq2.matches) applyLayout();
      if (isMobile) return;
      const transitions = steps.length - firstPosition;
      const distance = scene.offsetHeight - section.offsetHeight;
      stepDistance = transitions > 0 ? distance / transitions : distance;
      steps.forEach((entry) => {
        var _a2, _b;
        entry.bannerHeight = (_b = (_a2 = entry.banner) == null ? void 0 : _a2.offsetHeight) != null ? _b : 0;
      });
      header == null ? void 0 : header.measure(steps[0].banner, section);
    }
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
      icon == null ? void 0 : icon.render(prefersReducedMotion() ? 1 : clamp01(progress));
    }
    function renderBanner({ banner, bannerHeight }, revealed, covered) {
      if (!banner) return;
      const radius = Math.min(WIPE_RADIUS, bannerHeight * revealed / 2);
      gsap.set(banner, {
        opacity: revealed > 0 ? 1 - covered : 0,
        clipPath: `inset(${(1 - revealed) * 100}% 0% 0% 0% round ${radius}px)`
      });
    }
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
      const activeIndex = revealed.filter((value) => value >= 0.5).length - 1;
      steps.forEach((entry, index) => {
        var _a2, _b;
        const covered = (_a2 = revealed[index + 1]) != null ? _a2 : 0;
        renderText(entry.text, position - (index + 1));
        renderIcon(entry, (position - index - ICON_FILL_START) / (ICON_FILL_END - ICON_FILL_START));
        renderBanner(entry, revealed[index], covered);
        syncVideo(entry, isInView && revealed[index] > 0 && covered < 1);
        entry.step.style.pointerEvents = index === activeIndex ? "auto" : "none";
        (_b = entry.banner) == null ? void 0 : _b.classList.toggle("is-wiping", index !== activeIndex);
      });
      header == null ? void 0 : header.render(clamp01(position), revealed[0]);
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
      onRefresh: update
    });
    render();
    ScrollTrigger.create({
      trigger: scene,
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        isInView = self.isActive;
        render();
      }
    });
    ScrollTrigger.create({
      trigger: section,
      start: FLOW_BACKGROUND_START,
      onEnter: () => scene.classList.add("is-on-steps"),
      onLeaveBack: () => scene.classList.remove("is-on-steps")
    });
    steps.forEach((entry) => {
      if (!entry.icon) return;
      const renderFlow = ({ progress }) => isMobile && renderIcon(entry, progress);
      ScrollTrigger.create({
        trigger: entry.icon.el,
        start: FLOW_ICON_START,
        end: FLOW_ICON_END,
        onUpdate: renderFlow,
        onRefresh: renderFlow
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
    const resizeObserver = new ResizeObserver(() => {
      if (!section.isConnected) resizeObserver.disconnect();
      else update();
    });
    [section, headerSection, ...steps.map(({ banner }) => banner)].filter(Boolean).forEach((el) => resizeObserver.observe(el));
    return trigger;
  }

  // src/core/modules.js
  var PAGE_MODULES = [
    // Vidéos + transformations du contenu CMS
    initDecorativeVideos,
    initVideoControls,
    initRichTextCollapse,
    initRichTextTable,
    initRichTextSteps,
    normalizeHeadings,
    formatDates,
    // Composants et animations
    initNav,
    initNavTheme,
    initCtaParallax,
    initHeroParallax,
    initFocusParallax,
    initButtonHover,
    initBlogFilter,
    initLegalToc,
    // avant initCustomSelects, qui habille son <select>
    initCustomSelects,
    initSocialShare,
    initLabelLinks,
    initArticleToc,
    initLogoMarquee,
    initTestimonialsTabs,
    initSliderTestimonials,
    initDuoSlider,
    initHowHorizontalScroll,
    initProductHeaderReveal,
    initFadeReveals,
    initPricingStars,
    initPricingLogo,
    initHelpQuickAnswer,
    initStoryReveal,
    initEmbeds,
    initFooterBounce,
    runSchema
  ];
  var PINNED_SECTIONS = [
    initHomeHeader,
    // avant initExplainSteps, qui l'anime au scroll
    initLargeQuoteReveal,
    initWhyCardsConverge,
    initWhatStepsCrossfade,
    initZoomReveal,
    initExplainSteps
  ];

  // src/core/page-transitions.js
  function assignPinPriorities(triggers) {
    const valid = triggers.filter((st) => st && st.trigger);
    if (!valid.length) return;
    valid.sort((a, b) => {
      const position = a.trigger.compareDocumentPosition(b.trigger);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });
    valid.forEach((st, index) => {
      st.vars.refreshPriority = valid.length - index;
    });
  }
  function syncScrollbarVisibility(root) {
    var _a, _b;
    const container = ((_a = root.matches) == null ? void 0 : _a.call(root, '[data-barba="container"]')) ? root : (_b = root.querySelector) == null ? void 0 : _b.call(root, '[data-barba="container"]');
    const shouldHide = (container == null ? void 0 : container.dataset.scrollbar) === "false";
    document.documentElement.toggleAttribute("data-scrollbar-false", shouldHide);
  }
  function initPage(root) {
    var _a;
    (_a = window.lenis) == null ? void 0 : _a.start();
    syncScrollbarVisibility(root);
    if (hasScrollTrigger()) {
      ScrollTrigger.getAll().forEach((st) => st.kill());
    }
    PAGE_MODULES.forEach((init) => init(root));
    assignPinPriorities(PINNED_SECTIONS.map((init) => init(root)));
    if (hasScrollTrigger()) {
      ScrollTrigger.sort();
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
  }
  function scrollToTopForNewPage() {
    var _a, _b;
    (_a = window.lenis) == null ? void 0 : _a.start();
    (_b = window.lenis) == null ? void 0 : _b.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  }
  function scrollToFilteredSectionIfNeeded(root) {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("category") && !params.has("search")) return;
    const section = root.querySelector(".blog-list");
    if (!section) return;
    if (window.lenis) {
      window.lenis.scrollTo(section, { offset: -HEADER_SCROLL_OFFSET });
    } else {
      const y = section.getBoundingClientRect().top + window.scrollY - HEADER_SCROLL_OFFSET;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }
  function initBarba() {
    if (typeof barba === "undefined") return;
    barba.init({
      transitions: [
        {
          name: "default-transition",
          leave() {
          },
          enter() {
          }
        }
      ]
    });
    barba.hooks.beforeEnter((data) => {
      scrollToTopForNewPage();
      restartWebflowInteractions();
      const productHeader = data.next.container.querySelector(".product-header");
      if (productHeader) delete productHeader.dataset.headerRevealInit;
      initPage(data.next.container);
    });
    barba.hooks.after((data) => {
      refreshScroll();
      scrollToFilteredSectionIfNeeded(data.next.container);
    });
  }
  function initPageTransitions() {
    initBarba();
    initPage(document);
    refreshScroll();
    scrollToFilteredSectionIfNeeded(document);
  }

  // src/components/app-modal.js
  var QR_LIB_URL = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
  var QUERY_PARAM = "get-app";
  var STORE_FALLBACK = {
    ios: "https://apps.apple.com/",
    android: "https://play.google.com/"
  };
  var CONTENT = {
    title: "Overflo lives on your phone.",
    text: "Scan the code with your phone to download the app.",
    textMobile: "Download the app to get started.",
    reasons: [
      "Start with a few questions",
      "Get a personalised plan",
      "Track your progress at any time"
    ],
    close: "Close"
  };
  var modal = null;
  var lastFocus = null;
  var qrLibPromise = null;
  function getPlatform() {
    const ua = navigator.userAgent || "";
    if (/android/i.test(ua)) return "android";
    const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/.test(ua) || iPadOS) return "ios";
    return "desktop";
  }
  function findStoreLinks() {
    const links = Array.from(document.querySelectorAll("a.store-link[href]"));
    const ios = links.find((a) => /apple\.com/i.test(a.href));
    const android = links.find((a) => /play\.google\.com/i.test(a.href));
    return { ios, android };
  }
  function getStoreUrl(platform) {
    const link = findStoreLinks()[platform];
    return link ? link.href : STORE_FALLBACK[platform];
  }
  function isRealStoreUrl(url) {
    try {
      return new URL(url).pathname.replace(/\/+$/, "").length > 0;
    } catch (e) {
      return false;
    }
  }
  function getQrTarget() {
    const url = new URL("/", window.location.origin);
    url.searchParams.set(QUERY_PARAM, "");
    return url.toString().replace(/=$/, "");
  }
  function loadQrLib() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (!qrLibPromise) {
      qrLibPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = QR_LIB_URL;
        script.async = true;
        script.onload = () => resolve(window.qrcode);
        script.onerror = () => {
          qrLibPromise = null;
          reject(new Error("QR library failed to load"));
        };
        document.head.appendChild(script);
      });
    }
    return qrLibPromise;
  }
  async function renderQr(container) {
    if (container.dataset.rendered === "1") return;
    try {
      const qrcode = await loadQrLib();
      const qr = qrcode(0, "M");
      qr.addData(getQrTarget());
      qr.make();
      container.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      container.dataset.rendered = "1";
    } catch (e) {
      container.hidden = true;
    }
  }
  function buildStoreBadges() {
    const wrap = document.createElement("div");
    wrap.className = "app-modal-stores";
    const { ios, android } = findStoreLinks();
    [ios, android].forEach((link, index) => {
      const platform = index === 0 ? "ios" : "android";
      let badge;
      if (link) {
        badge = link.cloneNode(true);
        badge.removeAttribute("id");
      } else {
        badge = document.createElement("a");
        badge.className = "store-link app-modal-store-fallback";
        badge.href = STORE_FALLBACK[platform];
        badge.textContent = platform === "ios" ? "App Store" : "Google Play";
      }
      badge.target = "_blank";
      badge.rel = "noopener";
      wrap.appendChild(badge);
    });
    return wrap;
  }
  function buildModal() {
    const root = document.createElement("div");
    root.className = "app-modal";
    root.hidden = true;
    root.innerHTML = `
    <div class="app-modal-overlay" data-app-modal-close></div>
    <div class="app-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="app-modal-title">
      <button type="button" class="app-modal-close" data-app-modal-close aria-label="${CONTENT.close}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div class="app-modal-body">
        <div class="app-modal-text">
          <h2 id="app-modal-title" class="heading-5">${CONTENT.title}</h2>
          <p class="text-md app-modal-lead"></p>
          <ul class="app-modal-reasons">
            ${CONTENT.reasons.map((r) => `<li class="text-md">${r}</li>`).join("")}
          </ul>
        </div>
        <div class="app-modal-get">
          <div class="app-modal-qr" aria-label="QR code to download the app" role="img"></div>
        </div>
      </div>
    </div>
  `;
    root.querySelector(".app-modal-get").appendChild(buildStoreBadges());
    document.body.appendChild(root);
    return root;
  }
  function getFocusable(root) {
    return Array.from(
      root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => el.offsetParent !== null);
  }
  var SCROLL_KEYS = /* @__PURE__ */ new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
  function isOpen() {
    return Boolean(modal && !modal.hidden);
  }
  function canScrollInside(target, deltaY) {
    const dialog = modal.querySelector(".app-modal-dialog");
    if (!dialog || !dialog.contains(target)) return false;
    if (dialog.scrollHeight <= dialog.clientHeight) return false;
    if (deltaY < 0) return dialog.scrollTop > 0;
    if (deltaY > 0) return dialog.scrollTop + dialog.clientHeight < dialog.scrollHeight - 1;
    return true;
  }
  function onWheelWhileOpen(e) {
    if (!isOpen()) return;
    e.stopImmediatePropagation();
    if (!canScrollInside(e.target, e.deltaY)) e.preventDefault();
  }
  var touchY = 0;
  function onTouchStartWhileOpen(e) {
    var _a, _b;
    if (!isOpen()) return;
    touchY = (_b = (_a = e.touches[0]) == null ? void 0 : _a.clientY) != null ? _b : 0;
  }
  function onTouchMoveWhileOpen(e) {
    var _a, _b;
    if (!isOpen()) return;
    e.stopImmediatePropagation();
    const y = (_b = (_a = e.touches[0]) == null ? void 0 : _a.clientY) != null ? _b : touchY;
    const deltaY = touchY - y;
    touchY = y;
    if (!canScrollInside(e.target, deltaY)) e.preventDefault();
  }
  function onKeyDown(e) {
    if (!isOpen()) return;
    if (SCROLL_KEYS.has(e.key) && !e.target.closest("input, textarea, select")) {
      e.stopImmediatePropagation();
      if (!(e.key === " " && e.target.closest(".app-modal button, .app-modal a"))) {
        e.preventDefault();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      closeAppModal();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = getFocusable(modal);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  function openAppModal() {
    var _a;
    if (!modal) modal = buildModal();
    const oldStores = modal.querySelector(".app-modal-stores");
    oldStores.replaceWith(buildStoreBadges());
    const isDesktop = getPlatform() === "desktop";
    modal.classList.toggle("is-mobile", !isDesktop);
    const showQr = isDesktop && !maxWidthQuery(BREAKPOINTS.mobile).matches;
    modal.querySelector(".app-modal-lead").textContent = showQr ? CONTENT.text : CONTENT.textMobile;
    const qr = modal.querySelector(".app-modal-qr");
    qr.hidden = !showQr;
    if (showQr) renderQr(qr);
    lastFocus = document.activeElement;
    modal.hidden = false;
    (_a = window.lenis) == null ? void 0 : _a.stop();
    document.documentElement.classList.add("app-modal-open");
    requestAnimationFrame(() => {
      var _a2;
      modal.classList.add("is-open");
      (_a2 = modal.querySelector(".app-modal-close")) == null ? void 0 : _a2.focus();
    });
  }
  function closeAppModal() {
    var _a;
    if (!modal || modal.hidden) return;
    modal.classList.remove("is-open");
    document.documentElement.classList.remove("app-modal-open");
    (_a = window.lenis) == null ? void 0 : _a.start();
    const hide = () => {
      modal.hidden = true;
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) hide();
    else setTimeout(hide, 250);
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }
  function handleGetApp() {
    const platform = getPlatform();
    if (platform !== "desktop") {
      const url = getStoreUrl(platform);
      if (isRealStoreUrl(url)) {
        window.location.href = url;
        return;
      }
    }
    openAppModal();
  }
  function isTrigger(el) {
    if (el.matches("[data-app-modal]")) return true;
    if (el.tagName !== "A") return false;
    const href = el.getAttribute("href");
    if (href === "#get-app") return true;
    return href === "#" && /try overflo/i.test(el.textContent || "");
  }
  function onDocumentClick(e) {
    if (e.button !== 0) return;
    const target = e.target.closest("a, button, [data-app-modal]");
    if (!target) return;
    if (modal && target.closest("[data-app-modal-close]")) {
      e.preventDefault();
      closeAppModal();
      return;
    }
    if (modal && modal.contains(target) && target.matches("a.store-link")) {
      closeAppModal();
      return;
    }
    if (!isTrigger(target)) return;
    e.preventDefault();
    e.stopPropagation();
    handleGetApp();
  }
  function handleQueryParam() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(QUERY_PARAM)) return;
    url.searchParams.delete(QUERY_PARAM);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    handleGetApp();
  }
  function initAppModal() {
    document.addEventListener("click", onDocumentClick, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("wheel", onWheelWhileOpen, { capture: true, passive: false });
    window.addEventListener("touchstart", onTouchStartWhileOpen, { capture: true, passive: true });
    window.addEventListener("touchmove", onTouchMoveWhileOpen, { capture: true, passive: false });
    window.addEventListener("popstate", closeAppModal);
    setTimeout(handleQueryParam, 0);
  }

  // src/index.js
  onWebflowReady(initLenis);
  onWebflowReady(initCollapse);
  onWebflowReady(initAppModal);
  onWebflowReady(initPageTransitions);
  console.log(`%c[Overflo] main.js \u2014 build ${"2026-12-21 05:14"}`, "color:#7dd3fc");
})();
//# sourceMappingURL=main.js.map
