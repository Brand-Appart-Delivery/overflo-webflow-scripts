// src/components/nav.js
// Menu mobile : animation d'ouverture/fermeture, focus piégé, Échap pour fermer.

import { prefersReducedMotion } from "../utils/motion.js";
import { BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { onMediaChange } from "../utils/listeners.js";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isCurrentPage(link) {
  const trim = (path) => path.replace(/\/+$/, "");
  const url = new URL(link.href, window.location.href);
  return url.origin === window.location.origin && trim(url.pathname) === trim(window.location.pathname);
}

// Rubrique du menu pour les pages qui n'y figurent pas (articles, fiches d'aide).
const SECTION_BY_FOLDER = { blogs: "/resources", helps: "/help" };

// Menu mobile : lien de la page actuelle, ou de sa rubrique. Relancé à chaque
// page, la navbar étant conservée entre deux pages.
function markActiveMenuLink() {
  const section = SECTION_BY_FOLDER[window.location.pathname.split("/")[1]];
  document.querySelectorAll(".navbar-content--mobile .menu-link").forEach((link) => {
    link.classList.toggle("is-active", isCurrentPage(link) || link.getAttribute("href") === section);
  });
}

export function initNav(root = document) {
  markActiveMenuLink();

  const navbar = root.querySelector(".navbar");
  const toggle = root.querySelector(".navbar-toggle");
  const panel = root.querySelector("#mobile-menu, .navbar-content--mobile");
  if (!navbar || !toggle || !panel) return;

  if (navbar.dataset.navInit) return;
  navbar.dataset.navInit = "1";

  let isOpen = false;
  let lastFocused = null;

  panel.inert = true;
  panel.setAttribute("aria-hidden", "true");
  if (!panel.hasAttribute("tabindex")) panel.tabIndex = -1;
  gsap.set(panel, { display: "flex", height: 0, overflow: "hidden" });

  function getFocusableInPanel() {
    return Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR));
  }

  function setExpanded(expanded) {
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
          onComplete: () => gsap.set(panel, { height: "auto" }),
        },
      );
    } else {
      gsap.set(panel, { height: panel.scrollHeight });
      gsap.to(panel, { height: 0, duration, ease: "power2.inOut" });
    }
  }

  function openMenu() {
    if (isOpen) return;
    isOpen = true;
    lastFocused = document.activeElement;

    navbar.classList.add("is-open");
    panel.inert = false;
    panel.removeAttribute("aria-hidden");
    setExpanded(true);
    animatePanel(true);

    window.lenis?.stop();
    panel.focus({ preventScroll: true });

    document.addEventListener("keydown", onKeydown);
    document.addEventListener("pointerdown", onOutsidePointerDown, true);
  }

  function closeMenu({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;

    navbar.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    panel.inert = true;
    setExpanded(false);
    animatePanel(false);

    window.lenis?.start();

    document.removeEventListener("keydown", onKeydown);
    document.removeEventListener("pointerdown", onOutsidePointerDown, true);

    if (restoreFocus) {
      (lastFocused || toggle).focus();
    }
  }

  // Un tap hors du panneau (et hors du bouton) ferme le menu. Le clic qui suit
  // est absorbé pour ne pas déclencher en même temps ce qu'il y a dessous ;
  // si le tap devient un glissement, aucun clic n'arrive : on lève le blocage.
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
    if (isOpen) closeMenu();
    else openMenu();
  });

  // Fenêtre élargie (ou tablette tournée) avec le menu ouvert : le burger
  // n'existe plus à cette largeur, on ferme sans animation.
  onMediaChange(maxWidthQuery(BREAKPOINTS.mobile), navbar, ({ matches }) => {
    if (matches || !isOpen) return;
    closeMenu({ restoreFocus: false });
    gsap.killTweensOf(panel);
    gsap.set(panel, { height: 0 });
  });

  panel.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => closeMenu({ restoreFocus: false }));
  });

  // Lien de la page actuelle (w--current, mis à jour par Webflow après
  // chaque transition Barba) : pas de navigation, on est déjà sur la page.
  // Capture sur la navbar : passe avant Barba. Dans le menu mobile, le tap
  // referme simplement le menu.
  navbar.addEventListener(
    "click",
    (e) => {
      // Logo cliqué alors qu'on est déjà sur sa page (la home) : on recharge
      // la page, qui repart en haut et rejoue son intro (retour client).
      // Uniquement .navbar-logo : le burger est aussi un <a href="#"> dans .navbar-left.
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
    true,
  );
}