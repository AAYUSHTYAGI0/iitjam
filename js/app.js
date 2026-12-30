const STORAGE_KEY = 'jam_bt_2027_prep_hub_v1';
const THEME_KEY = 'jam_bt_ui_theme';
const LETTERS = ['A', 'B', 'C', 'D'];
const CH_STYLE = {
  cell_biology:      { abbr: 'CB', color: 'var(--chart-6)', soft: 'var(--ch6-soft)' },
  animal_physiology: { abbr: 'AP', color: 'var(--chart-1)', soft: 'var(--ch1-soft)' },
  plant_biology:     { abbr: 'PB', color: 'var(--chart-2)', soft: 'var(--ch2-soft)' },
  immunology:        { abbr: 'IM', color: 'var(--chart-3)', soft: 'var(--ch3-soft)' },
  plant_biotech:     { abbr: 'BT', color: 'var(--chart-4)', soft: 'var(--ch4-soft)' },
  bioinformatics:    { abbr: 'BI', color: 'var(--chart-5)', soft: 'var(--ch5-soft)' }
};

const defaultState = () => ({
  view: 'home',
  mcqChapter: 'animal_physiology',
  notesChapter: 'immunology',
  mcqLayout: 'quiz',
  currentIdx: 0,
  lastAction: null, // { type: 'mcq'|'notes', chId: string }
  answers: {},
  bookmarks: {},
  revised: {},
  orderMap: {},
  notesPriority: 'all',
  resetAt: {},
  chapterUpdatedAt: {},
  chapterPos: {}
});

let state = loadState();
let filteredIndices = [];
let timerSec = 0;
let timerHandle = null;
let toastTimer = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch (_) {
    return defaultState();
  }
}


const EXTRAS_KEY = 'jam_bt_2027_app_extras_v1';
const defaultExtras = () => ({
  dailyLog: {},
  dailyGoal: 25,
  mockHistory: [],
  mockActive: null,
  mistakeFixed: {},
  noteFontScale: 1
});
let extras = loadExtras();
function loadExtras() {
  try {
    const raw = localStorage.getItem(EXTRAS_KEY);
    if (!raw) return defaultExtras();
    return { ...defaultExtras(), ...JSON.parse(raw) };
  } catch (_) {
    return defaultExtras();
  }
}
function saveExtras() {
  try { localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras)); } catch (_) {}
}
function recordDailySolved() {
  const d = new Date();
  const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  extras.dailyLog = extras.dailyLog || {};
  extras.dailyLog[k] = (extras.dailyLog[k] || 0) + 1;
  saveExtras();
}
function applyNoteFontScale() {
  const s = Math.min(1.26, Math.max(0.9, Number(extras.noteFontScale) || 1));
  extras.noteFontScale = Math.round(s * 100) / 100;
  document.documentElement.style.setProperty('--note-scale', String(extras.noteFontScale));
  const lbl = document.getElementById('note-font-label');
  if (lbl) lbl.textContent = `${Math.round(extras.noteFontScale * 100)}%`;
}
function adjustNoteFont(delta) {
  extras.noteFontScale = Math.min(1.26, Math.max(0.9, (Number(extras.noteFontScale) || 1) + delta));
  saveExtras();
  applyNoteFontScale();
}

const BACKUP_KEY = 'jam_bt_2027_prep_hub_v1_backup';
const DIRTY_KEY = 'jam_bt_2027_prep_hub_v1_dirty';

function saveState(opts) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  if (opts && opts.localOnly) return;
  if (window.__bioCloud && typeof window.__bioCloud.isSignedIn === 'function' && window.__bioCloud.isSignedIn()) {
    try { localStorage.setItem(DIRTY_KEY, '1'); } catch (_) {}
  }
  if (window.__bioCloud && typeof window.__bioCloud.schedulePush === 'function') {
    window.__bioCloud.schedulePush(!!(opts && opts.immediate));
  }
}

function getLocalProgressSummary() {
  let solved = 0, saved = 0, revised = 0;
  CHAPTERS.forEach(ch => {
    const a = state.answers[ch.id] || {};
    const b = state.bookmarks[ch.id] || {};
    solved += Object.keys(a).length;
    saved += Object.keys(b).filter(k => b[k]).length;
    if (state.revised[ch.id]) revised++;
  });
  return { solved, saved, revised };
}

function updateCloudBanner() {
  const banner = document.getElementById('cloud-local-banner');
  if (!banner) return;
  const signedIn = !!(window.__bioCloud && window.__bioCloud.isSignedIn && window.__bioCloud.isSignedIn());
  const sum = getLocalProgressSummary();
  const hasAny = sum.solved > 0 || sum.saved > 0 || sum.revised > 0;
  banner.classList.toggle('hidden', signedIn || !hasAny);
  if (!signedIn && hasAny) {
    document.getElementById('cloud-banner-title').textContent =
      sum.solved > 0 ? `${sum.solved} solved question${sum.solved === 1 ? '' : 's'} saved only on this phone` : 'Progress saved only on this phone';
    document.getElementById('cloud-banner-sub').textContent =
      `Tap once to sign in and auto-upload (${sum.saved} saved · ${sum.revised} revised). Nothing is erased.`;
  }
}

function openCloudSheet() {
  if (window.__bioCloud && typeof window.__bioCloud.refreshUI === 'function') {
    window.__bioCloud.refreshUI();
  }
  document.getElementById('cloud-sheet').classList.remove('hidden');
}
function closeCloudSheet() { document.getElementById('cloud-sheet').classList.add('hidden'); }
function handleGoogleSignIn() {
  if (window.__bioCloud && typeof window.__bioCloud.signIn === 'function') window.__bioCloud.signIn();
  else showToast('Cloud sync loading — try again in a second');
}
function handleGoogleSignOut() {
  if (window.__bioCloud && typeof window.__bioCloud.signOut === 'function') window.__bioCloud.signOut();
}
function handleManualSync() {
  if (window.__bioCloud && typeof window.__bioCloud.syncNow === 'function') window.__bioCloud.syncNow();
}

function exportLocalBackup() {
  try {
    const payload = { app: 'BioPrep JAM 2027 BT', exportedAt: new Date().toISOString(), storageKey: STORAGE_KEY, state, extras };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bioprep-jam-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup downloaded ✓');
  } catch (_) {
    showToast('Could not download backup');
  }
}

function importLocalBackup(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      const incoming = parsed && parsed.state ? parsed.state : parsed;
      if (!incoming || typeof incoming !== 'object' || !incoming.answers) {
        showToast('Invalid backup file');
        return;
      }
      if (!localStorage.getItem(BACKUP_KEY)) {
        try { localStorage.setItem(BACKUP_KEY, JSON.stringify(state)); } catch (_) {}
      }
      CHAPTERS.forEach(ch => {
        const id = ch.id;
        if (incoming.answers && incoming.answers[id] && typeof incoming.answers[id] === 'object') {
          state.answers[id] = { ...(state.answers[id] || {}), ...incoming.answers[id] };
        }
        if (incoming.bookmarks && incoming.bookmarks[id] && typeof incoming.bookmarks[id] === 'object') {
          state.bookmarks[id] = { ...(state.bookmarks[id] || {}), ...incoming.bookmarks[id] };
        }
        if (incoming.revised && incoming.revised[id]) {
          state.revised[id] = true;
        }
        state.chapterUpdatedAt = state.chapterUpdatedAt || {};
        state.chapterUpdatedAt[id] = Date.now();
      });
      if (parsed && parsed.extras && typeof parsed.extras === 'object') {
        if (parsed.extras.dailyLog) extras.dailyLog = { ...(extras.dailyLog || {}), ...parsed.extras.dailyLog };
        if (parsed.extras.mistakeFixed) extras.mistakeFixed = { ...(extras.mistakeFixed || {}), ...parsed.extras.mistakeFixed };
        if (Array.isArray(parsed.extras.mockHistory)) {
          const seen = new Set((extras.mockHistory || []).map(x => x.id));
          parsed.extras.mockHistory.forEach(x => { if (x && x.id && !seen.has(x.id)) extras.mockHistory.push(x); });
          extras.mockHistory.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          extras.mockHistory = extras.mockHistory.slice(0, 20);
        }
        saveExtras();
      }
      saveState({ immediate: true });
      refreshActiveView();
      const s = getLocalProgressSummary();
      showToast(`Backup merged! ${s.solved} solved ✓`);
      if (window.__bioCloud && window.__bioCloud.refreshUI) window.__bioCloud.refreshUI();
    } catch (_) {
      showToast('Could not read backup JSON');
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

function refreshActiveView() {
  if (state.view === 'home') renderHome();
  else if (state.view === 'mcq') renderMcqView();
  else if (state.view === 'notes') renderNotesView();
  else if (state.view === 'mock' && typeof window.renderMockView === 'function') window.renderMockView();
  else if (state.view === 'review' && typeof window.renderReviewView === 'function') window.renderReviewView();
  else if (state.view === 'analytics' && typeof window.renderAnalyticsView === 'function') window.renderAnalyticsView();
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

/* Theme */
function syncThemeUI() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const moon = document.getElementById('theme-icon-moon');
  const sun = document.getElementById('theme-icon-sun');
  if (moon) moon.classList.toggle('hidden', isDark);
  if (sun) sun.classList.toggle('hidden', !isDark);
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', isDark ? '#171614' : '#F6F4EF');
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
  syncThemeUI();
  showToast(next === 'dark' ? 'Night Study mode on' : 'Daylight Paper mode on');
}

/* Data helpers */
function getOrder(chId) {
  const len = BANK[chId].length;
  if (!state.orderMap[chId] || state.orderMap[chId].length !== len) {
    state.orderMap[chId] = Array.from({ length: len }, (_, i) => i);
  }
  return state.orderMap[chId];
}

function getAnswer(chId, origIdx) {
  return (state.answers[chId] && state.answers[chId][origIdx] !== undefined)
    ? state.answers[chId][origIdx]
    : null;
}

function isBookmarked(chId, origIdx) {
  return !!(state.bookmarks[chId] && state.bookmarks[chId][origIdx]);
}

function computeStats(chId) {
  const list = BANK[chId];
  let attempted = 0, correct = 0, wrong = 0, saved = 0;
  list.forEach((q, idx) => {
    const ans = getAnswer(chId, idx);
    if (ans !== null) {
      attempted++;
      if (ans === q[5]) correct++;
      else wrong++;
    }
    if (isBookmarked(chId, idx)) saved++;
  });
  return { total: list.length, attempted, correct, wrong, saved };
}

/* Real Hash Router & Navigation (Working Phone Back Button!) */
const ALL_VIEWS = ['home', 'mcq', 'mock', 'review', 'notes', 'analytics', 'strategy'];

function buildHashForView(viewName) {
  if (viewName === 'mcq') return `#mcq/${state.mcqChapter}`;
  if (viewName === 'notes') return `#notes/${state.notesChapter}`;
  if (viewName === 'strategy') return '#plan';
  return `#${viewName}`;
}

function parseRouteHash(hashStr) {
  const raw = String(hashStr || '').replace(/^#\/?/, '').trim();
  if (!raw) return null;
  const parts = raw.split('/');
  const head = parts[0] === 'plan' ? 'strategy' : parts[0];
  if (!ALL_VIEWS.includes(head)) return null;
  const ch = parts[1];
  return { view: head, chId: (ch && CHAPTERS.some(c => c.id === ch)) ? ch : null };
}

function navigate(viewName, opts) {
  if (!ALL_VIEWS.includes(viewName)) viewName = 'home';
  const prevView = state.view;
  state.view = viewName;
  saveState({ localOnly: true });

  if (!(opts && opts.fromHash)) {
    const targetHash = buildHashForView(viewName);
    if (window.location.hash !== targetHash) {
      try {
        if (opts && opts.replace) history.replaceState(null, '', targetHash);
        else history.pushState(null, '', targetHash);
      } catch (_) {
        window.location.hash = targetHash;
      }
    }
  }

  ALL_VIEWS.forEach(v => {
    const el = document.getElementById('view-' + v);
    if (el) el.classList.toggle('hidden', v !== viewName);
    const dn = document.getElementById('dnav-' + v);
    if (dn) dn.classList.toggle('active', v === viewName);
  });

  const bActive = ['home', 'mcq', 'mock', 'review', 'notes'].includes(viewName) ? viewName : 'home';
  ['home', 'mcq', 'mock', 'review', 'notes'].forEach(v => {
    const bn = document.getElementById('bnav-' + v);
    if (bn) bn.classList.toggle('active', v === bActive);
  });

  if (prevView === 'mock' && viewName !== 'mock' && typeof window.stopMockTimerIfHidden === 'function') {
    window.stopMockTimerIfHidden();
  }

  const dock = document.getElementById('quiz-dock');
  const spacer = document.getElementById('mcq-quiz-spacer');
  const showDock = (viewName === 'mcq' && state.mcqLayout === 'quiz');
  if (dock) dock.classList.toggle('hidden', !showDock);
  if (spacer) spacer.classList.toggle('hidden', !showDock);

  const rp = document.getElementById('read-progress');
  if (rp && viewName !== 'notes') rp.style.width = '0%';

  if (viewName === 'home') renderHome();
  else if (viewName === 'mcq') renderMcqView();
  else if (viewName === 'notes') renderNotesView();
  else if (viewName === 'mock' && typeof window.renderMockView === 'function') window.renderMockView();
  else if (viewName === 'review' && typeof window.renderReviewView === 'function') window.renderReviewView();
  else if (viewName === 'analytics' && typeof window.renderAnalyticsView === 'function') window.renderAnalyticsView();
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

window.addEventListener('hashchange', () => {
  const r = parseRouteHash(window.location.hash);
  if (!r) return;
  if (r.view === 'mcq' && r.chId) {
    state.mcqChapter = r.chId;
    state.chapterPos = state.chapterPos || {};
    state.currentIdx = Number.isInteger(state.chapterPos[r.chId]) ? state.chapterPos[r.chId] : 0;
  }
  if (r.view === 'notes' && r.chId) state.notesChapter = r.chId;
  navigate(r.view, { fromHash: true });
});

function updateCountdown() {
  const examDate = new Date('2027-02-14T14:30:00+05:30').getTime();
  const days = Math.max(0, Math.ceil((examDate - Date.now()) / 86400000));
  const el = document.getElementById('countdown-days');
  if (el) el.textContent = String(days);
  const ring = document.getElementById('countdown-ring');
  if (ring) {
    const circ = 2 * Math.PI * 34; // ~213.6
    const pct = Math.min(1, Math.max(0.05, days / 60));
    ring.setAttribute('stroke-dashoffset', String(circ * (1 - pct)));
  }
}

/* Home View */
function renderHome() {
  updateCountdown();
  let totQ = 0, totAtt = 0, totCor = 0, totBm = 0, totRev = 0;
  const grid = document.getElementById('home-chapter-grid');
  grid.innerHTML = CHAPTERS.map(ch => {
    const s = computeStats(ch.id);
    const st = CH_STYLE[ch.id] || { abbr: 'CH', color: 'var(--primary)', soft: 'var(--primary-soft)' };
    totQ += s.total; totAtt += s.attempted; totCor += s.correct; totBm += s.saved;
    const rev = !!state.revised[ch.id];
    if (rev) totRev++;
    const pct = Math.round((s.attempted / s.total) * 100);
    const acc = s.attempted ? Math.round((s.correct / s.attempted) * 100) + '%' : '—';
    return `
      <div class="ch-card">
        <div class="ch-top">
          <div class="ch-badge" style="background:${st.soft};color:${st.color}">${st.abbr}</div>
          <div class="ch-info">
            <div class="ch-name">${ch.name}</div>
            <div class="ch-meta">${s.total} MCQs · ${ch.readTime}</div>
          </div>
          ${rev ? '<span class="ch-rev-pill">Revised</span>' : ''}
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:${st.color}"></div></div>
        <div class="ch-stat-row tabular-nums">
          <span>${s.attempted}/${s.total} solved</span>
          <span>Accuracy: ${acc}</span>
        </div>
        <div class="ch-actions">
          <button class="btn-soft" onclick="openChapterMcq('${ch.id}')">Practice MCQs</button>
          <button class="btn-soft" onclick="openChapterNotes('${ch.id}')">Read Notes</button>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('stat-attempted').textContent = `${totAtt}/${totQ}`;
  document.getElementById('stat-accuracy').textContent = totAtt ? `${Math.round((totCor / totAtt) * 100)}%` : '—';
  document.getElementById('stat-bookmarks').textContent = `${totBm}`;
  document.getElementById('stat-revised').textContent = `${totRev}/${CHAPTERS.length}`;

  // Continue bar
  const cont = document.getElementById('continue-strip');
  if (state.lastAction && CHAPTERS.some(c => c.id === state.lastAction.chId)) {
    const ch = CHAPTERS.find(c => c.id === state.lastAction.chId);
    const s = computeStats(ch.id);
    cont.classList.remove('hidden');
    document.getElementById('continue-title').textContent = `Continue ${ch.name}`;
    document.getElementById('continue-sub').textContent =
      state.lastAction.type === 'notes' ? `Notes · ${ch.readTime}` : `MCQs · ${s.attempted} of ${s.total} solved`;
  } else {
    cont.classList.add('hidden');
  }

  renderTrendChart();
  updateCloudBanner();
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
  updateInstallBanner();
}

function continueLastSession() {
  if (!state.lastAction) return navigate('mcq');
  if (state.lastAction.type === 'notes') openChapterNotes(state.lastAction.chId);
  else openChapterMcq(state.lastAction.chId);
}

function renderTrendChart() {
  const host = document.getElementById('trend-chart');
  if (!host) return;
  const bars = [
    { label: 'Cell Bio*', val: 50, color: 'var(--chart-6)' },
    { label: 'Animal Phys.', val: 46, color: 'var(--chart-1)' },
    { label: 'Immunology', val: 39, color: 'var(--chart-3)' },
    { label: 'Plant Bio', val: 35, color: 'var(--chart-2)' }
  ];
  const maxVal = 56;
  const rows = bars.map((b, i) => {
    const y = 8 + i * 36;
    const w = Math.round((b.val / maxVal) * 195);
    return `
      <text x="0" y="${y + 16}" fill="var(--foreground)" font-size="12" font-weight="600">${b.label}</text>
      <rect x="92" y="${y + 2}" width="195" height="20" rx="6" fill="var(--content)" />
      <rect x="92" y="${y + 2}" width="${w}" height="20" rx="6" fill="${b.color}" />
      <text x="${92 + w + 8}" y="${y + 16}" fill="var(--foreground)" font-size="12" font-weight="700" class="tabular-nums">${b.val}</text>
    `;
  }).join('');
  host.innerHTML = `
    <svg viewBox="0 0 330 148" style="width:100%;height:auto;display:block" role="img" aria-label="Historical PYQ frequency">
      ${rows}
    </svg>
    <div style="font-size:0.72rem;color:var(--muted-foreground);margin-top:4px">*Cell Bio: 50+ Qs in 2011–2026 JAM BT papers. Others: verified 2005–2021 counts (17 papers).</div>
    <p style="margin:6px 0 0;font-size:0.74rem;color:var(--muted-foreground);line-height:1.4">Questions in 2005–2021 (17 papers). Plant Biotech &amp; Bioinfo are counted under RDT/Techniques (~4–16 marks/paper).</p>
  `;
}

/* Chapter switching */
function openChapterMcq(chId, filterOpts) {
  const chChanged = chId !== state.mcqChapter;
  state.mcqChapter = chId;
  state.chapterPos = state.chapterPos || {};
  const savedPos = Number.isInteger(state.chapterPos[chId]) ? state.chapterPos[chId] : 0;
  const maxPos = Math.max(0, (BANK[chId] ? BANK[chId].length : 1) - 1);
  state.currentIdx = filterOpts ? 0 : Math.min(Math.max(0, savedPos), maxPos);
  if (filterOpts || chChanged) {
    const stVal = (filterOpts && filterOpts.status) || 'all';
    const dfVal = (filterOpts && filterOpts.diff) || 'all';
    const sqVal = (filterOpts && filterOpts.search) || '';
    ['d-filter-status', 'm-filter-status'].forEach(id => { const el = document.getElementById(id); if (el) el.value = stVal; });
    ['d-filter-diff', 'm-filter-diff'].forEach(id => { const el = document.getElementById(id); if (el) el.value = dfVal; });
    ['d-filter-search', 'm-filter-search'].forEach(id => { const el = document.getElementById(id); if (el) el.value = sqVal; });
  }
  state.lastAction = { type: 'mcq', chId };
  saveState();
  toggleInlineReset(false);
  navigate('mcq');
}

function openChapterNotes(chId) {
  state.notesChapter = chId;
  state.lastAction = { type: 'notes', chId };
  saveState();
  const toc = document.getElementById('notes-toc');
  if (toc) toc.open = false;
  navigate('notes');
}

function jumpToNotesFromMcq() { openChapterNotes(state.mcqChapter); }
function jumpToMcqFromNotes() { openChapterMcq(state.notesChapter); }

function renderChapterTabs(containerId, activeId, handlerName) {
  const el = document.getElementById(containerId);
  el.innerHTML = CHAPTERS.map(ch => {
    const active = ch.id === activeId;
    const s = computeStats(ch.id);
    const badge = containerId === 'mcq-chapter-tabs'
      ? `${s.attempted}/${s.total}`
      : (state.revised[ch.id] ? '✓' : ch.readTime.replace('~', '').replace(' read', ''));
    return `
      <button class="ch-chip ${active ? 'active' : ''}" onclick="${handlerName}('${ch.id}')">
        <span>${ch.short}</span>
        <span class="ch-chip-count tabular-nums">${badge}</span>
      </button>
    `;
  }).join('');
  const activeBtn = el.querySelector('.ch-chip.active');
  if (activeBtn && activeBtn.scrollIntoView) {
    activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

/* MCQ Filters Sync (desktop <-> mobile sheet) */
function getFilterValues() {
  return {
    status: document.getElementById('d-filter-status').value,
    diff: document.getElementById('d-filter-diff').value,
    text: (document.getElementById('d-filter-search').value || '').trim().toLowerCase()
  };
}

function syncAndFilter(source) {
  const sIds = ['d-filter-status', 'm-filter-status'];
  const dIds = ['d-filter-diff', 'm-filter-diff'];
  const qIds = ['d-filter-search', 'm-filter-search'];
  const from = source === 'mobile' ? 1 : 0;
  const to = source === 'mobile' ? 0 : 1;
  document.getElementById(sIds[to]).value = document.getElementById(sIds[from]).value;
  document.getElementById(dIds[to]).value = document.getElementById(dIds[from]).value;
  document.getElementById(qIds[to]).value = document.getElementById(qIds[from]).value;
  applyMcqFilters(false);
}

function clearMcqFilters() {
  ['d-filter-status', 'm-filter-status'].forEach(id => document.getElementById(id).value = 'all');
  ['d-filter-diff', 'm-filter-diff'].forEach(id => document.getElementById(id).value = 'all');
  ['d-filter-search', 'm-filter-search'].forEach(id => document.getElementById(id).value = '');
  applyMcqFilters(false);
}

function renderMcqView() {
  renderChapterTabs('mcq-chapter-tabs', state.mcqChapter, 'openChapterMcq');
  const ch = CHAPTERS.find(c => c.id === state.mcqChapter);
  const st = CH_STYLE[ch.id] || { color: 'var(--primary)' };
  document.getElementById('mcq-chapter-title').textContent = ch.name;
  document.getElementById('mcq-prog-fill').style.background = st.color;
  updateMcqMeta();
  updateLayoutButtons();
  applyMcqFilters(true);
}

function updateMcqMeta() {
  const ch = CHAPTERS.find(c => c.id === state.mcqChapter);
  const s = computeStats(ch.id);
  document.getElementById('mcq-chapter-meta').textContent =
    `${s.attempted}/${s.total} solved · ${s.correct} ✓ · ${s.wrong} ✗ · ${s.saved} saved`;
  const pct = Math.round((s.attempted / s.total) * 100);
  document.getElementById('mcq-prog-fill').style.width = `${pct}%`;
}

function updateLayoutButtons() {
  const isQuiz = state.mcqLayout === 'quiz';
  document.getElementById('d-layout-btn').textContent = isQuiz ? 'List View' : 'Quiz View';
  document.getElementById('m-layout-btn').textContent = isQuiz ? 'Switch to List View' : 'Switch to Quiz View';
  const dock = document.getElementById('quiz-dock');
  const spacer = document.getElementById('mcq-quiz-spacer');
  const showDock = (state.view === 'mcq' && isQuiz);
  if (dock) dock.classList.toggle('hidden', !showDock);
  if (spacer) spacer.classList.toggle('hidden', !showDock);
}

function toggleMcqLayout() {
  state.mcqLayout = state.mcqLayout === 'quiz' ? 'list' : 'quiz';
  saveState();
  updateLayoutButtons();
  applyMcqFilters(true);
}

function applyMcqFilters(preserveIdx) {
  const chId = state.mcqChapter;
  const order = getOrder(chId);
  const { status, diff, text } = getFilterValues();

  filteredIndices = order.filter(origIdx => {
    const q = BANK[chId][origIdx];
    const ans = getAnswer(chId, origIdx);
    const bm = isBookmarked(chId, origIdx);
    if (status === 'unanswered' && ans !== null) return false;
    if (status === 'wrong' && (ans === null || ans === q[5])) return false;
    if (status === 'correct' && (ans === null || ans !== q[5])) return false;
    if (status === 'bookmarked' && !bm) return false;
    if (diff === 'PYQ' && !q[2]) return false;
    if (['Easy', 'Medium', 'Hard'].includes(diff) && q[1] !== diff) return false;
    if (text) {
      const hay = (q[0] + ' ' + q[3] + ' ' + q[4].join(' ') + ' ' + q[6]).toLowerCase();
      if (!hay.includes(text)) return false;
    }
    return true;
  });

  if (!preserveIdx || state.currentIdx >= filteredIndices.length) state.currentIdx = 0;

  const isQuiz = state.mcqLayout === 'quiz';
  document.getElementById('mcq-quiz-grid').classList.toggle('hidden', !isQuiz);
  document.getElementById('mcq-list-host').classList.toggle('hidden', isQuiz);

  if (isQuiz) {
    renderQuizCard();
    renderPalettes();
    syncDock();
  } else {
    renderListMode();
  }
}

function buildQuestionMarkup(chId, origIdx, displayNum, totalDisplay, isSingle) {
  const [sub, diff, isPyq, stem, opts, correctIdx, exp] = BANK[chId][origIdx];
  const chosen = getAnswer(chId, origIdx);
  const bm = isBookmarked(chId, origIdx);
  const answered = chosen !== null;
  const diffCls = diff === 'Hard' ? 'tag-hard' : (diff === 'Medium' ? 'tag-medium' : 'tag-easy');

  const optsHtml = opts.map((optText, i) => {
    let cls = '';
    if (answered) {
      if (i === correctIdx) cls = 'is-correct';
      else if (i === chosen) cls = 'is-wrong';
      else cls = 'is-dim';
    }
    return `
      <button class="opt-btn ${cls}" ${answered ? 'disabled' : ''} onclick="selectOption('${chId}', ${origIdx}, ${i})">
        <span class="opt-letter">${LETTERS[i]}</span>
        <span>${optText}</span>
      </button>
    `;
  }).join('');

  const expHtml = answered ? `
    <div class="exp-box ${chosen === correctIdx ? 'ok' : 'bad'}">
      <div class="exp-head">${chosen === correctIdx ? '✓ Correct — Option ' + LETTERS[correctIdx] : '✗ Correct Answer: Option ' + LETTERS[correctIdx]}</div>
      <div>${exp}</div>
    </div>
  ` : '';

  const deskNav = isSingle ? `
    <div class="q-desktop-nav">
      <button class="btn-soft" style="padding:0 16px" onclick="stepQuestion(-1)" ${state.currentIdx === 0 ? 'disabled' : ''}>← Previous</button>
      <span class="tabular-nums" style="font-size:0.82rem;color:var(--muted-foreground);font-weight:600">${displayNum} of ${totalDisplay}</span>
      <button class="btn-primary-pill" onclick="stepQuestion(1)" ${state.currentIdx >= totalDisplay - 1 ? 'disabled' : ''}>Next Question →</button>
    </div>
  ` : '';

  return `
    <div class="q-card">
      <div class="q-meta-row">
        <div class="q-tags">
          <span class="tag tag-num tabular-nums">Q${displayNum}</span>
          <span class="tag">${sub}</span>
          <span class="tag ${diffCls}">${diff}</span>
          ${isPyq ? '<span class="tag tag-pyq">PYQ Concept</span>' : ''}
        </div>
        <button class="save-btn ${bm ? 'saved' : ''}" onclick="toggleBookmark('${chId}', ${origIdx})">${bm ? '★ Saved' : '☆ Save'}</button>
      </div>
      <div class="q-stem">${stem}</div>
      <div class="opts-list">${optsHtml}</div>
      ${expHtml}
      ${deskNav}
    </div>
  `;
}

function renderQuizCard() {
  const host = document.getElementById('mcq-card-host');
  if (!filteredIndices.length) {
    host.innerHTML = `
      <div class="empty-state">
        <div style="font-weight:800;font-size:1rem">No matching questions</div>
        <div style="font-size:0.85rem;color:var(--muted-foreground)">Try clearing your active filter or search keyword.</div>
        <button class="btn-primary-pill" onclick="clearMcqFilters()">Clear Filters</button>
      </div>`;
    return;
  }
  const origIdx = filteredIndices[state.currentIdx];
  host.innerHTML = buildQuestionMarkup(state.mcqChapter, origIdx, state.currentIdx + 1, filteredIndices.length, true);
}

function buildPaletteDots() {
  return filteredIndices.map((origIdx, pos) => {
    const q = BANK[state.mcqChapter][origIdx];
    const ans = getAnswer(state.mcqChapter, origIdx);
    const bm = isBookmarked(state.mcqChapter, origIdx);
    const cls = [
      'p-dot tabular-nums',
      ans !== null ? (ans === q[5] ? 'ok' : 'bad') : (bm ? 'bm' : ''),
      pos === state.currentIdx ? 'cur' : ''
    ].join(' ');
    return `<button class="${cls}" onclick="jumpToFiltered(${pos})">${pos + 1}</button>`;
  }).join('');
}

function renderPalettes() {
  const html = buildPaletteDots();
  const desk = document.getElementById('desk-palette');
  const mob = document.getElementById('m-palette-grid');
  if (desk) desk.innerHTML = html;
  if (mob) mob.innerHTML = html;
  const cnt = document.getElementById('desk-palette-count');
  if (cnt) cnt.textContent = `${filteredIndices.length} Qs`;
}

function syncDock() {
  const total = filteredIndices.length;
  const posEl = document.getElementById('dock-pos');
  const prevBtn = document.getElementById('dock-prev');
  const nextBtn = document.getElementById('dock-next');
  if (posEl) posEl.textContent = total ? `${state.currentIdx + 1} / ${total}` : '0 / 0';
  if (prevBtn) prevBtn.disabled = !total || state.currentIdx === 0;
  if (nextBtn) nextBtn.disabled = !total || state.currentIdx >= total - 1;
}

function renderListMode() {
  const host = document.getElementById('mcq-list-host');
  if (!filteredIndices.length) {
    host.innerHTML = `<div class="empty-state"><div style="font-weight:800">No matching questions</div><button class="btn-primary-pill" onclick="clearMcqFilters()">Clear Filters</button></div>`;
    return;
  }
  host.innerHTML = filteredIndices.map((origIdx, pos) =>
    buildQuestionMarkup(state.mcqChapter, origIdx, pos + 1, filteredIndices.length, false)
  ).join('');
}

function selectOption(chId, origIdx, choiceIdx) {
  if (!state.answers[chId]) state.answers[chId] = {};
  if (state.answers[chId][origIdx] !== undefined) return;
  state.answers[chId][origIdx] = choiceIdx;
  state.chapterUpdatedAt = state.chapterUpdatedAt || {};
  state.chapterUpdatedAt[chId] = Date.now();
  if (state.mcqLayout === 'quiz') {
    state.chapterPos = state.chapterPos || {};
    state.chapterPos[chId] = state.currentIdx;
  }
  state.lastAction = { type: 'mcq', chId };
  recordDailySolved();
  saveState({ immediate: true });
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
  updateMcqMeta();
  renderChapterTabs('mcq-chapter-tabs', state.mcqChapter, 'openChapterMcq');
  if (state.mcqLayout === 'quiz') {
    renderQuizCard();
    renderPalettes();
    syncDock();
  } else {
    renderListMode();
  }
}

function toggleBookmark(chId, origIdx) {
  if (!state.bookmarks[chId]) state.bookmarks[chId] = {};
  let added = false;
  if (state.bookmarks[chId][origIdx]) delete state.bookmarks[chId][origIdx];
  else { state.bookmarks[chId][origIdx] = true; added = true; }
  state.chapterUpdatedAt = state.chapterUpdatedAt || {};
  state.chapterUpdatedAt[chId] = Date.now();
  saveState({ immediate: true });
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
  updateMcqMeta();
  showToast(added ? 'Saved for quick revision ★' : 'Removed from saved');
  if (state.view === 'mcq') {
    if (state.mcqLayout === 'quiz') { renderQuizCard(); renderPalettes(); }
    else renderListMode();
  }
}

function jumpToFiltered(pos) {
  state.currentIdx = pos;
  state.chapterPos = state.chapterPos || {};
  state.chapterPos[state.mcqChapter] = pos;
  saveState();
  closePaletteSheet();
  renderQuizCard();
  renderPalettes();
  syncDock();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function stepQuestion(delta) {
  const next = state.currentIdx + delta;
  if (next >= 0 && next < filteredIndices.length) {
    state.currentIdx = next;
    state.chapterPos = state.chapterPos || {};
    state.chapterPos[state.mcqChapter] = next;
    saveState();
    renderQuizCard();
    renderPalettes();
    syncDock();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function shuffleChapter() {
  const arr = [...getOrder(state.mcqChapter)];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  state.orderMap[state.mcqChapter] = arr;
  state.currentIdx = 0;
  state.chapterPos = state.chapterPos || {};
  state.chapterPos[state.mcqChapter] = 0;
  saveState();
  applyMcqFilters(false);
  showToast('Questions shuffled');
}

function toggleInlineReset(show) {
  const ch = CHAPTERS.find(c => c.id === state.mcqChapter);
  const box = document.getElementById('reset-confirm-inline');
  if (ch) document.getElementById('reset-ch-label').textContent = ch.name;
  box.classList.toggle('hidden', !show);
}

function confirmResetChapter() {
  delete state.answers[state.mcqChapter];
  const now = Date.now();
  state.resetAt = state.resetAt || {};
  state.chapterUpdatedAt = state.chapterUpdatedAt || {};
  state.resetAt[state.mcqChapter] = now;
  state.chapterUpdatedAt[state.mcqChapter] = now;
  state.chapterPos = state.chapterPos || {};
  state.chapterPos[state.mcqChapter] = 0;
  state.currentIdx = 0;
  saveState({ immediate: true });
  if (typeof window.updateAppBadges === 'function') window.updateAppBadges();
  toggleInlineReset(false);
  renderMcqView();
  showToast('Chapter progress reset');
}

function toggleTimer() {
  const btn = document.getElementById('btn-timer');
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
    btn.classList.remove('on');
    return;
  }
  btn.classList.add('on');
  timerHandle = setInterval(() => {
    timerSec++;
    const m = String(Math.floor(timerSec / 60)).padStart(2, '0');
    const s = String(timerSec % 60).padStart(2, '0');
    btn.textContent = `⏱ ${m}:${s}`;
  }, 1000);
}

/* Sheets */
function openFilterSheet() { document.getElementById('filter-sheet').classList.remove('hidden'); }
function closeFilterSheet() { document.getElementById('filter-sheet').classList.add('hidden'); }
function openPaletteSheet() { renderPalettes(); document.getElementById('palette-sheet').classList.remove('hidden'); }
function closePaletteSheet() { document.getElementById('palette-sheet').classList.add('hidden'); }

/* Notes View */
function renderNotesView() {
  renderChapterTabs('notes-chapter-tabs', state.notesChapter, 'openChapterNotes');
  const ch = CHAPTERS.find(c => c.id === state.notesChapter);
  document.getElementById('notes-syllabus-tag').textContent = ch.syllabusRef;
  document.getElementById('notes-chapter-title').textContent = ch.name;
  const contentEl = document.getElementById('notes-content');
  contentEl.innerHTML = NOTES_HTML[ch.id];
  const secs = contentEl.querySelectorAll('.note-sec');
  let hi = 0, md = 0, lo = 0;
  secs.forEach(s => {
    if (s.dataset.priority === 'high') hi++;
    else if (s.dataset.priority === 'med') md++;
    else lo++;
  });
  document.getElementById('notes-read-meta').textContent =
    `${ch.readTime} · ${hi} High · ${md} Med · ${lo} Low · ${ch.count} paired MCQs`;
  buildNotesToc();
  applyNotesPriority();
  updateRevisedUI();
  updateReadProgress();
}

function buildNotesToc() {
  const list = document.getElementById('notes-toc-list');
  const contentEl = document.getElementById('notes-content');
  if (!list || !contentEl) return;
  list.innerHTML = '';
  contentEl.querySelectorAll('.note-sec').forEach(sec => {
    const li = document.createElement('li');
    li.dataset.priority = sec.dataset.priority || 'low';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toc-link';
    btn.addEventListener('click', () => jumpToNoteSec(sec.id));
    const titleSpan = document.createElement('span');
    const h3 = sec.querySelector('h3');
    titleSpan.textContent = h3 ? h3.textContent.trim() : sec.id;
    btn.appendChild(titleSpan);
    const badge = sec.querySelector('.prio-badge');
    if (badge) {
      const b = document.createElement('span');
      b.className = badge.className;
      b.textContent = sec.dataset.priority === 'high' ? 'HIGH' : (sec.dataset.priority === 'med' ? 'MED' : 'LOW');
      btn.appendChild(b);
    }
    li.appendChild(btn);
    list.appendChild(li);
  });
}

function setNotesPriority(level) {
  if (!['all', 'high', 'med'].includes(level)) level = 'all';
  state.notesPriority = level;
  saveState();
  applyNotesPriority();
}

function applyNotesPriority() {
  const prio = ['all', 'high', 'med'].includes(state.notesPriority) ? state.notesPriority : 'all';
  const btnMap = { all: 'prio-btn-all', high: 'prio-btn-high', med: 'prio-btn-med' };
  Object.entries(btnMap).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('active', k === prio);
    el.setAttribute('aria-pressed', k === prio ? 'true' : 'false');
  });
  const contentEl = document.getElementById('notes-content');
  if (!contentEl) return;
  const secs = contentEl.querySelectorAll('.note-sec');
  let shown = 0;
  secs.forEach(sec => {
    const p = sec.dataset.priority || 'low';
    const vis = prio === 'all' || (prio === 'high' ? p === 'high' : (p === 'high' || p === 'med'));
    sec.classList.toggle('hidden', !vis);
    if (vis) shown++;
  });
  const tocItems = document.querySelectorAll('#notes-toc-list > li');
  tocItems.forEach(li => {
    const p = li.dataset.priority || 'low';
    const vis = prio === 'all' || (prio === 'high' ? p === 'high' : (p === 'high' || p === 'med'));
    li.classList.toggle('hidden', !vis);
  });
  const countEl = document.getElementById('notes-prio-count');
  if (countEl) {
    countEl.textContent = prio === 'all'
      ? `${secs.length} sections`
      : `Showing ${shown} of ${secs.length} sections`;
  }
  updateReadProgress();
}

function jumpToNoteSec(id) {
  let target = document.getElementById(id);
  if (!target) return;
  if (target.classList.contains('hidden')) {
    setNotesPriority('all');
    target = document.getElementById(id);
  }
  const toc = document.getElementById('notes-toc');
  if (toc) toc.open = false;
  requestAnimationFrame(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function updateRevisedUI() {
  const rev = !!state.revised[state.notesChapter];
  ['btn-rev-top', 'btn-rev-bot'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = rev ? '✓ Revised' : (id === 'btn-rev-top' ? 'Mark Revised' : 'Mark Chapter Revised');
    el.style.background = rev ? 'var(--success-soft)' : 'var(--content)';
    el.style.color = rev ? 'var(--success)' : 'var(--foreground)';
  });
}

function toggleRevisedChapter() {
  let nowRev = false;
  if (state.revised[state.notesChapter]) delete state.revised[state.notesChapter];
  else { state.revised[state.notesChapter] = true; nowRev = true; }
  state.chapterUpdatedAt = state.chapterUpdatedAt || {};
  state.chapterUpdatedAt[state.notesChapter] = Date.now();
  saveState({ immediate: true });
  updateRevisedUI();
  renderChapterTabs('notes-chapter-tabs', state.notesChapter, 'openChapterNotes');
  showToast(nowRev ? 'Marked revised ✓' : 'Removed revised mark');
}

function updateReadProgress() {
  const rp = document.getElementById('read-progress');
  if (!rp || state.view !== 'notes') return;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
  rp.style.width = `${pct}%`;
}

window.addEventListener('scroll', updateReadProgress, { passive: true });

/* Keyboard shortcuts on desktop */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeFilterSheet(); closePaletteSheet(); closeCloudSheet(); if (typeof closeMockPalette === 'function') closeMockPalette(); return; }
  if (state.view !== 'mcq' || state.mcqLayout !== 'quiz') return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target.tagName || '').toUpperCase())) return;
  if (!filteredIndices.length) return;
  const k = e.key.toLowerCase();
  const origIdx = filteredIndices[state.currentIdx];
  if (k === 'a' || k === '1') selectOption(state.mcqChapter, origIdx, 0);
  else if (k === 'b' || k === '2') selectOption(state.mcqChapter, origIdx, 1);
  else if (k === 'c' || k === '3') selectOption(state.mcqChapter, origIdx, 2);
  else if (k === 'd' || k === '4') selectOption(state.mcqChapter, origIdx, 3);
  else if (k === 'n' || k === 'arrowright') stepQuestion(1);
  else if (k === 'p' || k === 'arrowleft') stepQuestion(-1);
  else if (k === 's') toggleBookmark(state.mcqChapter, origIdx);
});

/* PWA Install Prompt & Service Worker */
let deferredInstallPrompt = null;
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '');

function updateInstallBanner() {
  const bar = document.getElementById('pwa-install-bar');
  const btn = document.getElementById('pwa-install-btn');
  const sub = document.getElementById('pwa-install-sub');
  if (!bar) return;
  let dismissed = false;
  try { dismissed = localStorage.getItem('jam_bt_install_dismissed') === '1'; } catch (_) {}
  if (isStandalone() || dismissed) { bar.classList.add('hidden'); return; }
  if (deferredInstallPrompt) {
    bar.classList.remove('hidden');
    if (btn) btn.classList.remove('hidden');
    if (sub) sub.textContent = 'Works offline & opens fullscreen like a native phone app.';
  } else if (isIOS()) {
    bar.classList.remove('hidden');
    if (btn) btn.classList.add('hidden');
    if (sub) sub.textContent = 'On iPhone Safari: tap Share ↑ → "Add to Home Screen".';
  } else {
    bar.classList.add('hidden');
  }
}

function dismissInstallBanner() {
  try { localStorage.setItem('jam_bt_install_dismissed', '1'); } catch (_) {}
  const bar = document.getElementById('pwa-install-bar');
  if (bar) bar.classList.add('hidden');
}

async function triggerPwaInstall() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  try { await deferredInstallPrompt.userChoice; } catch (_) {}
  deferredInstallPrompt = null;
  updateInstallBanner();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallBanner();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  updateInstallBanner();
  showToast('BioPrep JAM installed! 🎉');
});

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          showToast('New app update ready — refresh for latest!');
        }
      });
    });
  }).catch(() => {});
}

// Init after all defer scripts (data.js, app.js, mock.js, insights.js) have executed
function initApp() {
  syncThemeUI();
  applyNoteFontScale();
  const initialRoute = parseRouteHash(window.location.hash);
  if (initialRoute) {
    if (initialRoute.view === 'mcq' && initialRoute.chId) {
      state.mcqChapter = initialRoute.chId;
      state.chapterPos = state.chapterPos || {};
      state.currentIdx = Number.isInteger(state.chapterPos[initialRoute.chId]) ? state.chapterPos[initialRoute.chId] : 0;
    }
    if (initialRoute.view === 'notes' && initialRoute.chId) state.notesChapter = initialRoute.chId;
    navigate(initialRoute.view, { fromHash: true, replace: true });
  } else {
    navigate(state.view || 'home', { replace: true });
  }
  updateInstallBanner();
  registerServiceWorker();
}
if (document.readyState === 'complete') {
  initApp();
} else {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
}
