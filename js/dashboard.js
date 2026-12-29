/* ==========================================================================
   StudyBloom — Dashboard View
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  let weeklyChart = null;

  function buildMiniCalendarHtml(state) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDate = now.getDate();
    const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthLabel = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const goalMins = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 240);

    let cells = weekdays.map((w) => `<div class="mini-cal-head">${w}</div>`).join('');
    for (let i = 0; i < firstDay; i++) {
      cells += `<div class="mini-cal-day empty"></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const mins = U.getStudyMinutesForDate(state, ds);
      const cls = ['mini-cal-day'];
      if (mins >= goalMins) cls.push('strong');
      else if (mins >= 15) cls.push('active');
      if (d === todayDate) cls.push('is-today');
      cells += `<div class="${cls.join(' ')}" title="${ds}: ${U.formatHoursMinutes(mins)} studied">${d}</div>`;
    }

    return `
      <div class="card card-hover">
        <div class="card-header">
          <div class="card-title-group">
            <h2 class="card-title">Streak Calendar</h2>
          </div>
          <span class="chip chip-done"><i data-lucide="calendar"></i>${U.escapeHtml(monthLabel)}</span>
        </div>
        <div class="mini-calendar-grid">${cells}</div>
        <div class="item-meta" style="margin-top:12px;justify-content:space-between;">
          <span>Longest streak: <strong>${U.calculateLongestStreak(state)} days</strong></span>
          <span>Daily score: <strong>${U.calculateDailyProductivityScore(state)}/100</strong></span>
        </div>
      </div>
    `;
  }

  function renderWeeklyChart(state) {
    const canvas = document.getElementById('dashboardWeeklyChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const last7 = U.getLastNDaysStats(state, 7);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(255,214,194,0.09)' : 'rgba(115,84,71,0.09)';
    const tickColor = isDark ? '#C8B5A8' : '#735447';
    const todayStr = localDateStr();
    const goalHours = Number(((Number(state.settings.dailyStudyGoalMinutes) || 240) / 60).toFixed(1));

    const bgColors = last7.map((d) => (d.dateStr === todayStr ? '#C96F52' : '#F2B8A0'));
    const hoverColors = last7.map((d) => (d.dateStr === todayStr ? '#AE573C' : '#F28C78'));
    if (isDark) {
      last7.forEach((d, i) => {
        if (d.dateStr !== todayStr) bgColors[i] = 'rgba(242,140,120,0.48)';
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
            borderRadius: 12,
            borderSkipped: false,
            maxBarThickness: 42
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced ? false : { duration: 680, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#271F1B' : '#382E2A',
            titleColor: '#FFF8EF',
            bodyColor: '#FFD6C2',
            padding: 11,
            cornerRadius: 10,
            callbacks: {
              label: (ctx) => {
                const d = last7[ctx.dataIndex];
                return ` ${U.formatHoursMinutes(d.minutes)} (Goal: ${goalHours}h)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'Plus Jakarta Sans', weight: '600', size: 12 } }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(goalHours + 1, ...last7.map((d) => d.hours)) ,
            grid: { color: gridColor, drawTicks: false },
            border: { display: false },
            ticks: {
              color: tickColor,
              font: { family: 'Plus Jakarta Sans', size: 11 },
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

    const todayMins = U.getStudyMinutesForDate(state, todayStr);
    const goalMins = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 240);
    const goalPct = Math.min(100, Math.round((todayMins / goalMins) * 100));
    const remainingMins = Math.max(0, goalMins - todayMins);
    const ringRadius = 70;
    const circumference = 2 * Math.PI * ringRadius;
    const dashOffset = circumference * (1 - goalPct / 100);

    const tasksCompletedTotal = state.tasks.filter((t) => t.completed).length;
    const tasksTotal = state.tasks.length;
    const streak = U.calculateStreak(state);
    const score = U.calculateDailyProductivityScore(state);

    const todaySessions = state.sessions
      .filter((s) => s.date === todayStr)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const todayAndUrgentTasks = state.tasks
      .filter((t) => t.dueDate === todayStr || (!t.completed && t.dueDate < todayStr))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pOrder = { high: 0, medium: 1, low: 2 };
        return (pOrder[a.priority] ?? 1) - (pOrder[b.priority] ?? 1);
      })
      .slice(0, 6);

    const upcomingExams = state.exams
      .filter((e) => (U.daysUntil(e.date) ?? -1) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);

    const achievements = U.getAchievements(state);
    const unlockedCount = achievements.filter((a) => a.unlocked).length;
    const featuredBadges = [...achievements]
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked))
      .slice(0, 3);

    const scheduleRowsHtml = todaySessions.length
      ? `<div class="item-list">${todaySessions.map((s) => {
          const subj = U.getSubject(state, s.subjectId);
          const color = subj?.color || '#C96F52';
          return `
            <div class="session-row ${s.completed ? 'completed' : ''}">
              <span class="session-color-bar" style="background:${color};"></span>
              <button type="button" class="check-btn ${s.completed ? 'checked' : ''}" data-dash-toggle-session="${s.id}" aria-label="${s.completed ? 'Mark session incomplete' : 'Mark session completed'}">
                <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="item-body">
                <div class="item-title">${U.escapeHtml(s.title)}</div>
                <div class="item-meta">
                  <span class="chip chip-subject" style="--subj-color:${color};">${U.escapeHtml(subj?.name || 'General')}</span>
                  <span class="item-meta-inline"><i data-lucide="clock"></i>${U.formatTime12(s.startTime)} – ${U.formatTime12(s.endTime)}</span>
                  <span>(${U.formatHoursMinutes(s.durationMinutes)})</span>
                </div>
              </div>
              <span class="chip ${s.completed ? 'chip-done' : 'chip-warn'}">${s.completed ? 'Done' : 'Planned'}</span>
            </div>
          `;
        }).join('')}</div>`
      : U.emptyStateHtml({
          img: 'empty-schedule.svg',
          title: 'Open canvas today',
          text: 'Plan a gentle study block to keep your rhythm flowing.',
          ctaLabel: 'Add session',
          ctaId: 'dashEmptyAddSession',
          compact: true
        });

    const taskRowsHtml = todayAndUrgentTasks.length
      ? `<div class="item-list">${todayAndUrgentTasks.map((t) => {
          const subj = U.getSubject(state, t.subjectId);
          const isOverdue = !t.completed && t.dueDate < todayStr;
          return `
            <div class="task-row ${t.completed ? 'completed' : ''}">
              <button type="button" class="check-btn ${t.completed ? 'checked' : ''}" data-dash-toggle-task="${t.id}" aria-label="${t.completed ? 'Mark task incomplete' : 'Mark task complete'}">
                <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="item-body">
                <div class="item-title">${U.escapeHtml(t.title)}</div>
                <div class="item-meta">
                  ${subj ? `<span class="subj-dot" style="background:${subj.color};"></span><span>${U.escapeHtml(subj.name)}</span>` : ''}
                  ${isOverdue ? `<span class="chip chip-overdue">Overdue</span>` : ''}
                  <span class="chip chip-${t.priority}">${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : U.emptyStateHtml({
          img: 'empty-tasks.svg',
          title: 'All clear for today!',
          text: 'No pending tasks due today. Take a breath or plan ahead.',
          ctaLabel: 'Add task',
          ctaId: 'dashEmptyAddTask',
          compact: true
        });

    container.innerHTML = `
      <!-- Welcome Hero -->
      <section class="hero-welcome">
        <div>
          <span class="hero-eyebrow"><i data-lucide="sparkles"></i>Productivity score today: ${score}/100</span>
          <h2 class="hero-title">${U.getGreeting()}, future achiever!<br/>Welcome back, <button type="button" class="hero-name-btn" id="dashEditNameBtn" title="Click to edit your profile">${U.escapeHtml(state.profile.name)}</button></h2>
          <p class="hero-date">${U.escapeHtml(todayLong)}</p>
          <p class="hero-quote">“${U.escapeHtml(quote.text)}”</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" id="dashStartFocusBtn"><i data-lucide="play"></i><span>Start Focus Timer</span></button>
            <button type="button" class="btn btn-secondary" id="dashAddSessionBtn"><i data-lucide="calendar-plus"></i><span>Schedule Session</span></button>
          </div>
        </div>
        <div class="hero-illustration">
          <img src="./assets/images/hero-botanical.svg" alt="Illustrated books, ceramic vase with blooming flower, and warm mug" />
        </div>
      </section>

      <!-- Statistics Cards -->
      <section class="stats-grid" aria-label="Key study metrics">
        <article class="stat-card accent-terracotta">
          <div class="stat-top">
            <span class="stat-label">Today’s Study Hours</span>
            <span class="stat-icon terracotta"><i data-lucide="clock"></i></span>
          </div>
          <div class="stat-value" id="kpiTodayHours">0.0h</div>
          <div class="stat-foot">${U.formatHoursMinutes(todayMins)} of ${U.formatHoursMinutes(goalMins)} daily goal</div>
        </article>

        <article class="stat-card accent-sage">
          <div class="stat-top">
            <span class="stat-label">Tasks Completed</span>
            <span class="stat-icon sage"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div class="stat-value" id="kpiTasksDone">0</div>
          <div class="stat-foot">${tasksTotal - tasksCompletedTotal} remaining across ${tasksTotal} total</div>
        </article>

        <article class="stat-card accent-butter">
          <div class="stat-top">
            <span class="stat-label">Active Subjects</span>
            <span class="stat-icon butter"><i data-lucide="book-open"></i></span>
          </div>
          <div class="stat-value" id="kpiSubjects">0</div>
          <div class="stat-foot">${upcomingExams.length} upcoming exam${upcomingExams.length === 1 ? '' : 's'} planned</div>
        </article>

        <article class="stat-card accent-peach">
          <div class="stat-top">
            <span class="stat-label">Current Study Streak</span>
            <span class="stat-icon coral"><i data-lucide="flame"></i></span>
          </div>
          <div class="stat-value" id="kpiStreak">0</div>
          <div class="stat-foot">days consistent · best ${U.calculateLongestStreak(state)}d</div>
        </article>
      </section>

      <!-- Primary Dashboard Grid -->
      <section class="dashboard-grid">
        <!-- Today's Schedule -->
        <article class="card">
          <div class="card-header">
            <div class="card-title-group">
              <div>
                <h2 class="card-title">Today’s Schedule</h2>
                <p class="card-subtitle">${todaySessions.filter((s) => s.completed).length} of ${todaySessions.length} sessions completed</p>
              </div>
            </div>
            <div class="toolbar-group">
              <button type="button" class="btn btn-secondary btn-sm" id="dashScheduleAddBtn"><i data-lucide="plus"></i><span>New Session</span></button>
              <button type="button" class="text-link-btn" data-nav="schedule">Full timetable</button>
            </div>
          </div>
          ${scheduleRowsHtml}
        </article>

        <!-- Daily Goal Progress Ring -->
        <article class="card">
          <div class="card-header">
            <div class="card-title-group">
              <div>
                <h2 class="card-title">Daily Goal</h2>
                <p class="card-subtitle">Target: ${U.formatHoursMinutes(goalMins)}</p>
              </div>
            </div>
            <button type="button" class="text-link-btn" data-nav="goals">All goals</button>
          </div>
          <div class="goal-ring-layout">
            <div class="circular-ring" style="width:176px;height:176px;">
              <svg width="176" height="176" viewBox="0 0 176 176">
                <circle class="ring-bg" cx="88" cy="88" r="${ringRadius}" stroke-width="14"></circle>
                <circle class="ring-fg" cx="88" cy="88" r="${ringRadius}" stroke-width="14"
                  stroke="${goalPct >= 100 ? '#748E62' : '#C96F52'}"
                  stroke-dasharray="${circumference.toFixed(2)}"
                  stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
              </svg>
              <div class="ring-center">
                <span class="ring-percent" id="dashGoalPct">${goalPct}%</span>
                <span class="ring-caption">${goalPct >= 100 ? 'Goal bloomed!' : 'completed'}</span>
              </div>
            </div>
            <p class="goal-ring-meta">
              ${goalPct >= 100
                ? 'Wonderful work today — you reached your full study bloom!'
                : `Just <strong>${U.formatHoursMinutes(remainingMins)}</strong> more to complete today’s target.`}
            </p>
            <div class="goal-ring-stats">
              <div class="mini-metric">
                <strong>${U.formatHoursMinutes(todayMins)}</strong>
                <span>Studied today</span>
              </div>
              <div class="mini-metric">
                <strong>${state.timerHistory.filter((t) => t.date === todayStr).length}</strong>
                <span>Focus sprints</span>
              </div>
            </div>
          </div>
        </article>
      </section>

      <!-- Weekly Chart + Today's Tasks -->
      <section class="dashboard-grid" style="margin-bottom:20px;">
        <article class="card">
          <div class="card-header">
            <div class="card-title-group">
              <div>
                <h2 class="card-title">Weekly Study Overview</h2>
                <p class="card-subtitle">Actual completed sessions &amp; focus sprints (last 7 days)</p>
              </div>
            </div>
            <button type="button" class="text-link-btn" data-nav="analytics">Analytics</button>
          </div>
          <div class="chart-card-body">
            <canvas id="dashboardWeeklyChart" aria-label="Bar chart of weekly study hours"></canvas>
          </div>
        </article>

        <article class="card">
          <div class="card-header">
            <div class="card-title-group">
              <div>
                <h2 class="card-title">Today’s Tasks</h2>
                <p class="card-subtitle">Quick check-off for due &amp; overdue items</p>
              </div>
            </div>
            <button type="button" class="text-link-btn" data-nav="tasks">Manage tasks</button>
          </div>
          ${taskRowsHtml}
        </article>
      </section>

      <!-- Bottom Strip: Motivation + Streak Calendar + Upcoming & Badges -->
      <section class="dashboard-secondary-grid">
        <article class="card motivation-card card-hover" id="dashMotivationCard" role="button" tabindex="0" aria-label="Show another motivational quote">
          <div class="card-header" style="margin-bottom:4px;">
            <span class="chip chip-warn"><i data-lucide="sparkles"></i>Daily Motivation</span>
          </div>
          <p class="motivation-text" id="dashMotivationText">“${U.escapeHtml(quote.text)}”</p>
          <div class="motivation-author" id="dashMotivationAuthor">— ${U.escapeHtml(quote.author)}</div>
          <span class="motivation-hint"><i data-lucide="refresh-cw"></i>Tap card for a fresh message</span>
        </article>

        ${buildMiniCalendarHtml(state)}

        <article class="card card-hover">
          <div class="card-header">
            <div>
              <h2 class="card-title">Upcoming &amp; Badges</h2>
              <p class="card-subtitle">${unlockedCount} of ${achievements.length} badges unlocked</p>
            </div>
            <button type="button" class="text-link-btn" data-nav="exams">Exams</button>
          </div>
          ${upcomingExams.length
            ? `<div class="item-list" style="margin-bottom:14px;">${upcomingExams.map((e) => {
                const du = U.daysUntil(e.date);
                const subj = U.getSubject(state, e.subjectId);
                return `
                  <div class="session-row" style="padding:10px 12px;">
                    <span class="subj-dot" style="background:${subj?.color || '#C96F52'};"></span>
                    <div class="item-body">
                      <div class="item-title" style="font-size:0.86rem;">${U.escapeHtml(e.title)}</div>
                      <div class="item-meta">${U.formatReadableDate(e.date)}</div>
                    </div>
                    <span class="exam-countdown ${du <= 7 ? 'urgent' : ''}" style="font-size:0.72rem;padding:3px 9px;">${du === 0 ? 'Today' : du === 1 ? 'Tomorrow' : `${du}d`}</span>
                  </div>
                `;
              }).join('')}</div>`
            : `<p class="muted" style="font-size:0.85rem;margin-bottom:14px;">No upcoming exams right now.</p>`
          }
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${featuredBadges.map((b) => `
              <span class="chip ${b.unlocked ? 'chip-done' : ''}" style="${b.unlocked ? '' : 'background:var(--bg-surface-alt);color:var(--text-muted);opacity:0.7;'}" title="${U.escapeHtml(b.desc)}">
                <i data-lucide="${b.icon}"></i>${U.escapeHtml(b.title)}
              </span>
            `).join('')}
          </div>
        </article>
      </section>
    `;

    // Animate KPI counters
    U.animateCount(document.getElementById('kpiTodayHours'), todayMins / 60, (v) => `${v.toFixed(1)}h`);
    U.animateCount(document.getElementById('kpiTasksDone'), tasksCompletedTotal, (v) => String(Math.round(v)));
    U.animateCount(document.getElementById('kpiSubjects'), state.subjects.length, (v) => String(Math.round(v)));
    U.animateCount(document.getElementById('kpiStreak'), streak, (v) => `${Math.round(v)}d`);

    // Render Chart.js Weekly Overview
    renderWeeklyChart(state);

    // Events
    container.querySelector('#dashEditNameBtn')?.addEventListener('click', () => app.openProfileModal());
    container.querySelector('#dashStartFocusBtn')?.addEventListener('click', () => app.navigate('timer'));
    container.querySelector('#dashAddSessionBtn')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashScheduleAddBtn')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddSession')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { date: todayStr }));
    container.querySelector('#dashEmptyAddTask')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(app, { dueDate: todayStr }));

    container.querySelectorAll('[data-dash-toggle-session]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.dashToggleSession;
        global.StudyBloomSchedule.toggleComplete(app, id);
      });
    });

    container.querySelectorAll('[data-dash-toggle-task]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.dashToggleTask;
        global.StudyBloomTasks.toggleComplete(app, id);
      });
    });

    const motCard = container.querySelector('#dashMotivationCard');
    const cycleQuote = () => {
      state.meta.quoteIndex = ((Number(state.meta.quoteIndex) || 0) + 1) % U.QUOTES.length;
      const next = U.QUOTES[state.meta.quoteIndex];
      const tEl = container.querySelector('#dashMotivationText');
      const aEl = container.querySelector('#dashMotivationAuthor');
      if (tEl && aEl) {
        tEl.style.opacity = '0';
        setTimeout(() => {
          tEl.textContent = `“${next.text}”`;
          aEl.textContent = `— ${next.author}`;
          tEl.style.opacity = '1';
        }, 140);
      }
      app.persistOnly();
      app.updateSidebarQuote();
    };
    motCard?.addEventListener('click', cycleQuote);
    motCard?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cycleQuote();
      }
    });

    U.refreshIcons(container);
  }

  global.StudyBloomDashboard = { render };
})(window);
