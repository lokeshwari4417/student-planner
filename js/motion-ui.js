/* ==========================================================================
   StudyBloom — Presentation-Only Motion Choreography (powered by window.Motion)
   Zero business-logic changes · GPU-composited · Reduced-motion safe
   ========================================================================== */

(function (global) {
  'use strict';

  const M = global.Motion;
  const reducedQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const fineHoverQuery = global.matchMedia ? global.matchMedia('(hover: hover) and (pointer: fine)') : null;

  if (!M || typeof M.animate !== 'function') return;

  const { animate, stagger } = M;
  const EASE_OUT = [0.22, 1, 0.36, 1];
  const SPRING_SNAPPY = { type: 'spring', stiffness: 440, damping: 28, mass: 0.7 };
  const SPRING_GENTLE = { type: 'spring', stiffness: 320, damping: 26, mass: 0.85 };
  const SPRING_CARD = { type: 'spring', stiffness: 360, damping: 26, mass: 0.75 };

  const activeAnims = new WeakMap();
  let lastAnimatedView = null;
  let lastViewAnimTime = 0;

  function isReduced() {
    return Boolean(reducedQuery && reducedQuery.matches);
  }

  function runAnim(el, keyframes, options) {
    if (!el || isReduced()) return null;
    try {
      const prev = activeAnims.get(el);
      if (prev && typeof prev.cancel === 'function') prev.cancel();
      const ctrl = animate(el, keyframes, options);
      activeAnims.set(el, ctrl);
      return ctrl;
    } catch (e) {
      return null;
    }
  }

  // Flag document so CSS disables duplicate entrance @keyframes while Motion handles them
  if (!isReduced()) {
    document.documentElement.classList.add('sb-motion-ready');
  }
  reducedQuery?.addEventListener?.('change', (e) => {
    document.documentElement.classList.toggle('sb-motion-ready', !e.matches);
  });

  // Collect main visual cards inside a newly shown view (capped to avoid long delays)
  function collectEntranceTargets(viewEl) {
    if (!viewEl) return [];
    const selector = [
      '.hero-welcome',
      '.stats-grid > .stat-card',
      '.dashboard-grid > .card',
      '.schedule-summary-strip > .summary-mini',
      '.analytics-charts-grid > .card',
      '.goals-core-grid > .card',
      '.goals-grid > .goal-card',
      '.achievements-grid > .badge-card',
      '.subjects-grid > .subject-card',
      '.exams-grid > .exam-card',
      '.settings-grid > .card',
      '.timer-layout > *',
      '.overdue-section',
      '.weekly-grid > .week-day-col',
      '.timeline-session-card',
      '.section-toolbar',
      ':scope > .card'
    ].join(', ');

    const seen = new Set();
    const list = [];
    viewEl.querySelectorAll(selector).forEach((el) => {
      if (seen.has(el) || el.hidden) return;
      seen.add(el);
      list.push(el);
    });
    return list.slice(0, 12);
  }

  function animateViewEntrance(viewEl) {
    if (!viewEl || isReduced()) return;
    const now = Date.now();
    if (lastAnimatedView === viewEl && now - lastViewAnimTime < 220) return;
    lastAnimatedView = viewEl;
    lastViewAnimTime = now;

    runAnim(viewEl, { opacity: [0.01, 1], y: [10, 0] }, { duration: 0.28, ease: EASE_OUT });

    const targets = collectEntranceTargets(viewEl);
    if (targets.length) {
      try {
        animate(
          targets,
          { opacity: [0.01, 1], y: [14, 0], scale: [0.985, 1] },
          {
            duration: 0.36,
            delay: typeof stagger === 'function' ? stagger(0.036, { startDelay: 0.03 }) : 0.03,
            ease: EASE_OUT
          }
        );
      } catch (e) {}
    }

    viewEl.querySelectorAll('.empty-state img').forEach((img) => {
      runAnim(img, { opacity: [0, 1], scale: [0.92, 1], y: [8, 0] }, { duration: 0.42, delay: 0.08, ease: EASE_OUT });
    });
  }

  function animateOverlayOpen(backdropId, dialogSelector) {
    if (isReduced()) return;
    const backdrop = document.getElementById(backdropId);
    if (!backdrop || backdrop.hidden || backdrop.classList.contains('closing')) return;
    const dialog = dialogSelector ? backdrop.querySelector(dialogSelector) : backdrop;
    if (dialog && dialog !== backdrop) {
      runAnim(backdrop, { opacity: [0, 1] }, { duration: 0.18, ease: 'easeOut' });
      runAnim(dialog, { opacity: [0, 1], scale: [0.955, 1], y: [14, 0] }, SPRING_GENTLE);
    } else if (dialog) {
      runAnim(dialog, { opacity: [0, 1], scale: [0.96, 1], y: [-6, 0] }, { duration: 0.22, ease: EASE_OUT });
    }
  }

  function initObservers() {
    if (typeof MutationObserver === 'undefined') return;

    // 1. View switching observer (watches hidden attribute on every .view section)
    const viewObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'hidden') {
          const el = m.target;
          if (!el.hidden) {
            requestAnimationFrame(() => animateViewEntrance(el));
          }
        }
      }
    });
    document.querySelectorAll('.view').forEach((sec) => {
      viewObserver.observe(sec, { attributes: true, attributeFilter: ['hidden'] });
    });

    // 2. Modal / Search / Confirm / Welcome / Popover entrance observer
    const overlays = [
      ['modalBackdrop', '.modal-dialog'],
      ['searchBackdrop', '.search-dialog'],
      ['confirmBackdrop', '.confirm-dialog'],
      ['welcomeBackdrop', '.welcome-dialog'],
      ['reminderPopover', null]
    ];
    overlays.forEach(([id, innerSel]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new MutationObserver(() => {
        if (!el.hidden && !el.classList.contains('closing')) {
          requestAnimationFrame(() => animateOverlayOpen(id, innerSel));
        }
      });
      obs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      if (!el.hidden && !el.classList.contains('closing')) {
        requestAnimationFrame(() => animateOverlayOpen(id, innerSel));
      }
    });

    // 3. Toast slide-in observer
    const toastHost = document.getElementById('toastContainer');
    if (toastHost) {
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          m.addedNodes.forEach((node) => {
            if (node.nodeType === 1 && node.classList?.contains('toast')) {
              runAnim(node, { opacity: [0, 1], x: [22, 0], scale: [0.96, 1] }, SPRING_SNAPPY);
            }
          });
        }
      }).observe(toastHost, { childList: true });
    }

    // 4. Calendar detail card reveal & timer running transition
    const contentArea = document.getElementById('contentArea');
    if (contentArea) {
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'childList' && m.target?.id === 'calDetailHost') {
            const card = m.target.querySelector('.cal-detail-card');
            if (card) runAnim(card, { opacity: [0, 1], y: [6, 0] }, { duration: 0.24, ease: EASE_OUT });
          }
          if (m.type === 'attributes' && m.attributeName === 'class' && m.target.classList?.contains('timer-stage')) {
            if (m.target.classList.contains('is-running')) {
              const ring = m.target.querySelector('.timer-ring-wrap');
              if (ring) runAnim(ring, { scale: [0.975, 1.015, 1] }, { duration: 0.42, ease: EASE_OUT });
            }
          }
        }
      }).observe(contentArea, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  function initInteractions() {
    const pressSelector = '.btn:not(:disabled), .icon-btn:not(:disabled), .seg-btn, .choice-chip, .av-cat-tab, .av-card, .cal-day, .profile-trigger';
    const liftSelector = '.stat-card, .subject-card, .exam-card, .badge-card.unlocked, .summary-mini, .card-hover';
    let pressedEl = null;

    // Tactile spring press micro-interaction
    document.addEventListener('pointerdown', (e) => {
      if (isReduced()) return;
      const target = e.target?.closest?.(pressSelector);
      if (!target || target.disabled) return;
      pressedEl = target;
      runAnim(target, { scale: 0.965 }, { duration: 0.1, ease: 'easeOut' });
    }, { passive: true });

    const releasePress = () => {
      if (!pressedEl) return;
      const el = pressedEl;
      pressedEl = null;
      runAnim(el, { scale: 1 }, SPRING_SNAPPY);
    };
    document.addEventListener('pointerup', releasePress, { passive: true });
    document.addEventListener('pointercancel', releasePress, { passive: true });

    // Subtle card spring lift on fine-pointer desktop devices only
    document.addEventListener('pointerenter', (e) => {
      if (isReduced() || !fineHoverQuery?.matches) return;
      const card = e.target?.closest?.(liftSelector);
      if (!card || card !== e.target) return;
      runAnim(card, { y: -3 }, SPRING_CARD);
    }, true);

    document.addEventListener('pointerleave', (e) => {
      if (isReduced() || !fineHoverQuery?.matches) return;
      const card = e.target?.closest?.(liftSelector);
      if (!card || card !== e.target) return;
      runAnim(card, { y: 0 }, SPRING_CARD);
    }, true);

    // Click micro-pops for nav icons, avatar picks, calendar days & profile ring
    document.addEventListener('click', (e) => {
      if (isReduced()) return;
      const navBtn = e.target?.closest?.('.nav-item');
      if (navBtn) {
        const icon = navBtn.querySelector('.nav-icon');
        if (icon) runAnim(icon, { scale: [0.86, 1.12, 1] }, { duration: 0.3, ease: EASE_OUT });
        return;
      }
      const avCard = e.target?.closest?.('.av-card');
      if (avCard) {
        runAnim(avCard, { scale: [0.9, 1.07, 1] }, { duration: 0.28, ease: EASE_OUT });
        return;
      }
      const calDay = e.target?.closest?.('.cal-day');
      if (calDay) {
        runAnim(calDay, { scale: [0.92, 1.04, 1] }, { duration: 0.25, ease: EASE_OUT });
        return;
      }
      const prof = e.target?.closest?.('.profile-trigger');
      if (prof) {
        const ring = prof.querySelector('.avatar-ring');
        if (ring) runAnim(ring, { scale: [0.9, 1.06, 1] }, { duration: 0.3, ease: EASE_OUT });
      }
    }, true);
  }

  function boot() {
    initObservers();
    initInteractions();
    const initialView = document.querySelector('.view:not([hidden])');
    if (initialView) {
      requestAnimationFrame(() => animateViewEntrance(initialView));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(window);
