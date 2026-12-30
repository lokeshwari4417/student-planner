/* ==========================================================================
   StudyBloom — Update Canonical Production Domain Across All Public Files
   Usage: node scripts/set-site-url.js https://your-production-domain.com
   ========================================================================== */

const fs = require('fs');
const path = require('path');

const rawUrl = process.argv[2];
if (!rawUrl || !/^https?:\/\/[^/\s]+$/i.test(rawUrl.replace(/\/+$/, ''))) {
  console.error('Usage: node scripts/set-site-url.js https://your-real-domain.com');
  process.exit(1);
}

const newBase = rawUrl.replace(/\/+$/, '');
const root = path.resolve(__dirname, '..');
const targets = [
  'index.html',
  'study-planner/index.html',
  'study-timetable/index.html',
  'pomodoro-timer/index.html',
  'study-tips/index.html',
  'about/index.html',
  'privacy-policy/index.html',
  'terms/index.html',
  'robots.txt',
  'sitemap.xml'
];

const placeholder = 'https://example.com';
let updated = 0;

for (const rel of targets) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, 'utf8');
  if (content.includes(placeholder)) {
    fs.writeFileSync(full, content.split(placeholder).join(newBase), 'utf8');
    console.log('Updated:', rel);
    updated++;
  }
}

console.log(`Done. Updated ${updated} file(s) to use ${newBase}`);
