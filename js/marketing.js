/* ==========================================================================
   StudyBloom — Lightweight Public Site Interactivity
   Sticky header elevation, smooth mobile drawer, scroll reveal & preview timer
   ========================================================================== */

(function () {
  'use strict';

  document.documentElement.classList.add('js-enabled');

  // Sticky header subtle shadow on scroll
  const header = document.querySelector('.site-header');
  if (header) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    window.addEventListener('scroll', syncHeader, { passive: true });
    syncHeader();
  }

  // Smooth mobile drawer toggle
  const toggle = document.getElementById('navToggle');
  const drawer = document.getElementById('mobileDrawer');
  if (toggle && drawer) {
    const setOpen = (open) => {
      drawer.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setOpen(!drawer.classList.contains('open')));
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) setOpen(false);
    });
  }

  // Subtle scroll-triggered section reveal (defaults visible if JS unavailable)
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length) {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('is-visible'));
    } else {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1 });
      reveals.forEach((el) => obs.observe(el));
    }
  }

  // Interactive mini Pomodoro preview timer (on / and /pomodoro-timer)
  const clockEl = document.getElementById('previewTimerClock');
  const ringEl = document.getElementById('previewTimerRing');
  const startBtn = document.getElementById('previewTimerStart');
  const resetBtn = document.getElementById('previewTimerReset');
  if (clockEl && startBtn && resetBtn) {
    const totalSec = Number(clockEl.dataset.seconds || 1500);
    const circ = ringEl ? 2 * Math.PI * Number(ringEl.getAttribute('r')) : 0;
    let remaining = totalSec;
    let running = false;
    let endAt = 0;
    let timerId = null;
    let lastClock = '';
    let lastLabel = '';

    const render = () => {
      const s = Math.max(0, Math.ceil(remaining));
      const m = String(Math.floor(s / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      const clockText = `${m}:${sec}`;
      if (clockText !== lastClock) {
        lastClock = clockText;
        clockEl.textContent = clockText;
      }
      if (ringEl && circ) {
        ringEl.style.strokeDasharray = String(circ);
        ringEl.style.strokeDashoffset = String(circ * (1 - (1 - remaining / totalSec)));
      }
      const nextLabel = running ? 'Pause' : (remaining < totalSec ? 'Resume' : 'Start Focus');
      if (nextLabel !== lastLabel) {
        lastLabel = nextLabel;
        startBtn.textContent = nextLabel;
      }
    };

    const stop = () => {
      running = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
      render();
    };

    startBtn.addEventListener('click', () => {
      if (running) {
        remaining = Math.max(0, (endAt - Date.now()) / 1000);
        stop();
      } else {
        if (remaining <= 0) remaining = totalSec;
        running = true;
        endAt = Date.now() + remaining * 1000;
        timerId = setInterval(() => {
          remaining = Math.max(0, (endAt - Date.now()) / 1000);
          render();
          if (remaining <= 0) stop();
        }, 500);
        render();
      }
    });

    resetBtn.addEventListener('click', () => {
      remaining = totalSec;
      stop();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && running) {
        remaining = Math.max(0, (endAt - Date.now()) / 1000);
        if (remaining <= 0) stop();
        else render();
      }
    });

    render();
  }
})();
