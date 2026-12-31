# BioPrep — IIT JAM 2027 Biotechnology (BT) Study Hub (PWA)

A fast, calm, mobile-first **installable Progressive Web App (PWA)** for **IIT JAM 2027 Biotechnology (BT)** — zero build step, offline-capable via Service Worker, and real-time **Firebase Auth + Firestore** cloud syncing.

## Complete Web App Features
- **Mobile Navigation:** `Home` · `Notes` · `MCQs` · `Review` · `More` (with `More` housing **Mock Tests**, **Practice PYQs**, **Analytics**, **7-Day Study Plan**, **Global Search**, **Scientific Calculator**, **Cloud Sync/Backup**, **Theme**, and **App Update**).
- **330 Syllabus-Strict Chapter MCQs** (60 each: Cell Biology, Animal Physiology, Plant Biology, Immunology, Plant Biotechnology + 30 Bioinformatics) with balanced `A/B/C/D` options, instant explanations, filters, swipe left/right navigation, haptics, stopwatch timer, and exact question-position resume (`chapterPos`).
- **20-Year Practice PYQs (`#pyqs`, 2007–2026)** — Verified against the official **JAM 2027 BT syllabus** (`jam.iitkgp.ac.in`):
  - **7 complete built-in CBT papers** (`2026`, `2025`, `2024`, `2023`, `2022`, `2018`, `2016` — **403 official MCQ + MSQ + NAT questions** with official IIT Final Answer Keys, offline caching, `MTA` handling, section jump bar, cut-offs, and subject breakdown).
  - **13 additional archive years** (`2021`, `2020`, `2019`, `2017`, `2015–2007`) linked directly to official IIT / NDLI PDFs (zero fabricated questions).
- **Upgraded Timed CBT Mock Simulator (`#mock`)** — Quick Drill (15 Qs), Mini-Mock (30 Qs), Full Bio Mock (60 Qs), and **Mixed CBT Mock (20 MCQ + 5 real MSQ + 5 real NAT)** with authentic JAM negative marking (`+1/−⅓`, `+2/−⅔`, zero negative for MSQ/NAT), NAT touch keypad, Mark for Review, and scorecard history.
- **Built-in TCS iON–Style Scientific Calculator** — Safe offline evaluator (`sin/cos/tan`, inverse trig, `DEG/RAD`, `ln/log`, `eˣ/10ˣ/xʸ`, `√/x²/1/x/n!`, memory keys, and one-tap **Use Value in NAT Box**).
- **Global Instant Search (`⌘K` / `Ctrl+K` / `/`)** — Search across all 330 MCQs, lazy-loaded Notes sections, and loaded PYQ papers.
- **6 Priority-Tagged Visual Notes Chapters** (lazy-loaded on demand from `js/data-notes.js`, cached offline by `sw.js`).
- **Cross-Chapter Mistake Notebook (`#review`) & Analytics (`#analytics`)** — Live red badge, inline retry, streak tracker, daily goal ring, and weak-topic drills.
- **Full Offline PWA + Extended Cloud Sync** — PNG icons (`192`, `512`, maskable, `apple-touch-icon`), one-tap Service Worker **Update Now** banner (`SKIP_WAITING`), and Firebase Auth + Firestore real-time sync covering solved Qs, bookmarks, revisions, positions, **plus streaks, daily goal, font scale, fixed mistakes, mock history, and PYQ history**.

## Modular Zero-Build Structure
- `index.html` — Semantic app shell + native `<dialog>` modals for Search & Calculator
- `css/styles.css` — Warm Daylight Paper & Night Study themes
- `js/chapters.js` — Lightweight chapter metadata (`CHAPTERS`)
- `js/data-bank.js` — 330 chapter MCQs (`BANK`) + deterministic option balancing
- `js/data-notes.js` — 6 visual note chapters (`NOTES_HTML`, **lazy-loaded**)
- `js/pyq-index.js` & `js/pyqs/bt-YYYY.js` — 20-year PYQ metadata & lazy-loaded official papers
- `js/app.js`, `js/calc.js`, `js/search.js`, `js/mock.js`, `js/pyqs.js`, `js/insights.js`, `js/sync.js`
- `sw.js`, `manifest.webmanifest`, `icon.svg`, `icons/*.png`, `vercel.json`

## Deploy on Vercel
1. Import `AAYUSHTYAGI0/iitjam` at [vercel.com/new](https://vercel.com/new).
2. Keep **Framework Preset** as `Other` (no build command or output directory override needed).
3. Click **Deploy** — Vercel auto-redeploys on every push to `main`.
