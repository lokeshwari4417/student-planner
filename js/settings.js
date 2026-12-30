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
              <p class="card-subtitle">${Storage.isStorageAvailable()
                ? `Saved in this browser only (~${Math.max(1, Math.round(Storage.getStorageUsageBytes() / 1024))} KB used · schema v${Storage.SCHEMA_VERSION}). Not synced across devices.`
                : 'Warning: Browser storage is unavailable or blocked. Export a backup immediately.'}</p>
            </div>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Export Backup (JSON)</div>
              <div class="setting-desc">Download all subjects, tasks, timetable, goals, exams, and focus logs</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="exportDataBtn"><i data-lucide="download"></i>Export</button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Import Backup (JSON)</div>
              <div class="setting-desc">Safely validate, merge, or replace from a StudyBloom JSON backup</div>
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

          ${Storage.countLegacyDemoRecords(state) > 0 ? `
          <div class="setting-row">
            <div>
              <div class="setting-label">Remove Legacy Sample Data</div>
              <div class="setting-desc">Detected ${Storage.countLegacyDemoRecords(state)} older sample record(s). Removes only sample entries — keeps everything you added.</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="removeLegacyBtn"><i data-lucide="trash-2"></i>Clean Samples</button>
          </div>` : ''}

          <div class="setting-row">
            <div>
              <div class="setting-label" style="color:var(--danger);">Clear All StudyBloom Data</div>
              <div class="setting-desc">Removes only StudyBloom storage keys after confirmation. Export a backup first.</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="resetDataBtn"><i data-lucide="trash-2"></i>Clear Data</button>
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
      if (file.size > 5 * 1024 * 1024) {
        U.showToast('Backup file is too large (max 5 MB).', 'error', 4600);
        return;
      }
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const check = Storage.validateImportedData(parsed);
        if (!check.valid) {
          U.showToast(`Invalid backup: ${check.error}`, 'error', 5200);
          return;
        }
        const mergePreview = Storage.mergeImportedData(state, check.data);
        U.openModal({
          title: 'Import StudyBloom Backup',
          subtitle: `Backup schema v${parsed.version || 1} validated successfully.`,
          contentHtml: `
            <p style="margin-bottom:14px;color:var(--text-secondary);">
              Found <strong>${check.data.subjects.length}</strong> subjects, <strong>${check.data.tasks.length}</strong> tasks,
              <strong>${check.data.sessions.length}</strong> timetable sessions, <strong>${check.data.goals.length}</strong> goals,
              <strong>${check.data.exams.length}</strong> exams, and <strong>${check.data.timerHistory.length}</strong> focus logs.
            </p>
            <div class="setting-row" style="border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:14px 16px;margin-bottom:12px;">
              <div>
                <div class="setting-label">Merge Safely (Recommended)</div>
                <div class="setting-desc">Adds ${mergePreview.stats.added} new item(s) and skips ${mergePreview.stats.skipped} duplicate(s). Keeps your existing data.</div>
              </div>
              <button type="button" class="btn btn-sage btn-sm" id="impMergeBtn">Merge</button>
            </div>
            <div class="setting-row" style="border:1px solid rgba(185,68,58,0.28);border-radius:var(--radius-md);padding:14px 16px;">
              <div>
                <div class="setting-label" style="color:var(--danger);">Replace Existing Data</div>
                <div class="setting-desc">Overwrites all current entries with the backup file.</div>
              </div>
              <button type="button" class="btn btn-danger btn-sm" id="impReplaceBtn">Replace</button>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" id="impCancelBtn">Cancel</button>
            </div>
          `,
          onMount(bodyEl, close) {
            bodyEl.querySelector('#impCancelBtn').addEventListener('click', close);
            bodyEl.querySelector('#impMergeBtn').addEventListener('click', () => {
              close();
              if (app.replaceState(mergePreview.merged)) {
                U.showToast(`Merged backup! Added ${mergePreview.stats.added}, skipped ${mergePreview.stats.skipped} duplicate(s).`, 'success', 4800);
              }
            });
            bodyEl.querySelector('#impReplaceBtn').addEventListener('click', () => {
              close();
              if (app.replaceState(check.data)) {
                U.showToast('Backup restored (replaced existing data).', 'success');
              }
            });
          }
        });
      } catch (err) {
        U.showToast('Could not read JSON file. Please verify it is a valid StudyBloom export.', 'error', 4800);
      }
    });

    container.querySelector('#openWelcomeGuideBtn')?.addEventListener('click', () => app.openWelcomeModal());

    container.querySelector('#removeLegacyBtn')?.addEventListener('click', async () => {
      const n = Storage.countLegacyDemoRecords(state);
      const ok = await U.confirmDialog({
        title: `Remove ${n} sample record(s)?`,
        message: 'Only old built-in sample records will be removed. Any subjects, tasks, sessions, goals, or exams you created stay safe.',
        confirmText: 'Remove Samples',
        danger: true
      });
      if (!ok) return;
      const count = Storage.removeLegacyDemoRecords(state);
      if (app.commit()) U.showToast(`Removed ${count} sample record(s).`, 'success');
    });

    container.querySelector('#resetDataBtn').addEventListener('click', async () => {
      const ok = await U.confirmDialog({
        title: 'Clear all StudyBloom data?',
        message: 'This permanently deletes your subjects, timetable, tasks, goals, exams, and focus logs stored by StudyBloom in this browser. Unrelated website data is untouched.',
        confirmText: 'Yes, Clear Data',
        danger: true
      });
      if (!ok) return;
      Storage.clearStudyBloomKeys();
      const fresh = Storage.createEmptyState({
        name: 'Student',
        theme: state.settings.theme,
        onboarded: true
      });
      if (app.replaceState(fresh)) {
        U.showToast('StudyBloom data cleared.', 'info');
      }
    });

    U.refreshIcons(container);
  }

  global.StudyBloomSettings = { render };
})(window);
