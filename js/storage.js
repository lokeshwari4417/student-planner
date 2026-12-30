/* ==========================================================================
   StudyBloom — Local Storage, Schema Validation & Realistic First-Launch Data
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'studybloom_data_v1';
  const SCHEMA_VERSION = 1;

  // Format a Date object into local YYYY-MM-DD (never UTC shift)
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
    if (!startTime || !endTime) return 0;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
    return Math.max(0, (eh * 60 + em) - (sh * 60 + sm));
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createEmptyState(overrides = {}) {
    const now = new Date().toISOString();
    return {
      version: SCHEMA_VERSION,
      meta: {
        seeded: false,
        createdAt: now,
        lastUpdatedAt: now,
        celebratedGoalDates: [],
        celebratedGoalIds: [],
        unlockedAchievementIds: [],
        quoteIndex: 0
      },
      profile: {
        name: overrides.name || 'Student',
        major: overrides.major || 'Academic Explorer',
        year: overrides.year || 'Year 1',
        motto: 'Small daily blooms grow into lasting mastery.',
        avatar: 'default'
      },
      settings: {
        theme: overrides.theme || 'light',
        sidebarCollapsed: false,
        dailyStudyGoalMinutes: 240,
        weeklyStudyGoalMinutes: 1440,
        soundEnabled: true,
        notificationsEnabled: false,
        timer: {
          focusMinutes: 25,
          shortBreakMinutes: 5,
          longBreakMinutes: 15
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

  function createSeedData() {
    const today = new Date();
    const todayStr = localDateStr(today);
    const nowIso = today.toISOString();

    const subjects = [
      { id: 'subj_math', name: 'Mathematics', color: '#C97961', teacher: 'Dr. Elena Brooks', targetHours: 24, createdAt: nowIso },
      { id: 'subj_phys', name: 'Physics', color: '#748E62', teacher: 'Prof. Marcus Chen', targetHours: 20, createdAt: nowIso },
      { id: 'subj_chem', name: 'Chemistry', color: '#D4A03E', teacher: 'Dr. Priya Nair', targetHours: 18, createdAt: nowIso },
      { id: 'subj_cs', name: 'Computer Science', color: '#E07A67', teacher: 'Prof. David Miller', targetHours: 26, createdAt: nowIso },
      { id: 'subj_eng', name: 'English', color: '#9E7563', teacher: 'Ms. Clara Bennett', targetHours: 14, createdAt: nowIso }
    ];

    const sessions = [];
    const timerHistory = [];

    // Seed realistic historical completed sessions across the past 42 days
    const sessionTemplates = [
      { subjectId: 'subj_math', title: 'Calculus Integration Practice', start: '09:00', end: '10:30', desc: 'Worked through integration by parts and trigonometric substitution problems.' },
      { subjectId: 'subj_cs', title: 'Data Structures & Trees Lab', start: '14:00', end: '15:30', desc: 'Implemented balanced binary search trees and traversal utilities.' },
      { subjectId: 'subj_phys', title: 'Electromagnetism Problem Set', start: '10:30', end: '11:45', desc: 'Gauss law exercises and electric field sketches.' },
      { subjectId: 'subj_chem', title: 'Organic Reactions Review', start: '16:00', end: '17:15', desc: 'Substitution vs elimination mechanisms flashcards.' },
      { subjectId: 'subj_eng', title: 'Literary Analysis Reading', start: '19:00', end: '20:00', desc: 'Annotated modern essay structures and thesis arguments.' }
    ];

    // Deterministic gentle study rhythm across past 42 days
    const dailyPattern = [
      2, 1, 2, 0, 2, 1, 1,
      2, 2, 1, 2, 1, 2, 0,
      1, 2, 2, 1, 2, 1, 2,
      2, 1, 2, 2, 1, 1, 2,
      2, 1, 2, 1, 2, 2, 1,
      2, 2, 1, 2, 2, 2, 1
    ];

    for (let offset = 42; offset >= 1; offset--) {
      const date = addDays(today, -offset);
      const dateStr = localDateStr(date);
      const count = dailyPattern[42 - offset] ?? 1;

      for (let i = 0; i < count; i++) {
        const tpl = sessionTemplates[(offset + i * 2) % sessionTemplates.length];
        const dur = minutesBetween(tpl.start, tpl.end);
        sessions.push({
          id: `sess_seed_${offset}_${i}`,
          subjectId: tpl.subjectId,
          title: tpl.title,
          date: dateStr,
          startTime: tpl.start,
          endTime: tpl.end,
          durationMinutes: dur,
          completed: true,
          description: tpl.desc,
          createdAt: date.toISOString()
        });
      }

      // Add occasional Pomodoro focus logs on studied days
      if (count > 0 && offset % 2 === 0) {
        const subj = subjects[offset % subjects.length];
        const pomoCount = offset <= 7 ? 2 : 1;
        for (let p = 0; p < pomoCount; p++) {
          const ts = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 11 + p * 3, 20);
          timerHistory.push({
            id: `tmr_seed_${offset}_${p}`,
            subjectId: subj.id,
            mode: 'focus',
            durationMinutes: 25,
            completedAt: ts.toISOString(),
            date: dateStr,
            note: `Deep focus sprint on ${subj.name}`
          });
        }
      }
    }

    // Today's rich schedule (2 completed, 2 upcoming so user can interact immediately!)
    sessions.push(
      {
        id: 'sess_today_1',
        subjectId: 'subj_math',
        title: 'Multivariable Limits & Gradients',
        date: todayStr,
        startTime: '08:30',
        endTime: '10:00',
        durationMinutes: 90,
        completed: true,
        description: 'Completed lecture notes and 6 contour plot exercises.',
        createdAt: nowIso
      },
      {
        id: 'sess_today_2',
        subjectId: 'subj_cs',
        title: 'Graph Algorithms Sprint',
        date: todayStr,
        startTime: '11:00',
        endTime: '12:00',
        durationMinutes: 60,
        completed: true,
        description: 'Reviewed BFS, DFS, and Dijkstra shortest-path invariants.',
        createdAt: nowIso
      },
      {
        id: 'sess_today_3',
        subjectId: 'subj_phys',
        title: 'Wave Optics Derivation Notes',
        date: todayStr,
        startTime: '15:30',
        endTime: '17:00',
        durationMinutes: 90,
        completed: false,
        description: 'Summarize double-slit interference and diffraction formulas.',
        createdAt: nowIso
      },
      {
        id: 'sess_today_4',
        subjectId: 'subj_eng',
        title: 'Essay Draft Peer Outline',
        date: todayStr,
        startTime: '19:30',
        endTime: '20:30',
        durationMinutes: 60,
        completed: false,
        description: 'Refine conclusion paragraph and citation formatting.',
        createdAt: nowIso
      }
    );

    // Upcoming sessions later this week so Weekly Timetable feels lively
    sessions.push(
      {
        id: 'sess_up_1',
        subjectId: 'subj_chem',
        title: 'Thermodynamics Lab Prep',
        date: localDateStr(addDays(today, 1)),
        startTime: '09:30',
        endTime: '11:00',
        durationMinutes: 90,
        completed: false,
        description: 'Read calorimetry safety sheet and pre-lab calculations.',
        createdAt: nowIso
      },
      {
        id: 'sess_up_2',
        subjectId: 'subj_cs',
        title: 'Dynamic Programming Practice',
        date: localDateStr(addDays(today, 2)),
        startTime: '14:00',
        endTime: '16:00',
        durationMinutes: 120,
        completed: false,
        description: 'Solve 4 memoization and tabulation problems.',
        createdAt: nowIso
      },
      {
        id: 'sess_up_3',
        subjectId: 'subj_math',
        title: 'Linear Algebra Mock Quiz',
        date: localDateStr(addDays(today, 3)),
        startTime: '10:00',
        endTime: '11:30',
        durationMinutes: 90,
        completed: false,
        description: 'Eigenvalues, eigenvectors, and matrix diagonalization.',
        createdAt: nowIso
      }
    );

    // Today's logged Pomodoro session (so today shows 2h 55m / 4h = ~73%, just one session away from celebrating!)
    timerHistory.push({
      id: 'tmr_today_1',
      subjectId: 'subj_chem',
      mode: 'focus',
      durationMinutes: 25,
      completedAt: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 13, 15).toISOString(),
      date: todayStr,
      note: 'Reviewed enthalpy equations'
    });

    const tasks = [
      {
        id: 'task_1',
        title: 'Submit Physics Lab Worksheet #4',
        subjectId: 'subj_phys',
        dueDate: localDateStr(addDays(today, -1)),
        priority: 'high',
        completed: false,
        completedAt: null,
        notes: 'Double check error propagation uncertainty table.',
        createdAt: nowIso
      },
      {
        id: 'task_2',
        title: 'Complete Calculus Problem Set 7',
        subjectId: 'subj_math',
        dueDate: todayStr,
        priority: 'high',
        completed: false,
        completedAt: null,
        notes: 'Focus on problems 12–18 involving partial derivatives.',
        createdAt: nowIso
      },
      {
        id: 'task_3',
        title: 'Refactor Binary Tree Unit Tests',
        subjectId: 'subj_cs',
        dueDate: todayStr,
        priority: 'medium',
        completed: true,
        completedAt: nowIso,
        notes: 'All 18 edge cases pass locally.',
        createdAt: nowIso
      },
      {
        id: 'task_4',
        title: 'Review Functional Group Flashcards',
        subjectId: 'subj_chem',
        dueDate: todayStr,
        priority: 'low',
        completed: true,
        completedAt: nowIso,
        notes: 'Covered alcohols, ketones, esters, and amines.',
        createdAt: nowIso
      },
      {
        id: 'task_5',
        title: 'Draft Literature Essay Thesis',
        subjectId: 'subj_eng',
        dueDate: localDateStr(addDays(today, 2)),
        priority: 'medium',
        completed: false,
        completedAt: null,
        notes: 'Include two primary quotes and counterpoint outline.',
        createdAt: nowIso
      },
      {
        id: 'task_6',
        title: 'Prepare Chemistry Titration Notes',
        subjectId: 'subj_chem',
        dueDate: localDateStr(addDays(today, 3)),
        priority: 'medium',
        completed: false,
        completedAt: null,
        notes: 'Sketch pH equivalence curve cleanly.',
        createdAt: nowIso
      },
      {
        id: 'task_7',
        title: 'Summarize Sorting Algorithms Complexity',
        subjectId: 'subj_cs',
        dueDate: localDateStr(addDays(today, 4)),
        priority: 'low',
        completed: false,
        completedAt: null,
        notes: 'Compare MergeSort, QuickSort, and HeapSort.',
        createdAt: nowIso
      },
      {
        id: 'task_8',
        title: 'Practice Past Exam Paper 2025',
        subjectId: 'subj_math',
        dueDate: localDateStr(addDays(today, 5)),
        priority: 'high',
        completed: false,
        completedAt: null,
        notes: 'Simulate 90-minute timed exam conditions.',
        createdAt: nowIso
      }
    ];

    const goals = [
      {
        id: 'goal_1',
        title: 'Solve 30 Calculus Practice Problems',
        category: 'Mastery',
        subjectId: 'subj_math',
        currentValue: 21,
        targetValue: 30,
        unit: 'problems',
        targetDate: localDateStr(addDays(today, 10)),
        notes: 'Aim for 3 carefully verified problems every evening.',
        createdAt: nowIso
      },
      {
        id: 'goal_2',
        title: 'Finish 4 Algorithm Project Modules',
        category: 'Project',
        subjectId: 'subj_cs',
        currentValue: 3,
        targetValue: 4,
        unit: 'modules',
        targetDate: localDateStr(addDays(today, 8)),
        notes: 'Final module: Dijkstra path visualizer.',
        createdAt: nowIso
      },
      {
        id: 'goal_3',
        title: 'Complete Organic Chemistry Flashcard Deck',
        category: 'Revision',
        subjectId: 'subj_chem',
        currentValue: 60,
        targetValue: 60,
        unit: 'cards',
        targetDate: localDateStr(addDays(today, 4)),
        notes: 'Reviewed twice with spaced repetition!',
        createdAt: nowIso
      },
      {
        id: 'goal_4',
        title: 'Read 5 Literary Analysis Chapters',
        category: 'Reading',
        subjectId: 'subj_eng',
        currentValue: 3,
        targetValue: 5,
        unit: 'chapters',
        targetDate: localDateStr(addDays(today, 14)),
        notes: 'Highlight key thesis transitions and imagery.',
        createdAt: nowIso
      }
    ];

    const exams = [
      {
        id: 'exam_1',
        subjectId: 'subj_math',
        title: 'Calculus II Midterm Exam',
        date: localDateStr(addDays(today, 6)),
        time: '09:30',
        totalMarks: 100,
        status: 'Reviewing',
        venue: 'Hall B — Room 204',
        topics: ['Integration by Parts', 'Taylor Series', 'Partial Derivatives', 'Polar Coordinates'],
        checklist: [
          { id: 'ck_1', text: 'Re-read formula sheet & convergence tests', done: true },
          { id: 'ck_2', text: 'Finish 2024 past paper under timed mode', done: true },
          { id: 'ck_3', text: 'Review common sign mistakes in gradients', done: false },
          { id: 'ck_4', text: 'Pack calculator & extra pencils', done: false }
        ],
        notes: 'Bring non-graphing scientific calculator.',
        createdAt: nowIso
      },
      {
        id: 'exam_2',
        subjectId: 'subj_cs',
        title: 'Data Structures Practical',
        date: localDateStr(addDays(today, 11)),
        time: '13:00',
        totalMarks: 75,
        status: 'In Progress',
        venue: 'CS Lab 3',
        topics: ['AVL & BST Trees', 'Heaps', 'Graph Traversals', 'Hash Maps'],
        checklist: [
          { id: 'ck_5', text: 'Code BST delete operation from scratch', done: true },
          { id: 'ck_6', text: 'Trace Big-O proofs for recursion trees', done: false },
          { id: 'ck_7', text: 'Practice Dijkstra with priority queue', done: false }
        ],
        notes: 'Open-syntax reference sheet allowed.',
        createdAt: nowIso
      },
      {
        id: 'exam_3',
        subjectId: 'subj_phys',
        title: 'Optics & Waves Quiz',
        date: localDateStr(addDays(today, 16)),
        time: '10:15',
        totalMarks: 50,
        status: 'In Progress',
        venue: 'Science Block 112',
        topics: ['Snell Law', 'Interference', 'Diffraction Gratings', 'Polarization'],
        checklist: [
          { id: 'ck_8', text: 'Derive thin-film phase shift rules', done: false },
          { id: 'ck_9', text: 'Solve textbook end-of-chapter problems', done: false }
        ],
        notes: 'Focus on conceptual sketches alongside math.',
        createdAt: nowIso
      },
      {
        id: 'exam_4',
        subjectId: 'subj_chem',
        title: 'Physical Chemistry Final Review',
        date: localDateStr(addDays(today, 24)),
        time: '14:30',
        totalMarks: 100,
        status: 'Not Started',
        venue: 'Main Auditorium',
        topics: ['Enthalpy & Entropy', 'Gibbs Free Energy', 'Reaction Kinetics', 'Equilibrium'],
        checklist: [
          { id: 'ck_10', text: 'Organize chapter summary cards', done: false },
          { id: 'ck_11', text: 'Review Arrhenius equation derivations', done: false }
        ],
        notes: 'Check periodic table & constants sheet provided.',
        createdAt: nowIso
      }
    ];

    return {
      version: SCHEMA_VERSION,
      meta: {
        seeded: true,
        createdAt: nowIso,
        lastUpdatedAt: nowIso,
        celebratedGoalDates: [],
        celebratedGoalIds: ['goal_3'],
        unlockedAchievementIds: ['first_bloom', 'task_starter', 'streak_3', 'streak_7', 'focus_5', 'hours_20', 'goal_crusher'],
        quoteIndex: 0
      },
      profile: {
        name: 'Maya Lin',
        major: 'B.S. Computer Science',
        year: 'Sophomore',
        motto: 'Steady curiosity blooms into mastery.',
        avatar: 'default'
      },
      settings: {
        theme: 'light',
        sidebarCollapsed: false,
        dailyStudyGoalMinutes: 240,
        weeklyStudyGoalMinutes: 1440,
        soundEnabled: true,
        notificationsEnabled: false,
        timer: {
          focusMinutes: 25,
          shortBreakMinutes: 5,
          longBreakMinutes: 15
        }
      },
      subjects,
      sessions,
      tasks,
      goals,
      exams,
      timerHistory
    };
  }

  // Sanitize / validate an arbitrary imported JSON object
  function validateImportedData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, error: 'File must contain a valid StudyBloom JSON object.' };
    }

    const requiredArrays = ['subjects', 'sessions', 'tasks', 'goals', 'exams', 'timerHistory'];
    for (const key of requiredArrays) {
      if (!Array.isArray(raw[key])) {
        return { valid: false, error: `Missing or invalid "${key}" array in backup file.` };
      }
    }

    if (!raw.profile || typeof raw.profile !== 'object') {
      return { valid: false, error: 'Missing student profile section in backup file.' };
    }

    if (!raw.settings || typeof raw.settings !== 'object') {
      return { valid: false, error: 'Missing settings section in backup file.' };
    }

    // Validate subject IDs & names
    const validSubjects = raw.subjects
      .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.trim().length > 0)
      .map((s) => ({
        id: s.id,
        name: String(s.name).trim().slice(0, 60),
        color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : '#C97961',
        teacher: typeof s.teacher === 'string' ? s.teacher.trim().slice(0, 80) : '',
        targetHours: Math.max(1, Number(s.targetHours) || 10),
        createdAt: s.createdAt || new Date().toISOString()
      }));

    const subjectIds = new Set(validSubjects.map((s) => s.id));
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    const timeRe = /^\d{2}:\d{2}$/;

    const validSessions = raw.sessions
      .filter((x) => x && typeof x.id === 'string' && dateRe.test(x.date) && timeRe.test(x.startTime) && timeRe.test(x.endTime))
      .map((x) => ({
        id: x.id,
        subjectId: subjectIds.has(x.subjectId) ? x.subjectId : (validSubjects[0]?.id || ''),
        title: String(x.title || 'Study Session').trim().slice(0, 120),
        date: x.date,
        startTime: x.startTime,
        endTime: x.endTime,
        durationMinutes: Math.max(1, Number(x.durationMinutes) || minutesBetween(x.startTime, x.endTime) || 30),
        completed: Boolean(x.completed),
        description: typeof x.description === 'string' ? x.description.slice(0, 400) : '',
        createdAt: x.createdAt || new Date().toISOString()
      }));

    const validTasks = raw.tasks
      .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string' && t.title.trim())
      .map((t) => ({
        id: t.id,
        title: String(t.title).trim().slice(0, 160),
        subjectId: subjectIds.has(t.subjectId) ? t.subjectId : '',
        dueDate: dateRe.test(t.dueDate) ? t.dueDate : localDateStr(),
        priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
        completed: Boolean(t.completed),
        completedAt: t.completedAt || null,
        notes: typeof t.notes === 'string' ? t.notes.slice(0, 400) : '',
        createdAt: t.createdAt || new Date().toISOString()
      }));

    const validGoals = raw.goals
      .filter((g) => g && typeof g.id === 'string' && typeof g.title === 'string' && g.title.trim())
      .map((g) => ({
        id: g.id,
        title: String(g.title).trim().slice(0, 120),
        category: typeof g.category === 'string' ? g.category.slice(0, 40) : 'General',
        subjectId: subjectIds.has(g.subjectId) ? g.subjectId : '',
        currentValue: Math.max(0, Number(g.currentValue) || 0),
        targetValue: Math.max(1, Number(g.targetValue) || 10),
        unit: typeof g.unit === 'string' ? g.unit.slice(0, 30) : 'steps',
        targetDate: dateRe.test(g.targetDate) ? g.targetDate : '',
        notes: typeof g.notes === 'string' ? g.notes.slice(0, 300) : '',
        createdAt: g.createdAt || new Date().toISOString()
      }));

    const validStatuses = ['Not Started', 'In Progress', 'Reviewing', 'Ready'];
    const validExams = raw.exams
      .filter((e) => e && typeof e.id === 'string' && typeof e.title === 'string' && dateRe.test(e.date))
      .map((e) => ({
        id: e.id,
        subjectId: subjectIds.has(e.subjectId) ? e.subjectId : '',
        title: String(e.title).trim().slice(0, 120),
        date: e.date,
        time: timeRe.test(e.time) ? e.time : '09:00',
        totalMarks: Math.max(1, Number(e.totalMarks) || 100),
        status: validStatuses.includes(e.status) ? e.status : 'Not Started',
        venue: typeof e.venue === 'string' ? e.venue.slice(0, 100) : '',
        topics: Array.isArray(e.topics) ? e.topics.map((x) => String(x).trim()).filter(Boolean).slice(0, 30) : [],
        checklist: Array.isArray(e.checklist)
          ? e.checklist
              .filter((c) => c && typeof c.text === 'string' && c.text.trim())
              .map((c) => ({ id: c.id || uid('ck'), text: String(c.text).trim().slice(0, 160), done: Boolean(c.done) }))
          : [],
        notes: typeof e.notes === 'string' ? e.notes.slice(0, 400) : '',
        createdAt: e.createdAt || new Date().toISOString()
      }));

    const validTimerHistory = raw.timerHistory
      .filter((h) => h && typeof h.id === 'string' && dateRe.test(h.date))
      .map((h) => ({
        id: h.id,
        subjectId: subjectIds.has(h.subjectId) ? h.subjectId : '',
        mode: 'focus',
        durationMinutes: Math.max(1, Number(h.durationMinutes) || 25),
        completedAt: h.completedAt || new Date().toISOString(),
        date: h.date,
        note: typeof h.note === 'string' ? h.note.slice(0, 160) : ''
      }));

    const normalized = {
      version: SCHEMA_VERSION,
      meta: {
        seeded: Boolean(raw.meta?.seeded),
        onboarded: raw.meta?.onboarded !== undefined ? Boolean(raw.meta.onboarded) : true,
        createdAt: raw.meta?.createdAt || new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        celebratedGoalDates: Array.isArray(raw.meta?.celebratedGoalDates) ? raw.meta.celebratedGoalDates.slice(-90) : [],
        celebratedGoalIds: Array.isArray(raw.meta?.celebratedGoalIds) ? raw.meta.celebratedGoalIds.slice(-200) : [],
        unlockedAchievementIds: Array.isArray(raw.meta?.unlockedAchievementIds) ? raw.meta.unlockedAchievementIds : [],
        quoteIndex: Number(raw.meta?.quoteIndex) || 0
      },
      profile: {
        name: String(raw.profile.name || 'Student').trim().slice(0, 60),
        major: String(raw.profile.major || '').trim().slice(0, 80),
        year: String(raw.profile.year || '').trim().slice(0, 40),
        motto: String(raw.profile.motto || '').trim().slice(0, 160),
        avatar: String(raw.profile.avatar || 'default')
      },
      settings: {
        theme: raw.settings.theme === 'dark' ? 'dark' : 'light',
        sidebarCollapsed: Boolean(raw.settings.sidebarCollapsed),
        dailyStudyGoalMinutes: Math.min(960, Math.max(15, Number(raw.settings.dailyStudyGoalMinutes) || 240)),
        weeklyStudyGoalMinutes: Math.min(6000, Math.max(60, Number(raw.settings.weeklyStudyGoalMinutes) || 1440)),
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

    return { valid: true, data: normalized };
  }

  function hasSavedData() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      return false;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedData();
        seed.meta.onboarded = false;
        save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      const check = validateImportedData(parsed);
      if (check.valid) {
        return check.data;
      }
      console.warn('StudyBloom: saved data failed validation, restoring defaults.', check.error);
      const fallback = createSeedData();
      save(fallback);
      return fallback;
    } catch (err) {
      console.error('StudyBloom: unable to read localStorage.', err);
      return createSeedData();
    }
  }

  function save(state) {
    try {
      if (state && state.meta) {
        state.meta.lastUpdatedAt = new Date().toISOString();
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('StudyBloom: unable to write localStorage.', err);
      return false;
    }
  }

  function exportJSON(state) {
    const json = JSON.stringify(state, null, 2);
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
    SCHEMA_VERSION,
    localDateStr,
    addDays,
    minutesBetween,
    uid,
    createEmptyState,
    createSeedData,
    validateImportedData,
    hasSavedData,
    load,
    save,
    exportJSON
  };
})(window);
