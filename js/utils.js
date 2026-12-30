/* ==========================================================================
   StudyBloom — Shared Utilities, Metrics, Celebrations, Audio, Modals & Toasts
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, addDays, minutesBetween } = global.StudyBloomStorage;

  const QUOTES = [
    { text: 'Small daily blooms grow into remarkable gardens.', author: 'StudyBloom' },
    { text: 'Focus on progress, not perfection — every page turned counts.', author: 'StudyBloom' },
    { text: 'You do not have to see the whole staircase, just take the first gentle step.', author: 'Martin Luther King Jr.' },
    { text: 'Consistency is the quiet magic that turns effort into mastery.', author: 'StudyBloom' },
    { text: 'Rest is part of learning. A calm mind remembers far more.', author: 'StudyBloom' },
    { text: 'The secret of getting ahead is simply getting started.', author: 'Mark Twain' },
    { text: 'Little by little, a little becomes a lot.', author: 'Tanzanian Proverb' },
    { text: 'Your future self is cheering for the focus you choose today.', author: 'StudyBloom' },
    { text: 'Curiosity makes hard subjects feel like adventures.', author: 'StudyBloom' },
    { text: 'One focused hour beats three distracted ones.', author: 'StudyBloom' },
    { text: 'Celebrate tiny milestones — momentum loves gratitude.', author: 'StudyBloom' },
    { text: 'Success is the sum of small efforts repeated day in and day out.', author: 'Robert Collier' }
  ];

  const TIMER_MESSAGES = [
    'Breathe deeply and give this one task your calm attention.',
    'One line, one concept, one equation at a time.',
    'Distractions can wait — your focus is blooming right now.',
    'Stay gentle with yourself and steady with your curiosity.',
    'You are building stronger neural pathways with every minute.',
    'Keep a glass of water nearby and relax your shoulders.'
  ];

  const SUBJECT_SWATCHES = [
    '#C97961', // Signature Terracotta
    '#B4654E', // Deep Clay
    '#4F6E42', // Deep Sage Leaf
    '#C49234', // Warm Butter Gold
    '#4C3932', // Espresso Brown
    '#E7B49C', // Soft Peach Clay
    '#597A79', // Eucalyptus Slate
    '#A96472', // Dusty Rose
    '#7F6F91', // Muted Lavender Taupe
    '#7B8E6C'  // Olive Sage
  ];

  const AVATAR_PRESETS = [
    { id: 'default', label: 'Botanical Portrait', type: 'image', src: '../assets/images/avatar-default.svg' },
    { id: 'initials-peach', label: 'Peach Monogram', type: 'initials', bg: '#E7B49C', fg: '#382E2A' },
    { id: 'initials-sage', label: 'Sage Monogram', type: 'initials', bg: '#B8C9AD', fg: '#382E2A' },
    { id: 'initials-butter', label: 'Butter Monogram', type: 'initials', bg: '#F3DDA6', fg: '#4C3932' },
    { id: 'initials-coral', label: 'Terracotta Monogram', type: 'initials', bg: '#C97961', fg: '#FFFCF8' }
  ];

  // Safe HTML escaping to prevent XSS from any user input
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatHoursMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function formatHoursDecimal(totalMinutes) {
    const hrs = Math.max(0, (totalMinutes || 0) / 60);
    return `${hrs.toFixed(1)}h`;
  }

  function formatTime12(time24) {
    if (!time24 || !time24.includes(':')) return time24 || '';
    const [hStr, mStr] = time24.split(':');
    let h = Number(hStr);
    const m = Number(mStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function formatReadableDate(dateStr, opts = {}) {
    const d = typeof dateStr === 'string' ? parseLocalDate(dateStr) : dateStr;
    if (!d) return '';
    return d.toLocaleDateString(undefined, opts.long
      ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
      : { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function daysUntil(dateStr) {
    const target = parseLocalDate(dateStr);
    if (!target) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / 86400000);
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 5) return 'Quiet night';
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Peaceful evening';
  }

  function getSubject(state, id) {
    return state.subjects.find((s) => s.id === id) || null;
  }

  function getInitials(name) {
    const parts = String(name || 'S').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'S';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderAvatarHtml(profile) {
    const preset = AVATAR_PRESETS.find((p) => p.id === profile?.avatar) || AVATAR_PRESETS[0];
    if (preset.type === 'image') {
      return `<img src="${preset.src}" alt="${escapeHtml(profile?.name || 'Student')} avatar" />`;
    }
    return `<span style="width:100%;height:100%;display:grid;place-items:center;background:${preset.bg};color:${preset.fg};font-family:var(--font-serif);font-weight:700;font-size:0.85rem;">${escapeHtml(getInitials(profile?.name))}</span>`;
  }

  // Exact overlap detection on same date (startA < endB && startB < endA)
  function findSessionOverlaps(sessions, candidate, excludeId = null) {
    if (!candidate.date || !candidate.startTime || !candidate.endTime) return [];
    const toMin = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const cStart = toMin(candidate.startTime);
    const cEnd = toMin(candidate.endTime);
    return sessions.filter((s) => {
      if (excludeId && s.id === excludeId) return false;
      if (s.date !== candidate.date) return false;
      const sStart = toMin(s.startTime);
      const sEnd = toMin(s.endTime);
      return cStart < sEnd && sStart < cEnd;
    });
  }

  function getOverlappingSessionIds(sessions, dateFilter = null) {
    const map = new Map();
    sessions.forEach((s) => {
      if (dateFilter && s.date !== dateFilter) return;
      if (!map.has(s.date)) map.set(s.date, []);
      map.get(s.date).push(s);
    });
    const bad = new Set();
    const toMin = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    map.forEach((list) => {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          if (toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime)) {
            bad.add(a.id);
            bad.add(b.id);
          }
        }
      }
    });
    return bad;
  }

  // =========================================================================
  // Honest, Single-Source-of-Truth Study Metrics
  // =========================================================================
  function getStudyMinutesForDate(state, dateStr) {
    let total = 0;
    for (const s of state.sessions) {
      if (s.completed && s.date === dateStr) {
        total += Number(s.durationMinutes) || minutesBetween(s.startTime, s.endTime) || 0;
      }
    }
    for (const t of state.timerHistory) {
      if (t.date === dateStr) {
        total += Number(t.durationMinutes) || 0;
      }
    }
    return total;
  }

  function getScheduledMinutesForDate(state, dateStr) {
    let total = 0;
    for (const s of state.sessions) {
      if (s.date === dateStr) {
        total += Number(s.durationMinutes) || minutesBetween(s.startTime, s.endTime) || 0;
      }
    }
    return total;
  }

  function getSubjectMinutes(state, subjectId, dateSet = null) {
    let total = 0;
    for (const s of state.sessions) {
      if (s.completed && s.subjectId === subjectId && (!dateSet || dateSet.has(s.date))) {
        total += Number(s.durationMinutes) || minutesBetween(s.startTime, s.endTime) || 0;
      }
    }
    for (const t of state.timerHistory) {
      if (t.subjectId === subjectId && (!dateSet || dateSet.has(t.date))) {
        total += Number(t.durationMinutes) || 0;
      }
    }
    return total;
  }

  function getLastNDaysStats(state, numDays = 7) {
    const today = new Date();
    const days = [];
    for (let i = numDays - 1; i >= 0; i--) {
      const d = addDays(today, -i);
      const dateStr = localDateStr(d);
      const minutes = getStudyMinutesForDate(state, dateStr);
      const scheduled = getScheduledMinutesForDate(state, dateStr);
      days.push({
        date: d,
        dateStr,
        label: numDays <= 7
          ? d.toLocaleDateString(undefined, { weekday: 'short' })
          : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        shortDay: d.toLocaleDateString(undefined, { weekday: 'short' }),
        minutes,
        hours: Number((minutes / 60).toFixed(2)),
        scheduledMinutes: scheduled,
        scheduledHours: Number((scheduled / 60).toFixed(2))
      });
    }
    return days;
  }

  function hasStudyActivityOnDate(state, dateStr) {
    return getStudyMinutesForDate(state, dateStr) >= 15 ||
      state.tasks.some((t) => t.completed && t.completedAt && localDateStr(new Date(t.completedAt)) === dateStr);
  }

  function calculateStreak(state) {
    const today = new Date();
    const todayStr = localDateStr(today);
    let streak = 0;
    let cursorOffset = hasStudyActivityOnDate(state, todayStr) ? 0 : 1;

    while (cursorOffset < 365) {
      const ds = localDateStr(addDays(today, -cursorOffset));
      if (hasStudyActivityOnDate(state, ds)) {
        streak++;
        cursorOffset++;
      } else {
        break;
      }
    }
    return streak;
  }

  function calculateLongestStreak(state) {
    const dates = new Set();
    state.sessions.forEach((s) => { if (s.completed) dates.add(s.date); });
    state.timerHistory.forEach((t) => { dates.add(t.date); });
    if (!dates.size) return 0;

    const sorted = Array.from(dates).sort();
    let best = 1;
    let curr = 1;
    for (let i = 1; i < sorted.length; i++) {
      const prev = parseLocalDate(sorted[i - 1]);
      const next = parseLocalDate(sorted[i]);
      const diff = Math.round((next - prev) / 86400000);
      if (diff === 1) {
        curr++;
        if (curr > best) best = curr;
      } else if (diff > 1) {
        curr = 1;
      }
    }
    return best;
  }

  // Daily Productivity Score (0–100) based on real progress
  function calculateDailyProductivityScore(state) {
    const todayStr = localDateStr();
    const goalMins = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 180);
    const studiedMins = getStudyMinutesForDate(state, todayStr);
    const studyPart = Math.min(1, studiedMins / goalMins) * 50;

    const todaySessions = state.sessions.filter((s) => s.date === todayStr);
    const sessionPart = todaySessions.length
      ? (todaySessions.filter((s) => s.completed).length / todaySessions.length) * 25
      : (studiedMins > 0 ? 15 : 0);

    const todayTasks = state.tasks.filter((t) => t.dueDate === todayStr);
    const completedTodayAny = state.tasks.filter((t) => t.completed && t.completedAt && localDateStr(new Date(t.completedAt)) === todayStr).length;
    const taskPart = todayTasks.length
      ? (todayTasks.filter((t) => t.completed).length / todayTasks.length) * 25
      : (completedTodayAny > 0 ? 25 : 0);

    return Math.min(100, Math.round(studyPart + sessionPart + taskPart));
  }

  // Weekly Productivity % (last 7 days vs weekly goal)
  function calculateWeeklyProductivity(state) {
    const last7 = getLastNDaysStats(state, 7);
    const mins = last7.reduce((a, d) => a + d.minutes, 0);
    const target = Math.max(60, Number(state.settings.weeklyStudyGoalMinutes) || 1080);
    return Math.min(100, Math.round((mins / target) * 100));
  }

  // Achievement Badges Evaluator
  function getAchievements(state) {
    const totalStudyMins = state.sessions.filter((s) => s.completed).reduce((a, s) => a + (Number(s.durationMinutes) || 0), 0)
      + state.timerHistory.reduce((a, t) => a + (Number(t.durationMinutes) || 0), 0);
    const completedTasks = state.tasks.filter((t) => t.completed).length;
    const completedFocus = state.timerHistory.length;
    const streak = calculateStreak(state);
    const longestStreak = calculateLongestStreak(state);
    const completedGoals = state.goals.filter((g) => g.currentValue >= g.targetValue).length;
    const todayMins = getStudyMinutesForDate(state, localDateStr());
    const dailyGoal = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 180);

    const defs = [
      { id: 'first_bloom', title: 'First Bloom', desc: 'Complete your first study session or focus sprint', icon: 'flower-2', tone: 'peach', unlocked: totalStudyMins > 0, progress: totalStudyMins > 0 ? 100 : 0 },
      { id: 'task_starter', title: 'Task Tamer', desc: 'Check off 2 academic tasks', icon: 'check-circle-2', tone: 'sage', unlocked: completedTasks >= 2, progress: Math.min(100, Math.round((completedTasks / 2) * 100)) },
      { id: 'streak_3', title: 'Three-Day Spark', desc: 'Keep a 3-day study streak alive', icon: 'flame', tone: 'coral', unlocked: Math.max(streak, longestStreak) >= 3, progress: Math.min(100, Math.round((Math.max(streak, longestStreak) / 3) * 100)) },
      { id: 'streak_7', title: 'Golden Week', desc: 'Build a 7-day consistent study streak', icon: 'award', tone: 'butter', unlocked: Math.max(streak, longestStreak) >= 7, progress: Math.min(100, Math.round((Math.max(streak, longestStreak) / 7) * 100)) },
      { id: 'focus_5', title: 'Deep Focus Sprout', desc: 'Log 5 completed Pomodoro sprints', icon: 'timer', tone: 'sage', unlocked: completedFocus >= 5, progress: Math.min(100, Math.round((completedFocus / 5) * 100)) },
      { id: 'hours_20', title: 'Scholar in Bloom', desc: 'Log 20 total hours of study time', icon: 'book-open', tone: 'peach', unlocked: totalStudyMins >= 1200, progress: Math.min(100, Math.round((totalStudyMins / 1200) * 100)) },
      { id: 'daily_hit', title: 'Daily Goal Achiever', desc: 'Reach 100% of today’s study target', icon: 'target', tone: 'coral', unlocked: todayMins >= dailyGoal, progress: Math.min(100, Math.round((todayMins / dailyGoal) * 100)) },
      { id: 'goal_crusher', title: 'Milestone Maker', desc: 'Complete a custom academic goal', icon: 'trophy', tone: 'butter', unlocked: completedGoals >= 1, progress: completedGoals >= 1 ? 100 : 0 }
    ];
    return defs;
  }

  // Animated Number Count-Up
  function animateCount(el, target, formatter = (v) => String(Math.round(v)), duration = 550) {
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = formatter(target);
      return;
    }
    const startVal = Number(el.dataset.lastVal ?? 0);
    el.dataset.lastVal = String(target);
    const startTime = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (target - startVal) * eased;
      el.textContent = formatter(current);
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = formatter(target);
    }
    requestAnimationFrame(tick);
  }

  // Refresh Lucide icons safely
  function refreshIcons(root = document) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        global.lucide.createIcons({ root });
      } catch (e) {
        global.lucide.createIcons();
      }
    }
  }

  // Toast Manager with optional Undo action button
  function showToast(message, type = 'success', duration = 3400, action = null) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconName = type === 'error' ? 'alert-triangle'
      : type === 'info' ? 'sparkles'
      : 'check-circle-2';

    const effectiveDuration = action ? Math.max(duration, 5600) : duration;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <i data-lucide="${iconName}"></i>
      <span class="toast-msg">${escapeHtml(message)}</span>
      ${action?.label ? `<button type="button" class="toast-action-btn">${escapeHtml(action.label)}</button>` : ''}
      <button type="button" class="toast-close" aria-label="Close message">
        <i data-lucide="x"></i>
      </button>
    `;
    container.appendChild(toast);
    refreshIcons(toast);

    let removed = false;
    const removeToast = () => {
      if (removed) return;
      removed = true;
      toast.classList.add('leaving');
      setTimeout(() => toast.remove(), 240);
    };

    if (action?.onAction) {
      const actBtn = toast.querySelector('.toast-action-btn');
      actBtn?.addEventListener('click', () => {
        actBtn.disabled = true;
        action.onAction();
        removeToast();
      });
    }

    toast.querySelector('.toast-close').addEventListener('click', removeToast);
    setTimeout(removeToast, effectiveDuration);
  }

  // Web Audio gentle chime sound (zero external audio files!)
  let audioCtx = null;
  function playChime(enabled = true) {
    if (!enabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 warm chord
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.85);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.9);
      });
    } catch (e) {
      // Audio playback may be blocked before user gesture
    }
  }

  // Canvas Confetti Engine (warm StudyBloom palette)
  let confettiRunning = false;
  function fireConfetti(particleCount = 110) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ['#C97961', '#E7B49C', '#F3DDA6', '#B8C9AD', '#4C3932', '#4F6E42'];
    const particles = Array.from({ length: particleCount }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.25,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 12 - 5,
      size: 6 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.24,
      color: palette[Math.floor(Math.random() * palette.length)],
      shape: Math.random() > 0.35 ? 'rect' : 'circle',
      alpha: 1
    }));

    if (confettiRunning) return;
    confettiRunning = true;

    const gravity = 0.34;
    let frames = 0;

    function step() {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of particles) {
        p.vy += gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.rot += p.vrot;
        if (frames > 70) p.alpha -= 0.018;
        if (p.alpha <= 0 || p.y > canvas.height + 40) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (alive > 0 && frames < 220) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRunning = false;
      }
    }
    requestAnimationFrame(step);
  }

  // Animate progress bars and circular rings smoothly on view mount
  function animateProgressVisuals(root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bars = root.querySelectorAll('.progress-fill[data-target-width]');
    const rings = root.querySelectorAll('.ring-fg[data-target-offset]');
    if (reduced) {
      bars.forEach((b) => { b.style.width = b.dataset.targetWidth; });
      rings.forEach((r) => { r.style.strokeDashoffset = r.dataset.targetOffset; });
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bars.forEach((b) => { b.style.width = b.dataset.targetWidth; });
        rings.forEach((r) => { r.style.strokeDashoffset = r.dataset.targetOffset; });
      });
    });
  }

  // Reusable Modal Controller with smooth exit transition
  let modalCleanup = null;
  let modalCloseTimer = null;
  function openModal({ title, subtitle = '', contentHtml, onMount }) {
    const backdrop = document.getElementById('modalBackdrop');
    const titleEl = document.getElementById('modalTitle');
    const subEl = document.getElementById('modalSubtitle');
    const bodyEl = document.getElementById('modalBody');
    if (!backdrop || !bodyEl) return;

    if (modalCloseTimer) { clearTimeout(modalCloseTimer); modalCloseTimer = null; }
    backdrop.classList.remove('closing');

    titleEl.textContent = title;
    if (subtitle) {
      subEl.textContent = subtitle;
      subEl.hidden = false;
    } else {
      subEl.hidden = true;
    }
    bodyEl.innerHTML = contentHtml;
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
    refreshIcons(backdrop);

    if (typeof modalCleanup === 'function') modalCleanup();
    modalCleanup = typeof onMount === 'function' ? onMount(bodyEl, closeModal) : null;

    setTimeout(() => {
      const firstInput = bodyEl.querySelector('input:not([type="hidden"]), select, textarea');
      if (firstInput) firstInput.focus();
    }, 60);
  }

  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    if (!backdrop || backdrop.hidden || backdrop.classList.contains('closing')) return;
    backdrop.classList.add('closing');
    modalCloseTimer = setTimeout(() => {
      backdrop.hidden = true;
      backdrop.classList.remove('closing');
      backdrop.setAttribute('aria-hidden', 'true');
      modalCloseTimer = null;
    }, 185);
    if (typeof modalCleanup === 'function') {
      modalCleanup();
      modalCleanup = null;
    }
  }

  // Promise-based Confirmation Dialog with smooth exit transition
  function confirmDialog({ title = 'Are you sure?', message = 'This action cannot be undone.', confirmText = 'Delete', cancelText = 'Cancel', danger = true }) {
    return new Promise((resolve) => {
      const backdrop = document.getElementById('confirmBackdrop');
      const titleEl = document.getElementById('confirmTitle');
      const msgEl = document.getElementById('confirmMessage');
      const cancelBtn = document.getElementById('confirmCancelBtn');
      const acceptBtn = document.getElementById('confirmAcceptBtn');
      const iconWrap = document.getElementById('confirmIconWrap');

      backdrop.classList.remove('closing');
      titleEl.textContent = title;
      msgEl.textContent = message;
      cancelBtn.textContent = cancelText;
      acceptBtn.textContent = confirmText;
      acceptBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
      iconWrap.style.background = danger ? 'var(--danger-soft)' : 'var(--peach-soft)';
      iconWrap.style.color = danger ? 'var(--danger)' : 'var(--terracotta-text)';

      backdrop.hidden = false;
      backdrop.setAttribute('aria-hidden', 'false');
      refreshIcons(backdrop);

      let closed = false;
      const cleanup = (answer) => {
        if (closed) return;
        closed = true;
        cancelBtn.removeEventListener('click', onCancel);
        acceptBtn.removeEventListener('click', onAccept);
        backdrop.removeEventListener('click', onBack);
        backdrop.classList.add('closing');
        setTimeout(() => {
          backdrop.hidden = true;
          backdrop.classList.remove('closing');
          backdrop.setAttribute('aria-hidden', 'true');
          resolve(answer);
        }, 185);
      };
      const onCancel = () => cleanup(false);
      const onAccept = () => cleanup(true);
      const onBack = (e) => { if (e.target === backdrop) cleanup(false); };

      cancelBtn.addEventListener('click', onCancel);
      acceptBtn.addEventListener('click', onAccept);
      backdrop.addEventListener('click', onBack);
      acceptBtn.focus();
    });
  }

  // Empty state HTML helper
  function emptyStateHtml({ img, title, text, ctaLabel = '', ctaId = '', compact = false }) {
    return `
      <div class="empty-state ${compact ? 'compact' : ''}">
        <img src="../assets/images/${img}" alt="" loading="lazy" />
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(text)}</p>
        ${ctaLabel ? `<button type="button" class="btn btn-primary btn-sm" id="${escapeHtml(ctaId)}"><i data-lucide="plus"></i><span>${escapeHtml(ctaLabel)}</span></button>` : ''}
      </div>
    `;
  }

  global.StudyBloomUtils = {
    QUOTES,
    TIMER_MESSAGES,
    SUBJECT_SWATCHES,
    AVATAR_PRESETS,
    escapeHtml,
    formatHoursMinutes,
    formatHoursDecimal,
    formatTime12,
    parseLocalDate,
    formatReadableDate,
    daysUntil,
    getGreeting,
    getSubject,
    getInitials,
    renderAvatarHtml,
    findSessionOverlaps,
    getOverlappingSessionIds,
    getStudyMinutesForDate,
    getScheduledMinutesForDate,
    getSubjectMinutes,
    getLastNDaysStats,
    hasStudyActivityOnDate,
    calculateStreak,
    calculateLongestStreak,
    calculateDailyProductivityScore,
    calculateWeeklyProductivity,
    getAchievements,
    animateCount,
    refreshIcons,
    showToast,
    playChime,
    fireConfetti,
    animateProgressVisuals,
    openModal,
    closeModal,
    confirmDialog,
    emptyStateHtml
  };
})(window);
