/* ==========================================================================
   StudyBloom — Academic Goals & Achievement Badges View
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  function openGoalModal(app, existing = null) {
    const state = app.state;
    const isEdit = Boolean(existing);
    const subjOptions = `<option value="">Any / General</option>` + state.subjects
      .map((s) => `<option value="${s.id}" ${existing?.subjectId === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`)
      .join('');

    const contentHtml = `
      <form id="goalForm" novalidate>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="goalTitle">Goal Title *</label>
            <input class="input" id="goalTitle" type="text" maxlength="120" required placeholder="e.g., Solve 30 Calculus Problems" value="${U.escapeHtml(existing?.title || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="goalCategory">Category</label>
            <select class="select" id="goalCategory">
              ${['Mastery', 'Revision', 'Reading', 'Project', 'Habit', 'Exam Prep'].map((c) => `<option value="${c}" ${(existing?.category || 'Mastery') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="goalSubject">Subject</label>
            <select class="select" id="goalSubject">${subjOptions}</select>
          </div>
          <div class="form-field">
            <label class="form-label" for="goalCurrent">Current Progress</label>
            <input class="input" id="goalCurrent" type="number" min="0" step="1" value="${existing?.currentValue ?? 0}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="goalTarget">Target Amount *</label>
            <input class="input" id="goalTarget" type="number" min="1" step="1" required value="${existing?.targetValue ?? 10}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="goalUnit">Unit</label>
            <input class="input" id="goalUnit" type="text" maxlength="30" placeholder="chapters, hours, sets…" value="${U.escapeHtml(existing?.unit || 'items')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="goalDate">Target Date</label>
            <input class="input" id="goalDate" type="date" value="${U.escapeHtml(existing?.targetDate || localDateStr())}" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="goalNotes">Motivation / Notes</label>
            <textarea class="textarea" id="goalNotes" maxlength="300" placeholder="How will you achieve this calmly?">${U.escapeHtml(existing?.notes || '')}</textarea>
          </div>
          <div class="form-field full" id="goalErr" hidden></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" id="goalCancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="goalSubmitBtn">${isEdit ? 'Save Changes' : 'Add Goal'}</button>
        </div>
      </form>
    `;

    U.openModal({
      title: isEdit ? 'Edit Academic Goal' : 'Create Academic Goal',
      subtitle: 'Celebrate every milestone on your way to 100%.',
      contentHtml,
      onMount(bodyEl, close) {
        bodyEl.querySelector('#goalCancel').addEventListener('click', close);
        let submitting = false;
        bodyEl.querySelector('#goalForm').addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitting) return;
          const title = bodyEl.querySelector('#goalTitle').value.trim();
          const category = bodyEl.querySelector('#goalCategory').value;
          const subjectId = bodyEl.querySelector('#goalSubject').value;
          const currentValue = Math.max(0, Number(bodyEl.querySelector('#goalCurrent').value) || 0);
          const targetValue = Number(bodyEl.querySelector('#goalTarget').value);
          const unit = bodyEl.querySelector('#goalUnit').value.trim() || 'items';
          const targetDate = bodyEl.querySelector('#goalDate').value;
          const notes = bodyEl.querySelector('#goalNotes').value.trim();
          const errEl = bodyEl.querySelector('#goalErr');

          if (!title) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error">Please enter a goal title.</span>`;
            return;
          }
          if (!targetValue || targetValue < 1) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Target amount must be at least 1.</span>`;
            return;
          }
          submitting = true;
          const submitBtn = bodyEl.querySelector('#goalSubmitBtn');
          if (submitBtn) submitBtn.disabled = true;

          if (isEdit) {
            const wasComplete = existing.currentValue >= existing.targetValue;
            Object.assign(existing, { title, category, subjectId, currentValue, targetValue, unit, targetDate, notes });
            close();
            if (app.commit({ checkGoals: true })) {
              if (!wasComplete && currentValue >= targetValue) {
                U.fireConfetti(120);
                U.playChime(state.settings.soundEnabled);
                U.showToast(`Goal achieved: ${title}!`, 'success', 4200);
                if (!state.meta.celebratedGoalIds.includes(existing.id)) state.meta.celebratedGoalIds.push(existing.id);
              } else {
                U.showToast('Goal saved!');
              }
            }
          } else {
            const created = global.StudyBloomStorage.createRecord(state, 'goals', {
              title,
              category,
              subjectId,
              currentValue,
              targetValue,
              unit,
              targetDate,
              notes
            });
            close();
            if (app.commit({ checkGoals: true })) {
              if (currentValue >= targetValue) {
                U.fireConfetti(120);
                U.playChime(state.settings.soundEnabled);
                state.meta.celebratedGoalIds.push(created.id);
              }
              U.showToast('Goal added!');
            }
          }
        });
      }
    });
  }

  function openTargetHoursModal(app, type) {
    const state = app.state;
    const isDaily = type === 'daily';
    const currentHours = Number(((isDaily ? state.settings.dailyStudyGoalMinutes : state.settings.weeklyStudyGoalMinutes) / 60).toFixed(1));

    U.openModal({
      title: isDaily ? 'Edit Daily Study Goal' : 'Edit Weekly Study Goal',
      subtitle: 'Adjust your pace gently to match your energy this term.',
      contentHtml: `
        <form id="targetHoursForm">
          <div class="form-field">
            <label class="form-label" for="targetHrsInput">${isDaily ? 'Daily target (hours)' : 'Weekly target (hours)'}</label>
            <input class="input" id="targetHrsInput" type="number" min="${isDaily ? 0.5 : 1}" max="${isDaily ? 16 : 90}" step="0.5" value="${currentHours}" required />
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" id="thCancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Target</button>
          </div>
        </form>
      `,
      onMount(bodyEl, close) {
        bodyEl.querySelector('#thCancel').addEventListener('click', close);
        bodyEl.querySelector('#targetHoursForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const hrs = Number(bodyEl.querySelector('#targetHrsInput').value);
          if (!hrs || hrs <= 0) return;
          if (isDaily) state.settings.dailyStudyGoalMinutes = Math.round(hrs * 60);
          else state.settings.weeklyStudyGoalMinutes = Math.round(hrs * 60);
          U.showToast(`${isDaily ? 'Daily' : 'Weekly'} target updated to ${hrs}h!`);
          close();
          app.commit({ checkGoals: true });
        });
      }
    });
  }

  function bumpGoal(app, id, delta) {
    const g = app.state.goals.find((x) => x.id === id);
    if (!g) return;
    const wasDone = g.currentValue >= g.targetValue;
    g.currentValue = Math.max(0, Math.min(g.targetValue, g.currentValue + delta));
    const isDone = g.currentValue >= g.targetValue;
    if (!wasDone && isDone) {
      U.fireConfetti(130);
      U.playChime(app.state.settings.soundEnabled);
      U.showToast(`Congratulations! You completed “${g.title}”!`, 'success', 4500);
      if (!app.state.meta.celebratedGoalIds.includes(g.id)) app.state.meta.celebratedGoalIds.push(g.id);
    } else {
      U.showToast(`Progress updated: ${g.currentValue}/${g.targetValue} ${g.unit}`, 'info');
    }
    app.commit({ checkGoals: true });
  }

  async function deleteGoal(app, id) {
    const idx = app.state.goals.findIndex((x) => x.id === id);
    if (idx === -1) return;
    const g = app.state.goals[idx];
    const ok = await U.confirmDialog({
      title: 'Delete this goal?',
      message: `Remove “${g.title}” from My Goals?`,
      confirmText: 'Delete Goal'
    });
    if (!ok) return;
    const backup = { ...g };
    app.state.goals.splice(idx, 1);
    U.showToast('Goal deleted.', 'info', 5800, {
      label: 'Undo',
      onAction: () => {
        app.state.goals.splice(Math.min(idx, app.state.goals.length), 0, backup);
        app.commit();
      }
    });
    app.commit();
  }

  function render(container, app) {
    const state = app.state;
    const todayMins = U.getStudyMinutesForDate(state, localDateStr());
    const dailyGoal = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 180);
    const dailyPct = Math.min(100, Math.round((todayMins / dailyGoal) * 100));

    const weekMins = U.getLastNDaysStats(state, 7).reduce((a, d) => a + d.minutes, 0);
    const weeklyGoal = Math.max(60, Number(state.settings.weeklyStudyGoalMinutes) || 1080);
    const weeklyPct = Math.min(100, Math.round((weekMins / weeklyGoal) * 100));

    const achievements = U.getAchievements(state);
    const unlockedCount = achievements.filter((a) => a.unlocked).length;

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <span class="chip chip-done"><i data-lucide="trophy"></i>${state.goals.filter((g) => g.currentValue >= g.targetValue).length} goals completed</span>
          <span class="chip chip-warn"><i data-lucide="award"></i>${unlockedCount}/${achievements.length} badges unlocked</span>
        </div>
        <button type="button" class="btn btn-primary" id="goalAddBtn"><i data-lucide="plus"></i><span>Add Goal</span></button>
      </div>

      <!-- Core Study Hour Goals -->
      <div class="goals-core-grid">
        <article class="card goal-card ${dailyPct >= 100 ? 'completed' : ''}">
          <div class="card-header" style="margin-bottom:4px;">
            <div>
              <h2 class="card-title">Daily Study Goal</h2>
              <p class="card-subtitle">Synced across Dashboard &amp; Settings</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="editDailyGoalBtn"><i data-lucide="pencil"></i>Edit</button>
          </div>
          <div class="subject-metrics">
            <div class="subject-hours-big">${U.formatHoursMinutes(todayMins)} <span>/ ${U.formatHoursMinutes(dailyGoal)}</span></div>
            <span class="subject-pct" style="color:${dailyPct >= 100 ? 'var(--sage-dark)' : 'var(--terracotta)'};">${dailyPct}%</span>
          </div>
          <div class="progress-track lg">
            <div class="progress-fill ${dailyPct >= 100 ? 'sage' : ''}" style="width:0%;" data-target-width="${dailyPct}%"></div>
          </div>
          <p class="muted" style="font-size:0.84375rem;">${dailyPct >= 100 ? 'Amazing! You hit today’s goal!' : `${U.formatHoursMinutes(dailyGoal - todayMins)} left for today.`}</p>
        </article>

        <article class="card goal-card ${weeklyPct >= 100 ? 'completed' : ''}">
          <div class="card-header" style="margin-bottom:4px;">
            <div>
              <h2 class="card-title">Weekly Study Goal</h2>
              <p class="card-subtitle">Rolling last 7 days of completed study</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="editWeeklyGoalBtn"><i data-lucide="pencil"></i>Edit</button>
          </div>
          <div class="subject-metrics">
            <div class="subject-hours-big">${U.formatHoursMinutes(weekMins)} <span>/ ${U.formatHoursMinutes(weeklyGoal)}</span></div>
            <span class="subject-pct" style="color:${weeklyPct >= 100 ? 'var(--sage-dark)' : 'var(--warning)'};">${weeklyPct}%</span>
          </div>
          <div class="progress-track lg">
            <div class="progress-fill ${weeklyPct >= 100 ? 'sage' : 'butter'}" style="width:0%;" data-target-width="${weeklyPct}%"></div>
          </div>
          <p class="muted" style="font-size:0.84375rem;">${weeklyPct >= 100 ? 'Weekly target crushed!' : `${U.formatHoursMinutes(weeklyGoal - weekMins)} remaining this week.`}</p>
        </article>
      </div>

      <!-- Custom Academic Goals -->
      <div class="card-header" style="margin-bottom:14px;">
        <h2 class="section-heading">Custom Academic Goals</h2>
      </div>
      ${state.goals.length
        ? `<div class="goals-grid">${state.goals.map((g) => {
            const pct = Math.min(100, Math.round((g.currentValue / Math.max(1, g.targetValue)) * 100));
            const done = g.currentValue >= g.targetValue;
            const subj = U.getSubject(state, g.subjectId);
            return `
              <article class="card goal-card card-hover ${done ? 'completed' : ''}">
                <div class="card-header" style="margin-bottom:0;">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <span class="chip ${done ? 'chip-done' : 'chip-warn'}">${done ? 'Completed!' : U.escapeHtml(g.category || 'Goal')}</span>
                    ${subj ? `<span class="chip chip-subject" style="--subj-color:${subj.color};">${U.escapeHtml(subj.name)}</span>` : ''}
                  </div>
                  <div class="item-actions">
                    <button type="button" class="icon-btn sm" data-goal-edit="${g.id}" aria-label="Edit goal"><i data-lucide="pencil"></i></button>
                    <button type="button" class="icon-btn sm danger" data-goal-delete="${g.id}" aria-label="Delete goal"><i data-lucide="trash-2"></i></button>
                  </div>
                </div>
                <h3 style="font-family:var(--font-sans);font-size:1rem;font-weight:600;">${U.escapeHtml(g.title)}</h3>
                ${g.notes ? `<p class="muted" style="font-size:0.8125rem;">${U.escapeHtml(g.notes)}</p>` : ''}
                <div class="subject-metrics">
                  <div class="subject-hours-big" style="font-size:1.25rem;">${g.currentValue} <span>/ ${g.targetValue} ${U.escapeHtml(g.unit)}</span></div>
                  <span class="subject-pct" style="color:${done ? 'var(--sage-dark)' : 'var(--terracotta-text)'};">${pct}%</span>
                </div>
                <div class="progress-track lg">
                  <div class="progress-fill ${done ? 'sage' : ''}" style="width:0%;" data-target-width="${pct}%"></div>
                </div>
                <div class="subject-footer">
                  <span>${g.targetDate ? `Target: ${U.formatReadableDate(g.targetDate)}` : 'Flexible date'}</span>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-ghost btn-sm" data-goal-bump="${g.id}" data-delta="-1" ${g.currentValue <= 0 ? 'disabled' : ''}>-1</button>
                    <button type="button" class="btn btn-sage btn-sm" data-goal-bump="${g.id}" data-delta="1" ${done ? 'disabled' : ''}>+1</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}</div>`
        : `<div class="card" style="margin-bottom:20px;">${U.emptyStateHtml({
            img: 'empty-goals.svg',
            title: 'Set your first study goal.',
            text: 'Choose a small milestone to track your progress honestly.',
            ctaLabel: 'Add Goal',
            ctaId: 'goalEmptyAdd'
          })}</div>`
      }

      <!-- Achievement Badges Showcase -->
      <div class="card-header" style="margin-bottom:14px;">
        <div>
          <h2 class="section-heading">Achievement Badges</h2>
          <p class="card-subtitle">Earned automatically from your genuine study activity</p>
        </div>
      </div>
      <div class="achievements-grid">
        ${achievements.map((b) => `
          <div class="badge-card ${b.unlocked ? 'unlocked' : 'locked'}">
            <div class="badge-medal ${b.tone}"><i data-lucide="${b.icon}"></i></div>
            <div class="badge-info" style="min-width:0;flex:1;">
              <h4>${U.escapeHtml(b.title)}</h4>
              <p>${U.escapeHtml(b.desc)}</p>
              <div class="progress-track" style="height:6px;margin-top:8px;">
                <div class="progress-fill ${b.unlocked ? 'sage' : 'butter'}" style="width:0%;" data-target-width="${b.progress}%"></div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    container.querySelector('#goalAddBtn')?.addEventListener('click', () => openGoalModal(app));
    container.querySelector('#goalEmptyAdd')?.addEventListener('click', () => openGoalModal(app));
    container.querySelector('#editDailyGoalBtn')?.addEventListener('click', () => openTargetHoursModal(app, 'daily'));
    container.querySelector('#editWeeklyGoalBtn')?.addEventListener('click', () => openTargetHoursModal(app, 'weekly'));

    container.querySelectorAll('[data-goal-edit]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = state.goals.find((x) => x.id === b.dataset.goalEdit);
        if (g) openGoalModal(app, g);
      });
    });
    container.querySelectorAll('[data-goal-delete]').forEach((b) => b.addEventListener('click', () => deleteGoal(app, b.dataset.goalDelete)));
    container.querySelectorAll('[data-goal-bump]').forEach((b) => {
      b.addEventListener('click', () => bumpGoal(app, b.dataset.goalBump, Number(b.dataset.delta)));
    });

    U.refreshIcons(container);
  }

  global.StudyBloomGoals = { render, openGoalModal };
})(window);
