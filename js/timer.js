/* ==========================================================================
   StudyBloom — Reliable Wall-Clock Pomodoro Timer (Persists Across Refresh)
   Zero drift · Paused time excluded · Duplicate-save lock · Tab-safe
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.StudyBloomStorage;
  const { localDateStr } = Storage;
  const U = global.StudyBloomUtils;

  const RING_RADIUS = 108;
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
    endTimestamp: null,
    completing: false,
    lastCompletedSessionToken: null
  };

  function getModeMinutes(state, mode) {
    const t = state?.settings?.timer || {};
    if (mode === 'short') return Math.max(1, Number(t.shortBreakMinutes) || 5);
    if (mode === 'long') return Math.max(1, Number(t.longBreakMinutes) || 15);
    if (mode === 'custom') return Math.max(1, Math.round(timer.durationSec / 60));
    return Math.max(1, Number(t.focusMinutes) || 25);
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function saveSnapshot() {
    Storage.saveTimerState({
      mode: timer.mode,
      durationSec: timer.durationSec,
      remainingSec: timer.running && timer.endTimestamp
        ? Math.max(0, (timer.endTimestamp - Date.now()) / 1000)
        : timer.remainingSec,
      running: timer.running,
      endTimestamp: timer.endTimestamp,
      subjectId: timer.subjectId || ''
    });
  }

  function updateDocumentTitleAndDot() {
    const dot = document.getElementById('navTimerDot');
    if (dot) dot.hidden = !timer.running;
    document.title = timer.running
      ? `${formatClock(timer.remainingSec)} · StudyBloom`
      : 'StudyBloom App — Student Study Workspace';
  }

  function updateRingDOM() {
    const clockEl = document.getElementById('timerDisplay');
    const fgEl = document.getElementById('timerRingFg');
    const playBtn = document.getElementById('timerPlayPauseBtn');
    const stageEl = document.querySelector('.timer-stage');
    if (stageEl) stageEl.classList.toggle('is-running', timer.running);
    if (clockEl) clockEl.textContent = formatClock(timer.remainingSec);
    if (fgEl) {
      const progress = Math.min(1, Math.max(0, 1 - (timer.remainingSec / Math.max(1, timer.durationSec))));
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

  function clearTicker() {
    if (timer.intervalId) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
    }
  }

  function stopInterval() {
    clearTicker();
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

  function completeSession(overrideMinutes = null, completionDate = null) {
    if (timer.completing) return;
    const token = timer.endTimestamp ? `end_${timer.endTimestamp}` : `manual_${Math.floor(Date.now() / 1000)}`;
    if (timer.lastCompletedSessionToken === token) return;

    timer.completing = true;
    timer.lastCompletedSessionToken = token;

    const app = timer.appRef;
    const finishedMode = timer.mode;
    const finishedDurationSec = timer.durationSec;
    const finishedSubjectId = timer.subjectId || '';

    stopInterval();
    Storage.clearTimerState();

    if (!app) {
      timer.completing = false;
      return;
    }

    U.playChime(app.state.settings.soundEnabled);

    if (finishedMode === 'focus' || finishedMode === 'custom') {
      const mins = overrideMinutes !== null
        ? Math.max(1, Math.round(overrideMinutes))
        : Math.max(1, Math.round(finishedDurationSec / 60));
      const validSubj = U.getSubject(app.state, finishedSubjectId);
      const todayNow = localDateStr();
      const dateStr = (completionDate && completionDate <= todayNow) ? completionDate : todayNow;

      // Cross-tab / duplicate-save guard using session token
      const alreadySaved = app.state.timerHistory.some((h) => h.sessionToken === token);
      if (!alreadySaved) {
        Storage.createRecord(app.state, 'timerHistory', {
          subjectId: validSubj ? validSubj.id : '',
          mode: 'focus',
          durationMinutes: mins,
          completedAt: new Date().toISOString(),
          date: dateStr,
          note: validSubj ? `Focus sprint · ${validSubj.name}` : 'Deep focus sprint',
          sessionToken: token
        });
      }

      U.fireConfetti(75);
      U.showToast(alreadySaved ? 'Focus sprint was already recorded.' : `Focus sprint complete! +${mins} min recorded.`, 'success', 4200);
      notifyBrowser('StudyBloom — Focus complete!', `Logged ${mins} minutes${validSubj ? ` for ${validSubj.name}` : ''}.`);
      timer.msgIndex = (timer.msgIndex + 1) % U.TIMER_MESSAGES.length;
      timer.remainingSec = timer.durationSec;
      app.commit({ checkGoals: true });
    } else {
      U.showToast('Break finished! Ready for your next focus sprint?', 'info', 4000);
      notifyBrowser('StudyBloom — Break finished', 'Time to gently return to your study desk.');
      timer.remainingSec = timer.durationSec;
      updateRingDOM();
    }

    timer.completing = false;
  }

  function startTicker() {
    clearTicker();
    timer.intervalId = setInterval(() => {
      if (!timer.running || !timer.endTimestamp) return;
      const left = Math.max(0, (timer.endTimestamp - Date.now()) / 1000);
      timer.remainingSec = left;
      updateRingDOM();
      if (left <= 0) {
        completeSession();
      }
    }, 250);
  }

  function startTimer(app) {
    timer.appRef = app;
    if (timer.running) return;
    if (timer.remainingSec <= 0) timer.remainingSec = timer.durationSec;
    timer.running = true;
    timer.endTimestamp = Date.now() + timer.remainingSec * 1000;
    timer.lastCompletedSessionToken = null;
    saveSnapshot();
    startTicker();
    updateRingDOM();
  }

  function pauseTimer() {
    if (!timer.running) return;
    const left = timer.endTimestamp ? Math.max(0, (timer.endTimestamp - Date.now()) / 1000) : timer.remainingSec;
    stopInterval();
    timer.remainingSec = left;
    saveSnapshot();
    updateRingDOM();
  }

  function resetTimer(state) {
    stopInterval();
    const mins = getModeMinutes(state, timer.mode);
    timer.durationSec = mins * 60;
    timer.remainingSec = timer.durationSec;
    Storage.clearTimerState();
    updateRingDOM();
  }

  function setMode(app, mode, customMins = null) {
    stopInterval();
    timer.mode = mode;
    const mins = mode === 'custom' && customMins
      ? Math.min(180, Math.max(1, Math.round(customMins)))
      : getModeMinutes(app.state, mode);
    timer.durationSec = mins * 60;
    timer.remainingSec = timer.durationSec;
    Storage.clearTimerState();
    render(document.getElementById('view-timer'), app);
  }

  function togglePlayPause(app) {
    if (timer.running) pauseTimer();
    else startTimer(app);
  }

  // Safely restore running or paused timer state after browser refresh
  function restore(app) {
    timer.appRef = app;
    const saved = Storage.loadTimerState();
    if (!saved) {
      const defMins = getModeMinutes(app.state, 'focus');
      timer.durationSec = defMins * 60;
      timer.remainingSec = defMins * 60;
      return;
    }

    timer.mode = ['focus', 'short', 'long', 'custom'].includes(saved.mode) ? saved.mode : 'focus';
    timer.durationSec = Math.max(60, Number(saved.durationSec) || getModeMinutes(app.state, timer.mode) * 60);
    timer.subjectId = saved.subjectId && U.getSubject(app.state, saved.subjectId) ? saved.subjectId : '';

    if (saved.running && Number(saved.endTimestamp) > 0) {
      const left = (Number(saved.endTimestamp) - Date.now()) / 1000;
      if (left <= 0) {
        // Timer finished while page was closed — record once using local finish date (clamped to today)
        timer.endTimestamp = Number(saved.endTimestamp);
        const rawFinish = localDateStr(new Date(Number(saved.endTimestamp)));
        const todayNow = localDateStr();
        const finishDate = rawFinish > todayNow ? todayNow : rawFinish;
        completeSession(null, finishDate);
      } else {
        timer.running = true;
        timer.endTimestamp = Number(saved.endTimestamp);
        timer.remainingSec = left;
        startTicker();
      }
    } else {
      timer.running = false;
      timer.endTimestamp = null;
      timer.remainingSec = Math.min(timer.durationSec, Math.max(0, Number(saved.remainingSec) || timer.durationSec));
    }
    updateDocumentTitleAndDot();
  }

  // Resync immediately when returning from another tab
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && timer.running && timer.endTimestamp) {
        const left = Math.max(0, (timer.endTimestamp - Date.now()) / 1000);
        timer.remainingSec = left;
        if (left <= 0) completeSession();
        else updateRingDOM();
      }
    });
  }

  function render(container, app) {
    if (!container) return;
    timer.appRef = app;
    const state = app.state;
    if (timer.subjectId && !U.getSubject(state, timer.subjectId)) {
      timer.subjectId = '';
    }

    const todayStr = localDateStr();
    const todayHistory = state.timerHistory.filter((t) => U.getTimerLocalDate(t) === todayStr && U.isValidDuration(t.durationMinutes));
    const allValidHistory = state.timerHistory.filter((t) => {
      const ds = U.getTimerLocalDate(t);
      return ds && ds <= todayStr && U.isValidDuration(t.durationMinutes);
    });
    const todayFocusMins = todayHistory.reduce((a, t) => a + Math.round(Number(t.durationMinutes)), 0);
    const totalFocusMins = allValidHistory.reduce((a, t) => a + Math.round(Number(t.durationMinutes)), 0);
    const recentLogs = [...allValidHistory]
      .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
      .slice(0, 7);

    const progress = Math.min(1, Math.max(0, 1 - (timer.remainingSec / Math.max(1, timer.durationSec))));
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
            <svg width="252" height="252" viewBox="0 0 252 252" aria-hidden="true">
              <circle class="ring-bg" cx="126" cy="126" r="${RING_RADIUS}" stroke-width="12"></circle>
              <circle id="timerRingFg" class="ring-fg" cx="126" cy="126" r="${RING_RADIUS}" stroke-width="12"
                stroke="${timer.mode === 'short' || timer.mode === 'long' ? '#4F6E42' : '#C97961'}"
                stroke-dasharray="${RING_CIRC.toFixed(2)}"
                stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
            </svg>
            <div class="ring-center">
              <div class="timer-display" id="timerDisplay" aria-live="off">${formatClock(timer.remainingSec)}</div>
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
            <label for="timerCustomMin">Custom (min):</label>
            <input type="number" class="input" id="timerCustomMin" min="1" max="180" value="${Math.round(timer.durationSec / 60)}" style="width:74px;padding:6px 8px;text-align:center;" />
            <button type="button" class="btn btn-secondary btn-sm" id="timerApplyCustomBtn">Apply</button>
            ${(timer.mode === 'focus' || timer.mode === 'custom') && timer.remainingSec < timer.durationSec - 60
              ? `<button type="button" class="btn btn-ghost btn-sm" id="timerLogEarlyBtn"><i data-lucide="check"></i>Save elapsed</button>`
              : ''}
          </div>

          <p class="timer-message" style="margin-top:14px;">“${U.escapeHtml(U.TIMER_MESSAGES[timer.msgIndex])}”</p>
          <p class="muted" style="font-size:0.8125rem;margin-top:10px;">Press <kbd class="kbd-hint">Space</kbd> to start or pause when viewing the timer. Active timers survive page refresh.</p>
        </section>

        <div style="display:flex;flex-direction:column;gap:16px;">
          <section class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Focus Summary</h2>
            <div class="goal-ring-stats" style="border-top:none;padding-top:0;">
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(todayFocusMins)}</strong>
                <span>Today (${todayHistory.length} sprint${todayHistory.length === 1 ? '' : 's'})</span>
              </div>
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(totalFocusMins)}</strong>
                <span>All time (${allValidHistory.length})</span>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Recent Focus Sessions</h2>
                <p class="card-subtitle">Saved automatically to your browser</p>
              </div>
            </div>
            ${recentLogs.length
              ? `<div class="item-list">${recentLogs.map((h) => {
                  const subj = U.getSubject(state, h.subjectId);
                  return `
                    <div class="session-row" style="padding:10px 12px;">
                      <span class="subj-dot" style="background:${subj?.color || '#C97961'};"></span>
                      <div class="item-body">
                        <div class="item-title" style="font-size:0.875rem;">${U.escapeHtml(subj?.name || 'General Focus')}</div>
                        <div class="item-meta">${U.formatReadableDate(h.date)} · ${h.durationMinutes} min sprint</div>
                      </div>
                      <span class="chip chip-done">+${h.durationMinutes}m</span>
                    </div>
                  `;
                }).join('')}</div>`
              : `<p class="muted" style="font-size:0.84375rem;">No focus sprints recorded yet. Complete your first session to see it logged here.</p>`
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
      saveSnapshot();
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
      U.showToast(`Custom timer set to ${Math.round(val)} minutes.`, 'info');
    });
    container.querySelector('#timerLogEarlyBtn')?.addEventListener('click', () => {
      const elapsedMins = Math.max(1, Math.round((timer.durationSec - timer.remainingSec) / 60));
      completeSession(elapsedMins);
    });

    updateDocumentTitleAndDot();
    U.refreshIcons(container);
  }

  global.StudyBloomTimer = { render, togglePlayPause, restore, isRunning: () => timer.running };
})(window);
