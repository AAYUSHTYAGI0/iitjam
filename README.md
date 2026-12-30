# BioPrep — IIT JAM 2027 Biotechnology (BT) Study Hub (PWA)

A fast, calm, mobile-first **installable Progressive Web App (PWA)** for **IIT JAM 2027 Biotechnology (BT)** — zero build step, zero hosting banners, offline-capable via Service Worker, and real-time **Firebase Auth + Firestore** cloud syncing.

## Complete Web App Features
- **330 Syllabus-Strict MCQs** (60 each: Cell Biology, Animal Physiology, Plant Biology, Immunology, Plant Biotechnology + 30 Bioinformatics) with balanced `A/B/C/D` options, instant explanations, filters, search, shuffle, stopwatch timer, and exact question-position resume (`chapterPos`).
- **6 Priority-Tagged Visual Notes Chapters** (`High` / `Medium` / `Low` filters, Jump-to-Section TOC, **`A− / A+` reading text size** toggle, JAM BT PYQ callouts, SVG diagrams, comparison tables, removed-topic warnings, and rapid recall boxes).
- **Timed JAM BT Mock Test Simulator (`#mock`)** — Quick Drill (15 Qs / 20 min), Mini-Mock (30 Qs / 45 min), Full Bio Mock (60 Qs / 90 min), chapter picker, Weak/Unseen prioritization, Mark for Review, Clear Response, **JAM Section A negative marking (`+1/−⅓`, `+2/−⅔`)**, end-of-test scorecard, solution review, and mock history.
- **Cross-Chapter Mistake Notebook & Saved Deck (`#review`)** — Unified queue of wrong answers & starred questions across all 6 chapters, inline retry (`Fixed ✓`), live red bottom-nav badge, and one-tap **Test My Mistakes** mock launch.
- **Progress Analytics & Weak-Topic Dashboard (`#analytics`)** — Exam readiness %, daily MCQ goal ring, 🔥 streak tracker, 7-day SVG activity chart, chapter mastery bars, and weakest subtopics with 1-tap drill.
- **Real URL Hash Routing & Phone Back Button** (`#home`, `#mcq/<chapter>`, `#mock`, `#review`, `#notes/<chapter>`, `#analytics`, `#plan`).
- **Offline PWA + Live Cloud Sync** — `sw.js` caches the app shell + fonts for offline mobile use; Android/iOS install banner; Google Sign-In + Firestore Enterprise (`bioprep-jam-db`) auto-merges existing `localStorage` data on first login and continuously syncs every answer, star, revision, reset, and current question. Plus manual JSON Backup/Restore.

## Modular Zero-Build Structure
- `index.html` — Clean semantic app shell (all 7 views + bottom sheets)
- `css/styles.css` — Warm Daylight Paper & Night Study themes + mobile-first UI styles
- `js/data.js` — `CHAPTERS`, `BANK` (330 MCQs), `NOTES_HTML` (6 chapters), `balanceOptionPositions()`
- `js/app.js` — State, hash router, Home/MCQ/Notes/Plan views, PWA install & Service Worker registration
- `js/mock.js` — Timed CBT Mock Test simulator & scorecard history
- `js/insights.js` — Analytics dashboard, daily streak & Mistake Notebook / Saved Deck
- `js/sync.js` — Firebase Auth + Firestore continuous real-time sync (ES module)
- `sw.js`, `manifest.webmanifest`, `icon.svg`, `vercel.json` — Offline PWA & Vercel config

## Deploy on Vercel
1. Import `AAYUSHTYAGI0/iitjam` at [vercel.com/new](https://vercel.com/new).
2. Keep **Framework Preset** as `Other` (no build command or output directory override needed).
3. Click **Deploy** — Vercel auto-redeploys on every push to `main`.
