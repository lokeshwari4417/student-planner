/* ==========================================================================
   StudyBloom — My Schedule (Daily & Weekly Timetable Manager)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, addDays, minutesBetween, uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  let viewMode = 'daily'; // 'daily' | 'weekly'
  let anchorDate = localDateStr();

  function getMondayOfWeek(dateStr) {
    const d = U.parseLocalDate(dateStr) || new Date();
    const day = d.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? -6 : 1 - day;
    return addDays(d, diff);
  }

  function openSessionModal(app, defaults = {}, existing = null) {
    const state = app.state;
    const isEdit = Boolean(existing);
    const subjOptions = state.subjects.length
      ? state.subjects.map((s) => `<option value="${s.id}" ${(existing?.subjectId || defaults.subjectId) === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`).join('')
      : `<option value="">General Study</option>`;

    const contentHtml = `
      <form id="sessionForm" novalidate>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="sessTitle">Session Title *</label>
            <input class="input" id="sessTitle" type="text" maxlength="120" required placeholder="e.g., Wave Optics Practice Problems" value="${U.escapeHtml(existing?.title || '')}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="sessSubject">Subject</label>
            <select class="select" id="sessSubject">${subjOptions}</select>
          </div>

          <div class="form-field">
            <label class="form-label" for="sessDate">Date *</label>
            <input class="input" id="sessDate" type="date" required value="${U.escapeHtml(existing?.date || defaults.date || anchorDate)}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="sessStart">Start Time *</label>
            <input class="input" id="sessStart" type="time" required value="${U.escapeHtml(existing?.startTime || defaults.startTime || '16:00')}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="sessEnd">End Time *</label>
            <input class="input" id="sessEnd" type="time" required value="${U.escapeHtml(existing?.endTime || defaults.endTime || '17:00')}" />
          </div>

          <div class="form-field full">
            <label class="form-label" for="sessDesc">Description / Focus Notes</label>
            <textarea class="textarea" id="sessDesc" maxlength="400" placeholder="Topics to cover, pages, or goals for this session…">${U.escapeHtml(existing?.description || '')}</textarea>
          </div>

          <div class="form-field full" id="sessOverlapAlert" hidden></div>
          <div class="form-field full" id="sessError" hidden></div>
        </div>
        <div class="form-actions" style="justify-content:${isEdit ? 'space-between' : 'flex-end'};">
          ${isEdit ? `<button type="button" class="btn btn-ghost" style="color:var(--danger);" id="sessDeleteBtn"><i data-lucide="trash-2"></i><span>Delete Session</span></button>` : ''}
          <div style="display:flex;gap:10px;">
            <button type="button" class="btn btn-ghost" id="sessCancelBtn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="sessSubmitBtn">${isEdit ? 'Save Changes' : 'Add Study Session'}</button>
          </div>
        </div>
      </form>
    `;

    U.openModal({
      title: isEdit ? 'Edit Study Session' : 'Add Study Session',
      subtitle: 'Schedule a calm, realistic focus block.',
      contentHtml,
      onMount(bodyEl, close) {
        const form = bodyEl.querySelector('#sessionForm');
        const dateEl = bodyEl.querySelector('#sessDate');
        const startEl = bodyEl.querySelector('#sessStart');
        const endEl = bodyEl.querySelector('#sessEnd');
        const overlapEl = bodyEl.querySelector('#sessOverlapAlert');
        const errEl = bodyEl.querySelector('#sessError');

        function checkOverlapLive() {
          const d = dateEl.value;
          const st = startEl.value;
          const en = endEl.value;
          if (!d || !st || !en || en <= st) {
            overlapEl.hidden = true;
            return [];
          }
          const hits = U.findSessionOverlaps(state.sessions, { date: d, startTime: st, endTime: en }, existing?.id);
          if (hits.length) {
            overlapEl.hidden = false;
            overlapEl.innerHTML = `
              <div class="overlap-banner" style="margin-bottom:0;">
                <i data-lucide="alert-triangle"></i>
                <div>
                  Overlap detected with ${hits.map((h) => `<strong>${U.escapeHtml(h.title)}</strong> (${U.formatTime12(h.startTime)}–${U.formatTime12(h.endTime)})`).join(', ')}. Consider shifting this block or continue if intentional.
                </div>
              </div>
            `;
            U.refreshIcons(overlapEl);
          } else {
            overlapEl.hidden = true;
          }
          return hits;
        }

        [dateEl, startEl, endEl].forEach((el) => el.addEventListener('change', checkOverlapLive));
        checkOverlapLive();

        bodyEl.querySelector('#sessCancelBtn').addEventListener('click', close);

        bodyEl.querySelector('#sessDeleteBtn')?.addEventListener('click', async () => {
          close();
          await deleteSession(app, existing.id);
        });

        let submitting = false;
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitting) return;
          const title = bodyEl.querySelector('#sessTitle').value.trim();
          const subjectId = bodyEl.querySelector('#sessSubject').value;
          const date = dateEl.value;
          const startTime = startEl.value;
          const endTime = endEl.value;
          const description = bodyEl.querySelector('#sessDesc').value.trim();

          if (!title) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error">Please enter a session title.</span>`;
            return;
          }
          if (!date || !startTime || !endTime) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error">Date, start time, and end time are required.</span>`;
            return;
          }
          const durationMinutes = minutesBetween(startTime, endTime);
          if (durationMinutes <= 0) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error">End time must be after start time.</span>`;
            return;
          }

          const isDuplicate = state.sessions.some((s) =>
            (!existing || s.id !== existing.id) &&
            s.date === date &&
            s.startTime === startTime &&
            s.endTime === endTime &&
            s.subjectId === subjectId &&
            s.title.trim().toLowerCase() === title.toLowerCase()
          );
          if (isDuplicate) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error">This study session is already on your timetable at the same time.</span>`;
            return;
          }

          const hits = checkOverlapLive();
          submitting = true;
          const submitBtn = bodyEl.querySelector('#sessSubmitBtn');
          if (submitBtn) submitBtn.disabled = true;

          if (isEdit) {
            Object.assign(existing, { title, subjectId, date, startTime, endTime, durationMinutes, description });
            close();
            if (app.commit({ checkGoals: false })) {
              U.showToast(hits.length ? 'Session saved (note: overlaps another session).' : 'Study session saved!', hits.length ? 'info' : 'success');
            }
          } else {
            global.StudyBloomStorage.createRecord(state, 'sessions', {
              subjectId,
              title,
              date,
              startTime,
              endTime,
              durationMinutes,
              completed: false,
              description
            });
            close();
            if (app.commit({ checkGoals: false })) {
              U.showToast(hits.length ? 'Study session added (overlaps another session).' : 'Study session added!', hits.length ? 'info' : 'success');
            }
          }
        });
      }
    });
  }

  function toggleComplete(app, id) {
    const sess = app.state.sessions.find((s) => s.id === id);
    if (!sess) return;
    const prev = sess.completed;
    const isFuture = sess.date > localDateStr();
    sess.completed = !sess.completed;
    const toastMsg = sess.completed
      ? (isFuture
        ? `Marked done (future date ${U.formatReadableDate(sess.date)} — counts toward progress on that date).`
        : `Marked done! Added ${U.formatHoursMinutes(sess.durationMinutes)} to your progress.`)
      : 'Session moved back to planned.';
    U.showToast(
      toastMsg,
      sess.completed ? 'success' : 'info',
      4600,
      {
        label: 'Undo',
        onAction: () => {
          sess.completed = prev;
          app.commit();
        }
      }
    );
    app.commit({ checkGoals: sess.completed && !isFuture });
  }

  async function deleteSession(app, id) {
    const idx = app.state.sessions.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const sess = app.state.sessions[idx];
    const ok = await U.confirmDialog({
      title: 'Delete study session?',
      message: `Remove “${sess.title}” from ${U.formatReadableDate(sess.date)}?`,
      confirmText: 'Delete Session'
    });
    if (!ok) return;
    const backup = { ...sess };
    app.state.sessions.splice(idx, 1);
    U.showToast('Study session deleted.', 'info', 5800, {
      label: 'Undo',
      onAction: () => {
        app.state.sessions.splice(Math.min(idx, app.state.sessions.length), 0, backup);
        app.commit();
      }
    });
    app.commit();
  }

  function renderDailyHtml(state, todayStr) {
    const daySessions = state.sessions
      .filter((s) => s.date === anchorDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const overlaps = U.getOverlappingSessionIds(state.sessions, anchorDate);

    let html = '';
    if (overlaps.size > 0) {
      html += `
        <div class="overlap-banner">
          <i data-lucide="alert-triangle"></i>
          <div><strong>Schedule overlap detected:</strong> ${overlaps.size} sessions on this day have conflicting times. Click edit to adjust them calmly.</div>
        </div>
      `;
    }

    if (!daySessions.length) {
      return html + `<div class="card">${U.emptyStateHtml({
        img: 'empty-schedule.svg',
        title: 'Your schedule is currently empty.',
        text: 'Add a study block to plan your day calmly.',
        ctaLabel: 'Add Study Session',
        ctaId: 'schedEmptyAddBtn'
      })}</div>`;
    }

    html += `<div class="item-list" style="gap:10px;">${daySessions.map((s) => {
      const subj = U.getSubject(state, s.subjectId);
      const color = subj?.color || '#D98770';
      const isOverlap = overlaps.has(s.id);
      return `
        <article class="timeline-session-card ${s.completed ? 'completed' : ''} ${isOverlap ? 'has-overlap' : ''}" style="--subj-color:${color};">
          <div class="timeline-time-col">
            <div class="timeline-start">${U.formatTime12(s.startTime)}</div>
            <div class="timeline-end">${U.formatTime12(s.endTime)} · ${U.formatHoursMinutes(s.durationMinutes)}</div>
          </div>
          <button type="button" class="check-btn ${s.completed ? 'checked' : ''}" data-sched-toggle="${s.id}" aria-label="Toggle session complete" style="margin-top:4px;">
            <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="item-body">
            <div class="timeline-title">${U.escapeHtml(s.title)}</div>
            <div class="item-meta">
              <span class="chip chip-subject" style="--subj-color:${color};">${U.escapeHtml(subj?.name || 'General')}</span>
              ${s.completed ? `<span class="chip chip-done"><i data-lucide="check"></i>Completed</span>` : ''}
              ${isOverlap ? `<span class="chip chip-overdue"><i data-lucide="alert-triangle"></i>Overlap</span>` : ''}
            </div>
            ${s.description ? `<p class="timeline-desc">${U.escapeHtml(s.description)}</p>` : ''}
          </div>
          <div class="item-actions">
            <button type="button" class="icon-btn sm" data-sched-edit="${s.id}" aria-label="Edit session" title="Edit"><i data-lucide="pencil"></i></button>
            <button type="button" class="icon-btn sm danger" data-sched-delete="${s.id}" aria-label="Delete session" title="Delete"><i data-lucide="trash-2"></i></button>
          </div>
        </article>
      `;
    }).join('')}</div>`;
    return html;
  }

  function renderWeeklyHtml(state, todayStr) {
    const monday = getMondayOfWeek(anchorDate);
    const allOverlaps = U.getOverlappingSessionIds(state.sessions);
    const cols = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(monday, i);
      const ds = localDateStr(d);
      const daySess = state.sessions
        .filter((s) => s.date === ds)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      const dayName = d.toLocaleDateString(undefined, { weekday: 'short' });
      const dayTotal = daySess.reduce((a, x) => a + (Number(x.durationMinutes) || 0), 0);

      cols.push(`
        <div class="week-day-col ${ds === todayStr ? 'is-today' : ''}">
          <div class="week-day-head">
            <div>
              <div class="week-day-name">${dayName}</div>
              <div class="week-day-num">${d.getDate()}</div>
            </div>
            <span class="muted" style="font-size:0.75rem;font-weight:700;">${dayTotal ? U.formatHoursMinutes(dayTotal) : ''}</span>
          </div>
          ${daySess.map((s) => {
            const subj = U.getSubject(state, s.subjectId);
            const color = subj?.color || '#D98770';
            const ov = allOverlaps.has(s.id);
            return `
              <div class="week-session-card ${s.completed ? 'completed' : ''} ${ov ? 'has-overlap' : ''}" style="--subj-color:${color};" data-sched-edit="${s.id}" role="button" tabindex="0">
                <div class="ws-time">${U.formatTime12(s.startTime)} · ${U.formatHoursMinutes(s.durationMinutes)}</div>
                <div class="ws-title">${U.escapeHtml(s.title)}</div>
                <div class="ws-subj">${U.escapeHtml(subj?.name || 'General')}${ov ? ' · Overlap!' : ''}</div>
              </div>
            `;
          }).join('')}
          <button type="button" class="week-add-slot" data-week-add-date="${ds}"><i data-lucide="plus"></i>Add</button>
        </div>
      `);
    }
    return `<div class="weekly-grid">${cols.join('')}</div>`;
  }

  function render(container, app) {
    const state = app.state;
    const todayStr = localDateStr();

    // Determine visible date set for summary stats
    const visibleDates = new Set();
    let dateLabel = '';
    if (viewMode === 'daily') {
      visibleDates.add(anchorDate);
      dateLabel = anchorDate === todayStr ? `Today · ${U.formatReadableDate(anchorDate)}` : U.formatReadableDate(anchorDate);
    } else {
      const mon = getMondayOfWeek(anchorDate);
      const sun = addDays(mon, 6);
      for (let i = 0; i < 7; i++) visibleDates.add(localDateStr(addDays(mon, i)));
      dateLabel = `${mon.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${sun.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }

    const visibleSessions = state.sessions.filter((s) => visibleDates.has(s.date));
    const totalSchedMins = visibleSessions.reduce((a, s) => a + (Number(s.durationMinutes) || 0), 0);
    const totalDoneMins = visibleSessions.filter((s) => s.completed).reduce((a, s) => a + (Number(s.durationMinutes) || 0), 0);
    const overlapCount = Array.from(U.getOverlappingSessionIds(state.sessions)).filter((id) => visibleSessions.some((s) => s.id === id)).length;

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <div class="segmented-control" role="tablist" aria-label="Schedule view mode">
            <button type="button" class="seg-btn ${viewMode === 'daily' ? 'active' : ''}" data-sched-mode="daily">Daily</button>
            <button type="button" class="seg-btn ${viewMode === 'weekly' ? 'active' : ''}" data-sched-mode="weekly">Weekly</button>
          </div>
          <div class="date-nav">
            <button type="button" class="icon-btn sm" id="schedPrevBtn" aria-label="Previous"><i data-lucide="chevron-left"></i></button>
            <span class="date-nav-label">${U.escapeHtml(dateLabel)}</span>
            <button type="button" class="icon-btn sm" id="schedNextBtn" aria-label="Next"><i data-lucide="chevron-right"></i></button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="schedTodayBtn">Today</button>
        </div>

        <button type="button" class="btn btn-primary" id="schedAddBtn"><i data-lucide="plus"></i><span>Add Study Session</span></button>
      </div>

      <div class="schedule-summary-strip">
        <div class="summary-mini">
          <span class="stat-icon terracotta"><i data-lucide="clock"></i></span>
          <div>
            <div class="summary-mini-val">${U.formatHoursMinutes(totalSchedMins)}</div>
            <div class="summary-mini-lbl">Total scheduled (${viewMode === 'daily' ? 'day' : 'week'})</div>
          </div>
        </div>
        <div class="summary-mini">
          <span class="stat-icon sage"><i data-lucide="check-circle-2"></i></span>
          <div>
            <div class="summary-mini-val">${U.formatHoursMinutes(totalDoneMins)}</div>
            <div class="summary-mini-lbl">Completed sessions</div>
          </div>
        </div>
        <div class="summary-mini">
          <span class="stat-icon ${overlapCount ? 'coral' : 'butter'}"><i data-lucide="${overlapCount ? 'alert-triangle' : 'shield-check'}"></i></span>
          <div>
            <div class="summary-mini-val">${overlapCount}</div>
            <div class="summary-mini-lbl">${overlapCount ? 'Conflicting sessions' : 'No overlaps found'}</div>
          </div>
        </div>
      </div>

      ${viewMode === 'daily' ? renderDailyHtml(state, todayStr) : renderWeeklyHtml(state, todayStr)}
    `;

    container.querySelectorAll('[data-sched-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewMode = btn.dataset.schedMode;
        render(container, app);
      });
    });

    container.querySelector('#schedPrevBtn').addEventListener('click', () => {
      anchorDate = localDateStr(addDays(U.parseLocalDate(anchorDate), viewMode === 'daily' ? -1 : -7));
      render(container, app);
    });
    container.querySelector('#schedNextBtn').addEventListener('click', () => {
      anchorDate = localDateStr(addDays(U.parseLocalDate(anchorDate), viewMode === 'daily' ? 1 : 7));
      render(container, app);
    });
    container.querySelector('#schedTodayBtn').addEventListener('click', () => {
      anchorDate = localDateStr();
      render(container, app);
    });
    container.querySelector('#schedAddBtn').addEventListener('click', () => openSessionModal(app, { date: anchorDate }));
    container.querySelector('#schedEmptyAddBtn')?.addEventListener('click', () => openSessionModal(app, { date: anchorDate }));

    container.querySelectorAll('[data-week-add-date]').forEach((btn) => {
      btn.addEventListener('click', () => openSessionModal(app, { date: btn.dataset.weekAddDate }));
    });
    container.querySelectorAll('[data-sched-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => toggleComplete(app, btn.dataset.schedToggle));
    });
    container.querySelectorAll('[data-sched-edit]').forEach((el) => {
      el.addEventListener('click', () => {
        const s = state.sessions.find((x) => x.id === el.dataset.schedEdit);
        if (s) openSessionModal(app, {}, s);
      });
    });
    container.querySelectorAll('[data-sched-delete]').forEach((btn) => {
      btn.addEventListener('click', () => deleteSession(app, btn.dataset.schedDelete));
    });

    U.refreshIcons(container);
  }

  global.StudyBloomSchedule = { render, openSessionModal, toggleComplete, deleteSession };
})(window);
