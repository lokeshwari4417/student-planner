/* ==========================================================================
   StudyBloom — Simplified, Calm Home View (Answers 5 Questions in 5 Seconds)
   1. What should I study today?      2. What tasks do I need to complete?
   3. How much have I studied?        4. What is my next study session?
   5. How close am I to my daily goal?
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
    const gridColor = isDark ? 'rgba(255,214,194,0.09)' : 'rgba(115,84,71,0.09)';
    const tickColor = isDark ? '#C8B5A8' : '#795548';
    const todayStr = localDateStr();
    const goalHours = Number(((Number(state.settings.dailyStudyGoalMinutes) || 240) / 60).toFixed(1));

    const bgColors = last7.map((d) => (d.dateStr === todayStr ? '#D98770' : '#EAB69D'));
    const hoverColors = last7.map((d) => (d.dateStr === todayStr ? '#B9654F' : '#D98770'));
    if (isDark) {
      last7.forEach((d, i) => {
        if (d.dateStr !== todayStr) bgColors[i] = 'rgba(234,182,157,0.46)';
      });
    }

    if (weeklyChart) {
      weeklyChart.destroy();
      weeklyChart = null;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    weeklyChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: last7.map((d) => (d.dateStr === todayStr ? 'Today' : d.label)),
        datasets: [
          {
            label: 'Study Hours',
            data: last7.map((d) => d.hours),
            backgroundColor: bgColors,
            hoverBackgroundColor: hoverColors,
            borderRadius: 14,
            borderSkipped: false,
            maxBarThickness: 52
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced ? false : { duration: 750, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#251D19' : '#382E2A',
            titleColor: '#FFF8F1',
            bodyColor: '#F5DFA5',
            padding: 13,
            titleFont: { family: 'DM Sans', size: 14, weight: '700' },
            bodyFont: { family: 'DM Sans', size: 14 },
            cornerRadius: 12,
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
            ticks: { color: tickColor, font: { family: 'DM Sans', weight: '600', size: 13 } }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(goalHours + 1, ...last7.map((d) => d.hours)),
            grid: { color: gridColor, drawTicks: false },
            border: { display: false },
            ticks: {
              color: tickColor,
              font: { family: 'DM Sans', size: 13 },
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
    const todayLong = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    const quoteIdx = Math.abs(Number(state.meta.quoteIndex) || 0) % U.QUOTES.length;
    const quote = U.QUOTES[quoteIdx];

    const todayMins = U.getStudyMinutesForDate(state, todayStr);
    const goalMins = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 240);
    const goalPct = Math.min(100, Math.round((todayMins / goalMins) * 100));
    const remainingMins = Math.max(0, goalMins - todayMins);

    const ringRadius = 40;
    const circumference = 2 * Math.PI * ringRadius;
    const dashOffset = circumference * (1 - goalPct / 100);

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
    const visiblePendingTasks = pendingTasksAll.slice(0, 5);
    const doneTasksToday = state.tasks.filter((t) => t.completed && (t.dueDate === todayStr || (t.completedAt && localDateStr(new Date(t.completedAt)) === todayStr))).length;
    const totalDoneTasks = state.tasks.filter((t) => t.completed).length;
    const streak = U.calculateStreak(state);

    const scheduleRowsHtml = todaySessions.length
      ? `<div class="item-list">${todaySessions.map((s) => {
          const subj = U.getSubject(state, s.subjectId);
          const color = subj?.color || '#D98770';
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
                  <span class="item-meta-inline"><i data-lucide="clock"></i>${U.formatTime12(s.startTime)} – ${U.formatTime12(s.endTime)}</span>
                </div>
              </div>
              <span class="chip ${s.completed ? 'chip-done' : 'chip-warn'}">${s.completed ? 'Done' : U.formatHoursMinutes(s.durationMinutes)}</span>
            </div>
          `;
        }).join('')}</div>`
      : U.emptyStateHtml({
          img: 'empty-schedule.svg',
          title: 'Nothing scheduled today yet',
          text: 'Your timetable is empty. Create your first study session.',
          ctaLabel: 'Add Study Session',
          ctaId: 'dashEmptyAddSession',
          compact: true
        });

    const taskRowsHtml = visiblePendingTasks.length
      ? `<div class="item-list">${visiblePendingTasks.map((t) => {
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
          text: state.tasks.length ? 'Every task on your list is complete. Enjoy a restful break.' : "You haven't added any tasks yet. Start by adding your first task.",
          ctaLabel: 'Add Task',
          ctaId: 'dashEmptyAddTask',
          compact: true
        });

    container.innerHTML = `
      <!-- 1. Calm Welcome Banner -->
      <section class="hero-welcome">
        <div>
          <p class="hero-date" style="margin-bottom:8px;">${U.escapeHtml(todayLong)} · ${streak}-day streak</p>
          <h2 class="hero-title">${U.getGreeting()}, <button type="button" class="hero-name-btn" id="dashEditNameBtn" title="Edit your name">${U.escapeHtml(state.profile.name)}</button>!</h2>
          <p class="hero-quote" id="dashQuoteLine" style="cursor:pointer;" title="Click for another quote">“${U.escapeHtml(quote.text)}”</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" id="dashAddTaskHeroBtn"><i data-lucide="plus"></i><span>Add Task</span></button>
            <button type="button" class="btn btn-secondary" id="dashStartFocusBtn"><i data-lucide="play"></i><span>Start Focus Timer</span></button>
          </div>
        </div>
        <div class="hero-illustration">
          <img src="./assets/images/hero-botanical.svg" alt="Study books and blooming plant" />
        </div>
      </section>

      <!-- 2. Clear 3-Card Answer Row (Goal, Next Session, Tasks Done) -->
      <section class="home-snapshot-grid" aria-label="Today at a glance">
        <!-- Daily Study Goal -->
        <article class="card home-focus-card card-hover">
          <div class="card-header" style="margin-bottom:0;">
            <span class="stat-label">Today’s Study Goal</span>
            <span class="stat-icon terracotta"><i data-lucide="target"></i></span>
          </div>
          <div class="home-goal-inline">
            <div class="circular-ring" style="width:96px;height:96px;flex-shrink:0;">
              <svg width="96" height="96" viewBox="0 0 96 96">
                <circle class="ring-bg" cx="48" cy="48" r="${ringRadius}" stroke-width="9"></circle>
                <circle class="ring-fg" cx="48" cy="48" r="${ringRadius}" stroke-width="9"
                  stroke="${goalPct >= 100 ? '#5F7A53' : '#D98770'}"
                  stroke-dasharray="${circumference.toFixed(2)}"
                  stroke-dashoffset="${circumference.toFixed(2)}"
                  data-target-offset="${dashOffset.toFixed(2)}"></circle>
              </svg>
              <div class="ring-center">
                <span class="ring-percent" style="font-size:1.35rem;">${goalPct}%</span>
              </div>
            </div>
            <div>
              <div class="home-big-stat" id="kpiTodayHours">${U.formatHoursMinutes(todayMins)}</div>
              <p class="stat-foot">${goalPct >= 100 ? 'Goal reached today!' : `${U.formatHoursMinutes(remainingMins)} left of ${U.formatHoursMinutes(goalMins)}`}</p>
            </div>
          </div>
        </article>

        <!-- Next Study Session -->
        <article class="card home-focus-card card-hover">
          <div class="card-header" style="margin-bottom:0;">
            <span class="stat-label">Next Study Session</span>
            <span class="stat-icon sage"><i data-lucide="clock"></i></span>
          </div>
          ${nextSession
            ? `<div>
                <div class="home-next-title">${U.escapeHtml(nextSession.title)}</div>
                <p class="stat-foot" style="margin-top:6px;">
                  <span class="subj-dot" style="background:${nextSubj?.color || '#D98770'};"></span>
                  ${U.escapeHtml(nextSubj?.name || 'General')} · ${U.formatTime12(nextSession.startTime)} (${U.formatHoursMinutes(nextSession.durationMinutes)})
                </p>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sage btn-sm" id="dashNextDoneBtn"><i data-lucide="check"></i><span>Mark as Done</span></button>
                <button type="button" class="btn btn-secondary btn-sm" data-nav="schedule">View Timetable</button>
              </div>`
            : `<div>
                <div class="home-next-title">You’re free right now!</div>
                <p class="stat-foot" style="margin-top:6px;">All planned sessions for today are finished.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="dashPlanNextBtn" style="align-self:flex-start;"><i data-lucide="plus"></i><span>Add Study Session</span></button>`
          }
        </article>

        <!-- Tasks Completed -->
        <article class="card home-focus-card card-hover">
          <div class="card-header" style="margin-bottom:0;">
            <span class="stat-label">Today’s Tasks</span>
            <span class="stat-icon butter"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div>
            <div class="home-big-stat" id="kpiTasksDone">${doneTasksToday} done</div>
            <p class="stat-foot" style="margin-top:6px;">${pendingTasksAll.length} pending · ${totalDoneTasks} completed total</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-nav="tasks" style="align-self:flex-start;">View My Tasks</button>
        </article>
      </section>

      <!-- 3. What to Study Today + Pending Tasks -->
      <section class="dashboard-grid">
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Today’s Study Plan</h2>
              <p class="card-subtitle">${todaySessions.filter((s) => s.completed).length} of ${todaySessions.length} sessions done</p>
            </div>
            <div class="toolbar-group">
              <button type="button" class="btn btn-secondary btn-sm" id="dashScheduleAddBtn"><i data-lucide="plus"></i><span>Add Study Session</span></button>
              <button type="button" class="text-link-btn" data-nav="schedule">View Timetable</button>
            </div>
          </div>
          ${scheduleRowsHtml}
        </article>

        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pending Tasks</h2>
              <p class="card-subtitle">${pendingTasksAll.length ? `Showing top ${visiblePendingTasks.length} of ${pendingTasksAll.length}` : 'Nothing overdue or waiting'}</p>
            </div>
            <button type="button" class="text-link-btn" data-nav="tasks">View All Tasks</button>
          </div>
          ${taskRowsHtml}
        </article>
      </section>

      <!-- 4. Weekly Progress -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Weekly Progress</h2>
            <p class="card-subtitle">Hours you studied over the last 7 days</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-nav="analytics"><i data-lucide="bar-chart-3"></i><span>View My Progress</span></button>
        </div>
        <div class="chart-card-body">
          <canvas id="dashboardWeeklyChart" aria-label="Bar chart of weekly study hours"></canvas>
        </div>
      </section>
    `;

    // Bind events
    container.querySelector('#dashEditNameBtn')?.addEventListener('click', () => app.openProfileModal());
    container.querySelector('#dashAddTaskHeroBtn')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(app, { dueDate: todayStr }));
    container.querySelector('#dashStartFocusBtn')?.addEventListener('click', () => app.navigate('timer'));
    container.querySelector('#dashScheduleAddBtn')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashPlanNextBtn')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddSession')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddTask')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(app, { dueDate: todayStr }));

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

    renderWeeklyChart(state);
    U.refreshIcons(container);
  }

  global.StudyBloomDashboard = { render };
})(window);
