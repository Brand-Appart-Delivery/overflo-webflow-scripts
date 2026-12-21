// src/sections/what-steps-crossfade.js
// Section ".what", avec une barre de progression par étape.
// - Ordinateur : épinglée pendant que ses étapes se succèdent en fondu.
// - Mobile, tablette et écrans tactiles : jamais épinglée, la page défile
//   normalement. Les étapes sont toutes affichées (mise en page dans Webflow)
//   et les barres se remplissent au passage.

import { prefersReducedMotion, onMotionPreferenceChange } from "../utils/motion.js";
import { hasScrollTrigger } from "../utils/env.js";
import { onMediaChange } from "../utils/listeners.js";

const FADE_DURATION = 0.4;
// Jusqu'au breakpoint tablette de Webflow, plus les tablettes en paysage.
const UNPINNED_QUERY = "(max-width: 991px), (hover: none) and (pointer: coarse)";

export function initWhatStepsCrossfade(root = document) {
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

  const unpinnedMq = window.matchMedia(UNPINNED_QUERY);

  let st = null;
  let currentActiveIndex = -1;
  let queueTarget = 0;
  let activeTimeline = null;
  let reduced = prefersReducedMotion();

  function setBarHeight(bar, percent, instant = false) {
    if (instant) {
      bar.style.transition = "none";
      bar.style.height = `${percent * 100}%`;
      bar.offsetHeight; // force un reflow : la hauteur change sans transition
      bar.style.transition = "";
    } else {
      bar.style.height = `${percent * 100}%`;
    }
  }

  // Toutes les étapes lisibles d'un coup, sur la dernière image (celle que
  // montre aussi le Designer).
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
    textGroups.forEach((group) => {
      group.style.display = "block";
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
      },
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

  function updateBars(progress, immediate = false) {
    progressBars.forEach((bar, index) => {
      const barProgress = Math.min(1, Math.max(0, progress * total - index));
      setBarHeight(bar, barProgress, immediate);
    });
  }

  function updateStep(progress, immediate = false) {
    const rawStep = progress * total;
    const targetIndex = Math.min(total - 1, Math.floor(rawStep));

    queueTarget = targetIndex;

    if (immediate) {
      currentActiveIndex = targetIndex;
      setTextInstant(targetIndex);
      setBannersInstant(targetIndex);
    } else if (!activeTimeline && targetIndex !== currentActiveIndex) {
      const dir = targetIndex > currentActiveIndex ? 1 : -1;
      stepToward(currentActiveIndex + dir);
    }

    updateBars(progress, immediate);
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
      pinType: "transform",
      pinSpacing: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => updateStep(self.progress),
    });

    updateStep(trigger.progress, true);

    return trigger;
  }

  function createUnpinnedAnimation() {
    applyStaticState();

    const trigger = ScrollTrigger.create({
      id: "what-steps-unpinned",
      trigger: section.querySelector(".what-step-progress") || section,
      start: "top 80%",
      end: "bottom 45%",
      onUpdate: (self) => updateBars(self.progress),
      onRefresh: (self) => updateBars(self.progress, true),
    });

    updateBars(trigger.progress, true);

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
    } else if (unpinnedMq.matches) {
      st = createUnpinnedAnimation();
    } else {
      st = createScrollAnimation();
    }
  }

  setup(prefersReducedMotion());
  onMotionPreferenceChange(setup, section);
  onMediaChange(unpinnedMq, section, () => setup(reduced));

  return st;
}