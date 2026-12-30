/* ==========================================================================
   StudyBloom — Pomodoro Study Timer View (Persistent Across View Switches)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  const RING_RADIUS = 138;
  const RING_CIRC = 2 * Math.PI * RING_RADIUS;

  const timer = {
    mode: 'focus', // 'focus' | 'short' | 'long' | 'custom'
    durationSec: 25 * 60,
    remainingSec: 25 * 60,
    running: false,
    intervalId: null,
    subjectId: '',
    msgIndex: 0,
    appRef: null,
    endTimestamp: null
  };

  function getModeMinutes(state, mode) {
    const t = state.settings.timer || {};
    if (mode === 'short') return Number(t.shortBreakMinutes) || 5;
    if (mode === 'long') return Number(t.longBreakMinutes) || 15;
    if (mode === 'custom') return Math.max(1, Math.round(timer.durationSec / 60));
    return Number(t.focusMinutes) || 25;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function updateDocumentTitleAndDot() {
    const dot = document.getElementById('navTimerDot');
    if (dot) dot.hidden = !timer.running;
    if (timer.running) {
      document.title = `${formatClock(timer.remainingSec)} · StudyBloom`;
    } else {
      document.title = 'StudyBloom App — Student Study Workspace';
    }
  }

  function updateRingDOM() {
    const clockEl = document.getElementById('timerDisplay');
    const fgEl = document.getElementById('timerRingFg');
    const playBtn = document.getElementById('timerPlayPauseBtn');
    const stageEl = document.querySelector('.timer-stage');
    if (stageEl) stageEl.classList.toggle('is-running', timer.running);
    if (clockEl) clockEl.textContent = formatClock(timer.remainingSec);
    if (fgEl) {
      const progress = 1 - (timer.remainingSec / Math.max(1, timer.durationSec));
      fgEl.style.strokeDashoffset = String(RING_CIRC * (1 - progress));
      fgEl.setAttribute('stroke', timer.mode === 'short' || timer.mode === 'long' ? '#4F6E42' : '#C97961');
    }
    if (playBtn) {
      playBtn.innerHTML = timer.running
        ? `<i data-lucide="pause"></i><span>Pause</span>`
        : `<i data-lucide="play"></i><span>${timer.remainingSec < timer.durationSec ? 'Resume' : 'Start Focus'}</span>`;
      U.refreshIcons(playBtn);
    }
    updateDocumentTitleAndDot();
  }

  function stopInterval() {
    if (timer.intervalId) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
    }
    timer.running = false;
    timer.endTimestamp = null;
  }

  function notifyBrowser(title, body) {
    const state = timer.appRef?.state;
    if (!state?.settings?.notificationsEnabled) return;
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: '../assets/icons/favicon.svg' });
      } catch (e) {}
    }
  }

  function completeSession(logMinutes = null) {
    const app = timer.appRef;
    stopInterval();
    if (!app) return;

    U.playChime(app.state.settings.soundEnabled);

    if (timer.mode === 'focus' || timer.mode === 'custom') {
      const mins = logMinutes !== null ? logMinutes : Math.max(1, Math.round(timer.durationSec / 60));
      const subj = U.getSubject(app.state, timer.subjectId);
      app.state.timerHistory.unshift({
        id: uid('tmr'),
        subjectId: timer.subjectId || '',
        mode: 'focus',
        durationMinutes: mins,
        completedAt: new Date().toISOString(),
        date: localDateStr(),
        note: subj ? `Focus sprint · ${subj.name}` : 'Deep focus sprint'
      });
      U.fireConfetti(75);
      U.showToast(`Focus sprint complete! +${mins} min recorded.`, 'success', 4200);
      notifyBrowser('StudyBloom — Focus complete!', `Wonderful focus! Logged ${mins} minutes${subj ? ` for ${subj.name}` : ''}.`);
      // Advance motivational message
      timer.msgIndex = (timer.msgIndex + 1) % U.TIMER_MESSAGES.length;
      timer.remainingSec = timer.durationSec;
      app.commit({ checkGoals: true });
    } else {
      U.showToast('Break finished! Ready for your next gentle focus sprint?', 'info', 4000);
      notifyBrowser('StudyBloom — Break finished', 'Time to gently return to your study desk.');
      timer.remainingSec = timer.durationSec;
      updateRingDOM();
    }
  }

  function startTimer(app) {
    timer.appRef = app;
    if (timer.running) return;
    timer.running = true;
    timer.endTimestamp = Date.now() + timer.remainingSec * 1000;
    timer.intervalId = setInterval(() => {
      const left = Math.max(0, (timer.endTimestamp - Date.now()) / 1000);
      timer.remainingSec = left;
      updateRingDOM();
      if (left <= 0) {
        completeSession();
      }
    }, 250);
    updateRingDOM();
  }

  function pauseTimer() {
    if (!timer.running) return;
    const left = Math.max(0, (timer.endTimestamp - Date.now()) / 1000);
    stopInterval();
    timer.remainingSec = left;
    updateRingDOM();
  }

  function resetTimer(state) {
    stopInterval();
    const mins = getModeMinutes(state, timer.mode);
    timer.durationSec = mins * 60;
    timer.remainingSec = timer.durationSec;
    updateRingDOM();
  }

  function setMode(app, mode, customMins = null) {
    stopInterval();
    timer.mode = mode;
    const mins = mode === 'custom' && customMins ? Math.min(180, Math.max(1, customMins)) : getModeMinutes(app.state, mode);
    timer.durationSec = mins * 60;
    timer.remainingSec = timer.durationSec;
    render(document.getElementById('view-timer'), app);
  }

  function togglePlayPause(app) {
    if (timer.running) pauseTimer();
    else startTimer(app);
  }

  // Keep timer accurate immediately when student returns from another browser tab
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && timer.running && timer.endTimestamp) {
        const left = Math.max(0, (timer.endTimestamp - Date.now()) / 1000);
        timer.remainingSec = left;
        if (left <= 0) {
          completeSession();
        } else {
          updateRingDOM();
        }
      }
    });
  }

  function render(container, app) {
    timer.appRef = app;
    const state = app.state;
    if (!timer.subjectId && state.subjects.length) {
      timer.subjectId = state.subjects[0].id;
    }

    const todayStr = localDateStr();
    const todayHistory = state.timerHistory.filter((t) => t.date === todayStr);
    const todayFocusMins = todayHistory.reduce((a, t) => a + (Number(t.durationMinutes) || 0), 0);
    const totalFocusMins = state.timerHistory.reduce((a, t) => a + (Number(t.durationMinutes) || 0), 0);
    const recentLogs = state.timerHistory.slice(0, 7);

    const progress = 1 - (timer.remainingSec / Math.max(1, timer.durationSec));
    const dashOffset = RING_CIRC * (1 - progress);
    const modeLabel = timer.mode === 'short' ? 'Short Break'
      : timer.mode === 'long' ? 'Long Break'
      : timer.mode === 'custom' ? 'Custom Focus'
      : 'Focus Session';

    container.innerHTML = `
      <div class="timer-layout">
        <section class="timer-stage ${timer.running ? 'is-running' : ''}">
          <div class="segmented-control" role="tablist" aria-label="Timer modes">
            <button type="button" class="seg-btn ${timer.mode === 'focus' ? 'active' : ''}" data-tmr-mode="focus">Focus (${state.settings.timer.focusMinutes}m)</button>
            <button type="button" class="seg-btn ${timer.mode === 'short' ? 'active' : ''}" data-tmr-mode="short">Short (${state.settings.timer.shortBreakMinutes}m)</button>
            <button type="button" class="seg-btn ${timer.mode === 'long' ? 'active' : ''}" data-tmr-mode="long">Long (${state.settings.timer.longBreakMinutes}m)</button>
          </div>

          <div class="timer-ring-wrap circular-ring">
            <svg width="316" height="316" viewBox="0 0 316 316">
              <circle class="ring-bg" cx="158" cy="158" r="${RING_RADIUS}" stroke-width="16"></circle>
              <circle id="timerRingFg" class="ring-fg" cx="158" cy="158" r="${RING_RADIUS}" stroke-width="16"
                stroke="${timer.mode === 'short' || timer.mode === 'long' ? '#4F6E42' : '#C97961'}"
                stroke-dasharray="${RING_CIRC.toFixed(2)}"
                stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
            </svg>
            <div class="ring-center">
              <div class="timer-display" id="timerDisplay">${formatClock(timer.remainingSec)}</div>
              <div class="timer-mode-label">${modeLabel}</div>
            </div>
          </div>

          <div class="timer-subject-row">
            <label class="form-label" for="timerSubjectSel" style="margin:0;">Subject:</label>
            <select class="select" id="timerSubjectSel" style="max-width:240px;">
              <option value="">General Focus</option>
              ${state.subjects.map((s) => `<option value="${s.id}" ${timer.subjectId === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>

          <div class="timer-controls">
            <button type="button" class="btn btn-primary btn-lg" id="timerPlayPauseBtn">
              <i data-lucide="${timer.running ? 'pause' : 'play'}"></i>
              <span>${timer.running ? 'Pause' : (timer.remainingSec < timer.durationSec ? 'Resume' : 'Start Focus')}</span>
            </button>
            <button type="button" class="btn btn-ghost" id="timerResetBtn" title="Reset timer"><i data-lucide="rotate-ccw"></i><span>Reset</span></button>
            <button type="button" class="btn btn-sage" id="timerSoundBtn" title="Toggle completion sound">
              <i data-lucide="${state.settings.soundEnabled ? 'volume-2' : 'volume-x'}"></i>
              <span>${state.settings.soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>

          <div class="custom-duration-row">
            <span>Custom (min):</span>
            <input type="number" class="input" id="timerCustomMin" min="1" max="180" value="${Math.round(timer.durationSec / 60)}" style="width:76px;padding:6px 10px;text-align:center;" />
            <button type="button" class="btn btn-secondary btn-sm" id="timerApplyCustomBtn">Apply</button>
            ${(timer.mode === 'focus' || timer.mode === 'custom') && timer.remainingSec < timer.durationSec - 30
              ? `<button type="button" class="btn btn-ghost btn-sm" id="timerLogEarlyBtn"><i data-lucide="check"></i>Log elapsed</button>`
              : ''}
          </div>

          <p class="timer-message" style="margin-top:20px;">“${U.escapeHtml(U.TIMER_MESSAGES[timer.msgIndex])}”</p>
          <p class="muted" style="font-size:0.9rem;margin-top:12px;">Tip: Press <kbd class="kbd-hint">Space</kbd> to start or pause when viewing the timer.</p>
        </section>

        <div style="display:flex;flex-direction:column;gap:20px;">
          <section class="card">
            <h2 class="card-title" style="margin-bottom:14px;">Focus Summary</h2>
            <div class="goal-ring-stats" style="border-top:none;padding-top:0;">
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(todayFocusMins)}</strong>
                <span>Focused today (${todayHistory.length} sprints)</span>
              </div>
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(totalFocusMins)}</strong>
                <span>All-time (${state.timerHistory.length} sprints)</span>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Recent Focus Sessions</h2>
                <p class="card-subtitle">Automatically synced to Subjects &amp; Analytics</p>
              </div>
            </div>
            ${recentLogs.length
              ? `<div class="item-list">${recentLogs.map((h) => {
                  const subj = U.getSubject(state, h.subjectId);
                  return `
                    <div class="session-row" style="padding:13px 15px;">
                      <span class="subj-dot" style="background:${subj?.color || '#D98770'};"></span>
                      <div class="item-body">
                        <div class="item-title" style="font-size:1rem;">${U.escapeHtml(subj?.name || 'General Focus')}</div>
                        <div class="item-meta">${U.formatReadableDate(h.date)} · ${h.durationMinutes} min sprint</div>
                      </div>
                      <span class="chip chip-done">+${h.durationMinutes}m</span>
                    </div>
                  `;
                }).join('')}</div>`
              : `<p class="muted" style="font-size:0.95rem;">Complete your first focus sprint to see your calm momentum log here.</p>`
            }
          </section>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-tmr-mode]').forEach((b) => {
      b.addEventListener('click', () => setMode(app, b.dataset.tmrMode));
    });
    container.querySelector('#timerSubjectSel')?.addEventListener('change', (e) => {
      timer.subjectId = e.target.value;
    });
    container.querySelector('#timerPlayPauseBtn')?.addEventListener('click', () => togglePlayPause(app));
    container.querySelector('#timerResetBtn')?.addEventListener('click', () => resetTimer(state));
    container.querySelector('#timerSoundBtn')?.addEventListener('click', () => {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      if (state.settings.soundEnabled) U.playChime(true);
      U.showToast(state.settings.soundEnabled ? 'Completion chime enabled.' : 'Completion chime muted.', 'info');
      app.persistOnly();
      render(container, app);
    });
    container.querySelector('#timerApplyCustomBtn')?.addEventListener('click', () => {
      const val = Number(container.querySelector('#timerCustomMin').value);
      if (!val || val < 1 || val > 180) {
        U.showToast('Please enter a duration between 1 and 180 minutes.', 'error');
        return;
      }
      setMode(app, 'custom', val);
      U.showToast(`Custom timer set to ${val} minutes.`, 'info');
    });
    container.querySelector('#timerLogEarlyBtn')?.addEventListener('click', () => {
      const elapsedMins = Math.max(1, Math.round((timer.durationSec - timer.remainingSec) / 60));
      completeSession(elapsedMins);
    });

    updateDocumentTitleAndDot();
    U.refreshIcons(container);
  }

  global.StudyBloomTimer = { render, togglePlayPause, isRunning: () => timer.running };
})(window);
