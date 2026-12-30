/* ==========================================================================
   StudyBloom — Centralized Data Management, Schema v2 & Local Storage Layer
   Zero automatic dummy data · Safe migrations · Merge/Replace Backup · Undo
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'studybloom_data_v1';
  const TIMER_STATE_KEY = 'studybloom_timer_state_v1';
  const CORRUPT_BACKUP_KEY = 'studybloom_data_corrupt_backup';
  const LEGACY_BACKUP_KEY = 'studybloom_legacy_cleanup_backup';
  const SCHEMA_VERSION = 2;

  const COLLECTIONS = ['subjects', 'sessions', 'tasks', 'goals', 'exams', 'timerHistory'];
  const MAX_PROFILE_NAME_LENGTH = 40;
  const VALID_PRIORITIES = ['high', 'medium', 'low'];
  const VALID_EXAM_STATUSES = ['Not Started', 'In Progress', 'Reviewing', 'Ready'];
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^\d{2}:\d{2}$/;
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  // Legacy demo record IDs (used ONLY for safe non-destructive cleanup notice)
  const LEGACY_DEMO_IDS = new Set([
    'subj_math', 'subj_phys', 'subj_chem', 'subj_cs', 'subj_eng',
    'sess_today_1', 'sess_today_2', 'sess_today_3', 'sess_today_4',
    'sess_up_1', 'sess_up_2', 'sess_up_3', 'tmr_today_1',
    'task_1', 'task_2', 'task_3', 'task_4', 'task_5', 'task_6', 'task_7', 'task_8',
    'goal_1', 'goal_2', 'goal_3', 'goal_4',
    'exam_1', 'exam_2', 'exam_3', 'exam_4'
  ]);

  function isLegacyDemoId(id) {
    if (typeof id !== 'string') return false;
    return LEGACY_DEMO_IDS.has(id) || /^sess_seed_\d+_\d+$/.test(id) || /^tmr_seed_\d+_\d+$/.test(id);
  }

  function isValidDateStr(str) {
    if (typeof str !== 'string' || !DATE_RE.test(str)) return false;
    const [y, m, d] = str.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function localDateStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(baseDate, delta) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + delta);
    return d;
  }

  function minutesBetween(startTime, endTime) {
    if (!startTime || !endTime || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) return 0;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
    return Math.max(0, (eh * 60 + em) - (sh * 60 + sm));
  }

  let uidSeq = 0;
  function uid(prefix = 'id') {
    uidSeq = (uidSeq + 1) % 100000;
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return `${prefix}_${global.crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${uidSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function isStorageAvailable() {
    try {
      const probeKey = '__studybloom_probe__';
      localStorage.setItem(probeKey, '1');
      localStorage.removeItem(probeKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  function validateProfileName(raw) {
    if (typeof raw !== 'string') {
      return { valid: false, name: '', error: 'Please enter your name to get started.' };
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return { valid: false, name: '', error: 'Please enter your name to get started.' };
    }
    if (Array.from(trimmed).length > MAX_PROFILE_NAME_LENGTH) {
      return {
        valid: false,
        name: trimmed,
        error: `Please keep your name to ${MAX_PROFILE_NAME_LENGTH} characters or fewer.`
      };
    }
    return { valid: true, name: trimmed, error: null };
  }

  function hasValidProfile(state) {
    if (!state || !state.profile || typeof state.profile !== 'object' || Array.isArray(state.profile)) {
      return false;
    }
    const check = validateProfileName(state.profile.name);
    if (!check.valid) return false;
    const hasCreatedAt = typeof state.profile.createdAt === 'string' && !Number.isNaN(new Date(state.profile.createdAt).getTime());
    if (hasCreatedAt) return true;
    // Backwards compatibility for pre-existing named profiles saved before createdAt was added
    return Boolean(state.meta?.onboarded && check.name.toLowerCase() !== 'student');
  }

  function saveProfileName(state, rawName) {
    const check = validateProfileName(rawName);
    if (!check.valid) return { ok: false, name: '', error: check.error };
    const now = new Date().toISOString();
    if (!state.profile || typeof state.profile !== 'object' || Array.isArray(state.profile)) {
      state.profile = {
        name: check.name,
        createdAt: now,
        updatedAt: now,
        avatar: 'initials',
        avatarType: 'initials',
        avatarId: 'init_terracotta',
        fallbackAvatarId: 'init_terracotta',
        customPhotoRef: null
      };
    } else {
      state.profile.name = check.name;
      if (typeof state.profile.createdAt !== 'string' || Number.isNaN(new Date(state.profile.createdAt).getTime())) {
        state.profile.createdAt = now;
      }
      state.profile.updatedAt = now;
      if (!state.profile.avatarType) state.profile.avatarType = 'initials';
      if (!state.profile.avatarId) state.profile.avatarId = 'init_terracotta';
      if (!state.profile.fallbackAvatarId) state.profile.fallbackAvatarId = state.profile.avatarId;
    }
    if (!state.meta || typeof state.meta !== 'object') state.meta = {};
    state.meta.onboarded = true;
    return { ok: true, name: check.name, error: null };
  }

  function saveProfilePreferences(state, prefs = {}) {
    if (!state || typeof state !== 'object') return { ok: false, error: 'Invalid state.' };
    let nameResult = null;
    if (prefs.name !== undefined) {
      nameResult = saveProfileName(state, prefs.name);
      if (!nameResult.ok) return nameResult;
    } else if (!state.profile || typeof state.profile !== 'object') {
      return { ok: false, error: 'Profile not initialized.' };
    } else {
      state.profile.updatedAt = new Date().toISOString();
    }

    const validTypes = ['builtin', 'initials', 'photo'];
    if (validTypes.includes(prefs.avatarType)) state.profile.avatarType = prefs.avatarType;
    if (typeof prefs.avatarId === 'string' && prefs.avatarId.trim()) state.profile.avatarId = prefs.avatarId.trim();
    if (typeof prefs.fallbackAvatarId === 'string' && prefs.fallbackAvatarId.trim()) state.profile.fallbackAvatarId = prefs.fallbackAvatarId.trim();
    if (prefs.customPhotoRef === null || typeof prefs.customPhotoRef === 'string') {
      state.profile.customPhotoRef = prefs.customPhotoRef;
    }
    state.profile.avatar = state.profile.avatarType === 'photo' ? 'photo' : state.profile.avatarId;
    return { ok: true, name: state.profile.name, profile: state.profile, error: null };
  }

  function createEmptyState(overrides = {}) {
    const now = new Date().toISOString();
    const hasOverrideName = typeof overrides.name === 'string' && validateProfileName(overrides.name).valid;
    return {
      version: SCHEMA_VERSION,
      meta: {
        seeded: false,
        onboarded: overrides.onboarded ?? false,
        createdAt: now,
        lastUpdatedAt: now,
        celebratedGoalDates: [],
        celebratedGoalIds: [],
        unlockedAchievementIds: [],
        quoteIndex: 0
      },
      profile: {
        name: hasOverrideName ? overrides.name.trim() : '',
        createdAt: hasOverrideName ? now : null,
        updatedAt: hasOverrideName ? now : null,
        major: overrides.major || '',
        year: overrides.year || '',
        motto: overrides.motto || 'Plan Better. Study Smarter. Grow Every Day.',
        avatar: overrides.avatar || 'init_terracotta',
        avatarType: overrides.avatarType || 'initials',
        avatarId: overrides.avatarId || 'init_terracotta',
        fallbackAvatarId: overrides.fallbackAvatarId || 'init_terracotta',
        customPhotoRef: overrides.customPhotoRef || null
      },
      settings: {
        theme: overrides.theme === 'dark' ? 'dark' : 'light',
        sidebarCollapsed: Boolean(overrides.sidebarCollapsed),
        dailyStudyGoalMinutes: Math.min(960, Math.max(15, Number(overrides.dailyStudyGoalMinutes) || 180)),
        weeklyStudyGoalMinutes: Math.min(6000, Math.max(60, Number(overrides.weeklyStudyGoalMinutes) || 1080)),
        soundEnabled: overrides.soundEnabled !== false,
        notificationsEnabled: Boolean(overrides.notificationsEnabled),
        timer: {
          focusMinutes: Math.min(180, Math.max(1, Number(overrides.timer?.focusMinutes) || 25)),
          shortBreakMinutes: Math.min(60, Math.max(1, Number(overrides.timer?.shortBreakMinutes) || 5)),
          longBreakMinutes: Math.min(90, Math.max(1, Number(overrides.timer?.longBreakMinutes) || 15))
        }
      },
      subjects: [],
      sessions: [],
      tasks: [],
      goals: [],
      exams: [],
      timerHistory: []
    };
  }

  // Deduplicate array items by exact ID preserving first occurrence
  function dedupeById(arr, stats = null) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
      if (seen.has(item.id)) {
        if (stats) stats.dedupedCount++;
        continue;
      }
      seen.add(item.id);
      out.push(item);
    }
    return out;
  }

  function validateImportedData(raw, options = {}) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, error: 'File must contain a valid StudyBloom JSON object.' };
    }

    for (const key of COLLECTIONS) {
      if (!Array.isArray(raw[key])) {
        return { valid: false, error: `Missing or invalid "${key}" list in backup file.` };
      }
    }

    let profileCorrupted = false;
    const rawProfileOk = raw.profile && typeof raw.profile === 'object' && !Array.isArray(raw.profile);
    if (!rawProfileOk && !options.allowMissingProfile) {
      return { valid: false, error: 'Missing student profile section in backup file.' };
    }
    if (!rawProfileOk) profileCorrupted = true;

    if (!raw.settings || typeof raw.settings !== 'object') {
      return { valid: false, error: 'Missing settings section in backup file.' };
    }

    const now = new Date().toISOString();
    const stats = { dedupedCount: 0 };

    const validSubjects = dedupeById(
      raw.subjects
        .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.trim().length > 0)
        .map((s) => ({
          id: s.id.trim(),
          name: String(s.name).trim().slice(0, 60),
          color: HEX_RE.test(s.color) ? s.color : '#C97961',
          teacher: typeof s.teacher === 'string' ? s.teacher.trim().slice(0, 80) : '',
          description: typeof s.description === 'string' ? s.description.trim().slice(0, 240) : '',
          targetHours: Math.max(1, Math.min(2000, Number(s.targetHours) || 10)),
          createdAt: typeof s.createdAt === 'string' ? s.createdAt : now
        })),
      stats
    );

    const subjectIds = new Set(validSubjects.map((s) => s.id));

    const validSessions = dedupeById(
      raw.sessions
        .filter((x) => x && typeof x.id === 'string' && isValidDateStr(x.date) && TIME_RE.test(x.startTime) && TIME_RE.test(x.endTime))
        .map((x) => {
          const dur = minutesBetween(x.startTime, x.endTime);
          return {
            id: x.id.trim(),
            subjectId: subjectIds.has(x.subjectId) ? x.subjectId : '',
            title: String(x.title || 'Study Session').trim().slice(0, 120),
            date: x.date,
            startTime: x.startTime,
            endTime: x.endTime,
            durationMinutes: Math.max(1, dur || Number(x.durationMinutes) || 30),
            completed: Boolean(x.completed),
            description: typeof x.description === 'string' ? x.description.trim().slice(0, 400) : '',
            createdAt: typeof x.createdAt === 'string' ? x.createdAt : now
          };
        }),
      stats
    );

    const validTasks = dedupeById(
      raw.tasks
        .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string' && t.title.trim())
        .map((t) => ({
          id: t.id.trim(),
          title: String(t.title).trim().slice(0, 160),
          subjectId: subjectIds.has(t.subjectId) ? t.subjectId : '',
          dueDate: isValidDateStr(t.dueDate) ? t.dueDate : localDateStr(),
          priority: VALID_PRIORITIES.includes(t.priority) ? t.priority : 'medium',
          completed: Boolean(t.completed),
          completedAt: typeof t.completedAt === 'string' ? t.completedAt : null,
          notes: typeof t.notes === 'string' ? t.notes.trim().slice(0, 400) : '',
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : now
        })),
      stats
    );

    const validGoals = dedupeById(
      raw.goals
        .filter((g) => g && typeof g.id === 'string' && typeof g.title === 'string' && g.title.trim())
        .map((g) => ({
          id: g.id.trim(),
          title: String(g.title).trim().slice(0, 120),
          category: typeof g.category === 'string' ? g.category.trim().slice(0, 40) : 'General',
          subjectId: subjectIds.has(g.subjectId) ? g.subjectId : '',
          currentValue: Math.max(0, Number(g.currentValue) || 0),
          targetValue: Math.max(1, Number(g.targetValue) || 10),
          unit: typeof g.unit === 'string' ? g.unit.trim().slice(0, 30) : 'items',
          targetDate: isValidDateStr(g.targetDate) ? g.targetDate : '',
          notes: typeof g.notes === 'string' ? g.notes.trim().slice(0, 300) : '',
          createdAt: typeof g.createdAt === 'string' ? g.createdAt : now
        })),
      stats
    );

    const validExams = dedupeById(
      raw.exams
        .filter((e) => e && typeof e.id === 'string' && typeof e.title === 'string' && e.title.trim() && isValidDateStr(e.date))
        .map((e) => ({
          id: e.id.trim(),
          subjectId: subjectIds.has(e.subjectId) ? e.subjectId : '',
          title: String(e.title).trim().slice(0, 120),
          date: e.date,
          time: TIME_RE.test(e.time) ? e.time : '09:00',
          totalMarks: Math.max(1, Number(e.totalMarks) || 100),
          status: VALID_EXAM_STATUSES.includes(e.status) ? e.status : 'Not Started',
          venue: typeof e.venue === 'string' ? e.venue.trim().slice(0, 100) : '',
          topics: Array.isArray(e.topics) ? Array.from(new Set(e.topics.map((x) => String(x).trim()).filter(Boolean))).slice(0, 40) : [],
          checklist: Array.isArray(e.checklist)
            ? dedupeById(
                e.checklist
                  .filter((c) => c && typeof c.text === 'string' && c.text.trim())
                  .map((c) => ({ id: typeof c.id === 'string' && c.id ? c.id : uid('ck'), text: String(c.text).trim().slice(0, 160), done: Boolean(c.done) })),
                stats
              )
            : [],
          notes: typeof e.notes === 'string' ? e.notes.trim().slice(0, 400) : '',
          createdAt: typeof e.createdAt === 'string' ? e.createdAt : now
        })),
      stats
    );

    const validTimerHistory = dedupeById(
      raw.timerHistory
        .filter((h) => h && typeof h.id === 'string' && (isValidDateStr(h.studyDate || h.date) || (typeof h.completedAt === 'string' && !Number.isNaN(new Date(h.completedAt).getTime()))))
        .map((h) => {
          const rawDate = h.studyDate || h.date;
          const safeDate = isValidDateStr(rawDate) ? rawDate : localDateStr(new Date(h.completedAt));
          const rawSec = Number(h.durationSeconds);
          const rawMin = Number(h.durationMinutes);
          const durationSeconds = (Number.isFinite(rawSec) && rawSec > 0)
            ? Math.min(14400, Math.round(rawSec))
            : Math.max(1, Math.min(14400, Math.round(((Number.isFinite(rawMin) && rawMin > 0) ? rawMin : 25) * 60)));
          const safeType = h.type === 'focus' || h.mode === 'focus' || (!h.type && !h.mode) ? 'focus' : String(h.type || h.mode);
          const safeStatus = typeof h.status === 'string' ? h.status : 'completed';
          const safeStarted = typeof h.startedAt === 'string' && !Number.isNaN(new Date(h.startedAt).getTime()) ? h.startedAt : null;
          return {
            id: h.id.trim(),
            type: safeType,
            mode: safeType,
            status: safeStatus,
            subjectId: h.subjectId && subjectIds.has(h.subjectId) ? h.subjectId : '',
            ...(typeof h.subjectName === 'string' && h.subjectName.trim() ? { subjectName: h.subjectName.trim().slice(0, 60) } : {}),
            startedAt: safeStarted,
            completedAt: typeof h.completedAt === 'string' ? h.completedAt : now,
            durationSeconds,
            durationMinutes: durationSeconds / 60,
            studyDate: safeDate,
            date: safeDate,
            note: typeof h.note === 'string' ? h.note.trim().slice(0, 160) : '',
            ...(typeof h.sessionToken === 'string' && h.sessionToken ? { sessionToken: h.sessionToken.slice(0, 80) } : {})
          };
        }),
      stats
    );

    const rawNameCheck = rawProfileOk ? validateProfileName(raw.profile.name) : { valid: false, name: '' };
    if (options.allowMissingProfile && rawProfileOk && !rawNameCheck.valid) {
      profileCorrupted = true;
    }
    const safeCreatedAt = rawProfileOk && typeof raw.profile.createdAt === 'string' && !Number.isNaN(new Date(raw.profile.createdAt).getTime())
      ? raw.profile.createdAt
      : null;
    const safeUpdatedAt = rawProfileOk && typeof raw.profile.updatedAt === 'string' && !Number.isNaN(new Date(raw.profile.updatedAt).getTime())
      ? raw.profile.updatedAt
      : null;

    const normalized = {
      version: SCHEMA_VERSION,
      meta: {
        seeded: Boolean(raw.meta?.seeded),
        onboarded: raw.meta?.onboarded !== undefined ? Boolean(raw.meta.onboarded) : true,
        createdAt: typeof raw.meta?.createdAt === 'string' ? raw.meta.createdAt : now,
        lastUpdatedAt: now,
        celebratedGoalDates: Array.isArray(raw.meta?.celebratedGoalDates) ? Array.from(new Set(raw.meta.celebratedGoalDates)).slice(-120) : [],
        celebratedGoalIds: Array.isArray(raw.meta?.celebratedGoalIds) ? Array.from(new Set(raw.meta.celebratedGoalIds)).slice(-300) : [],
        unlockedAchievementIds: Array.isArray(raw.meta?.unlockedAchievementIds) ? Array.from(new Set(raw.meta.unlockedAchievementIds)) : [],
        quoteIndex: Math.max(0, Number(raw.meta?.quoteIndex) || 0)
      },
      profile: {
        name: rawNameCheck.valid ? rawNameCheck.name : '',
        createdAt: safeCreatedAt,
        updatedAt: safeUpdatedAt,
        major: rawProfileOk && typeof raw.profile.major === 'string' ? raw.profile.major.trim().slice(0, 80) : '',
        year: rawProfileOk && typeof raw.profile.year === 'string' ? raw.profile.year.trim().slice(0, 40) : '',
        motto: rawProfileOk && typeof raw.profile.motto === 'string' ? raw.profile.motto.trim().slice(0, 160) : '',
        avatar: rawProfileOk && typeof raw.profile.avatar === 'string' ? raw.profile.avatar : 'init_terracotta',
        avatarType: rawProfileOk && ['builtin', 'initials', 'photo'].includes(raw.profile.avatarType) ? raw.profile.avatarType : 'initials',
        avatarId: rawProfileOk && typeof raw.profile.avatarId === 'string' && raw.profile.avatarId.trim() ? raw.profile.avatarId.trim() : 'init_terracotta',
        fallbackAvatarId: rawProfileOk && typeof raw.profile.fallbackAvatarId === 'string' && raw.profile.fallbackAvatarId.trim() ? raw.profile.fallbackAvatarId.trim() : 'init_terracotta',
        customPhotoRef: rawProfileOk && typeof raw.profile.customPhotoRef === 'string' && raw.profile.customPhotoRef ? raw.profile.customPhotoRef : null
      },
      settings: {
        theme: raw.settings.theme === 'dark' ? 'dark' : 'light',
        sidebarCollapsed: Boolean(raw.settings.sidebarCollapsed),
        dailyStudyGoalMinutes: Math.min(960, Math.max(15, Number(raw.settings.dailyStudyGoalMinutes) || 180)),
        weeklyStudyGoalMinutes: Math.min(6000, Math.max(60, Number(raw.settings.weeklyStudyGoalMinutes) || 1080)),
        soundEnabled: raw.settings.soundEnabled !== false,
        notificationsEnabled: Boolean(raw.settings.notificationsEnabled),
        timer: {
          focusMinutes: Math.min(180, Math.max(1, Number(raw.settings.timer?.focusMinutes) || 25)),
          shortBreakMinutes: Math.min(60, Math.max(1, Number(raw.settings.timer?.shortBreakMinutes) || 5)),
          longBreakMinutes: Math.min(90, Math.max(1, Number(raw.settings.timer?.longBreakMinutes) || 15))
        }
      },
      subjects: validSubjects,
      sessions: validSessions,
      tasks: validTasks,
      goals: validGoals,
      exams: validExams,
      timerHistory: validTimerHistory
    };

    return { valid: true, data: normalized, dedupedCount: stats.dedupedCount, profileCorrupted };
  }

  // Centralized CRUD helpers
  function findById(state, collection, id) {
    if (!state || !Array.isArray(state[collection])) return null;
    return state[collection].find((item) => item.id === id) || null;
  }

  function createRecord(state, collection, data) {
    if (!COLLECTIONS.includes(collection)) throw new Error(`Unknown collection: ${collection}`);
    const prefix = collection.slice(0, 4);
    const rec = { ...data, id: data.id || uid(prefix), createdAt: data.createdAt || new Date().toISOString() };
    if (findById(state, collection, rec.id)) {
      rec.id = uid(prefix);
    }
    state[collection].push(rec);
    return rec;
  }

  function updateRecord(state, collection, id, patch) {
    const rec = findById(state, collection, id);
    if (!rec) return null;
    Object.assign(rec, patch, { id: rec.id });
    return rec;
  }

  function deleteRecord(state, collection, id) {
    if (!COLLECTIONS.includes(collection)) return null;
    const idx = state[collection].findIndex((x) => x.id === id);
    if (idx === -1) return null;
    const [removed] = state[collection].splice(idx, 1);

    // Clean up dangling references when deleting a subject
    if (collection === 'subjects') {
      const affected = [];
      for (const relCol of ['sessions', 'tasks', 'goals', 'exams', 'timerHistory']) {
        state[relCol].forEach((item) => {
          if (item.subjectId === id) {
            affected.push({ col: relCol, id: item.id });
            item.subjectId = '';
          }
        });
      }
      return { removed, index: idx, affected };
    }

    return { removed, index: idx, affected: [] };
  }

  // Safe Merge Import (adds non-duplicate records, maps matching subject names cleanly)
  function mergeImportedData(current, incoming) {
    const merged = JSON.parse(JSON.stringify(current));
    const stats = { added: 0, skipped: 0 };

    // Merge subjects by ID or lowercase name
    const subjMap = new Map(); // incomingId -> targetId
    const existingSubjByName = new Map(merged.subjects.map((s) => [s.name.toLowerCase(), s.id]));
    const existingSubjIds = new Set(merged.subjects.map((s) => s.id));

    for (const s of incoming.subjects) {
      const nameKey = s.name.toLowerCase();
      if (existingSubjIds.has(s.id)) {
        subjMap.set(s.id, s.id);
        stats.skipped++;
      } else if (existingSubjByName.has(nameKey)) {
        subjMap.set(s.id, existingSubjByName.get(nameKey));
        stats.skipped++;
      } else {
        merged.subjects.push({ ...s });
        subjMap.set(s.id, s.id);
        existingSubjByName.set(nameKey, s.id);
        existingSubjIds.add(s.id);
        stats.added++;
      }
    }

    const remapSubj = (id) => (id && subjMap.has(id) ? subjMap.get(id) : '');

    // Helper for duplicate key merging — never drop distinct tasks/goals/exams solely by matching title
    const mergeCollection = (col, keyFn = null) => {
      const existingIds = new Set(merged[col].map((x) => x.id));
      const existingKeys = keyFn ? new Set(merged[col].map(keyFn)) : null;
      for (const item of incoming[col]) {
        const mapped = { ...item, subjectId: remapSubj(item.subjectId) };
        const key = keyFn ? keyFn(mapped) : null;
        if (existingIds.has(mapped.id) || (existingKeys && existingKeys.has(key))) {
          stats.skipped++;
        } else {
          merged[col].push(mapped);
          existingIds.add(mapped.id);
          if (existingKeys) existingKeys.add(key);
          stats.added++;
        }
      }
    };

    mergeCollection('sessions', (s) => `${s.date}|${s.startTime}|${s.endTime}|${s.subjectId}|${s.title.toLowerCase()}`);
    mergeCollection('tasks');
    mergeCollection('goals');
    mergeCollection('exams');
    mergeCollection('timerHistory', (h) => h.sessionToken ? `tok:${h.sessionToken}` : `${h.completedAt}|${h.durationMinutes}|${h.subjectId}`);

    return { merged, stats };
  }

  function countLegacyDemoRecords(state) {
    let count = 0;
    for (const col of COLLECTIONS) {
      count += (state[col] || []).filter((x) => isLegacyDemoId(x.id)).length;
    }
    return count;
  }

  function removeLegacyDemoRecords(state) {
    let removed = 0;
    for (const col of COLLECTIONS) {
      const before = state[col].length;
      state[col] = state[col].filter((x) => !isLegacyDemoId(x.id));
      removed += before - state[col].length;
    }
    // Clear dangling subject refs if demo subjects were removed
    const validSubjs = new Set(state.subjects.map((s) => s.id));
    for (const col of ['sessions', 'tasks', 'goals', 'exams', 'timerHistory']) {
      state[col].forEach((x) => {
        if (x.subjectId && !validSubjs.has(x.subjectId)) x.subjectId = '';
      });
    }
    state.meta.seeded = false;
    // Prune stale celebration/badge caches tied to removed demo records
    if (removed > 0 && state.meta) {
      const validGoalIds = new Set(state.goals.map((g) => g.id));
      state.meta.celebratedGoalIds = (state.meta.celebratedGoalIds || []).filter((id) => validGoalIds.has(id));
      state.meta.celebratedGoalDates = [];
      state.meta.unlockedAchievementIds = [];
    }
    return removed;
  }

  function hasSavedData() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      return false;
    }
  }

  function getStorageUsageBytes() {
    try {
      let total = 0;
      for (const k of [STORAGE_KEY, TIMER_STATE_KEY, CORRUPT_BACKUP_KEY, LEGACY_BACKUP_KEY]) {
        const val = localStorage.getItem(k);
        if (val) total += val.length * 2;
      }
      return total;
    } catch (e) {
      return 0;
    }
  }

  function load() {
    const status = { available: isStorageAvailable(), recovered: false, profileCorrupted: false, dedupedCount: 0, legacyCleanedCount: 0, error: null };
    if (!status.available) {
      return { state: createEmptyState({ onboarded: false }), status: { ...status, error: 'Browser storage is unavailable. Changes will stay only until you close this tab.' } };
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Clean empty state for brand-new users — NEVER auto-insert dummy records!
        const fresh = createEmptyState({ onboarded: false });
        return { state: fresh, status };
      }

      const parsed = JSON.parse(raw);
      // Allow missing/corrupted profile on load so all study records are preserved safely!
      const check = validateImportedData(parsed, { allowMissingProfile: true });
      if (check.valid) {
        // Auto-remove ONLY confirmed legacy v1 synthetic seed IDs (never user-created uid() records)
        const legacyCount = countLegacyDemoRecords(check.data);
        let cleanedCount = 0;
        if (legacyCount > 0) {
          try {
            if (!localStorage.getItem(LEGACY_BACKUP_KEY)) {
              localStorage.setItem(LEGACY_BACKUP_KEY, raw);
            }
          } catch (e) {}
          cleanedCount = removeLegacyDemoRecords(check.data);
        }

        // Persist schema migration, exact duplicate-ID cleanup, or confirmed legacy seed cleanup
        if ((parsed.version || 1) < SCHEMA_VERSION || check.dedupedCount > 0 || cleanedCount > 0) {
          save(check.data);
        }
        return {
          state: check.data,
          status: {
            ...status,
            profileCorrupted: Boolean(check.profileCorrupted),
            dedupedCount: check.dedupedCount,
            legacyCleanedCount: cleanedCount
          }
        };
      }

      // Preserve corrupted data separately instead of silently wiping it!
      try { localStorage.setItem(CORRUPT_BACKUP_KEY, raw); } catch (e) {}
      return {
        state: createEmptyState({ onboarded: true }),
        status: { available: true, recovered: true, error: `Saved data looked corrupted and was backed up safely (${CORRUPT_BACKUP_KEY}).` }
      };
    } catch (err) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
      } catch (e) {}
      return {
        state: createEmptyState({ onboarded: true }),
        status: { available: true, recovered: true, error: 'Could not read saved data. A backup copy was saved before resetting.' }
      };
    }
  }

  function save(state) {
    if (!state || typeof state !== 'object') return { ok: false, error: 'Invalid state object.' };
    if (!isStorageAvailable()) {
      return { ok: false, reason: 'unavailable', error: 'Browser storage is unavailable or blocked. Export a JSON backup to avoid losing changes.' };
    }
    try {
      if (state.meta) {
        state.meta.lastUpdatedAt = new Date().toISOString();
      }
      state.version = SCHEMA_VERSION;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (err) {
      const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
      return {
        ok: false,
        reason: isQuota ? 'quota' : 'write_failed',
        error: isQuota
          ? 'Browser storage is full! Export a backup and clear old entries.'
          : 'Unable to save changes to browser storage.'
      };
    }
  }

  // Persist active Pomodoro timer separately so refresh never loses or duplicates a running sprint
  function saveTimerState(timerObj) {
    try {
      localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(timerObj));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadTimerState() {
    try {
      const raw = localStorage.getItem(TIMER_STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function clearTimerState() {
    try { localStorage.removeItem(TIMER_STATE_KEY); } catch (e) {}
  }

  function clearStudyBloomKeys() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(TIMER_STATE_KEY);
      localStorage.removeItem(CORRUPT_BACKUP_KEY);
      localStorage.removeItem(LEGACY_BACKUP_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportJSON(state) {
    const payload = { ...state, version: SCHEMA_VERSION, exportedAt: new Date().toISOString() };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studybloom-backup-${localDateStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.StudyBloomStorage = {
    STORAGE_KEY,
    TIMER_STATE_KEY,
    CORRUPT_BACKUP_KEY,
    LEGACY_BACKUP_KEY,
    SCHEMA_VERSION,
    MAX_PROFILE_NAME_LENGTH,
    COLLECTIONS,
    isValidDateStr,
    localDateStr,
    addDays,
    minutesBetween,
    uid,
    isStorageAvailable,
    isLegacyDemoId,
    countLegacyDemoRecords,
    removeLegacyDemoRecords,
    validateProfileName,
    hasValidProfile,
    saveProfileName,
    saveProfilePreferences,
    createEmptyState,
    validateImportedData,
    mergeImportedData,
    findById,
    createRecord,
    updateRecord,
    deleteRecord,
    hasSavedData,
    getStorageUsageBytes,
    load,
    save,
    saveTimerState,
    loadTimerState,
    clearTimerState,
    clearStudyBloomKeys,
    exportJSON
  };
})(window);
