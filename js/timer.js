/* ==========================================================================
   StudyBloom — Reliable Wall-Clock Pomodoro Timer & Auto Progress Recording
   Exact durationSeconds · Paused time excluded · Zero incomplete/break saves
   Triple duplicate-save guard · Persists across refresh & tab switches
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.StudyBloomStorage;
  const { localDateStr, uid } = Storage;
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
    startedAt: null,
    sessionToken: null,
    completing: false,
    lastCompletedSessionToken: null,
    lastClockText: '',
    lastPlayKey: '',
    lastRunningState: null,
    lastActiveLabel: ''
  };
  let subjectPickerDocBound = false;

  function isFocusMode(mode) {
    return mode === 'focus' || mode === 'custom';
  }

  function getSelectedSubject(state) {
    return timer.subjectId ? U.getSubject(state, timer.subjectId) : null;
  }

  function getActiveSessionLabel(state) {
    if (timer.mode === 'short') return 'Short Break';
    if (timer.mode === 'long') return 'Long Break';
    const subj = getSelectedSubject(state);
    if (subj) {
      return timer.mode === 'custom' ? `${subj.name} · Custom Focus` : `${subj.name} Focus Session`;
    }
    return timer.mode === 'custom' ? 'Custom Focus · General Focus' : 'General Focus';
  }

  function emitSubjectMotion(eventName, detail = {}) {
    if (typeof document === 'undefined' || typeof CustomEvent !== 'function') return;
    try {
      document.dispatchEvent(new CustomEvent(eventName, { detail }));
    } catch (e) {}
  }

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

  function formatDurationExact(totalSec) {
    const s = Math.max(0, Math.round(totalSec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return rem > 0 ? `${h}h ${m}m ${rem}s` : (m > 0 ? `${h}h ${m}m` : `${h}h`);
    if (m > 0) return rem > 0 ? `${m}m ${rem}s` : `${m} minute${m === 1 ? '' : 's'}`;
    return `${rem} second${rem === 1 ? '' : 's'}`;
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
      startedAt: timer.startedAt,
      sessionToken: timer.sessionToken,
      subjectId: timer.subjectId || ''
    });
  }

  function updateDocumentTitleAndDot() {
    const dot = document.getElementById('navTimerDot');
    if (dot && dot.hidden === timer.running) dot.hidden = !timer.running;
    const state = timer.appRef?.state;
    const subj = state && isFocusMode(timer.mode) ? getSelectedSubject(state) : null;
    const nextTitle = timer.running
      ? (subj ? `${formatClock(timer.remainingSec)} · ${subj.name} · StudyBloom` : `${formatClock(timer.remainingSec)} · StudyBloom`)
      : 'StudyBloom App — Student Study Workspace';
    if (document.title !== nextTitle) document.title = nextTitle;
  }

  function syncActiveSessionUI(state, force = false) {
    const pill = document.getElementById('timerActiveSessionPill');
    const dot = document.getElementById('timerActiveSessionDot');
    const txt = document.getElementById('timerActiveSessionText');
    const label = getActiveSessionLabel(state);
    const subj = getSelectedSubject(state);
    const focus = isFocusMode(timer.mode);
    const accent = focus ? (subj?.color || '#C97961') : '#4F6E42';

    if (pill && (force || timer.lastActiveLabel !== label)) {
      pill.classList.toggle('has-subject', Boolean(focus && subj));
      pill.classList.toggle('is-break', !focus);
      if (pill.style && typeof pill.style.setProperty === 'function') {
        pill.style.setProperty('--subj-color', accent);
      }
      if (dot && dot.style) dot.style.background = accent;
      if (txt) txt.textContent = label;
      timer.lastActiveLabel = label;
    }
  }

  function syncSubjectPickerUI(state, emitHighlight = false) {
    const subj = getSelectedSubject(state);
    const accent = subj?.color || '#C97961';
    const focus = isFocusMode(timer.mode);
    const trigger = document.getElementById('timerSubjectTrigger');
    const triggerDot = document.getElementById('timerSubjectTriggerDot');
    const triggerName = document.getElementById('timerSubjectTriggerName');
    const triggerTag = document.getElementById('timerSubjectTriggerTag');
    const sel = document.getElementById('timerSubjectSel');
    const menu = document.getElementById('timerSubjectMenu');

    if (sel) sel.value = subj ? subj.id : '';
    if (trigger) {
      trigger.classList.toggle('has-subject', Boolean(subj));
      if (trigger.style && typeof trigger.style.setProperty === 'function') {
        trigger.style.setProperty('--subj-color', accent);
      }
      trigger.setAttribute('aria-label', `Study subject: ${subj ? subj.name : 'General Focus'}`);
    }
    if (triggerDot && triggerDot.style) triggerDot.style.background = accent;
    if (triggerName) triggerName.textContent = subj ? subj.name : 'General Focus';
    if (triggerTag) {
      triggerTag.textContent = subj ? (focus ? 'Selected' : 'Next focus') : 'Default';
      triggerTag.classList.toggle('is-active', Boolean(subj));
    }
    if (menu && typeof menu.querySelectorAll === 'function') {
      menu.querySelectorAll('[data-tmr-subj-opt]').forEach((opt) => {
        const val = opt.dataset?.tmrSubjOpt || '';
        const isSel = val === (subj ? subj.id : '');
        opt.classList?.toggle('is-selected', isSel);
        opt.setAttribute?.('aria-selected', String(isSel));
      });
    }
    syncActiveSessionUI(state, true);
    updateDocumentTitleAndDot();
    if (emitHighlight) {
      emitSubjectMotion('sb:timer-subject-change', { hasSubject: Boolean(subj) });
    }
  }

  function setSubjectMenuOpen(open, focusSelected = false) {
    const picker = document.querySelector?.('.timer-subject-picker');
    const trigger = document.getElementById('timerSubjectTrigger');
    const menu = document.getElementById('timerSubjectMenu');
    if (!trigger || !menu) return;
    const next = Boolean(open);
    const wasOpen = !menu.hidden;
    menu.hidden = !next;
    trigger.setAttribute('aria-expanded', String(next));
    picker?.classList?.toggle('is-open', next);
    if (next && !wasOpen) {
      emitSubjectMotion('sb:timer-subject-menu', { open: true });
      if (focusSelected && typeof menu.querySelector === 'function') {
        const activeOpt = menu.querySelector('.timer-subject-option.is-selected') || menu.querySelector('[data-tmr-subj-opt]');
        if (activeOpt && typeof activeOpt.focus === 'function') activeOpt.focus();
      }
    }
  }

  function bindSubjectPickerGlobals() {
    if (subjectPickerDocBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    subjectPickerDocBound = true;
    document.addEventListener('click', (e) => {
      const menu = document.getElementById('timerSubjectMenu');
      if (!menu || menu.hidden) return;
      const inPicker = e.target?.closest?.('.timer-subject-picker');
      if (!inPicker) setSubjectMenuOpen(false);
    });
  }

  function selectSubject(app, rawSubjectId, opts = {}) {
    const state = app.state;
    const valid = rawSubjectId ? U.getSubject(state, rawSubjectId) : null;
    timer.subjectId = valid ? valid.id : '';
    saveSnapshot();
    syncSubjectPickerUI(state, opts.animate !== false);
    if (opts.closeMenu) {
      setSubjectMenuOpen(false);
      if (opts.restoreFocus) {
        const trigger = document.getElementById('timerSubjectTrigger');
        trigger?.focus?.();
      }
    }
  }

  function updateRingDOM(force = false) {
    const clockEl = document.getElementById('timerDisplay');
    const fgEl = document.getElementById('timerRingFg');
    const playBtn = document.getElementById('timerPlayPauseBtn');
    const stageEl = document.querySelector('.timer-stage');
    const clockText = formatClock(timer.remainingSec);
    const runningChanged = timer.lastRunningState !== timer.running;

    if (stageEl && (force || runningChanged)) {
      stageEl.classList.toggle('is-running', timer.running);
      timer.lastRunningState = timer.running;
    }
    if (clockEl && (force || timer.lastClockText !== clockText)) {
      clockEl.textContent = clockText;
    }
    if (fgEl) {
      const progress = Math.min(1, Math.max(0, 1 - (timer.remainingSec / Math.max(1, timer.durationSec))));
      fgEl.style.strokeDashoffset = String(RING_CIRC * (1 - progress));
      const strokeColor = isFocusMode(timer.mode) ? '#C97961' : '#4F6E42';
      if (force || fgEl.getAttribute('stroke') !== strokeColor) {
        fgEl.setAttribute('stroke', strokeColor);
      }
    }
    if (playBtn) {
      const startLabel = isFocusMode(timer.mode) ? 'Start Focus' : 'Start Break';
      const label = timer.running ? 'Pause' : (timer.remainingSec < timer.durationSec ? 'Resume' : startLabel);
      const icon = timer.running ? 'pause' : 'play';
      const playKey = `${icon}:${label}`;
      // Avoid rebuilding DOM & re-running lucide SVG parsing every tick!
      if (force || timer.lastPlayKey !== playKey) {
        playBtn.innerHTML = `<i data-lucide="${icon}"></i><span>${label}</span>`;
        U.refreshIcons(playBtn);
        timer.lastPlayKey = playKey;
      }
    }
    if (force) {
      syncActiveSessionUI(timer.appRef?.state, true);
    }
    if (force || runningChanged || timer.lastClockText !== clockText) {
      timer.lastClockText = clockText;
      updateDocumentTitleAndDot();
    }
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

  function showCompletionModal(app, info) {
    // Do not overlay onboarding gate
    const welcome = document.getElementById('welcomeBackdrop');
    if (welcome && !welcome.hidden) return;
    if (typeof U.openModal !== 'function') return;

    const { durationText, subjectName, todayTotalText, activeDaysCount, streak } = info;
    U.openModal({
      title: 'Focus session completed!',
      subtitle: `Great work! You completed ${durationText} of focused study.`,
      contentHtml: `
        <div class="goal-ring-stats" style="margin-bottom:14px;">
          <div class="mini-metric">
            <strong>${U.escapeHtml(durationText)}</strong>
            <span>${subjectName ? U.escapeHtml(subjectName) : 'General Focus'}</span>
          </div>
          <div class="mini-metric">
            <strong>${U.escapeHtml(todayTotalText)}</strong>
            <span>Today’s total (${streak}d streak · ${activeDaysCount} active day${activeDaysCount === 1 ? '' : 's'})</span>
          </div>
        </div>
        <p class="muted" style="font-size:0.875rem;margin-bottom:16px;">Your progress, analytics, and Study Consistency Calendar have been updated automatically. Take a calm breath before your next step.</p>
        <div class="form-actions" style="justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:0;">
          <button type="button" class="btn btn-ghost" id="tmrDoneClose">Close</button>
          <button type="button" class="btn btn-sage" id="tmrDoneBreak"><i data-lucide="coffee"></i><span>Start Short Break</span></button>
          <button type="button" class="btn btn-primary" id="tmrDoneAgain"><i data-lucide="play"></i><span>Start Another Focus</span></button>
        </div>
      `,
      onMount(bodyEl, close) {
        bodyEl.querySelector('#tmrDoneClose')?.addEventListener('click', close);
        bodyEl.querySelector('#tmrDoneBreak')?.addEventListener('click', () => {
          close();
          setMode(app, 'short');
          startTimer(app);
        });
        bodyEl.querySelector('#tmrDoneAgain')?.addEventListener('click', () => {
          close();
          setMode(app, 'focus');
          startTimer(app);
        });
      }
    });
  }

  // Only ever called when a running timer reaches 0 naturally (never for paused/reset/incomplete runs)
  function completeSession(completedTimestampMs = null) {
    if (timer.completing) return;
    const token = timer.sessionToken || (timer.endTimestamp ? `end_${timer.endTimestamp}` : `fs_${uid('tok')}`);
    if (timer.lastCompletedSessionToken === token) return;

    timer.completing = true;
    timer.lastCompletedSessionToken = token;

    const app = timer.appRef;
    const finishedMode = timer.mode;
    const finishedDurationSec = Math.max(1, Math.round(timer.durationSec));
    const finishedSubjectId = timer.subjectId || '';
    const finishedStartedAt = timer.startedAt || new Date(Date.now() - finishedDurationSec * 1000).toISOString();
    const completedMs = Number(completedTimestampMs) || timer.endTimestamp || Date.now();
    const completedAtIso = new Date(completedMs).toISOString();

    stopInterval();
    timer.startedAt = null;
    timer.sessionToken = null;
    Storage.clearTimerState();

    if (!app) {
      timer.completing = false;
      return;
    }

    U.playChime(app.state.settings.soundEnabled);

    if (isFocusMode(finishedMode)) {
      const validSubj = U.getSubject(app.state, finishedSubjectId);
      const todayNow = localDateStr();
      const rawLocalDate = localDateStr(new Date(completedMs));
      const studyDate = rawLocalDate > todayNow ? todayNow : rawLocalDate;

      // Triple duplicate-save guard: sessionToken check inside saved history
      const alreadySaved = app.state.timerHistory.some((h) => h.sessionToken === token);
      if (!alreadySaved) {
        Storage.createRecord(app.state, 'timerHistory', {
          type: 'focus',
          mode: 'focus',
          status: 'completed',
          startedAt: finishedStartedAt,
          completedAt: completedAtIso,
          durationSeconds: finishedDurationSec,
          durationMinutes: finishedDurationSec / 60,
          subjectId: validSubj ? validSubj.id : '',
          subjectName: validSubj ? validSubj.name : '',
          studyDate,
          date: studyDate,
          note: validSubj ? `Focus session · ${validSubj.name}` : 'Focus session',
          sessionToken: token
        });
      }

      const durationText = formatDurationExact(finishedDurationSec);
      timer.msgIndex = (timer.msgIndex + 1) % U.TIMER_MESSAGES.length;
      timer.remainingSec = timer.durationSec;

      if (!alreadySaved) {
        U.fireConfetti(75);
        app.commit({ checkGoals: true });
        notifyBrowser('StudyBloom — Focus complete!', `Logged ${durationText}${validSubj ? ` for ${validSubj.name}` : ''}.`);
        U.showToast(`Focus session completed! +${durationText} recorded.`, 'success', 4200);

        const idx = U.buildActivityIndex(app.state);
        const todayTotalMins = U.getStudyMinutesForDate(app.state, idx.todayStr, idx);
        showCompletionModal(app, {
          durationText,
          subjectName: validSubj?.name || '',
          todayTotalText: U.formatHoursMinutes(todayTotalMins),
          activeDaysCount: U.getActiveStudyDaysCount(app.state, null, idx),
          streak: U.calculateStreak(app.state, idx)
        });
      } else {
        updateRingDOM();
        U.showToast('Focus session was already recorded.', 'info', 3400);
      }
    } else {
      // Break finished — NEVER record break time as study progress!
      U.showToast('Break finished! Ready for your next focus session?', 'info', 4000);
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
        completeSession(timer.endTimestamp);
      }
    }, 500);
  }

  function startTimer(app) {
    timer.appRef = app;
    if (timer.running) return;
    if (timer.remainingSec <= 0 || timer.remainingSec >= timer.durationSec) {
      // Fresh session: assign new unique token and start timestamp
      timer.remainingSec = timer.durationSec;
      timer.startedAt = new Date().toISOString();
      timer.sessionToken = `fs_${uid('tok')}`;
      timer.lastCompletedSessionToken = null;
    } else if (!timer.sessionToken) {
      timer.sessionToken = `fs_${uid('tok')}`;
      timer.startedAt = timer.startedAt || new Date().toISOString();
    }
    timer.running = true;
    timer.endTimestamp = Date.now() + timer.remainingSec * 1000;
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
    timer.startedAt = null;
    timer.sessionToken = null;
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
    timer.startedAt = null;
    timer.sessionToken = null;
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
    timer.startedAt = typeof saved.startedAt === 'string' ? saved.startedAt : null;
    timer.sessionToken = typeof saved.sessionToken === 'string' ? saved.sessionToken : null;

    if (saved.running && Number(saved.endTimestamp) > 0) {
      const left = (Number(saved.endTimestamp) - Date.now()) / 1000;
      if (left <= 0) {
        timer.endTimestamp = Number(saved.endTimestamp);
        completeSession(Number(saved.endTimestamp));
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
        if (left <= 0) completeSession(timer.endTimestamp);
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
      saveSnapshot();
    }
    const selectedSubj = getSelectedSubject(state);
    const activeAccent = isFocusMode(timer.mode) ? (selectedSubj?.color || '#C97961') : '#4F6E42';
    const activeSessionLabel = getActiveSessionLabel(state);

    const todayStr = localDateStr();
    const seen = new Set();
    const seenTok = new Set();
    const allValidHistory = [];
    for (const t of state.timerHistory) {
      if (!t || typeof t.id !== 'string' || seen.has(t.id)) continue;
      if (!U.isCompletedFocusEntry(t)) continue;
      if (t.sessionToken) {
        if (seenTok.has(t.sessionToken)) continue;
        seenTok.add(t.sessionToken);
      }
      const ds = U.getTimerLocalDate(t);
      const secs = U.getTimerDurationSeconds(t);
      if (!ds || ds > todayStr || secs <= 0) continue;
      seen.add(t.id);
      allValidHistory.push({ ...t, _date: ds, _secs: secs });
    }
    const todayHistory = allValidHistory.filter((t) => t._date === todayStr);
    const todayFocusSecs = todayHistory.reduce((a, t) => a + t._secs, 0);
    const totalFocusSecs = allValidHistory.reduce((a, t) => a + t._secs, 0);
    const recentLogs = [...allValidHistory]
      .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
      .slice(0, 7);

    const progress = Math.min(1, Math.max(0, 1 - (timer.remainingSec / Math.max(1, timer.durationSec))));
    const dashOffset = RING_CIRC * (1 - progress);
    const modeLabel = timer.mode === 'short' ? 'Short Break'
      : timer.mode === 'long' ? 'Long Break'
      : timer.mode === 'custom' ? 'Custom Focus'
      : 'Focus Session';
    const startLabel = isFocusMode(timer.mode) ? 'Start Focus' : 'Start Break';

    container.innerHTML = `
      <div class="timer-layout">
        <section class="timer-stage ${timer.running ? 'is-running' : ''}">
          <div class="segmented-control" role="tablist" aria-label="Timer modes">
            <button type="button" class="seg-btn ${timer.mode === 'focus' ? 'active' : ''}" data-tmr-mode="focus">Focus (${state.settings.timer.focusMinutes}m)</button>
            <button type="button" class="seg-btn ${timer.mode === 'short' ? 'active' : ''}" data-tmr-mode="short">Short (${state.settings.timer.shortBreakMinutes}m)</button>
            <button type="button" class="seg-btn ${timer.mode === 'long' ? 'active' : ''}" data-tmr-mode="long">Long (${state.settings.timer.longBreakMinutes}m)</button>
          </div>

          <div class="timer-active-session ${isFocusMode(timer.mode) && selectedSubj ? 'has-subject' : ''} ${!isFocusMode(timer.mode) ? 'is-break' : ''}" id="timerActiveSessionPill" style="--subj-color:${activeAccent};" aria-live="polite">
            <span class="timer-active-session-dot" id="timerActiveSessionDot" style="background:${activeAccent};" aria-hidden="true"></span>
            <span class="timer-active-session-text" id="timerActiveSessionText">${U.escapeHtml(activeSessionLabel)}</span>
          </div>

          <div class="timer-ring-wrap circular-ring">
            <svg width="252" height="252" viewBox="0 0 252 252" aria-hidden="true">
              <circle class="ring-bg" cx="126" cy="126" r="${RING_RADIUS}" stroke-width="12"></circle>
              <circle id="timerRingFg" class="ring-fg" cx="126" cy="126" r="${RING_RADIUS}" stroke-width="12"
                stroke="${isFocusMode(timer.mode) ? '#C97961' : '#4F6E42'}"
                stroke-dasharray="${RING_CIRC.toFixed(2)}"
                stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
            </svg>
            <div class="ring-center">
              <div class="timer-display" id="timerDisplay" aria-live="off">${formatClock(timer.remainingSec)}</div>
              <div class="timer-mode-label">${modeLabel}</div>
            </div>
          </div>

          <div class="timer-subject-row">
            <label class="timer-subject-label" for="timerSubjectSel">Study Subject</label>
            <div class="timer-subject-picker">
              <button type="button" class="timer-subject-trigger ${selectedSubj ? 'has-subject' : ''}" id="timerSubjectTrigger" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="timerSubjectMenu" aria-label="Study subject: ${U.escapeHtml(selectedSubj ? selectedSubj.name : 'General Focus')}" style="--subj-color:${selectedSubj?.color || '#C97961'};">
                <span class="timer-subject-dot" id="timerSubjectTriggerDot" style="background:${selectedSubj?.color || '#C97961'};" aria-hidden="true"></span>
                <span class="timer-subject-trigger-name" id="timerSubjectTriggerName">${U.escapeHtml(selectedSubj ? selectedSubj.name : 'General Focus')}</span>
                <span class="timer-subject-tag ${selectedSubj ? 'is-active' : ''}" id="timerSubjectTriggerTag">${selectedSubj ? (isFocusMode(timer.mode) ? 'Selected' : 'Next focus') : 'Default'}</span>
                <span class="timer-subject-chevron" aria-hidden="true"><i data-lucide="chevron-down"></i></span>
              </button>
              <div class="timer-subject-menu" id="timerSubjectMenu" role="listbox" aria-label="Select a study subject" hidden>
                <button type="button" class="timer-subject-option ${!selectedSubj ? 'is-selected' : ''}" role="option" data-tmr-subj-opt="" aria-selected="${!selectedSubj ? 'true' : 'false'}" style="--subj-color:#C97961;">
                  <span class="timer-subject-dot" style="background:#C97961;" aria-hidden="true"></span>
                  <span class="timer-subject-option-name">General Focus</span>
                  <span class="timer-subject-option-meta">Default</span>
                  <span class="timer-subject-check" aria-hidden="true"><i data-lucide="check"></i></span>
                </button>
                ${state.subjects.map((s) => {
                  const isSel = selectedSubj?.id === s.id;
                  return `
                    <button type="button" class="timer-subject-option ${isSel ? 'is-selected' : ''}" role="option" data-tmr-subj-opt="${U.escapeHtml(s.id)}" aria-selected="${isSel ? 'true' : 'false'}" style="--subj-color:${s.color};">
                      <span class="timer-subject-dot" style="background:${s.color};" aria-hidden="true"></span>
                      <span class="timer-subject-option-name">${U.escapeHtml(s.name)}</span>
                      <span class="timer-subject-check" aria-hidden="true"><i data-lucide="check"></i></span>
                    </button>
                  `;
                }).join('')}
              </div>
              <select class="timer-subject-native-sync" id="timerSubjectSel" tabindex="-1" aria-hidden="true">
                <option value="">General Focus</option>
                ${state.subjects.map((s) => `<option value="${U.escapeHtml(s.id)}" ${timer.subjectId === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
            ${state.subjects.length === 0 ? `<p class="timer-subject-empty">No subjects yet. Add a subject to start tracking your study sessions.</p>` : ''}
          </div>

          <div class="timer-controls">
            <button type="button" class="btn btn-primary btn-lg" id="timerPlayPauseBtn">
              <i data-lucide="${timer.running ? 'pause' : 'play'}"></i>
              <span>${timer.running ? 'Pause' : (timer.remainingSec < timer.durationSec ? 'Resume' : startLabel)}</span>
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
          </div>

          <p class="timer-message" style="margin-top:14px;">“${U.escapeHtml(U.TIMER_MESSAGES[timer.msgIndex])}”</p>
          <p class="muted" style="font-size:0.8125rem;margin-top:10px;">Only completed focus sessions count toward Progress (breaks &amp; paused time never count). Press <kbd class="kbd-hint">Space</kbd> to start or pause.</p>
        </section>

        <div style="display:flex;flex-direction:column;gap:16px;">
          <section class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Focus Summary</h2>
            <div class="goal-ring-stats" style="border-top:none;padding-top:0;">
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(todayFocusSecs / 60)}</strong>
                <span>Today (${todayHistory.length} session${todayHistory.length === 1 ? '' : 's'})</span>
              </div>
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(totalFocusSecs / 60)}</strong>
                <span>All time (${allValidHistory.length})</span>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Recent Focus Sessions</h2>
                <p class="card-subtitle">Automatically saved when a focus timer finishes</p>
              </div>
            </div>
            ${recentLogs.length
              ? `<div class="item-list">${recentLogs.map((h) => {
                  const subj = U.getSubject(state, h.subjectId);
                  const displayName = subj ? subj.name : (h.subjectName ? `${h.subjectName} (removed)` : 'General Focus');
                  const dotColor = subj ? subj.color : (h.subjectName ? 'var(--text-muted)' : '#C97961');
                  return `
                    <div class="session-row" style="padding:10px 12px;">
                      <span class="subj-dot" style="background:${dotColor};"></span>
                      <div class="item-body">
                        <div class="item-title" style="font-size:0.875rem;">${U.escapeHtml(displayName)}</div>
                        <div class="item-meta">${U.formatReadableDate(h._date)} · ${U.escapeHtml(formatDurationExact(h._secs))}</div>
                      </div>
                      <span class="chip chip-done">+${U.formatHoursMinutes(h._secs / 60)}</span>
                    </div>
                  `;
                }).join('')}</div>`
              : `<p class="muted" style="font-size:0.84375rem;">No completed focus sessions yet. Finish your first focus timer to see it recorded automatically.</p>`
            }
          </section>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-tmr-mode]').forEach((b) => {
      b.addEventListener('click', () => setMode(app, b.dataset.tmrMode));
    });
    container.querySelector('#timerSubjectSel')?.addEventListener('change', (e) => {
      selectSubject(app, e.target.value, { animate: true });
    });
    const triggerEl = container.querySelector('#timerSubjectTrigger');
    const menuEl = container.querySelector('#timerSubjectMenu');
    triggerEl?.addEventListener('click', () => {
      setSubjectMenuOpen(menuEl ? menuEl.hidden : false, false);
    });
    triggerEl?.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'].includes(e.key)) {
        e.stopPropagation();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setSubjectMenuOpen(true, true);
      } else if (e.key === 'Escape') {
        setSubjectMenuOpen(false);
      }
    });
    menuEl?.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'].includes(e.key)) {
        e.stopPropagation();
      }
      const opts = Array.from(menuEl.querySelectorAll?.('[data-tmr-subj-opt]') || []);
      const idx = opts.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        setSubjectMenuOpen(false);
        triggerEl?.focus?.();
      } else if (e.key === 'ArrowDown' && opts.length) {
        e.preventDefault();
        opts[(idx + 1) % opts.length]?.focus?.();
      } else if (e.key === 'ArrowUp' && opts.length) {
        e.preventDefault();
        opts[(idx - 1 + opts.length) % opts.length]?.focus?.();
      } else if ((e.key === 'Enter' || e.key === ' ') && idx >= 0) {
        e.preventDefault();
        selectSubject(app, opts[idx].dataset.tmrSubjOpt || '', { closeMenu: true, restoreFocus: true });
      }
    });
    container.querySelectorAll('[data-tmr-subj-opt]').forEach((opt) => {
      opt.addEventListener('click', () => {
        selectSubject(app, opt.dataset.tmrSubjOpt || '', { closeMenu: true, restoreFocus: true });
      });
    });
    bindSubjectPickerGlobals();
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
      U.showToast(`Custom focus set to ${Math.round(val)} minute${Math.round(val) === 1 ? '' : 's'}.`, 'info');
    });

    // Reset cached DOM keys because container innerHTML was freshly rendered
    timer.lastClockText = formatClock(timer.remainingSec);
    timer.lastRunningState = timer.running;
    timer.lastActiveLabel = activeSessionLabel;
    timer.lastPlayKey = `${timer.running ? 'pause' : 'play'}:${timer.running ? 'Pause' : (timer.remainingSec < timer.durationSec ? 'Resume' : startLabel)}`;
    updateDocumentTitleAndDot();
    U.refreshIcons(container);
  }

  global.StudyBloomTimer = {
    render,
    togglePlayPause,
    startTimer,
    pauseTimer,
    resetTimer,
    setMode,
    restore,
    isRunning: () => timer.running,
    _getState: () => ({ ...timer })
  };
})(window);
