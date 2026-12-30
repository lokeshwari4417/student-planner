# StudyBloom — Plan Better. Study Smarter. Grow Every Day.

A warm, calm, privacy-first **Student Study Planner & Productivity Platform** built with semantic HTML5, CSS3, and modular Vanilla JavaScript. StudyBloom pairs a fast, crawlable public website and student guide library with a full interactive browser planner app at `/app` — requiring no backend, no login, and no paid APIs.

## Site & Application Routes

### Public Website (indexable)
- `/` — Public landing page with interactive dashboard preview, live Pomodoro preview, FAQ, and clear calls-to-action
- `/study-planner` — Overview of free online study planning with StudyBloom
- `/study-timetable` — Guide to building a realistic daily and weekly study schedule
- `/pomodoro-timer` — Interactive Pomodoro timer preview and focus guide
- `/study-tips` — Five original guides (Daily Timetable, Stop Procrastinating, Exam Preparation, Pomodoro Technique, Study Habits)
- `/about` — Product purpose, free edition limitations, and principles
- `/privacy-policy` — Honest local-first `localStorage` privacy policy
- `/terms` — Plain-English Terms of Use
- `/robots.txt` & `/sitemap.xml` — Search engine discovery files

### Student Workspace App (`noindex, follow`)
- `/app` — Full interactive StudyBloom planner:
  - **Home**: 5-second overview (Today's Study Goal, What should I study next?, Today's Tasks & Total Study Time, Today's Study Plan, Pending Tasks, Weekly Progress chart)
  - **Timetable**: Daily & weekly schedules, subject color-coding, duplicate prevention, live overlap detection
  - **My Subjects**: Custom subjects, warm color swatches, optional teacher, target & live completed hours
  - **My Tasks**: Assignments, homework, priorities, due dates, overdue banner, filters, search, confetti celebration, and Undo toasts
  - **Focus Timer**: Pomodoro & custom durations, breaks, sound controls, browser notifications, tab-visibility accurate timing, and focus history
  - **My Goals**: Synced daily/weekly targets, custom goals, and 8 automatic achievement badges
  - **Exam Preparation**: Chronological countdowns, preparation statuses, revision checklists, and important topics
  - **My Progress**: Live Chart.js analytics calculated solely from real user activity + 12-week study consistency heatmap
  - **Settings**: Profile editor, welcome guide replay, Light/Dark theme, sound/notifications, JSON backup Export/Import (Merge or Replace), safe legacy sample cleanup (shown only if old sample IDs exist), and scoped Reset
- `404.html` — Branded 404 page (no blanket SPA rewrite hiding missing files)

## Tech Stack

- **Public pages**: Semantic HTML5, lightweight `css/marketing.css`, progressive `js/marketing.js` (no heavy charting bundles on marketing pages)
- **App workspace**: Vanilla ES6+ JavaScript modules, bundled local **Chart.js v4.4.7** and **Lucide Icons v0.469.0** (`assets/vendor/`)
- **Typography**: Playfair Display & DM Sans via Google Fonts with clean offline system fallbacks
- **Audio & Storage**: Web Audio API gentle chime + browser `localStorage` (`studybloom_data_v1`) with JSON schema validation

## Project Structure

```text
studybloom/
├── index.html                 # Public landing page (/)
├── 404.html                   # Branded 404 error page
├── robots.txt
├── sitemap.xml
├── vercel.json                # Static headers & cleanUrls (no SPA catch-all)
├── app/index.html             # Student planner app (/app, noindex)
├── study-planner/index.html   # /study-planner
├── study-timetable/index.html # /study-timetable
├── pomodoro-timer/index.html  # /pomodoro-timer
├── study-tips/index.html      # /study-tips (5 original guides)
├── about/index.html           # /about
├── privacy-policy/index.html  # /privacy-policy
├── terms/index.html           # /terms
├── scripts/set-site-url.js    # One-command canonical domain updater
├── assets/
│   ├── icons/favicon.svg
│   ├── images/                # Custom botanical & student planning SVGs
│   └── vendor/                # Offline-bundled Chart.js & Lucide
├── css/
│   ├── marketing.css          # Lightweight public site CSS
│   ├── style.css              # App tokens, themes & ambient styles
│   ├── dashboard.css          # App shell & sidebar
│   ├── components.css         # App UI components & onboarding
│   └── responsive.css         # App responsive breakpoints
└── js/                        # Modular app scripts + marketing.js
```

## Run Locally

Because the app uses clean multi-page routes (`/` and `/app/`), run it through a tiny local HTTP server (relative asset paths keep styles and scripts working across Live Server, Python HTTP server, and Vercel):

### Option 1 — VS Code Live Server
Open this folder in VS Code, right-click `index.html`, and click **Open with Live Server**.
- Public site: `http://127.0.0.1:5500/`
- Planner app: `http://127.0.0.1:5500/app/`

### Option 2 — Python HTTP Server
```bash
# Windows
python -m http.server 5500

# macOS / Linux
python3 -m http.server 5500
```
- Public site: `http://localhost:5500/`
- Planner app: `http://localhost:5500/app/`

## Data Persistence & Backup

- **Clean start**: New users start with **zero dummy/sample records** — every statistic, chart, and streak is calculated solely from your own saved entries.
- **Storage keys**: StudyBloom saves exclusively under `studybloom_data_v1` (schema v2) and `studybloom_timer_state_v1` (active timer recovery) inside your browser's `localStorage`. It never calls `localStorage.clear()`.
- **Backup & Restore**: Go to **Settings → Export Backup (JSON)** anytime to save a portable copy. When importing, StudyBloom validates the schema and lets you **Merge Safely** (skipping duplicates) or **Replace Existing Data**.
- **Troubleshooting**:
  - If styles look stale after an update, press **`Ctrl + Shift + R`** (`Cmd + Shift + R` on macOS).
  - If data appears missing, confirm you opened the exact same URL & browser profile (e.g. `http://localhost:5500` vs `http://127.0.0.1:5500` use separate browser storage origins).
  - Private/incognito windows clear `localStorage` when closed.

## Pre-Launch Configuration (Required Before Going Live)

1. **Set your real production domain** (replaces placeholder `https://example.com` across canonical tags, Open Graph URLs, JSON-LD, `robots.txt`, and `sitemap.xml`):
   ```bash
   node scripts/set-site-url.js https://your-real-domain.com
   ```
2. **Add real contact & launch dates**: Replace `[Add email before launch]` and `[Insert launch date before publishing]` placeholders inside `index.html`, `about/index.html`, `privacy-policy/index.html`, and `terms/index.html`.
3. **Add a social preview image** (`og:image`, e.g. `1200×630` PNG screenshot) once captured from your deployed site.

## Deploy to GitHub & Vercel

```bash
git init
git add .
git commit -m "Initial launch: StudyBloom public website and student study planner"
git branch -M main
git remote add origin https://github.com/<your-username>/studybloom.git
git push -u origin main
```

In Vercel:
1. Import the GitHub repository.
2. Keep **Framework Preset**: `Other`, **Build Command**: empty, **Output Directory**: `.`.
3. Click **Deploy**.
4. Verify direct refreshes on `/`, `/app`, `/study-planner`, `/study-timetable`, `/pomodoro-timer`, `/study-tips`, `/about`, `/privacy-policy`, `/terms`, and verify an unknown URL like `/does-not-exist` returns HTTP **404** with the custom `404.html` page.

## Google Search Console Setup Checklist

1. Verify domain ownership in [Google Search Console](https://search.google.com/search-console) (DNS TXT record recommended for custom domains, or HTML tag/file verification on Vercel URLs).
2. Submit your sitemap URL: `https://your-real-domain.com/sitemap.xml`.
3. Use **URL Inspection** on `/`, `/study-planner`, `/study-timetable`, `/pomodoro-timer`, and `/study-tips`, then click **Request Indexing**.
4. Confirm `/app` shows `noindex` (excluded intentionally so private workspace routes don't appear in search results).
5. Run **Lighthouse** in Chrome DevTools (Mobile & Desktop) after deploying to check real LCP (`<= 2.5s`), INP (`<= 200ms`), CLS (`<= 0.1`), and Accessibility scores.
6. Monitor Search Performance, Page Indexing, and Core Web Vitals reports over the following weeks.

## Privacy & Limitations

StudyBloom's free edition stores planner data strictly inside your browser's `localStorage` (`studybloom_data_v1`). It is **not** cloud-synced across devices and clearing browser site data removes saved items unless exported via **Settings → Export Backup (JSON)**. Do not enter sensitive personal secrets into planner notes.
