/* ==========================================================================
   StudyBloom — Progress & Analytics View (Unified Activity Index + Real Calendar)
   Zero fabricated history · Local calendar dates · Monthly navigation
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  let period = 'weekly'; // 'weekly' | 'monthly'
  let charts = [];

  const initNow = new Date();
  let calYear = initNow.getFullYear();
  let calMonth = initNow.getMonth();
  let selectedDateStr = localDateStr(initNow);

  const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function destroyCharts() {
    charts.forEach((c) => { try { c.destroy(); } catch (e) {} });
    charts = [];
  }

  function buildDayTooltip(cell) {
    const label = U.formatReadableDate(cell.dateStr, { long: true });
    if (cell.isFuture) return `${label}: Upcoming date (future dates are never counted as completed)`;
    if (!cell.isActive) return `${label}: No study activity`;
    const parts = [];
    if (cell.studyMinutes > 0) parts.push(`${U.formatHoursMinutes(cell.studyMinutes)} studied`);
    if (cell.completedSessions > 0) parts.push(`${cell.completedSessions} session${cell.completedSessions === 1 ? '' : 's'}`);
    if (cell.focusSessions > 0) parts.push(`${cell.focusSessions} focus sprint${cell.focusSessions === 1 ? '' : 's'}`);
    if (cell.completedTasks > 0) parts.push(`${cell.completedTasks} task${cell.completedTasks === 1 ? '' : 's'} done`);
    return `${label}: ${parts.join(' · ')}`;
  }

  function renderSelectedDayDetail(state, activityIdx) {
    const detail = U.getActivityForDate(state, selectedDateStr, activityIdx);
    const label = U.formatReadableDate(selectedDateStr, { long: true });
    const isToday = selectedDateStr === activityIdx.todayStr;

    if (detail.isFuture) {
      return `
        <div class="cal-detail-card">
          <div class="cal-detail-head">
            <strong>${U.escapeHtml(label)}</strong>
            <span class="chip chip-warn">Upcoming date</span>
          </div>
          <p class="muted" style="font-size:0.84375rem;">
            ${detail.scheduledMinutes > 0
              ? `${U.formatHoursMinutes(detail.scheduledMinutes)} scheduled. Planned sessions only count toward progress after that date arrives and you mark them done.`
              : 'Future dates cannot show completed study activity.'}
          </p>
        </div>
      `;
    }

    if (!detail.isActive) {
      return `
        <div class="cal-detail-card">
          <div class="cal-detail-head">
            <strong>${U.escapeHtml(label)}${isToday ? ' (Today)' : ''}</strong>
            <span class="chip" style="background:var(--bg-surface);border:1px solid var(--border-subtle);color:var(--text-muted);">Inactive</span>
          </div>
          <p class="muted" style="font-size:0.84375rem;">
            ${detail.scheduledMinutes > 0
              ? `No completed activity yet (${U.formatHoursMinutes(detail.scheduledMinutes)} planned). Mark a session done or complete a focus sprint to activate this day.`
              : 'No qualifying study activity recorded on this date.'}
          </p>
        </div>
      `;
    }

    return `
      <div class="cal-detail-card active">
        <div class="cal-detail-head">
          <strong>${U.escapeHtml(label)}${isToday ? ' (Today)' : ''}</strong>
          <span class="chip chip-done">Active day · ${U.formatHoursMinutes(detail.studyMinutes)}</span>
        </div>
        <div class="cal-detail-metrics">
          <span><strong>${detail.completedSessions}</strong> completed session${detail.completedSessions === 1 ? '' : 's'}</span>
          <span><strong>${detail.focusSessions}</strong> focus sprint${detail.focusSessions === 1 ? '' : 's'}</span>
          <span><strong>${detail.completedTasks}</strong> task${detail.completedTasks === 1 ? '' : 's'} done</span>
        </div>
      </div>
    `;
  }

  function buildCalendarHtml(state, activityIdx) {
    const monthData = U.getMonthStats(state, calYear, calMonth, activityIdx);
    const currentStreak = U.calculateStreak(state, activityIdx);
    const longestStreak = U.calculateLongestStreak(state, activityIdx);
    const todayStr = activityIdx.todayStr;
    const isCurrentMonth = calYear === new Date().getFullYear() && calMonth === new Date().getMonth();

    const blanks = Array.from({ length: monthData.leadingBlanks }, () => `<div class="cal-cell-blank" aria-hidden="true"></div>`).join('');
    const days = monthData.cells.map((cell) => {
      const cls = [
        'cal-day',
        `lvl-${cell.level}`,
        cell.isFuture ? 'is-future' : '',
        cell.dateStr === todayStr ? 'is-today' : '',
        cell.dateStr === selectedDateStr ? 'is-selected' : ''
      ].filter(Boolean).join(' ');
      const tip = U.escapeHtml(buildDayTooltip(cell));
      const subLabel = cell.isActive && cell.studyMinutes > 0
        ? `<span class="cal-day-mins">${U.formatHoursMinutes(cell.studyMinutes)}</span>`
        : '';
      return `
        <button type="button" class="${cls}" data-cal-date="${cell.dateStr}" title="${tip}" aria-label="${tip}" aria-pressed="${cell.dateStr === selectedDateStr ? 'true' : 'false'}">
          <span class="cal-day-num">${cell.day}</span>
          ${subLabel}
        </button>
      `;
    }).join('');

    return `
      <article class="card" style="margin-top:16px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Study Consistency Calendar</h2>
            <p class="card-subtitle">Local calendar month view showing only your actual qualifying study activity</p>
          </div>
          <div class="cal-nav-group">
            <div class="date-nav">
              <button type="button" class="icon-btn sm" id="calPrevMonth" aria-label="Previous month"><i data-lucide="chevron-left"></i></button>
              <span class="date-nav-label">${U.escapeHtml(monthData.monthLabel)}</span>
              <button type="button" class="icon-btn sm" id="calNextMonth" aria-label="Next month"><i data-lucide="chevron-right"></i></button>
            </div>
            ${isCurrentMonth ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="calTodayBtn">Today</button>`}
          </div>
        </div>

        <div class="cal-summary-strip">
          <span class="chip chip-warn"><i data-lucide="clock"></i>${U.formatHoursMinutes(monthData.totalMinutes)} this month</span>
          <span class="chip chip-done"><i data-lucide="calendar-check"></i>${monthData.activeDays} active day${monthData.activeDays === 1 ? '' : 's'}</span>
          <span class="chip chip-warn"><i data-lucide="flame"></i>Current streak: ${currentStreak}d</span>
          <span class="chip chip-done"><i data-lucide="award"></i>Best streak: ${longestStreak}d</span>
        </div>

        <div class="cal-weekdays" aria-hidden="true">
          ${WEEKDAY_HEADERS.map((w) => `<span>${w}</span>`).join('')}
        </div>
        <div class="cal-grid" role="grid" aria-label="${U.escapeHtml(monthData.monthLabel)} study consistency calendar">
          ${blanks}${days}
        </div>

        <div class="cal-footer-bar">
          <p class="cal-rule-note">Counts completed study sessions, completed Pomodoro sprints, and completed tasks (by completion date). Pending items, paused/unstarted timers, and future dates never count.</p>
          <div class="heatmap-legend" style="margin-top:0;">
            <span>Inactive</span>
            <span class="heatmap-cell" title="No qualifying activity"></span>
            <span class="heatmap-cell lvl-1" title="Light activity or completed task"></span>
            <span class="heatmap-cell lvl-2" title="35–64% of daily goal"></span>
            <span class="heatmap-cell lvl-3" title="65–99% of daily goal"></span>
            <span class="heatmap-cell lvl-4" title="Daily goal met (100%+)"></span>
            <span>Goal met</span>
            <span class="heatmap-cell future" title="Upcoming date"></span>
            <span>Future</span>
          </div>
        </div>

        <div id="calDetailHost">${renderSelectedDayDetail(state, activityIdx)}</div>
      </article>
    `;
  }

  function renderCharts(state, activityIdx) {
    destroyCharts();
    if (typeof Chart === 'undefined') return;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isNarrow = window.innerWidth <= 768;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const animMs = isNarrow ? 280 : 720;
    const gridColor = isDark ? 'rgba(255,214,194,0.09)' : 'rgba(115,84,71,0.09)';
    const tickColor = isDark ? '#E6D4C6' : '#5B4B43';
    const numDays = period === 'weekly' ? 7 : 30;
    const stats = U.getLastNDaysStats(state, numDays, activityIdx);
    const dateSet = new Set(stats.map((s) => s.dateStr));

    const tooltipStyle = {
      backgroundColor: isDark ? '#251D19' : '#382E2A',
      titleColor: '#FFF8F1',
      bodyColor: '#F5DFA5',
      padding: 10,
      titleFont: { family: 'DM Sans', size: 12.5, weight: '700' },
      bodyFont: { family: 'DM Sans', size: 12.5 },
      cornerRadius: 9
    };

    // 1. Trend Chart (Bar for weekly, smooth Area Line for monthly)
    const trendEl = document.getElementById('analyticsTrendChart');
    if (trendEl) {
      charts.push(new Chart(trendEl, {
        type: period === 'weekly' ? 'bar' : 'line',
        data: {
          labels: stats.map((d) => d.label),
          datasets: [{
            label: 'Study Hours',
            data: stats.map((d) => d.hours),
            backgroundColor: period === 'weekly' ? '#C97961' : 'rgba(201,121,97,0.18)',
            borderColor: '#C97961',
            borderWidth: period === 'weekly' ? 0 : 3,
            borderRadius: period === 'weekly' ? 8 : 0,
            fill: period === 'monthly',
            tension: 0.36,
            pointRadius: period === 'monthly' ? 3.5 : 0,
            pointBackgroundColor: '#C97961',
            maxBarThickness: 40
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          devicePixelRatio: dpr,
          resizeDelay: 120,
          animation: reduced ? false : { duration: animMs, easing: 'easeOutQuart' },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltipStyle,
              callbacks: { label: (ctx) => ` ${U.formatHoursMinutes(stats[ctx.dataIndex].minutes)}` }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: tickColor, maxTicksLimit: period === 'weekly' ? 7 : 8, font: { family: 'DM Sans', size: 12, weight: '600' } }
            },
            y: {
              beginAtZero: true,
              grid: { color: gridColor, drawTicks: false },
              border: { display: false },
              ticks: { color: tickColor, font: { family: 'DM Sans', size: 12 }, callback: (v) => `${v}h` }
            }
          }
        }
      }));
    }

    // 2. Subject-wise Distribution Doughnut
    const subjEl = document.getElementById('analyticsSubjectChart');
    if (subjEl) {
      const subjData = state.subjects
        .map((s) => ({ name: s.name, color: s.color, mins: U.getSubjectMinutes(state, s.id, dateSet) }))
        .filter((x) => x.mins > 0);

      if (subjData.length) {
        charts.push(new Chart(subjEl, {
          type: 'doughnut',
          data: {
            labels: subjData.map((x) => x.name),
            datasets: [{
              data: subjData.map((x) => Number((x.mins / 60).toFixed(2))),
              backgroundColor: subjData.map((x) => x.color),
              borderColor: isDark ? '#251D19' : '#FFFCF8',
              borderWidth: 3.5,
              hoverOffset: 10
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            devicePixelRatio: dpr,
            resizeDelay: 120,
            cutout: '64%',
            animation: reduced ? false : { duration: animMs },
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: tickColor, usePointStyle: true, padding: 12, font: { family: 'DM Sans', size: 12, weight: '600' } }
              },
              tooltip: {
                ...tooltipStyle,
                callbacks: {
                  label: (ctx) => {
                    const m = subjData[ctx.dataIndex].mins;
                    return ` ${ctx.label}: ${U.formatHoursMinutes(m)}`;
                  }
                }
              }
            }
          }
        }));
      } else {
        const ctx = subjEl.getContext('2d');
        ctx.clearRect(0, 0, subjEl.width, subjEl.height);
        ctx.fillStyle = tickColor;
        ctx.font = '600 13px DM Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Log study sessions to view subject breakdown', subjEl.width / 2, subjEl.height / 2);
      }
    }

    // 3. Scheduled vs Completed Hours (Last 7 days)
    const compEl = document.getElementById('analyticsCompareChart');
    if (compEl) {
      const compStats = U.getLastNDaysStats(state, 7, activityIdx);
      charts.push(new Chart(compEl, {
        type: 'bar',
        data: {
          labels: compStats.map((d) => d.label),
          datasets: [
            {
              label: 'Scheduled',
              data: compStats.map((d) => d.scheduledHours),
              backgroundColor: isDark ? 'rgba(243,221,166,0.48)' : '#F3DDA6',
              borderRadius: 6
            },
            {
              label: 'Actual Studied',
              data: compStats.map((d) => d.hours),
              backgroundColor: '#4F6E42',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          devicePixelRatio: dpr,
          resizeDelay: 120,
          animation: reduced ? false : { duration: animMs },
          plugins: {
            legend: { position: 'bottom', labels: { color: tickColor, usePointStyle: true, font: { family: 'DM Sans', size: 12, weight: '600' } } },
            tooltip: tooltipStyle
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tickColor, font: { family: 'DM Sans', size: 12 } } },
            y: { beginAtZero: true, grid: { color: gridColor }, border: { display: false }, ticks: { color: tickColor, font: { family: 'DM Sans', size: 12 }, callback: (v) => `${v}h` } }
          }
        }
      }));
    }

    // 4. Task Breakdown by Priority (Pending vs Completed)
    const taskEl = document.getElementById('analyticsTasksChart');
    if (taskEl) {
      const prios = ['high', 'medium', 'low'];
      const doneCounts = prios.map((p) => state.tasks.filter((t) => t.priority === p && t.completed).length);
      const openCounts = prios.map((p) => state.tasks.filter((t) => t.priority === p && !t.completed).length);

      charts.push(new Chart(taskEl, {
        type: 'bar',
        data: {
          labels: ['High Priority', 'Medium Priority', 'Low Priority'],
          datasets: [
            { label: 'Completed', data: doneCounts, backgroundColor: '#B8C9AD', borderRadius: 6 },
            { label: 'Pending', data: openCounts, backgroundColor: '#C97961', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          devicePixelRatio: dpr,
          resizeDelay: 120,
          animation: reduced ? false : { duration: animMs },
          plugins: {
            legend: { position: 'bottom', labels: { color: tickColor, usePointStyle: true, font: { family: 'DM Sans', size: 12, weight: '600' } } },
            tooltip: tooltipStyle
          },
          scales: {
            x: { stacked: true, grid: { display: false }, ticks: { color: tickColor, font: { family: 'DM Sans', size: 12 } } },
            y: { stacked: true, beginAtZero: true, grid: { color: gridColor }, border: { display: false }, ticks: { stepSize: 1, color: tickColor, font: { family: 'DM Sans', size: 12 } } }
          }
        }
      }));
    }
  }

  function bindCalendarEvents(container, app, activityIdx) {
    container.querySelector('#calPrevMonth')?.addEventListener('click', () => {
      calMonth -= 1;
      if (calMonth < 0) { calMonth = 11; calYear -= 1; }
      render(container, app);
    });
    container.querySelector('#calNextMonth')?.addEventListener('click', () => {
      calMonth += 1;
      if (calMonth > 11) { calMonth = 0; calYear += 1; }
      render(container, app);
    });
    container.querySelector('#calTodayBtn')?.addEventListener('click', () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      selectedDateStr = localDateStr(now);
      render(container, app);
    });
    container.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDateStr = btn.dataset.calDate;
        container.querySelectorAll('[data-cal-date]').forEach((b) => {
          const sel = b.dataset.calDate === selectedDateStr;
          b.classList.toggle('is-selected', sel);
          b.setAttribute('aria-pressed', String(sel));
        });
        const host = container.querySelector('#calDetailHost');
        if (host) host.innerHTML = renderSelectedDayDetail(app.state, activityIdx);
      });
    });
  }

  function render(container, app) {
    const state = app.state;
    const activityIdx = U.buildActivityIndex(state);
    const todayStr = activityIdx.todayStr;
    const todayMins = U.getStudyMinutesForDate(state, todayStr, activityIdx);
    const weekMins = U.getLastNDaysStats(state, 7, activityIdx).reduce((a, d) => a + d.minutes, 0);
    const monthMins = U.getLastNDaysStats(state, 30, activityIdx).reduce((a, d) => a + d.minutes, 0);
    const totalStudyAll = U.getTotalCompletedStudyMinutes(state, activityIdx);
    const totalActiveDays = U.getActiveStudyDaysCount(state, null, activityIdx);
    const weeklyProd = U.calculateWeeklyProductivity(state, activityIdx);
    const streak = U.calculateStreak(state, activityIdx);
    let completedSessionsAll = 0;
    let completedFocusAll = 0;
    let completedTasksAll = 0;
    for (const b of activityIdx.byDate.values()) {
      if (!b.isFuture) {
        completedSessionsAll += b.completedSessions;
        completedFocusAll += b.focusSessions;
        completedTasksAll += b.completedTasks;
      }
    }
    const totalCompletedCount = completedSessionsAll + completedFocusAll;

    const kpiHtml = `
      <section class="stats-grid">
        <article class="stat-card accent-terracotta">
          <div class="stat-top"><span class="stat-label">Today’s Study Hours</span><span class="stat-icon terracotta"><i data-lucide="sun"></i></span></div>
          <div class="stat-value">${U.formatHoursDecimal(todayMins)}</div>
          <div class="stat-foot">${U.formatHoursMinutes(todayMins)} logged today</div>
        </article>
        <article class="stat-card accent-butter">
          <div class="stat-top"><span class="stat-label">Last 7 Days</span><span class="stat-icon butter"><i data-lucide="calendar-days"></i></span></div>
          <div class="stat-value">${U.formatHoursDecimal(weekMins)}</div>
          <div class="stat-foot">${weeklyProd}% of weekly target</div>
        </article>
        <article class="stat-card accent-sage">
          <div class="stat-top"><span class="stat-label">Active Study Days</span><span class="stat-icon sage"><i data-lucide="bar-chart-3"></i></span></div>
          <div class="stat-value">${totalActiveDays}</div>
          <div class="stat-foot">${U.formatHoursDecimal(monthMins)} in last 30 days · ${U.formatHoursDecimal(totalStudyAll)} total</div>
        </article>
        <article class="stat-card accent-peach">
          <div class="stat-top"><span class="stat-label">Streak &amp; Sessions</span><span class="stat-icon coral"><i data-lucide="flame"></i></span></div>
          <div class="stat-value">${streak}d</div>
          <div class="stat-foot">${totalCompletedCount} completed session${totalCompletedCount === 1 ? '' : 's'} · ${completedTasksAll} task${completedTasksAll === 1 ? '' : 's'} done</div>
        </article>
      </section>
    `;

    const hasAnyChartData = totalStudyAll > 0 || state.tasks.length > 0 || state.sessions.length > 0;
    if (!hasAnyChartData) {
      destroyCharts();
      container.innerHTML = `
        ${kpiHtml}
        <div class="card">
          ${U.emptyStateHtml({
            img: 'empty-goals.svg',
            title: 'Your progress will appear here once you start studying.',
            text: 'Complete a study session, Pomodoro sprint, or task to see real charts, streaks, and subject breakdowns. Nothing is ever fabricated.',
            ctaLabel: 'Add Study Session',
            ctaId: 'anEmptyAddSession'
          })}
        </div>
        ${buildCalendarHtml(state, activityIdx)}
      `;
      container.querySelector('#anEmptyAddSession')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app));
      bindCalendarEvents(container, app, activityIdx);
      U.refreshIcons(container);
      return;
    }

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <div class="segmented-control" role="tablist" aria-label="Analytics time range">
            <button type="button" class="seg-btn ${period === 'weekly' ? 'active' : ''}" data-an-period="weekly">Weekly (7 days)</button>
            <button type="button" class="seg-btn ${period === 'monthly' ? 'active' : ''}" data-an-period="monthly">Monthly (30 days)</button>
          </div>
        </div>
        <span class="chip chip-done"><i data-lucide="trending-up"></i>Weekly productivity: ${weeklyProd}%</span>
      </div>

      ${kpiHtml}

      <div class="analytics-charts-grid">
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${period === 'weekly' ? '7-Day Study Hours' : '30-Day Study Trend'}</h2>
              <p class="card-subtitle">Calculated from completed sessions and Pomodoro sprints</p>
            </div>
          </div>
          <div class="chart-card-body" style="height:248px;">
            <canvas id="analyticsTrendChart"></canvas>
          </div>
        </article>

        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Subject Distribution</h2>
              <p class="card-subtitle">${period === 'weekly' ? 'Last 7 days' : 'Last 30 days'} by subject</p>
            </div>
          </div>
          <div class="chart-card-body" style="height:248px;">
            <canvas id="analyticsSubjectChart"></canvas>
          </div>
        </article>
      </div>

      <div class="analytics-charts-grid even">
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Scheduled vs. Actual Study</h2>
              <p class="card-subtitle">Compare your weekly plan with completed hours</p>
            </div>
          </div>
          <div class="chart-card-body" style="height:228px;">
            <canvas id="analyticsCompareChart"></canvas>
          </div>
        </article>

        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Tasks by Priority</h2>
              <p class="card-subtitle">Completed vs. remaining tasks across priority levels</p>
            </div>
          </div>
          <div class="chart-card-body" style="height:228px;">
            <canvas id="analyticsTasksChart"></canvas>
          </div>
        </article>
      </div>

      ${buildCalendarHtml(state, activityIdx)}
    `;

    container.querySelectorAll('[data-an-period]').forEach((b) => {
      b.addEventListener('click', () => {
        period = b.dataset.anPeriod;
        render(container, app);
      });
    });

    bindCalendarEvents(container, app, activityIdx);
    U.refreshIcons(container);
    requestAnimationFrame(() => renderCharts(state, activityIdx));
  }

  global.StudyBloomAnalytics = { render };
})(window);