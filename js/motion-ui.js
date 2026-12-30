/* ==========================================================================
   StudyBloom — Premium Motion Choreography (powered by window.Motion v15)
   Presentation-only · Zero logic/data/storage changes · Reduced-motion safe
   ========================================================================== */

(function (global) {
  'use strict';

  const M = global.Motion;
  if (global.__sbMotionUiInit) return;
  const reducedQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const fineHoverQuery = global.matchMedia ? global.matchMedia('(hover: hover) and (pointer: fine)') : null;
  const compactQuery = global.matchMedia ? global.matchMedia('(max-width: 860px)') : null;

  if (!M || typeof M.animate !== 'function') return;
  global.__sbMotionUiInit = true;

  const { animate, stagger, inView } = M;
  const EASE_OUT = [0.22, 1, 0.36, 1];
  const SPRING_SNAPPY = { type: 'spring', stiffness: 450, damping: 28, mass: 0.68 };
  const SPRING_GENTLE = { type: 'spring', stiffness: 320, damping: 26, mass: 0.85 };
  const SPRING_CARD = { type: 'spring', stiffness: 360, damping: 25, mass: 0.76 };

  const activeAnims = new WeakMap();
  const inViewCleanups = [];
  let timerBreathAnim = null;
  let observedTimerStage = null;
  let timerStageObserver = null;
  let lastAnimatedView = null;
  let lastViewAnimTime = 0;
  let pendingSlideDir = 0; // -1 prev, +1 next, 0 none
  let pendingModeSwitch = false;
  let pendingSchedSlide = 0;

  function isReduced() {
    return Boolean(reducedQuery && reducedQuery.matches);
  }

  function isCompact() {
    return Boolean(compactQuery && compactQuery.matches);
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

  function stopTimerBreathing() {
    if (timerBreathAnim && typeof timerBreathAnim.cancel === 'function') {
      try { timerBreathAnim.cancel(); } catch (e) {}
    }
    timerBreathAnim = null;
  }

  function syncTimerBreathing(root = document) {
    const stage = root.querySelector ? root.querySelector('.timer-stage') : null;
    const isTouchOrCompact = isCompact() || Boolean(fineHoverQuery && !fineHoverQuery.matches);
    const active = Boolean(
      stage &&
      stage.classList.contains('is-running') &&
      !stage.closest('[hidden]') &&
      !document.hidden &&
      !isTouchOrCompact
    );
    if (!active || isReduced()) {
      stopTimerBreathing();
      return;
    }
    const ring = stage.querySelector('.timer-ring-wrap');
    if (!ring || timerBreathAnim) return;
    try {
      timerBreathAnim = animate(
        ring,
        { scale: [1, 1.022, 1] },
        { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
      );
    } catch (e) {
      timerBreathAnim = null;
    }
  }

  function watchTimerStage() {
    const stage = document.querySelector('#view-timer .timer-stage');
    if (stage === observedTimerStage) return;
    if (timerStageObserver) {
      timerStageObserver.disconnect();
      timerStageObserver = null;
    }
    observedTimerStage = stage;
    if (!stage || typeof MutationObserver === 'undefined') return;
    timerStageObserver = new MutationObserver(() => syncTimerBreathing());
    timerStageObserver.observe(stage, { attributes: true, attributeFilter: ['class'] });
  }

  function cleanupInViewObservers() {
    while (inViewCleanups.length) {
      const stop = inViewCleanups.pop();
      try { if (typeof stop === 'function') stop(); } catch (e) {}
    }
  }

  // Flag document so CSS disables duplicate entrance @keyframes while Motion handles them
  if (!isReduced()) {
    document.documentElement.classList.add('sb-motion-ready');
  }
  reducedQuery?.addEventListener?.('change', (e) => {
    document.documentElement.classList.toggle('sb-motion-ready', !e.matches);
    if (e.matches) {
      stopTimerBreathing();
      cleanupInViewObservers();
    } else {
      syncTimerBreathing();
    }
  });
  compactQuery?.addEventListener?.('change', () => syncTimerBreathing());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopTimerBreathing();
    } else {
      syncTimerBreathing();
    }
  });

  // =========================================================================
  // Pure Visual KPI Number Counting (always restores exact original text!)
  // =========================================================================
  function parseMetric(text) {
    const raw = String(text || '').trim();
    let m;
    if ((m = raw.match(/^(\d+)\s*%$/))) {
      const val = Number(m[1]);
      return val > 0 ? { end: val, format: (v) => `${Math.round(v)}%`, raw } : null;
    }
    if ((m = raw.match(/^(\d+(?:\.\d+)?)\s*h$/))) {
      const val = Number(m[1]);
      const decimals = (m[1].split('.')[1] || '').length;
      return val > 0 ? { end: val, format: (v) => `${v.toFixed(decimals)}h`, raw } : null;
    }
    if ((m = raw.match(/^(\d+)h\s+(\d+)m$/))) {
      const total = Number(m[1]) * 60 + Number(m[2]);
      return total > 0 ? {
        end: total,
        format: (v) => {
          const mins = Math.round(v);
          const h = Math.floor(mins / 60);
          const rem = mins % 60;
          return h > 0 ? (rem > 0 ? `${h}h ${rem}m` : `${h}h`) : `${rem}m`;
        },
        raw
      } : null;
    }
    if ((m = raw.match(/^(\d+)m$/))) {
      const val = Number(m[1]);
      return val > 0 ? { end: val, format: (v) => `${Math.round(v)}m`, raw } : null;
    }
    if ((m = raw.match(/^(\d+)\s*(day|days|d)$/))) {
      const val = Number(m[1]);
      const suffix = m[2];
      return val > 0 ? {
        end: val,
        format: (v) => suffix === 'd' ? `${Math.round(v)}d` : `${Math.round(v)} ${Math.round(v) === 1 ? 'day' : 'days'}`,
        raw
      } : null;
    }
    if ((m = raw.match(/^(\d+)$/))) {
      const val = Number(m[1]);
      return val > 0 ? { end: val, format: (v) => `${Math.round(v)}`, raw } : null;
    }
    return null;
  }

  function animateStatCounters(root) {
    if (!root || isReduced() || typeof animate !== 'function') return;
    const compact = isCompact();
    root.querySelectorAll('.stat-value').forEach((el, idx) => {
      const original = el.textContent.trim();
      const parsed = parseMetric(original);
      if (!parsed) return;
      try {
        animate(0, parsed.end, {
          duration: compact ? 0.42 : 0.62,
          delay: Math.min(idx * (compact ? 0.035 : 0.055), compact ? 0.14 : 0.22),
          ease: EASE_OUT,
          onUpdate: (latest) => {
            if (el.isConnected) el.textContent = parsed.format(latest);
          },
          onComplete: () => {
            if (el.isConnected) el.textContent = parsed.raw;
          }
        });
      } catch (e) {
        el.textContent = parsed.raw;
      }
    });
  }

  // Collect primary cards inside a view (above-the-fold staggered entrance)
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
    return list.slice(0, isCompact() ? 6 : 12);
  }

  // Scroll-triggered reveals for secondary below-the-fold collections
  function bindScrollReveals(viewEl) {
    cleanupInViewObservers();
    if (!viewEl || isReduced() || typeof inView !== 'function') return;
    const compact = isCompact();
    const selector = compact ? '.achievements-grid > .badge-card' : '.achievements-grid > .badge-card, .task-row';
    const secondary = viewEl.querySelectorAll(selector);
    if (secondary.length === 0) return;

    const batch = Array.from(secondary).slice(0, compact ? 6 : 16);
    batch.forEach((el, i) => {
      try {
        const stop = inView(
          el,
          () => {
            runAnim(
              el,
              { opacity: [0.2, 1], y: [compact ? 8 : 10, 0] },
              { duration: compact ? 0.22 : 0.3, delay: Math.min((i % 6) * 0.03, 0.16), ease: EASE_OUT }
            );
          },
          { amount: 0.08 }
        );
        if (typeof stop === 'function') inViewCleanups.push(stop);
      } catch (e) {}
    });
  }

  function animateViewEntrance(viewEl) {
    if (!viewEl || isReduced()) return;
    const now = Date.now();
    if (lastAnimatedView === viewEl && now - lastViewAnimTime < 220) return;
    lastAnimatedView = viewEl;
    lastViewAnimTime = now;

    const compact = isCompact();
    runAnim(
      viewEl,
      { opacity: [0.01, 1], y: [compact ? 8 : 12, 0] },
      { duration: compact ? 0.22 : 0.30, ease: EASE_OUT }
    );

    const targets = collectEntranceTargets(viewEl);
    if (targets.length) {
      try {
        animate(
          targets,
          compact
            ? { opacity: [0.01, 1], y: [10, 0] }
            : { opacity: [0.01, 1], y: [16, 0], scale: [0.985, 1] },
          {
            duration: compact ? 0.24 : 0.38,
            delay: typeof stagger === 'function'
              ? stagger(compact ? 0.025 : 0.042, { startDelay: compact ? 0.015 : 0.03 })
              : 0.025,
            ease: EASE_OUT
          }
        );
      } catch (e) {}
    }

    animateStatCounters(viewEl);
    bindScrollReveals(viewEl);

    viewEl.querySelectorAll('.empty-state img').forEach((img) => {
      runAnim(
        img,
        { opacity: [0, 1], scale: [0.92, 1], y: [8, 0] },
        { duration: compact ? 0.28 : 0.44, delay: 0.06, ease: EASE_OUT }
      );
    });

    if (viewEl.id === 'view-timer') {
      watchTimerStage();
      syncTimerBreathing();
    } else {
      stopTimerBreathing();
    }
  }

  function animateOverlayOpen(backdropId, dialogSelector) {
    if (isReduced()) return;
    const backdrop = document.getElementById(backdropId);
    if (!backdrop || backdrop.hidden || backdrop.classList.contains('closing')) return;
    const dialog = dialogSelector ? backdrop.querySelector(dialogSelector) : backdrop;
    if (dialog && dialog !== backdrop) {
      runAnim(backdrop, { opacity: [0, 1] }, { duration: 0.20, ease: 'easeOut' });
      runAnim(dialog, { opacity: [0, 1], scale: [0.95, 1], y: [14, 0] }, SPRING_GENTLE);
    } else if (dialog) {
      runAnim(dialog, { opacity: [0, 1], scale: [0.96, 1], y: [-6, 0] }, { duration: 0.24, ease: EASE_OUT });
    }
  }

  function animateAvatarCards(container) {
    if (!container || isReduced()) return;
    const compact = isCompact();
    const cards = Array.from(container.querySelectorAll('.av-card')).slice(0, compact ? 8 : 12);
    if (!cards.length) return;
    try {
      animate(
        cards,
        { opacity: [0.35, 1], scale: [0.92, 1] },
        {
          duration: compact ? 0.18 : 0.24,
          delay: typeof stagger === 'function' ? stagger(compact ? 0.012 : 0.016) : 0.014,
          ease: EASE_OUT
        }
      );
    } catch (e) {}
  }

  function initObservers() {
    if (typeof MutationObserver === 'undefined') return;

    // 1. View switching observer (watches hidden attribute on every .view section)
    const viewObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'hidden' && !m.target.hidden) {
          requestAnimationFrame(() => animateViewEntrance(m.target));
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
      new MutationObserver(() => {
        if (!el.hidden && !el.classList.contains('closing')) {
          requestAnimationFrame(() => animateOverlayOpen(id, innerSel));
        }
      }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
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
              runAnim(node, { opacity: [0, 1], x: [26, 0], scale: [0.95, 1] }, SPRING_SNAPPY);
            }
          });
        }
      }).observe(toastHost, { childList: true });
    }

    // 4. Contextual in-view DOM updates (calendar nav slide, schedule slide, timer mode/breath, avatar tabs)
    // Only childList observed on contentArea; .timer-stage class changes watched directly via watchTimerStage()
    const contentArea = document.getElementById('contentArea');
    if (contentArea) {
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type !== 'childList') continue;
          const tid = m.target?.id;
          if (tid === 'calDetailHost') {
            const card = m.target.querySelector('.cal-detail-card');
            if (card) runAnim(card, { opacity: [0, 1], y: [8, 0] }, { duration: 0.24, ease: EASE_OUT });
          } else if (tid === 'view-analytics' && pendingSlideDir !== 0) {
            const dir = pendingSlideDir;
            pendingSlideDir = 0;
            const grid = m.target.querySelector('.cal-grid');
            if (grid) runAnim(grid, { opacity: [0.25, 1], x: [dir * 16, 0] }, { duration: 0.26, ease: EASE_OUT });
          } else if (tid === 'view-schedule' && pendingSchedSlide !== 0) {
            const dir = pendingSchedSlide;
            pendingSchedSlide = 0;
            const list = m.target.querySelector('.weekly-grid, .item-list, .empty-state');
            if (list) runAnim(list, { opacity: [0.25, 1], x: [dir * 14, 0] }, { duration: 0.24, ease: EASE_OUT });
          } else if (tid === 'view-timer') {
            watchTimerStage();
            if (pendingModeSwitch) {
              pendingModeSwitch = false;
              const disp = m.target.querySelector('#timerDisplay');
              const lbl = m.target.querySelector('.timer-mode-label');
              if (disp) runAnim(disp, { opacity: [0.4, 1], scale: [0.95, 1] }, { duration: 0.24, ease: EASE_OUT });
              if (lbl) runAnim(lbl, { opacity: [0.3, 1], y: [5, 0] }, { duration: 0.22, ease: EASE_OUT });
            }
            syncTimerBreathing();
          }
        }
      }).observe(contentArea, { childList: true, subtree: true });
    }

    // 5. Avatar grid category switches inside modal or welcome onboarding
    document.addEventListener('click', (e) => {
      const catTab = e.target?.closest?.('.av-cat-tab');
      if (catTab) {
        requestAnimationFrame(() => {
          const picker = catTab.closest('.av-picker');
          if (picker) animateAvatarCards(picker);
        });
      }
    });

    // 6. Focus Timer subject selector & active subject pill micro-animations
    document.addEventListener('sb:timer-subject-menu', () => {
      if (isReduced()) return;
      const menu = document.getElementById('timerSubjectMenu');
      if (menu && !menu.hidden) {
        runAnim(menu, { opacity: [0, 1], y: [-6, 0], scale: [0.98, 1] }, { duration: 0.18, ease: EASE_OUT });
      }
    });
    document.addEventListener('sb:timer-subject-change', () => {
      if (isReduced()) return;
      const trigger = document.getElementById('timerSubjectTrigger');
      const dot = document.getElementById('timerSubjectTriggerDot');
      const pill = document.getElementById('timerActiveSessionPill');
      if (trigger) runAnim(trigger, { scale: [0.97, 1.018, 1] }, { duration: 0.22, ease: EASE_OUT });
      if (dot) runAnim(dot, { scale: [0.8, 1.2, 1] }, { duration: 0.26, ease: EASE_OUT });
      if (pill) runAnim(pill, { opacity: [0.35, 1], y: [4, 0], scale: [0.97, 1] }, { duration: 0.22, ease: EASE_OUT });
    });
  }

  function initInteractions() {
    const pressSelector = '.btn:not(:disabled), .icon-btn:not(:disabled), .seg-btn, .choice-chip, .av-cat-tab, .av-card, .cal-day, .profile-trigger';
    const liftSelector = '.stat-card, .subject-card, .exam-card, .badge-card.unlocked, .summary-mini, .card-hover';
    const btnHoverSelector = '.btn-primary:not(:disabled), .btn-secondary:not(:disabled), .btn-sage:not(:disabled), .btn-danger:not(:disabled)';
    let pressedEl = null;

    // Tactile spring press
    document.addEventListener('pointerdown', (e) => {
      if (isReduced()) return;
      const target = e.target?.closest?.(pressSelector);
      if (!target || target.disabled) return;
      pressedEl = target;
      runAnim(target, { scale: 0.96 }, { duration: 0.1, ease: 'easeOut' });
    }, { passive: true });

    const releasePress = () => {
      if (!pressedEl) return;
      const el = pressedEl;
      pressedEl = null;
      runAnim(el, { scale: 1 }, SPRING_SNAPPY);
    };
    document.addEventListener('pointerup', releasePress, { passive: true });
    document.addEventListener('pointercancel', releasePress, { passive: true });

    // Fine-pointer desktop hover polish (cards, buttons, sidebar icons, calendar cells)
    document.addEventListener('pointerenter', (e) => {
      if (isReduced() || !fineHoverQuery?.matches || e.target?.nodeType !== 1) return;
      const el = e.target;
      if (el.matches?.(liftSelector)) {
        runAnim(el, { y: -3, scale: 1.006 }, SPRING_CARD);
      } else if (el.matches?.(btnHoverSelector)) {
        runAnim(el, { y: -1.5 }, { duration: 0.16, ease: EASE_OUT });
      } else if (el.matches?.('.nav-item')) {
        const icon = el.querySelector('.nav-icon');
        if (icon) runAnim(icon, { scale: 1.1, y: -1 }, { duration: 0.18, ease: EASE_OUT });
      } else if (el.matches?.('.cal-day:not(.is-future)')) {
        runAnim(el, { scale: 1.045 }, { duration: 0.16, ease: EASE_OUT });
      }
    }, true);

    document.addEventListener('pointerleave', (e) => {
      if (isReduced() || !fineHoverQuery?.matches || e.target?.nodeType !== 1) return;
      const el = e.target;
      if (el.matches?.(liftSelector)) {
        runAnim(el, { y: 0, scale: 1 }, SPRING_CARD);
      } else if (el.matches?.(btnHoverSelector)) {
        runAnim(el, { y: 0 }, { duration: 0.16, ease: EASE_OUT });
      } else if (el.matches?.('.nav-item')) {
        const icon = el.querySelector('.nav-icon');
        if (icon) runAnim(icon, { scale: 1, y: 0 }, { duration: 0.18, ease: EASE_OUT });
      } else if (el.matches?.('.cal-day:not(.is-future)')) {
        runAnim(el, { scale: 1 }, { duration: 0.16, ease: EASE_OUT });
      }
    }, true);

    // Click micro-interactions
    document.addEventListener('click', (e) => {
      if (isReduced()) return;
      const t = e.target;
      if (!t?.closest) return;

      // Track calendar & timetable slide direction
      if (t.closest('#calPrevMonth')) { pendingSlideDir = -1; return; }
      if (t.closest('#calNextMonth')) { pendingSlideDir = 1; return; }
      if (t.closest('#calTodayBtn')) { pendingSlideDir = -1; return; }
      if (t.closest('#schedPrevBtn')) { pendingSchedSlide = -1; return; }
      if (t.closest('#schedNextBtn')) { pendingSchedSlide = 1; return; }
      if (t.closest('#schedTodayBtn')) { pendingSchedSlide = -1; return; }
      if (t.closest('[data-tmr-mode]')) { pendingModeSwitch = true; }

      // Sidebar active pop (zero horizontal clipping)
      const navBtn = t.closest('.nav-item');
      if (navBtn) {
        runAnim(navBtn, { scale: [0.97, 1] }, SPRING_SNAPPY);
        const icon = navBtn.querySelector('.nav-icon');
        if (icon) runAnim(icon, { scale: [0.85, 1.14, 1] }, { duration: 0.3, ease: EASE_OUT });
        return;
      }

      // Checkbox completion celebration ripple
      const checkBtn = t.closest('.check-btn');
      if (checkBtn) {
        runAnim(checkBtn, { scale: [0.78, 1.2, 1] }, SPRING_SNAPPY);
        const row = checkBtn.closest('.task-row, .session-row, .checklist-row, .timeline-session-card');
        if (row) runAnim(row, { scale: [1, 1.012, 1] }, { duration: 0.28, ease: EASE_OUT });
        return;
      }

      // Segmented tabs
      const segBtn = t.closest('.seg-btn');
      if (segBtn) {
        runAnim(segBtn, { scale: [0.94, 1] }, SPRING_SNAPPY);
        return;
      }

      // Avatar selection pop + live preview bounce
      const avCard = t.closest('.av-card');
      if (avCard) {
        runAnim(avCard, { scale: [0.88, 1.08, 1] }, { duration: 0.3, ease: EASE_OUT });
        const previewRing = avCard.closest('.av-picker')?.querySelector('.av-preview-ring');
        if (previewRing) runAnim(previewRing, { scale: [0.9, 1.06, 1] }, SPRING_SNAPPY);
        return;
      }

      // Calendar day selection
      const calDay = t.closest('.cal-day');
      if (calDay) {
        runAnim(calDay, { scale: [0.91, 1.05, 1] }, { duration: 0.26, ease: EASE_OUT });
        return;
      }

      // Profile ring pop
      const prof = t.closest('.profile-trigger');
      if (prof) {
        const ring = prof.querySelector('.avatar-ring');
        if (ring) runAnim(ring, { scale: [0.9, 1.08, 1] }, { duration: 0.3, ease: EASE_OUT });
      }
    }, true);
  }

  function boot() {
    initObservers();
    initInteractions();
    watchTimerStage();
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
