# StudyBloom — Smart Student Study Planner

A warm, calm, Pinterest-inspired student productivity dashboard built with **HTML5, CSS3, and Vanilla JavaScript**. StudyBloom helps students organize schedules, manage subjects, track tasks, run Pomodoro focus sessions, plan exams, monitor real study analytics, and stay motivated—all locally in the browser with zero backend required.

## Screenshots

> _Replace these placeholders with screenshots from your local StudyBloom instance after running it._

| Dashboard (Light Mode) | Progress & Analytics | Mobile Responsive View |
| --- | --- | --- |
| `docs/screenshot-dashboard.png` | `docs/screenshot-analytics.png` | `docs/screenshot-mobile.png` |

## Features

- **Dashboard**: Time-aware greeting with editable student profile, animated KPI cards, today's schedule & quick task check-offs, weekly study overview bar chart, daily goal progress ring, interactive motivation card, monthly streak calendar, upcoming exams, and achievement badge highlights.
- **My Schedule**: Daily & weekly timetable views, full CRUD for study sessions, subject color-coding, completion tracking, total scheduled/completed hours summary, and live overlapping-session detection.
- **Subjects**: Add, edit, and delete subjects with curated warm color swatches, optional teacher names, target study hours, and dynamically synced completed hours calculated from completed schedule sessions and Pomodoro sprints.
- **Tasks**: Full task manager with deadlines, subject assignment, High/Medium/Low priorities, live search, multi-filter controls (priority, subject, status), sorting, and a dedicated Overdue Tasks section.
- **Study Timer**: Pomodoro focus timer (25m / 5m / 15m / custom duration), circular SVG countdown, subject linker, muteable Web Audio completion chime, optional browser notifications, keyboard `Space` play/pause, persistent countdown across views, motivational messages, and focus sprint history.
- **Goals & Achievements**: Synced daily and weekly study hour goals, custom academic goal CRUD with target dates and `+1/-1` progress controls, confetti celebrations on completion, and 8 automatic achievement badges.
- **Exam Planner**: Chronological exam tracker with live countdown badges, preparation status selector, interactive revision checklists, important topics tag manager, and readiness progress bars.
- **Progress & Analytics**: Live Chart.js visualizations (Weekly/Monthly Study Trend, Subject Distribution Doughnut, Scheduled vs. Actual Study Hours, Tasks by Priority), productivity score metrics, and a 12-week study consistency heatmap.
- **Settings & Data Safety**: Profile & avatar preset customization, daily/weekly goal targets, warm Light & espresso Dark themes, sound chime & notification toggles, JSON Export/Import with schema validation, Demo Data loader, and Reset All Data with confirmation.
- **Extra Touches**: Global search command palette (`Ctrl+K` / `Cmd+K`), live upcoming deadline reminder bell popover, quick-add task button & mobile FAB, collapsible sidebar, custom botanical SVG illustrations & empty states, toast notifications, and full `prefers-reduced-motion` support.

## Technology Stack

- **Markup & Styles**: HTML5, CSS3 (CSS Custom Properties, Grid, Flexbox, Glassmorphism, keyframe animations)
- **Logic**: Modular Vanilla JavaScript (ES6+, zero frameworks, zero build step)
- **Icons**: Lucide Icons (`assets/vendor/lucide.min.js` — bundled locally for offline reliability)
- **Charts**: Chart.js v4 (`assets/vendor/chart.umd.min.js` — bundled locally for offline reliability)
- **Persistence**: Browser `localStorage` with validation, JSON backup export, and safe import
- **Audio**: Native Web Audio API gentle harmonic chime (no external MP3 dependencies)
- **Typography**: Playfair Display (serif headings) & DM Sans (clean modern body) via Google Fonts with graceful system fallbacks offline

## Project Structure

```text
studybloom/
├── index.html
├── README.md
├── .gitignore
├── vercel.json
├── assets/
│   ├── icons/
│   │   └── favicon.svg
│   ├── images/
│   │   ├── avatar-default.svg
│   │   ├── hero-botanical.svg
│   │   ├── empty-exams.svg
│   │   ├── empty-goals.svg
│   │   ├── empty-schedule.svg
│   │   ├── empty-subjects.svg
│   │   └── empty-tasks.svg
│   └── vendor/
│       ├── chart.umd.min.js
│       └── lucide.min.js
├── css/
│   ├── style.css
│   ├── dashboard.css
│   ├── components.css
│   └── responsive.css
└── js/
    ├── storage.js
    ├── utils.js
    ├── dashboard.js
    ├── schedule.js
    ├── subjects.js
    ├── tasks.js
    ├── timer.js
    ├── goals.js
    ├── exams.js
    ├── analytics.js
    ├── settings.js
    └── app.js
```

## Local Installation & Execution

StudyBloom requires **no database, no backend, no API keys, and no `npm install`**.

### Option 1 — VS Code Live Server (Recommended)
1. Clone or download this folder.
2. Open the folder in [Visual Studio Code](https://code.visualstudio.com/).
3. Install the **Live Server** extension by Ritwick Dey (if not already installed).
4. Right-click `index.html` and select **Open with Live Server**.
5. StudyBloom opens automatically in your browser (typically `http://127.0.0.1:5500`).

### Option 2 — Python Local HTTP Server
Open a terminal inside the project directory and run:

```bash
# Windows (if python is on PATH)
python -m http.server 8000

# macOS / Linux
python3 -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.

### Option 3 — Direct File Open
You can also double-click `index.html` to open it directly in Chrome, Edge, Firefox, or Safari. Using a local server is recommended so browser notifications and JSON imports behave identically across all browsers.

## Keyboard Shortcuts

- `Ctrl + K` / `Cmd + K` — Open global search palette
- `Escape` — Close open modals, search palette, reminders popover, or mobile drawer
- `Space` — Start or pause the Pomodoro timer (when on the Study Timer page)

## Deployment (GitHub & Vercel)

StudyBloom is ready for zero-configuration static hosting on **Vercel**.

1. Initialize Git and push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: StudyBloom Smart Student Study Planner"
   git branch -M main
   git remote add origin https://github.com/<your-username>/studybloom.git
   git push -u origin main
   ```
2. Sign in to [Vercel](https://vercel.com/) and click **Add New → Project**.
3. Import your `studybloom` GitHub repository.
4. Keep defaults (**Framework Preset**: `Other`, **Build Command**: empty, **Output Directory**: `.`).
5. Click **Deploy** — your live StudyBloom URL is ready immediately!

## Data Privacy

All study data (profile, subjects, schedule, tasks, goals, exams, focus sessions, and preferences) is stored exclusively in your browser's `localStorage` under the key `studybloom_data_v1`. Use **Settings → Export Backup (JSON)** anytime to save a copy across devices.

## License

MIT License — feel free to learn from, customize, and bloom with StudyBloom.
