/* ==========================================================================
   StudyBloom — Studio Home Dashboard (Clear, Calm, Scannable in 5 Seconds)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  let weeklyChart = null;

  function renderWeeklyChart(state) {
    const canvas = document.getElementById('dashboardWeeklyChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const last7 = U.getLastNDaysStats(state, 7);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(237,225,214,0.08)' : 'rgba(76,57,50,0.08)';
    const tickColor = isDark ? '#E6D4C6' : '#5B4B43';
    const todayStr = localDateStr();
    const goalHours = Number(((Number(state.settings.dailyStudyGoalMinutes) || 180) / 60).toFixed(1));

    const bgColors = last7.map((d) => (d.dateStr === todayStr ? '#C97961' : '#E7B49C'));
    const hoverColors = last7.map((d) => (d.dateStr === todayStr ? '#B4654E' : '#C97961'));
    if (isDark) {
      last7.forEach((d, i) => {
        if (d.dateStr !== todayStr) bgColors[i] = 'rgba(231,180,156,0.44)';
      });
    }

    if (weeklyChart) {
      weeklyChart.destroy();
      weeklyChart = null;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isNarrow = window.innerWidth <= 768;
    weeklyChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: last7.map((d) => (d.dateStr === todayStr ? 'Today' : d.label)),
        datasets: [{
          label: 'Study Hours',
          data: last7.map((d) => d.hours),
          backgroundColor: bgColors,
          hoverBackgroundColor: hoverColors,
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 40
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        resizeDelay: 120,
        animation: reduced ? false : { duration: isNarrow ? 280 : 680, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#251D19' : '#382E2A',
            titleColor: '#FFF8F1',
            bodyColor: '#F3DDA6',
            padding: 10,
            titleFont: { family: 'DM Sans', size: 12.5, weight: '700' },
            bodyFont: { family: 'DM Sans', size: 12.5 },
            cornerRadius: 9,
            callbacks: {
              label: (ctx) => {
                const d = last7[ctx.dataIndex];
                return ` ${U.formatHoursMinutes(d.minutes)} studied (Goal: ${goalHours}h)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'DM Sans', weight: '500', size: 12 } }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(goalHours + 1, ...last7.map((d) => d.hours)),
            grid: { color: gridColor, drawTicks: false },
            border: { display: false },
            ticks: {
              color: tickColor,
              font: { family: 'DM Sans', size: 12 },
              callback: (v) => `${v}h`
            }
          }
        }
      }
    });
  }

  function render(container, app) {
    const state = app.state;
    const todayStr = localDateStr();
    const todayLong = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const quoteIdx = Math.abs(Number(state.meta.quoteIndex) || 0) % U.QUOTES.length;
    const quote = U.QUOTES[quoteIdx];

    const activityIndex = U.buildActivityIndex(state);
    const todayBucket = U.getActivityForDate(state, todayStr, activityIndex);
    const todayMins = todayBucket.studyMinutes;
    const goalMins = activityIndex.goalMins;
    const goalPct = Math.min(100, Math.round((todayMins / goalMins) * 100));
    const remainingMins = Math.max(0, goalMins - todayMins);
    const streak = U.calculateStreak(state, activityIndex);
    const isBrandNewEmpty = state.subjects.length === 0 && state.sessions.length === 0 && state.tasks.length === 0 && state.goals.length === 0 && state.exams.length === 0 && state.timerHistory.length === 0;

    const todaySessions = state.sessions
      .filter((s) => s.date === todayStr)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const nextSession = todaySessions.find((s) => !s.completed) || null;
    const nextSubj = nextSession ? U.getSubject(state, nextSession.subjectId) : null;

    const pendingTasksAll = state.tasks
      .filter((t) => !t.completed)
      .sort((a, b) => {
        const aOver = a.dueDate < todayStr ? 0 : 1;
        const bOver = b.dueDate < todayStr ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return a.dueDate.localeCompare(b.dueDate);
      });
    const visiblePending = pendingTasksAll.slice(0, 5);
    const doneTasksToday = todayBucket.completedTasks;

    const nextExam = state.exams
      .filter((e) => (U.daysUntil(e.date) ?? -1) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
    const weekTotalMins = U.getLastNDaysStats(state, 7, activityIndex).reduce((a, d) => a + d.minutes, 0);
    const activeGoalsCount = state.goals.filter((g) => g.currentValue < g.targetValue).length;

    const ringRadius = 16;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - goalPct / 100);

    const nextScheduleHtml = nextSession
      ? `
        <div class="session-row" style="padding:13px 15px;margin-bottom:10px;background:var(--bg-surface-alt);border-color:var(--peach);">
          <span class="session-color-bar" style="background:${nextSubj?.color || '#C97961'};"></span>
          <div class="item-body">
            <span class="chip chip-warn" style="margin-bottom:6px;">Up next</span>
            <div class="item-title" style="font-size:1.05rem;font-family:var(--font-serif);">${U.escapeHtml(nextSession.title)}</div>
            <div class="item-meta">
              <span class="subj-dot" style="background:${nextSubj?.color || '#C97961'};"></span>
              <span>${U.escapeHtml(nextSubj?.name || 'General')}</span>
              <span class="item-meta-inline"><i data-lucide="clock"></i>${U.formatTime12(nextSession.startTime)} – ${U.formatTime12(nextSession.endTime)} (${U.formatHoursMinutes(nextSession.durationMinutes)})</span>
            </div>
          </div>
          <button type="button" class="btn btn-sage btn-sm" id="dashNextDoneBtn"><i data-lucide="check"></i><span>Mark as Done</span></button>
        </div>
      `
      : '';

    const scheduleListHtml = todaySessions.length
      ? `<div class="item-list">${todaySessions.map((s) => {
          const subj = U.getSubject(state, s.subjectId);
          const color = subj?.color || '#C97961';
          return `
            <div class="session-row ${s.completed ? 'completed' : ''}">
              <span class="session-color-bar" style="background:${color};"></span>
              <button type="button" class="check-btn ${s.completed ? 'checked' : ''}" data-dash-toggle-session="${s.id}" aria-label="${s.completed ? 'Undo done' : 'Mark as Done'}" title="${s.completed ? 'Undo done' : 'Mark as Done'}">
                <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="item-body">
                <div class="item-title">${U.escapeHtml(s.title)}</div>
                <div class="item-meta">
                  <span class="chip chip-subject" style="--subj-color:${color};">${U.escapeHtml(subj?.name || 'General')}</span>
                  <span>${U.formatTime12(s.startTime)} – ${U.formatTime12(s.endTime)}</span>
                </div>
              </div>
              <span class="chip ${s.completed ? 'chip-done' : 'chip-warn'}">${s.completed ? 'Done' : U.formatHoursMinutes(s.durationMinutes)}</span>
            </div>
          `;
        }).join('')}</div>`
      : U.emptyStateHtml({
          img: 'empty-schedule.svg',
          title: 'Nothing planned today yet',
          text: 'Your timetable is empty. Create your first study session.',
          ctaLabel: 'Add Study Session',
          ctaId: 'dashEmptyAddSession',
          compact: true
        });

    const taskListHtml = visiblePending.length
      ? `<div class="item-list">${visiblePending.map((t) => {
          const subj = U.getSubject(state, t.subjectId);
          const isOverdue = t.dueDate < todayStr;
          const dueLabel = t.dueDate === todayStr ? 'Today' : (isOverdue ? 'Overdue' : U.formatReadableDate(t.dueDate));
          return `
            <div class="task-row">
              <button type="button" class="check-btn" data-dash-toggle-task="${t.id}" aria-label="Mark as Done" title="Mark as Done">
                <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="item-body">
                <div class="item-title">${U.escapeHtml(t.title)}</div>
                <div class="item-meta">
                  ${subj ? `<span class="subj-dot" style="background:${subj.color};"></span><span>${U.escapeHtml(subj.name)}</span>` : ''}
                  <span class="${isOverdue ? 'chip chip-overdue' : ''}">${U.escapeHtml(dueLabel)}</span>
                  <span class="chip chip-${t.priority}">${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : U.emptyStateHtml({
          img: 'empty-tasks.svg',
          title: state.tasks.length ? 'All caught up!' : 'No tasks yet',
          text: state.tasks.length ? 'You completed every task on your list.' : "You haven't added any tasks yet. Start by adding your first task.",
          ctaLabel: 'Add Task',
          ctaId: 'dashEmptyAddTask',
          compact: true
        });

    container.innerHTML = `
      <!-- Welcome Banner -->
      <section class="hero-welcome">
        <div>
          <p class="hero-date" style="margin-bottom:4px;">${U.escapeHtml(todayLong)}${nextExam ? ` · Next exam: ${U.escapeHtml(nextExam.title)} (${U.daysUntil(nextExam.date) === 0 ? 'Today' : `${U.daysUntil(nextExam.date)}d`})` : ''}</p>
          <h2 class="hero-title">${U.getGreeting()}, <button type="button" class="hero-name-btn" id="dashEditNameBtn" title="Edit your name">${U.escapeHtml(state.profile.name)}</button>!</h2>
          <p class="hero-date" style="margin:4px 0 14px;font-size:0.90625rem;">${isBrandNewEmpty ? 'Your study journey starts here.' : 'Ready to make today productive?'}</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" id="dashAddTaskHeroBtn"><i data-lucide="plus"></i><span>Add Task</span></button>
            <button type="button" class="btn btn-secondary" id="dashStartFocusBtn"><i data-lucide="play"></i><span>Start Focus Timer</span></button>
          </div>
        </div>
        <div class="hero-illustration">
          <img src="../assets/images/hero-botanical.svg" alt="Study books, blooming vase, and warm mug" width="168" height="123" />
        </div>
      </section>

      <!-- 4 Clean Statistics -->
      <section class="stats-grid" aria-label="Key study metrics">
        <article class="stat-card accent-terracotta">
          <div class="stat-top">
            <span class="stat-label">Today’s Study Time</span>
            <span class="stat-icon terracotta"><i data-lucide="clock"></i></span>
          </div>
          <div class="stat-value" id="kpiTodayHours">${U.formatHoursMinutes(todayMins)}</div>
          <div class="stat-foot">${goalPct >= 100 ? 'Goal completed!' : `${U.formatHoursMinutes(remainingMins)} left today`}</div>
        </article>

        <article class="stat-card accent-sage">
          <div class="stat-top">
            <span class="stat-label">Tasks Completed</span>
            <span class="stat-icon sage"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div class="stat-value">${doneTasksToday}</div>
          <div class="stat-foot">${pendingTasksAll.length} pending · ${state.subjects.length} subject${state.subjects.length === 1 ? '' : 's'} · ${activeGoalsCount} goal${activeGoalsCount === 1 ? '' : 's'}</div>
        </article>

        <article class="stat-card accent-butter">
          <div class="stat-top">
            <span class="stat-label">Daily Goal</span>
            <div class="circular-ring" style="width:40px;height:40px;flex-shrink:0;">
              <svg width="40" height="40" viewBox="0 0 40 40">
                <circle class="ring-bg" cx="20" cy="20" r="${ringRadius}" stroke-width="4"></circle>
                <circle class="ring-fg" cx="20" cy="20" r="${ringRadius}" stroke-width="4"
                  stroke="${goalPct >= 100 ? '#4F6E42' : '#C97961'}"
                  stroke-dasharray="${ringCirc.toFixed(2)}"
                  stroke-dashoffset="${ringCirc.toFixed(2)}"
                  data-target-offset="${ringOffset.toFixed(2)}"></circle>
              </svg>
            </div>
          </div>
          <div class="stat-value">${goalPct}%</div>
          <div class="stat-foot">Target: ${U.formatHoursMinutes(goalMins)}</div>
        </article>

        <article class="stat-card accent-peach">
          <div class="stat-top">
            <span class="stat-label">Study Streak</span>
            <span class="stat-icon coral"><i data-lucide="flame"></i></span>
          </div>
          <div class="stat-value">${streak} day${streak === 1 ? '' : 's'}</div>
          <div class="stat-foot">Best streak: ${U.calculateLongestStreak(state, activityIndex)} days</div>
        </article>
      </section>

      <!-- Today's Schedule + Relevant Tasks -->
      <section class="dashboard-grid">
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Today’s Schedule</h2>
              <p class="card-subtitle">${nextSession ? 'What should I study next?' : 'All planned sessions completed'}</p>
            </div>
            <div class="toolbar-group">
              <button type="button" class="btn btn-secondary btn-sm" id="dashScheduleAddBtn"><i data-lucide="plus"></i><span>Add Study Session</span></button>
              <button type="button" class="text-link-btn" data-nav="schedule">Timetable</button>
            </div>
          </div>
          ${nextScheduleHtml}
          ${scheduleListHtml}
        </article>

        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Today’s Tasks</h2>
              <p class="card-subtitle">${pendingTasksAll.length ? 'Most relevant pending tasks' : 'Nothing overdue or waiting'}</p>
            </div>
            <button type="button" class="text-link-btn" data-nav="tasks">View All Tasks</button>
          </div>
          ${taskListHtml}
        </article>
      </section>

      <!-- Weekly Progress + Calm Motivation Line -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Weekly Progress</h2>
            <p class="card-subtitle">Hours you studied over the last 7 days${weekTotalMins ? ` (${U.formatHoursMinutes(weekTotalMins)} total)` : ''}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-nav="analytics"><i data-lucide="bar-chart-3"></i><span>View My Progress</span></button>
        </div>
        ${weekTotalMins > 0
          ? `<div class="chart-card-body"><canvas id="dashboardWeeklyChart" aria-label="Bar chart of weekly study hours"></canvas></div>`
          : U.emptyStateHtml({
              img: 'empty-schedule.svg',
              title: 'No completed study time this week yet',
              text: state.subjects.length ? 'Finish a study session or Pomodoro sprint to see your real weekly progress chart.' : 'Add your first subject and study session to start tracking real progress.',
              ctaLabel: state.subjects.length ? 'Start Focus Timer' : 'Add Your First Subject',
              ctaId: 'dashEmptyProgressCta',
              compact: true
            })
        }
        <p class="hero-quote" id="dashQuoteLine" style="cursor:pointer;margin:14px auto 0;text-align:center;font-size:0.875rem;" title="Click for another quote">“${U.escapeHtml(quote.text)}”</p>
      </section>
    `;

    // Events
    container.querySelector('#dashEditNameBtn')?.addEventListener('click', () => app.openProfileModal());
    container.querySelector('#dashAddTaskHeroBtn')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(app, { dueDate: todayStr }));
    container.querySelector('#dashStartFocusBtn')?.addEventListener('click', () => app.navigate('timer'));
    container.querySelector('#dashScheduleAddBtn')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddSession')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddTask')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(app, { dueDate: todayStr }));
    container.querySelector('#dashEmptyProgressCta')?.addEventListener('click', () => {
      if (state.subjects.length) app.navigate('timer');
      else global.StudyBloomSubjects.openSubjectModal(app);
    });

    if (nextSession) {
      container.querySelector('#dashNextDoneBtn')?.addEventListener('click', () => global.StudyBloomSchedule.toggleComplete(app, nextSession.id));
    }
    container.querySelectorAll('[data-dash-toggle-session]').forEach((btn) => {
      btn.addEventListener('click', () => global.StudyBloomSchedule.toggleComplete(app, btn.dataset.dashToggleSession));
    });
    container.querySelectorAll('[data-dash-toggle-task]').forEach((btn) => {
      btn.addEventListener('click', () => global.StudyBloomTasks.toggleComplete(app, btn.dataset.dashToggleTask));
    });
    container.querySelector('#dashQuoteLine')?.addEventListener('click', () => {
      state.meta.quoteIndex = ((Number(state.meta.quoteIndex) || 0) + 1) % U.QUOTES.length;
      const q = U.QUOTES[state.meta.quoteIndex];
      const qEl = container.querySelector('#dashQuoteLine');
      if (qEl) qEl.textContent = `“${q.text}”`;
      app.persistOnly();
      app.updateSidebarQuote();
    });

    if (weekTotalMins > 0) renderWeeklyChart(state);
    U.refreshIcons(container);
  }

  global.StudyBloomDashboard = { render };
})(window);
