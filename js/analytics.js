/* ==========================================================================
   StudyBloom — Progress & Analytics View (Live Chart.js + Streak Heatmap)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, addDays } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  let period = 'weekly'; // 'weekly' | 'monthly'
  let charts = [];

  function destroyCharts() {
    charts.forEach((c) => { try { c.destroy(); } catch (e) {} });
    charts = [];
  }

  function buildHeatmapHtml(state) {
    const today = new Date();
    const todayStr = localDateStr(today);
    const goalMins = Math.max(15, Number(state.settings.dailyStudyGoalMinutes) || 180);
    // 12 weeks ending on current week's end
    const totalDays = 12 * 7;
    const start = addDays(today, -(totalDays - 1));
    const cols = [];

    for (let w = 0; w < 12; w++) {
      let cells = '';
      for (let d = 0; d < 7; d++) {
        const date = addDays(start, w * 7 + d);
        const ds = localDateStr(date);
        const mins = U.getStudyMinutesForDate(state, ds);
        let lvl = 0;
        if (mins > 0) {
          const ratio = mins / goalMins;
          if (ratio >= 1) lvl = 4;
          else if (ratio >= 0.65) lvl = 3;
          else if (ratio >= 0.35) lvl = 2;
          else lvl = 1;
        }
        cells += `<div class="heatmap-cell lvl-${lvl} ${ds === todayStr ? 'today' : ''}" title="${U.formatReadableDate(ds)}: ${U.formatHoursMinutes(mins)} studied"></div>`;
      }
      cols.push(`<div class="heatmap-week-col">${cells}</div>`);
    }

    return `
      <div class="heatmap-wrap">
        <div class="heatmap-grid">${cols.join('')}</div>
      </div>
      <div class="heatmap-legend">
        <span>Less</span>
        <div class="heatmap-cell"></div>
        <div class="heatmap-cell lvl-1"></div>
        <div class="heatmap-cell lvl-2"></div>
        <div class="heatmap-cell lvl-3"></div>
        <div class="heatmap-cell lvl-4"></div>
        <span>Goal met</span>
      </div>
    `;
  }

  function renderCharts(state) {
    destroyCharts();
    if (typeof Chart === 'undefined') return;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gridColor = isDark ? 'rgba(255,214,194,0.09)' : 'rgba(115,84,71,0.09)';
    const tickColor = isDark ? '#C8B5A8' : '#735447';
    const numDays = period === 'weekly' ? 7 : 30;
    const stats = U.getLastNDaysStats(state, numDays);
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
          animation: reduced ? false : { duration: 760, easing: 'easeOutQuart' },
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
            cutout: '64%',
            animation: reduced ? false : { duration: 800 },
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

    // 3. Scheduled vs Completed Hours (Last 7 days always clear)
    const compEl = document.getElementById('analyticsCompareChart');
    if (compEl) {
      const compStats = U.getLastNDaysStats(state, 7);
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
          animation: reduced ? false : { duration: 760 },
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
          animation: reduced ? false : { duration: 760 },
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

  function render(container, app) {
    const state = app.state;
    const todayMins = U.getStudyMinutesForDate(state, localDateStr());
    const weekMins = U.getLastNDaysStats(state, 7).reduce((a, d) => a + d.minutes, 0);
    const monthMins = U.getLastNDaysStats(state, 30).reduce((a, d) => a + d.minutes, 0);
    const weeklyProd = U.calculateWeeklyProductivity(state);
    const streak = U.calculateStreak(state);
    const tasksDone = state.tasks.filter((t) => t.completed).length;
    const totalStudyAll = state.sessions.filter((s) => s.completed).reduce((a, s) => a + (Number(s.durationMinutes) || 0), 0)
      + state.timerHistory.reduce((a, t) => a + (Number(t.durationMinutes) || 0), 0);

    if (totalStudyAll === 0 && state.tasks.length === 0 && state.sessions.length === 0) {
      destroyCharts();
      container.innerHTML = `<div class="card">${U.emptyStateHtml({
        img: 'empty-goals.svg',
        title: 'Your progress will appear here once you start studying.',
        text: 'Complete your first study session, task, or Pomodoro sprint to see real charts, streaks, and subject breakdowns.',
        ctaLabel: 'Add Study Session',
        ctaId: 'anEmptyAddSession'
      })}</div>`;
      container.querySelector('#anEmptyAddSession')?.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app));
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

      <section class="stats-grid">
        <article class="stat-card accent-terracotta">
          <div class="stat-top"><span class="stat-label">Daily Study Hours</span><span class="stat-icon terracotta"><i data-lucide="sun"></i></span></div>
          <div class="stat-value">${U.formatHoursDecimal(todayMins)}</div>
          <div class="stat-foot">${U.formatHoursMinutes(todayMins)} logged today</div>
        </article>
        <article class="stat-card accent-butter">
          <div class="stat-top"><span class="stat-label">Weekly Study Hours</span><span class="stat-icon butter"><i data-lucide="calendar-days"></i></span></div>
          <div class="stat-value">${U.formatHoursDecimal(weekMins)}</div>
          <div class="stat-foot">${weeklyProd}% of weekly target</div>
        </article>
        <article class="stat-card accent-sage">
          <div class="stat-top"><span class="stat-label">Monthly Study Hours</span><span class="stat-icon sage"><i data-lucide="bar-chart-3"></i></span></div>
          <div class="stat-value">${U.formatHoursDecimal(monthMins)}</div>
          <div class="stat-foot">Across last 30 days</div>
        </article>
        <article class="stat-card accent-peach">
          <div class="stat-top"><span class="stat-label">Focus &amp; Streaks</span><span class="stat-icon coral"><i data-lucide="flame"></i></span></div>
          <div class="stat-value">${streak}d</div>
          <div class="stat-foot">${state.timerHistory.length} focus sprints · ${tasksDone} tasks done</div>
        </article>
      </section>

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

      <article class="card" style="margin-top:16px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">12-Week Study Consistency Calendar</h2>
            <p class="card-subtitle">Every square reflects your actual completed study time relative to your daily goal</p>
          </div>
          <span class="chip chip-done"><i data-lucide="award"></i>Best streak: ${U.calculateLongestStreak(state)} days</span>
        </div>
        ${buildHeatmapHtml(state)}
      </article>
    `;

    container.querySelectorAll('[data-an-period]').forEach((b) => {
      b.addEventListener('click', () => {
        period = b.dataset.anPeriod;
        render(container, app);
      });
    });

    U.refreshIcons(container);
    // Wait a tick for layout to finalize canvas width
    requestAnimationFrame(() => renderCharts(state));
  }

  global.StudyBloomAnalytics = { render };
})(window);
