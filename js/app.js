/* ==========================================================================
   StudyBloom — Main Application Controller, Router & Reactive State Hub
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Your calm space for steady progress', module: 'StudyBloomDashboard' },
    schedule: { title: 'My Schedule', subtitle: 'Organize daily and weekly study sessions', module: 'StudyBloomSchedule' },
    subjects: { title: 'Subjects', subtitle: 'Manage courses, teachers, and study hours', module: 'StudyBloomSubjects' },
    tasks: { title: 'Tasks', subtitle: 'Track assignments, priorities, and deadlines', module: 'StudyBloomTasks' },
    timer: { title: 'Study Timer', subtitle: 'Gentle Pomodoro sprints for deep focus', module: 'StudyBloomTimer' },
    goals: { title: 'Goals', subtitle: 'Milestones, study targets, and achievements', module: 'StudyBloomGoals' },
    exams: { title: 'Exam Planner', subtitle: 'Countdowns, topics, and revision checklists', module: 'StudyBloomExams' },
    analytics: { title: 'Progress & Analytics', subtitle: 'Live insights from your real study activity', module: 'StudyBloomAnalytics' },
    settings: { title: 'Settings', subtitle: 'Personalize theme, targets, and local backups', module: 'StudyBloomSettings' }
  };

  const app = {
    state: Storage.load(),
    currentView: 'dashboard',

    persistOnly() {
      Storage.save(this.state);
    },

    replaceState(newState) {
      this.state = newState;
      Storage.save(this.state);
      this.applyTheme(this.state.settings.theme);
      this.applySidebarCollapsed(Boolean(this.state.settings.sidebarCollapsed));
      this.updateChrome();
      this.renderCurrentView();
    },

    commit(opts = {}) {
      Storage.save(this.state);
      if (opts.checkGoals) this.checkCelebrations();
      this.updateChrome();
      this.renderCurrentView();
    },

    checkCelebrations() {
      const todayStr = Storage.localDateStr();
      const todayMins = U.getStudyMinutesForDate(this.state, todayStr);
      const goalMins = Math.max(15, Number(this.state.settings.dailyStudyGoalMinutes) || 240);
      if (todayMins >= goalMins && !this.state.meta.celebratedGoalDates.includes(todayStr)) {
        this.state.meta.celebratedGoalDates.push(todayStr);
        U.fireConfetti(140);
        U.playChime(this.state.settings.soundEnabled);
        U.showToast('Daily study goal reached! Time to celebrate your bloom!', 'success', 4800);
        Storage.save(this.state);
      }

      // Notify newly unlocked achievement badges
      const unlockedIds = U.getAchievements(this.state).filter((b) => b.unlocked).map((b) => b.id);
      const known = new Set(this.state.meta.unlockedAchievementIds || []);
      let changed = false;
      for (const b of U.getAchievements(this.state)) {
        if (b.unlocked && !known.has(b.id)) {
          known.add(b.id);
          changed = true;
          U.showToast(`Badge unlocked: ${b.title}!`, 'info', 4200);
        }
      }
      if (changed) {
        this.state.meta.unlockedAchievementIds = unlockedIds;
        Storage.save(this.state);
      }
    },

    applyTheme(theme) {
      const valid = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', valid);
      const metaColor = document.querySelector('meta[name="theme-color"]');
      if (metaColor) metaColor.setAttribute('content', valid === 'dark' ? '#1D1714' : '#FFF8EF');

      const icon = document.getElementById('themeToggleIcon');
      if (icon) {
        icon.setAttribute('data-lucide', valid === 'dark' ? 'sun' : 'moon');
        U.refreshIcons(document.getElementById('quickThemeToggle'));
      }
    },

    setTheme(theme) {
      this.state.settings.theme = theme === 'dark' ? 'dark' : 'light';
      this.applyTheme(this.state.settings.theme);
      Storage.save(this.state);
      // Re-render views with Chart.js so grid & label colors immediately match the theme
      if (this.currentView === 'dashboard' || this.currentView === 'analytics') {
        this.renderCurrentView();
      }
    },

    applySidebarCollapsed(collapsed) {
      const shell = document.getElementById('appShell');
      const btn = document.getElementById('sidebarCollapseBtn');
      document.documentElement.classList.remove('sidebar-pre-collapsed');
      if (shell) shell.classList.toggle('sidebar-collapsed', collapsed);
      if (btn) {
        btn.innerHTML = `<i data-lucide="${collapsed ? 'panel-left-open' : 'panel-left-close'}"></i>`;
        btn.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
        U.refreshIcons(btn);
      }
    },

    toggleMobileMenu(open) {
      const shell = document.getElementById('appShell');
      const overlay = document.getElementById('sidebarOverlay');
      if (!shell || !overlay) return;
      shell.classList.toggle('mobile-nav-open', open);
      overlay.classList.toggle('open', open);
      overlay.setAttribute('aria-hidden', String(!open));
    },

    updateSidebarQuote() {
      const idx = Math.abs(Number(this.state.meta.quoteIndex) || 0) % U.QUOTES.length;
      const el = document.getElementById('sidebarQuoteText');
      if (el) el.textContent = U.QUOTES[idx].text;
    },

    getReminders() {
      const todayStr = Storage.localDateStr();
      const items = [];

      // Overdue & upcoming tasks within 3 days
      this.state.tasks
        .filter((t) => !t.completed && (U.daysUntil(t.dueDate) ?? 99) <= 3)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .forEach((t) => {
          const du = U.daysUntil(t.dueDate);
          items.push({
            type: 'task',
            title: t.title,
            meta: du < 0 ? `Overdue by ${Math.abs(du)} day${Math.abs(du) === 1 ? '' : 's'}` : du === 0 ? 'Due today' : `Due in ${du} day${du === 1 ? '' : 's'}`,
            urgent: du <= 0,
            nav: 'tasks'
          });
        });

      // Upcoming exams within 14 days
      this.state.exams
        .filter((e) => {
          const du = U.daysUntil(e.date);
          return du !== null && du >= 0 && du <= 14;
        })
        .sort((a, b) => a.date.localeCompare(b.date))
        .forEach((e) => {
          const du = U.daysUntil(e.date);
          items.push({
            type: 'exam',
            title: e.title,
            meta: du === 0 ? 'Exam is today!' : `Exam in ${du} day${du === 1 ? '' : 's'}`,
            urgent: du <= 5,
            nav: 'exams'
          });
        });

      // Today's remaining uncompleted sessions
      const leftSessions = this.state.sessions.filter((s) => s.date === todayStr && !s.completed);
      if (leftSessions.length) {
        items.push({
          type: 'schedule',
          title: `${leftSessions.length} session${leftSessions.length === 1 ? '' : 's'} left today`,
          meta: `Next: ${leftSessions[0].title} at ${U.formatTime12(leftSessions[0].startTime)}`,
          urgent: false,
          nav: 'schedule'
        });
      }

      return items;
    },

    updateRemindersPopover() {
      const reminders = this.getReminders();
      const badge = document.getElementById('reminderBadge');
      const body = document.getElementById('reminderPopoverBody');
      if (badge) {
        const count = reminders.length;
        badge.textContent = String(count > 9 ? '9+' : count);
        badge.hidden = count === 0;
      }
      if (!body) return;

      if (!reminders.length) {
        body.innerHTML = `<p class="muted" style="padding:18px;text-align:center;font-size:0.86rem;">No urgent deadlines right now. Enjoy your calm study flow!</p>`;
        return;
      }

      body.innerHTML = reminders.map((r) => `
        <button type="button" class="reminder-item" data-rem-nav="${r.nav}">
          <span class="stat-icon ${r.urgent ? 'coral' : (r.type === 'exam' ? 'butter' : 'sage')}" style="width:32px;height:32px;border-radius:10px;">
            <i data-lucide="${r.type === 'exam' ? 'graduation-cap' : r.type === 'schedule' ? 'calendar-days' : 'check-square'}" style="width:15px;height:15px;"></i>
          </span>
          <div>
            <strong>${U.escapeHtml(r.title)}</strong>
            <span style="${r.urgent ? 'color:var(--danger);font-weight:700;' : ''}">${U.escapeHtml(r.meta)}</span>
          </div>
        </button>
      `).join('');

      body.querySelectorAll('[data-rem-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.closeReminderPopover();
          this.navigate(btn.dataset.remNav);
        });
      });
      U.refreshIcons(body);
    },

    closeReminderPopover() {
      const pop = document.getElementById('reminderPopover');
      const bell = document.getElementById('reminderBellBtn');
      if (pop) pop.hidden = true;
      if (bell) bell.setAttribute('aria-expanded', 'false');
    },

    updateChrome() {
      const todayStr = Storage.localDateStr();
      const dateEl = document.getElementById('sidebarDateText');
      if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      }

      // Profile
      const nameEl = document.getElementById('sidebarProfileName');
      const subEl = document.getElementById('sidebarProfileSub');
      const avatarEl = document.getElementById('sidebarAvatar');
      if (nameEl) nameEl.textContent = this.state.profile.name || 'Student';
      if (subEl) subEl.textContent = this.state.profile.major || this.state.profile.year || 'StudyBloom Learner';
      if (avatarEl) avatarEl.innerHTML = U.renderAvatarHtml(this.state.profile);

      // Streak pill
      const streakEl = document.getElementById('topbarStreakCount');
      if (streakEl) streakEl.textContent = String(U.calculateStreak(this.state));

      // Sidebar nav badges
      const todayOpenSessions = this.state.sessions.filter((s) => s.date === todayStr && !s.completed).length;
      const openTasks = this.state.tasks.filter((t) => !t.completed).length;
      const upcomingExams = this.state.exams.filter((e) => (U.daysUntil(e.date) ?? -1) >= 0).length;

      const setBadge = (id, count) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = String(count);
        el.hidden = count === 0;
      };
      setBadge('navBadgeSchedule', todayOpenSessions);
      setBadge('navBadgeSubjects', this.state.subjects.length);
      setBadge('navBadgeTasks', openTasks);
      setBadge('navBadgeExams', upcomingExams);

      this.updateSidebarQuote();
      this.updateRemindersPopover();
    },

    navigate(viewId) {
      if (!VIEW_META[viewId]) viewId = 'dashboard';
      this.currentView = viewId;

      document.querySelectorAll('.nav-item[data-nav]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.nav === viewId);
      });

      document.querySelectorAll('.view').forEach((sec) => {
        const active = sec.dataset.view === viewId;
        sec.hidden = !active;
        if (active) {
          sec.classList.remove('active');
          void sec.offsetWidth;
          sec.classList.add('active');
        }
      });

      const meta = VIEW_META[viewId];
      document.getElementById('topbarTitle').textContent = meta.title;
      document.getElementById('topbarSubtitle').textContent = meta.subtitle;

      this.toggleMobileMenu(false);
      this.renderCurrentView();
      window.scrollTo({ top: 0, behavior: 'auto' });
    },

    renderCurrentView() {
      const meta = VIEW_META[this.currentView];
      const container = document.getElementById(`view-${this.currentView}`);
      const mod = global[meta?.module];
      if (container && mod && typeof mod.render === 'function') {
        mod.render(container, this);
        // Bind internal data-nav links inside freshly rendered views
        container.querySelectorAll('[data-nav]').forEach((el) => {
          el.addEventListener('click', () => this.navigate(el.dataset.nav));
        });
      }
    },

    openProfileModal() {
      const p = this.state.profile;
      let chosenAvatar = p.avatar;
      U.openModal({
        title: 'Edit Student Profile',
        subtitle: 'Make StudyBloom feel truly like your own desk.',
        contentHtml: `
          <form id="quickProfileForm" novalidate>
            <div class="form-grid">
              <div class="form-field full">
                <label class="form-label">Avatar</label>
                <div class="avatar-presets">
                  ${U.AVATAR_PRESETS.map((ap) => `
                    <button type="button" class="avatar-preset-btn ${p.avatar === ap.id ? 'selected' : ''}" data-qp-avatar="${ap.id}" style="${ap.type === 'initials' ? `background:${ap.bg};color:${ap.fg};` : ''}">
                      ${ap.type === 'image' ? `<img src="${ap.src}" alt="${ap.label}" />` : U.escapeHtml(U.getInitials(p.name))}
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="qpName">Your Name *</label>
                <input class="input" id="qpName" type="text" maxlength="60" required value="${U.escapeHtml(p.name)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="qpYear">Year / Grade</label>
                <input class="input" id="qpYear" type="text" maxlength="40" value="${U.escapeHtml(p.year || '')}" />
              </div>
              <div class="form-field full">
                <label class="form-label" for="qpMajor">Major / Focus</label>
                <input class="input" id="qpMajor" type="text" maxlength="80" value="${U.escapeHtml(p.major || '')}" />
              </div>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" id="qpCancel">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Profile</button>
            </div>
          </form>
        `,
        onMount(bodyEl, close) {
          bodyEl.querySelectorAll('[data-qp-avatar]').forEach((b) => {
            b.addEventListener('click', () => {
              chosenAvatar = b.dataset.qpAvatar;
              bodyEl.querySelectorAll('[data-qp-avatar]').forEach((x) => x.classList.remove('selected'));
              b.classList.add('selected');
            });
          });
          bodyEl.querySelector('#qpCancel').addEventListener('click', close);
          bodyEl.querySelector('#quickProfileForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = bodyEl.querySelector('#qpName').value.trim();
            if (!name) return;
            p.name = name;
            p.year = bodyEl.querySelector('#qpYear').value.trim();
            p.major = bodyEl.querySelector('#qpMajor').value.trim();
            p.avatar = chosenAvatar;
            U.showToast(`Welcome, ${name}!`);
            close();
            app.commit();
          });
        }
      });
    },

    openSearchModal() {
      const backdrop = document.getElementById('searchBackdrop');
      const input = document.getElementById('globalSearchInput');
      if (!backdrop || !input) return;
      backdrop.hidden = false;
      backdrop.setAttribute('aria-hidden', 'false');
      input.value = '';
      this.renderSearchResults('');
      setTimeout(() => input.focus(), 40);
    },

    closeSearchModal() {
      const backdrop = document.getElementById('searchBackdrop');
      if (backdrop) {
        backdrop.hidden = true;
        backdrop.setAttribute('aria-hidden', 'true');
      }
    },

    renderSearchResults(query) {
      const host = document.getElementById('globalSearchResults');
      if (!host) return;
      const q = query.trim().toLowerCase();
      const hits = [];

      if (!q) {
        Object.entries(VIEW_META).forEach(([id, meta]) => {
          hits.push({ title: meta.title, sub: meta.subtitle, icon: id === 'dashboard' ? 'layout-dashboard' : id === 'schedule' ? 'calendar-days' : id === 'subjects' ? 'book-open' : id === 'tasks' ? 'check-square' : id === 'timer' ? 'timer' : id === 'goals' ? 'target' : id === 'exams' ? 'graduation-cap' : id === 'analytics' ? 'bar-chart-3' : 'settings', nav: id });
        });
      } else {
        this.state.tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q))
          .forEach((t) => hits.push({ title: t.title, sub: `Task · Due ${U.formatReadableDate(t.dueDate)} · ${t.priority}`, icon: 'check-square', nav: 'tasks' }));
        this.state.subjects.filter((s) => s.name.toLowerCase().includes(q) || (s.teacher || '').toLowerCase().includes(q))
          .forEach((s) => hits.push({ title: s.name, sub: `Subject · ${s.teacher || 'Self-guided'}`, icon: 'book-open', nav: 'subjects' }));
        this.state.sessions.filter((s) => s.title.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q))
          .slice(0, 6)
          .forEach((s) => hits.push({ title: s.title, sub: `Session · ${U.formatReadableDate(s.date)} at ${U.formatTime12(s.startTime)}`, icon: 'calendar-days', nav: 'schedule' }));
        this.state.exams.filter((e) => e.title.toLowerCase().includes(q) || e.topics.some((tp) => tp.toLowerCase().includes(q)))
          .forEach((e) => hits.push({ title: e.title, sub: `Exam · ${U.formatReadableDate(e.date)}`, icon: 'graduation-cap', nav: 'exams' }));
        this.state.goals.filter((g) => g.title.toLowerCase().includes(q))
          .forEach((g) => hits.push({ title: g.title, sub: `Goal · ${g.currentValue}/${g.targetValue} ${g.unit}`, icon: 'target', nav: 'goals' }));
      }

      if (!hits.length) {
        host.innerHTML = `<p class="muted" style="padding:26px;text-align:center;font-size:0.9rem;">No results found for “${U.escapeHtml(query)}”.</p>`;
        return;
      }

      host.innerHTML = hits.slice(0, 14).map((h) => `
        <button type="button" class="search-result-item" data-sr-nav="${h.nav}">
          <span class="search-result-icon"><i data-lucide="${h.icon}"></i></span>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:0.91rem;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${U.escapeHtml(h.title)}</div>
            <div style="font-size:0.78rem;color:var(--text-muted);">${U.escapeHtml(h.sub)}</div>
          </div>
        </button>
      `).join('');

      host.querySelectorAll('[data-sr-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.closeSearchModal();
          this.navigate(btn.dataset.srNav);
        });
      });
      U.refreshIcons(host);
    },

    init() {
      this.applyTheme(this.state.settings.theme);
      this.applySidebarCollapsed(Boolean(this.state.settings.sidebarCollapsed));
      this.updateChrome();

      // Sidebar & header nav bindings
      document.querySelectorAll('.sidebar [data-nav], .topbar [data-nav]').forEach((el) => {
        el.addEventListener('click', () => this.navigate(el.dataset.nav));
      });

      document.getElementById('sidebarCollapseBtn')?.addEventListener('click', () => {
        this.state.settings.sidebarCollapsed = !this.state.settings.sidebarCollapsed;
        this.applySidebarCollapsed(this.state.settings.sidebarCollapsed);
        this.persistOnly();
      });

      document.getElementById('mobileMenuBtn')?.addEventListener('click', () => this.toggleMobileMenu(true));
      document.getElementById('sidebarCloseMobile')?.addEventListener('click', () => this.toggleMobileMenu(false));
      document.getElementById('sidebarOverlay')?.addEventListener('click', () => this.toggleMobileMenu(false));

      document.getElementById('sidebarProfileBtn')?.addEventListener('click', () => this.openProfileModal());

      const sidebarQuote = document.getElementById('sidebarQuoteCard');
      const cycleSidebarQuote = () => {
        this.state.meta.quoteIndex = ((Number(this.state.meta.quoteIndex) || 0) + 1) % U.QUOTES.length;
        this.persistOnly();
        this.updateSidebarQuote();
        if (this.currentView === 'dashboard') this.renderCurrentView();
      };
      sidebarQuote?.addEventListener('click', cycleSidebarQuote);
      sidebarQuote?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleSidebarQuote(); } });

      document.getElementById('quickThemeToggle')?.addEventListener('click', () => {
        this.setTheme(this.state.settings.theme === 'dark' ? 'light' : 'dark');
      });

      document.getElementById('quickAddTaskBtn')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(this));
      document.getElementById('mobileFabBtn')?.addEventListener('click', () => global.StudyBloomTasks.openTaskModal(this));

      // Reminder popover
      const bell = document.getElementById('reminderBellBtn');
      const pop = document.getElementById('reminderPopover');
      bell?.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = pop.hidden;
        pop.hidden = !willOpen;
        bell.setAttribute('aria-expanded', String(willOpen));
        if (willOpen) this.updateRemindersPopover();
      });
      document.getElementById('reminderGoTasksBtn')?.addEventListener('click', () => {
        this.closeReminderPopover();
        this.navigate('tasks');
      });
      document.addEventListener('click', (e) => {
        if (!pop?.hidden && !e.target.closest('.reminder-wrap')) this.closeReminderPopover();
      });

      // Modal close wiring
      document.getElementById('modalCloseBtn')?.addEventListener('click', () => U.closeModal());
      document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'modalBackdrop') U.closeModal();
      });

      // Global search wiring
      document.getElementById('globalSearchTrigger')?.addEventListener('click', () => this.openSearchModal());
      document.getElementById('searchCloseBtn')?.addEventListener('click', () => this.closeSearchModal());
      document.getElementById('searchBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'searchBackdrop') this.closeSearchModal();
      });
      document.getElementById('globalSearchInput')?.addEventListener('input', (e) => this.renderSearchResults(e.target.value));

      // Keyboard shortcuts
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          this.openSearchModal();
          return;
        }
        if (e.key === 'Escape') {
          U.closeModal();
          this.closeSearchModal();
          this.closeReminderPopover();
          this.toggleMobileMenu(false);
          return;
        }
        // Spacebar starts/pauses timer when on Timer page and not typing in an input
        if (
          e.key === ' ' &&
          this.currentView === 'timer' &&
          !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName) &&
          document.getElementById('modalBackdrop')?.hidden &&
          document.getElementById('searchBackdrop')?.hidden
        ) {
          e.preventDefault();
          global.StudyBloomTimer.togglePlayPause(this);
        }
      });

      // Render initial view & fade out loader
      this.navigate('dashboard');
      U.refreshIcons(document);

      const loader = document.getElementById('appLoader');
      if (loader) {
        setTimeout(() => loader.classList.add('hidden'), 360);
      }
    }
  };

  global.StudyBloomApp = app;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
  } else {
    app.init();
  }
})(window);
