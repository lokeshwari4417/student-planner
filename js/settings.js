/* ==========================================================================
   StudyBloom — Settings View (Profile, Theme, Targets, Export/Import & Reset)
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  function render(container, app) {
    const state = app.state;
    const p = state.profile;
    const s = state.settings;
    const notifSupported = 'Notification' in window;
    const notifStatus = notifSupported ? Notification.permission : 'unsupported';

    container.innerHTML = `
      <div class="settings-grid">
        <!-- Student Profile -->
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Student Profile</h2>
              <p class="card-subtitle">Personalize your greeting and sidebar profile</p>
            </div>
          </div>
          <form id="settingsProfileForm" novalidate>
            <div class="form-grid">
              <div class="form-field full">
                <label class="form-label">Avatar Style</label>
                <div class="avatar-presets" id="settingsAvatarPresets">
                  ${U.AVATAR_PRESETS.map((ap) => `
                    <button type="button" class="avatar-preset-btn ${p.avatar === ap.id ? 'selected' : ''}" data-avatar-id="${ap.id}" title="${ap.label}" style="${ap.type === 'initials' ? `background:${ap.bg};color:${ap.fg};` : ''}">
                      ${ap.type === 'image' ? `<img src="${ap.src}" alt="${ap.label}" />` : U.escapeHtml(U.getInitials(p.name))}
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="setProfName">Full Name *</label>
                <input class="input" id="setProfName" type="text" maxlength="60" required value="${U.escapeHtml(p.name)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="setProfYear">Academic Year</label>
                <input class="input" id="setProfYear" type="text" maxlength="40" value="${U.escapeHtml(p.year || '')}" placeholder="e.g., Sophomore" />
              </div>
              <div class="form-field full">
                <label class="form-label" for="setProfMajor">Major / Track</label>
                <input class="input" id="setProfMajor" type="text" maxlength="80" value="${U.escapeHtml(p.major || '')}" placeholder="e.g., B.S. Computer Science" />
              </div>
              <div class="form-field full">
                <label class="form-label" for="setProfMotto">Personal Study Motto</label>
                <input class="input" id="setProfMotto" type="text" maxlength="160" value="${U.escapeHtml(p.motto || '')}" />
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary"><i data-lucide="check"></i>Save Profile</button>
            </div>
          </form>
        </article>

        <!-- Study Targets & Timer Defaults -->
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Study Targets &amp; Timer Defaults</h2>
              <p class="card-subtitle">Calibrate your daily rhythm and Pomodoro lengths</p>
            </div>
          </div>
          <form id="settingsTargetsForm">
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="setDailyHrs">Daily Goal (hours)</label>
                <input class="input" id="setDailyHrs" type="number" min="0.5" max="16" step="0.5" value="${(s.dailyStudyGoalMinutes / 60).toFixed(1)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="setWeeklyHrs">Weekly Goal (hours)</label>
                <input class="input" id="setWeeklyHrs" type="number" min="1" max="90" step="0.5" value="${(s.weeklyStudyGoalMinutes / 60).toFixed(1)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="setFocusMin">Focus Sprint (min)</label>
                <input class="input" id="setFocusMin" type="number" min="1" max="180" value="${s.timer.focusMinutes}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="setShortMin">Short Break (min)</label>
                <input class="input" id="setShortMin" type="number" min="1" max="60" value="${s.timer.shortBreakMinutes}" />
              </div>
              <div class="form-field full">
                <label class="form-label" for="setLongMin">Long Break (min)</label>
                <input class="input" id="setLongMin" type="number" min="1" max="90" value="${s.timer.longBreakMinutes}" />
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary"><i data-lucide="check"></i>Save Targets</button>
            </div>
          </form>
        </article>

        <!-- Appearance, Sound & Notifications -->
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Appearance &amp; Comfort</h2>
              <p class="card-subtitle">Customize your warm visual theme and gentle alerts</p>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Theme Mode</div>
              <div class="setting-desc">Switch between warm cream daylight and cozy espresso dark mode</div>
            </div>
            <div class="segmented-control">
              <button type="button" class="seg-btn ${s.theme === 'light' ? 'active' : ''}" data-set-theme="light"><i data-lucide="sun" style="width:14px;height:14px;display:inline-block;vertical-align:middle;margin-right:4px;"></i>Light</button>
              <button type="button" class="seg-btn ${s.theme === 'dark' ? 'active' : ''}" data-set-theme="dark"><i data-lucide="moon" style="width:14px;height:14px;display:inline-block;vertical-align:middle;margin-right:4px;"></i>Dark</button>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Timer Completion Chime</div>
              <div class="setting-desc">Play a soft warm harmonic chord when a focus sprint ends</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <button type="button" class="btn btn-ghost btn-sm" id="testChimeBtn">Test</button>
              <label class="switch">
                <input type="checkbox" id="setSoundToggle" ${s.soundEnabled ? 'checked' : ''} />
                <span class="switch-track"></span>
              </label>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Browser Notifications</div>
              <div class="setting-desc">${notifSupported ? `Permission: ${notifStatus}` : 'Not supported in this browser'}</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="setNotifToggle" ${s.notificationsEnabled ? 'checked' : ''} ${notifSupported ? '' : 'disabled'} />
              <span class="switch-track"></span>
            </label>
          </div>
        </article>

        <!-- Data Backup, Import & Reset -->
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Local Data &amp; Backups</h2>
              <p class="card-subtitle">All data stays private in your browser’s localStorage</p>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Export Backup (JSON)</div>
              <div class="setting-desc">Download your entire StudyBloom planner safely to your device</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="exportDataBtn"><i data-lucide="download"></i>Export</button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Import Backup (JSON)</div>
              <div class="setting-desc">Restore a validated StudyBloom JSON export file</div>
            </div>
            <div>
              <input type="file" id="importFileInput" accept="application/json,.json" hidden />
              <button type="button" class="btn btn-sage btn-sm" id="importDataBtn"><i data-lucide="upload"></i>Import</button>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Welcome Guide</div>
              <div class="setting-desc">Reopen the quick setup to pick your name, subjects, and daily goal</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="openWelcomeGuideBtn"><i data-lucide="sparkles"></i>Open Guide</button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Load Sample Data</div>
              <div class="setting-desc">Populate StudyBloom with realistic demo subjects, tasks &amp; charts</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="restoreSampleBtn"><i data-lucide="refresh-cw"></i>Load Demo</button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label" style="color:var(--danger);">Clear &amp; Reset All Data</div>
              <div class="setting-desc">Start completely fresh with an empty StudyBloom workspace</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="resetDataBtn"><i data-lucide="trash-2"></i>Reset</button>
          </div>
        </article>

        <!-- Privacy Notice & Public Pages -->
        <article class="card" style="grid-column:1 / -1;">
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <h2 class="card-title">Privacy &amp; StudyBloom Website</h2>
              <p class="card-subtitle">All planner data stays locally in this browser only — it is not uploaded or synced to any cloud server.</p>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">
            <a class="btn btn-secondary btn-sm" href="/">StudyBloom Home</a>
            <a class="btn btn-secondary btn-sm" href="/study-tips">Study Tips</a>
            <a class="btn btn-secondary btn-sm" href="/about">About</a>
            <a class="btn btn-secondary btn-sm" href="/privacy-policy">Privacy Policy</a>
            <a class="btn btn-secondary btn-sm" href="/terms">Terms of Use</a>
          </div>
        </article>
      </div>
    `;

    // Avatar presets
    let chosenAvatar = p.avatar;
    container.querySelectorAll('[data-avatar-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenAvatar = btn.dataset.avatarId;
        container.querySelectorAll('[data-avatar-id]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    container.querySelector('#settingsProfileForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = container.querySelector('#setProfName').value.trim();
      if (!name) {
        U.showToast('Please enter your name.', 'error');
        return;
      }
      state.profile.name = name;
      state.profile.year = container.querySelector('#setProfYear').value.trim();
      state.profile.major = container.querySelector('#setProfMajor').value.trim();
      state.profile.motto = container.querySelector('#setProfMotto').value.trim();
      state.profile.avatar = chosenAvatar;
      U.showToast('Profile saved!');
      app.commit();
    });

    container.querySelector('#settingsTargetsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const dHrs = Math.min(16, Math.max(0.5, Number(container.querySelector('#setDailyHrs').value) || 4));
      const wHrs = Math.min(90, Math.max(1, Number(container.querySelector('#setWeeklyHrs').value) || 24));
      const fMin = Math.min(180, Math.max(1, Number(container.querySelector('#setFocusMin').value) || 25));
      const sMin = Math.min(60, Math.max(1, Number(container.querySelector('#setShortMin').value) || 5));
      const lMin = Math.min(90, Math.max(1, Number(container.querySelector('#setLongMin').value) || 15));

      state.settings.dailyStudyGoalMinutes = Math.round(dHrs * 60);
      state.settings.weeklyStudyGoalMinutes = Math.round(wHrs * 60);
      state.settings.timer = { focusMinutes: fMin, shortBreakMinutes: sMin, longBreakMinutes: lMin };
      U.showToast('Study targets & timer defaults saved!');
      app.commit({ checkGoals: true });
    });

    container.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        app.setTheme(b.dataset.setTheme);
        render(container, app);
      });
    });

    container.querySelector('#testChimeBtn').addEventListener('click', () => U.playChime(true));
    container.querySelector('#setSoundToggle').addEventListener('change', (e) => {
      state.settings.soundEnabled = e.target.checked;
      if (e.target.checked) U.playChime(true);
      U.showToast(e.target.checked ? 'Chime enabled.' : 'Chime muted.', 'info');
      app.persistOnly();
    });

    container.querySelector('#setNotifToggle').addEventListener('change', async (e) => {
      if (!e.target.checked) {
        state.settings.notificationsEnabled = false;
        U.showToast('Notifications disabled.', 'info');
        app.persistOnly();
        return;
      }
      if ('Notification' in window) {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          state.settings.notificationsEnabled = true;
          U.showToast('Browser notifications enabled!', 'success');
        } else {
          state.settings.notificationsEnabled = false;
          e.target.checked = false;
          U.showToast('Permission denied in browser settings.', 'error');
        }
        app.persistOnly();
        render(container, app);
      }
    });

    container.querySelector('#exportDataBtn').addEventListener('click', () => {
      Storage.exportJSON(state);
      U.showToast('Exported StudyBloom backup JSON!', 'success');
    });

    const fileInput = container.querySelector('#importFileInput');
    container.querySelector('#importDataBtn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const check = Storage.validateImportedData(parsed);
        if (!check.valid) {
          U.showToast(`Invalid backup: ${check.error}`, 'error', 4800);
          return;
        }
        const ok = await U.confirmDialog({
          title: 'Import StudyBloom backup?',
          message: `Replace current data with ${check.data.subjects.length} subjects, ${check.data.tasks.length} tasks, ${check.data.sessions.length} sessions, and ${check.data.exams.length} exams?`,
          confirmText: 'Import & replace',
          danger: false
        });
        if (!ok) return;
        app.replaceState(check.data);
        U.showToast('Backup restored successfully!', 'success');
      } catch (err) {
        U.showToast('Could not read JSON file. Please check it is a valid StudyBloom export.', 'error', 4600);
      }
    });

    container.querySelector('#openWelcomeGuideBtn')?.addEventListener('click', () => app.openWelcomeModal());

    container.querySelector('#restoreSampleBtn').addEventListener('click', async () => {
      const ok = await U.confirmDialog({
        title: 'Load sample data?',
        message: 'This will replace your current planner entries with StudyBloom’s realistic sample dataset.',
        confirmText: 'Load sample data',
        danger: false
      });
      if (!ok) return;
      const keepTheme = state.settings.theme;
      const seeded = Storage.createSeedData();
      seeded.settings.theme = keepTheme;
      app.replaceState(seeded);
      U.showToast('Sample data loaded!', 'success');
    });

    container.querySelector('#resetDataBtn').addEventListener('click', async () => {
      const ok = await U.confirmDialog({
        title: 'Reset all StudyBloom data?',
        message: 'All subjects, schedules, tasks, goals, exams, and focus logs will be permanently cleared. Consider exporting a JSON backup first!',
        confirmText: 'Yes, reset everything',
        danger: true
      });
      if (!ok) return;
      const fresh = Storage.createEmptyState({
        name: state.profile.name,
        major: state.profile.major,
        year: state.profile.year,
        theme: state.settings.theme
      });
      app.replaceState(fresh);
      U.showToast('Workspace reset to a clean slate.', 'info');
    });

    U.refreshIcons(container);
  }

  global.StudyBloomSettings = { render };
})(window);
