  import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
  import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
  } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
  import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    onSnapshot,
    serverTimestamp
  } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

  // Public Firebase Web SDK identifiers (NOT secrets). Access control is enforced
  // by Firestore Security Rules, Auth authorized domains, and GCP HTTP referrer limits.
  const firebaseConfig = {
    apiKey: "AIzaSyDtAhOE8RobHgjcNnN3Z_TMuxnV3UbgcLM",
    appId: "1:829795263205:web:efca9a3b2e9b8aac0caa0c",
    authDomain: "prismatic-pattern-bzp7b.firebaseapp.com",
    messagingSenderId: "829795263205",
    projectId: "prismatic-pattern-bzp7b",
    projectNumber: "829795263205",
    storageBucket: "prismatic-pattern-bzp7b.firebasestorage.app",
    firestoreDatabaseId: "bioprep-jam-db"
  };

  const CH_IDS = [
    'cell_biology',
    'animal_physiology',
    'plant_biology',
    'immunology',
    'plant_biotech',
    'bioinformatics'
  ];
  const CH_LEN = {
    cell_biology: 60,
    animal_physiology: 60,
    plant_biology: 60,
    immunology: 60,
    plant_biotech: 60,
    bioinformatics: 30
  };
  const MAX_EPOCH = 4102444800000;

  const OperationType = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  };

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  let currentUser = null;
  let unsubSnap = null;
  let pushTimer = null;
  let hasPendingLocalPush = false;
  let isPushing = false;
  let queuedPush = false;
  let initialMergeDone = false;
  let isInitialSyncing = false;
  let existingMigratedAt = null;
  let lastSyncStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  let lastSyncTime = null;
  let lastErrorText = '';
  let showPopupFallback = false;

  function handleFirestoreError(error, operationType, path) {
    const u = auth.currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u ? u.uid : null,
        email: u ? u.email : null,
        emailVerified: u ? u.emailVerified : null,
        isAnonymous: u ? u.isAnonymous : null,
        tenantId: u ? u.tenantId : null,
        providerInfo: u && u.providerData ? u.providerData.map(p => ({ providerId: p.providerId, email: p.email })) : []
      }
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    return errInfo;
  }

  function encodeAnswers(answersObj) {
    const out = {};
    CH_IDS.forEach(ch => {
      const len = CH_LEN[ch];
      const map = (answersObj && answersObj[ch]) || {};
      let s = '';
      for (let i = 0; i < len; i++) {
        const v = map[i];
        s += (v === 0 || v === 1 || v === 2 || v === 3) ? String(v) : '-';
      }
      out[ch] = s;
    });
    return out;
  }

  function decodeAnswers(encoded) {
    const out = {};
    CH_IDS.forEach(ch => {
      const len = CH_LEN[ch];
      const str = encoded && typeof encoded[ch] === 'string' ? encoded[ch] : '';
      const map = {};
      for (let i = 0; i < Math.min(len, str.length); i++) {
        const c = str[i];
        if (c === '0' || c === '1' || c === '2' || c === '3') map[i] = Number(c);
      }
      if (Object.keys(map).length) out[ch] = map;
    });
    return out;
  }

  function encodeBookmarks(bmObj) {
    const out = {};
    CH_IDS.forEach(ch => {
      const len = CH_LEN[ch];
      const map = (bmObj && bmObj[ch]) || {};
      let s = '';
      for (let i = 0; i < len; i++) s += map[i] ? '1' : '0';
      out[ch] = s;
    });
    return out;
  }

  function decodeBookmarks(encoded) {
    const out = {};
    CH_IDS.forEach(ch => {
      const len = CH_LEN[ch];
      const str = encoded && typeof encoded[ch] === 'string' ? encoded[ch] : '';
      const map = {};
      for (let i = 0; i < Math.min(len, str.length); i++) {
        if (str[i] === '1') map[i] = true;
      }
      if (Object.keys(map).length) out[ch] = map;
    });
    return out;
  }

  function sanitizeRevised(revObj) {
    const out = {};
    CH_IDS.forEach(ch => {
      if (revObj && revObj[ch] === true) out[ch] = true;
    });
    return out;
  }

  function sanitizeEpochMap(m) {
    const out = {};
    if (!m || typeof m !== 'object') return out;
    CH_IDS.forEach(ch => {
      const v = m[ch];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_EPOCH) {
        out[ch] = Math.floor(v);
      }
    });
    return out;
  }

  function sanitizeChapterPos(m) {
    const out = {};
    if (!m || typeof m !== 'object') return out;
    CH_IDS.forEach(ch => {
      const v = m[ch];
      const maxIdx = CH_LEN[ch] - 1;
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= maxIdx) {
        out[ch] = Math.floor(v);
      }
    });
    return out;
  }

  const UTF8_ENC = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  function compactJson(obj, maxBytes) {
    try {
      const s = JSON.stringify(obj);
      const byteLen = UTF8_ENC ? UTF8_ENC.encode(s).length : s.length;
      return byteLen <= maxBytes ? s : null;
    } catch (_) {
      return null;
    }
  }

  function sanitizeDailyLog(raw) {
    const out = {};
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); } catch (_) { return out; }
    }
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).sort().slice(-180).forEach(k => {
      const v = obj[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        out[k] = Math.min(2000, Math.floor(v));
      }
    });
    return out;
  }

  function sanitizeMistakeFixed(raw) {
    const out = {};
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); } catch (_) { return out; }
    }
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).slice(0, 350).forEach(k => {
      if (obj[k] !== true) return;
      const m = /^([a-z_]+):(\d{1,2})$/.exec(k);
      if (!m) return;
      const max = CH_LEN[m[1]];
      const qi = Number(m[2]);
      if (max && qi >= 0 && qi < max) out[k] = true;
    });
    return out;
  }

  const ALLOWED_PER_CH = new Set([...CH_IDS, 'pyq_msq', 'pyq_nat']);
  const ALLOWED_PER_SEC = new Set(['MCQ', 'MSQ', 'NAT']);

  function sanitizePerCh(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {};
    Object.keys(raw).forEach(k => {
      if (!ALLOWED_PER_CH.has(k)) return;
      const st = raw[k];
      if (!st || typeof st !== 'object') return;
      out[k] = {
        total: Math.max(0, Math.floor(Number(st.total) || 0)),
        correct: Math.max(0, Math.floor(Number(st.correct) || 0)),
        wrong: Math.max(0, Math.floor(Number(st.wrong) || 0)),
        skipped: Math.max(0, Math.floor(Number(st.skipped) || 0))
      };
    });
    return Object.keys(out).length ? out : null;
  }

  function sanitizePerSec(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {};
    Object.keys(raw).forEach(k => {
      if (!ALLOWED_PER_SEC.has(k)) return;
      const st = raw[k];
      if (!st || typeof st !== 'object') return;
      out[k] = {
        tot: Math.max(0, Math.floor(Number(st.tot) || 0)),
        cor: Math.max(0, Math.floor(Number(st.cor) || 0)),
        wrg: Math.max(0, Math.floor(Number(st.wrg) || 0)),
        marks: Number.isFinite(Number(st.marks)) ? Math.round(Number(st.marks) * 100) / 100 : 0
      };
    });
    return Object.keys(out).length ? out : null;
  }

  function sanitizeHistoryList(raw, isPyq) {
    let arr = raw;
    if (typeof raw === 'string') {
      try { arr = JSON.parse(raw); } catch (_) { return []; }
    }
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof safeId === 'function' ? safeId(item.id) : String(item.id || '').replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 48);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const clean = {
        id: id.slice(0, 48),
        label: String(item.label || '').slice(0, 80),
        date: String(item.date || '').slice(0, 32),
        total: Number(item.total) || 0,
        attempted: Number(item.attempted) || 0,
        correct: Number(item.correct) || 0,
        wrong: Number(item.wrong) || 0,
        skipped: Number(item.skipped) || 0,
        score: Number(item.score) || 0,
        maxMarks: Number(item.maxMarks) || 0,
        gained: Number(item.gained) || 0,
        lost: Number(item.lost) || 0,
        acc: Number(item.acc) || 0,
        timeSec: Number(item.timeSec) || 0
      };
      if (isPyq) {
        clean.year = Number(item.year) || 0;
        clean.host = String(item.host || '').slice(0, 40);
        const ps = sanitizePerSec(item.perSec);
        if (ps) clean.perSec = ps;
        if (item.mtaCnt) clean.mtaCnt = Number(item.mtaCnt) || 0;
      } else {
        clean.useNegative = !!item.useNegative;
        const pc = sanitizePerCh(item.perCh);
        if (pc) clean.perCh = pc;
      }
      out.push(clean);
      if (out.length >= 20) break;
    }
    return out;
  }

  function compactHistoryStr(list, isPyq, maxLen) {
    const clean = sanitizeHistoryList(list, isPyq);
    let cap = clean.length;
    while (cap > 0) {
      const s = compactJson(clean.slice(0, cap), maxLen);
      if (s !== null) return s;
      cap--;
    }
    return '[]';
  }

  function buildPayload(user, isFirstLocalMigration) {
    const payload = {
      uid: user.uid,
      schemaVersion: 1,
      answers: encodeAnswers(state.answers),
      bookmarks: encodeBookmarks(state.bookmarks),
      revised: sanitizeRevised(state.revised),
      resetAt: sanitizeEpochMap(state.resetAt),
      chapterUpdatedAt: sanitizeEpochMap(state.chapterUpdatedAt),
      chapterPos: sanitizeChapterPos(state.chapterPos),
      updatedAt: serverTimestamp()
    };
    const dn = (user.displayName || '').trim().slice(0, 100);
    if (dn) payload.displayName = dn;
    if (['all', 'high', 'med'].includes(state.notesPriority)) payload.notesPriority = state.notesPriority;
    if (CH_IDS.includes(state.mcqChapter)) payload.mcqChapter = state.mcqChapter;
    if (CH_IDS.includes(state.notesChapter)) payload.notesChapter = state.notesChapter;
    if (state.lastAction && ['mcq', 'notes'].includes(state.lastAction.type) && CH_IDS.includes(state.lastAction.chId)) {
      payload.lastAction = { type: state.lastAction.type, chId: state.lastAction.chId };
    }
    if (typeof extras !== 'undefined' && extras) {
      const goal = Math.round(Number(extras.dailyGoal));
      if (Number.isFinite(goal) && goal >= 5 && goal <= 200) payload.dailyGoal = goal;
      const fs = Math.round((Number(extras.noteFontScale) || 1) * 100) / 100;
      if (Number.isFinite(fs) && fs >= 0.9 && fs <= 1.26) payload.noteFontScale = fs;
      const eu = Number(extras.extrasUpdatedAt);
      if (Number.isFinite(eu) && eu >= 0 && eu <= MAX_EPOCH) payload.extrasUpdatedAt = Math.floor(eu);
      const dlStr = compactJson(sanitizeDailyLog(extras.dailyLog), 8000);
      if (dlStr !== null) payload.dailyLog = dlStr;
      const mfStr = compactJson(sanitizeMistakeFixed(extras.mistakeFixed), 8000);
      if (mfStr !== null) payload.mistakeFixed = mfStr;
      payload.mockHistory = compactHistoryStr(extras.mockHistory, false, 16000);
      payload.pyqHistory = compactHistoryStr(extras.pyqHistory, true, 16000);
    }
    if (existingMigratedAt) {
      payload.migratedFromLocalAt = existingMigratedAt;
    } else if (isFirstLocalMigration) {
      payload.migratedFromLocalAt = serverTimestamp();
    }
    return payload;
  }

  function mergeChapterProgress(local, cloud, unionFlags) {
    const merged = {
      answers: {},
      bookmarks: {},
      revised: {},
      resetAt: {},
      chapterUpdatedAt: {},
      chapterPos: {}
    };
    let localHadMore = false;
    const cAnswers = decodeAnswers(cloud.answers);
    const cBookmarks = decodeBookmarks(cloud.bookmarks);
    const cRevised = sanitizeRevised(cloud.revised);
    const cReset = sanitizeEpochMap(cloud.resetAt);
    const cUpd = sanitizeEpochMap(cloud.chapterUpdatedAt);
    const lReset = sanitizeEpochMap(local.resetAt);
    const lUpd = sanitizeEpochMap(local.chapterUpdatedAt);
    const cPos = sanitizeChapterPos(cloud.chapterPos);
    const lPos = sanitizeChapterPos(local.chapterPos);

    CH_IDS.forEach(ch => {
      const lr = lReset[ch] || 0;
      const cr = cReset[ch] || 0;
      const lu = lUpd[ch] || 0;
      const cu = cUpd[ch] || 0;
      const lAns = (local.answers && local.answers[ch]) || {};
      const cAns = cAnswers[ch] || {};
      let nextAns = {};

      if (cr > lr && cr > lu) {
        nextAns = { ...cAns };
      } else if (lr > cr && lr > cu) {
        nextAns = { ...lAns };
        if (JSON.stringify(nextAns) !== JSON.stringify(cAns)) localHadMore = true;
      } else {
        // Safe non-destructive union — never drops solved questions from either device
        nextAns = lu >= cu ? { ...cAns, ...lAns } : { ...lAns, ...cAns };
        Object.keys(lAns).forEach(k => {
          if (cAns[k] === undefined || (lu > cu && cAns[k] !== lAns[k])) localHadMore = true;
        });
      }
      if (Object.keys(nextAns).length) merged.answers[ch] = nextAns;

      const lBm = (local.bookmarks && local.bookmarks[ch]) || {};
      const cBm = cBookmarks[ch] || {};
      let nextBm = {};
      if (unionFlags) {
        nextBm = { ...cBm, ...lBm };
        Object.keys(lBm).forEach(k => { if (lBm[k] && !cBm[k]) localHadMore = true; });
      } else {
        nextBm = { ...cBm };
      }
      if (Object.keys(nextBm).length) merged.bookmarks[ch] = nextBm;

      if (unionFlags) {
        if (local.revised && local.revised[ch]) {
          merged.revised[ch] = true;
          if (!cRevised[ch]) localHadMore = true;
        } else if (cRevised[ch]) {
          merged.revised[ch] = true;
        }
      } else if (cRevised[ch]) {
        merged.revised[ch] = true;
      }

      if (Math.max(lr, cr) > 0) merged.resetAt[ch] = Math.max(lr, cr);
      if (Math.max(lu, cu) > 0) merged.chapterUpdatedAt[ch] = Math.max(lu, cu);
      const hasLPos = Object.prototype.hasOwnProperty.call(lPos, ch);
      const hasCPos = Object.prototype.hasOwnProperty.call(cPos, ch);
      if (hasLPos && hasCPos) {
        if (lu >= cu) {
          merged.chapterPos[ch] = lPos[ch];
          if (unionFlags && lPos[ch] !== cPos[ch]) localHadMore = true;
        } else {
          merged.chapterPos[ch] = cPos[ch];
        }
      }
      else if (hasLPos) { merged.chapterPos[ch] = lPos[ch]; if (unionFlags) localHadMore = true; }
      else if (hasCPos) merged.chapterPos[ch] = cPos[ch];
    });

    if (CH_IDS.includes(cloud.mcqChapter) && !localHadMore) merged.mcqChapter = cloud.mcqChapter;
    if (CH_IDS.includes(cloud.notesChapter) && !localHadMore) merged.notesChapter = cloud.notesChapter;
    if (['all', 'high', 'med'].includes(cloud.notesPriority) && !localHadMore) merged.notesPriority = cloud.notesPriority;

    // Merge extras (streaks, dailyGoal, noteFontScale, mistakeFixed, mock/PYQ history)
    if (typeof extras !== 'undefined' && extras) {
      const lLog = sanitizeDailyLog(extras.dailyLog);
      const cLog = sanitizeDailyLog(cloud.dailyLog);
      const mLog = { ...cLog };
      Object.keys(lLog).forEach(k => {
        if ((lLog[k] || 0) > (mLog[k] || 0)) {
          mLog[k] = lLog[k];
          if (unionFlags) localHadMore = true;
        }
      });

      const lFix = sanitizeMistakeFixed(extras.mistakeFixed);
      const cFix = sanitizeMistakeFixed(cloud.mistakeFixed);
      const mFix = unionFlags ? { ...cFix, ...lFix } : { ...cFix };
      if (unionFlags) {
        Object.keys(lFix).forEach(k => { if (lFix[k] && !cFix[k]) localHadMore = true; });
      }

      const mergeHist = (localArr, cloudArr, isPyq) => {
        const map = new Map();
        const localRich = Array.isArray(localArr) ? localArr : [];
        const cloudClean = sanitizeHistoryList(cloudArr, isPyq);
        cloudClean.forEach(item => map.set(item.id, item));
        localRich.forEach(item => {
          if (!item || !item.id) return;
          if (!map.has(item.id)) {
            if (unionFlags) localHadMore = true;
            map.set(item.id, item);
          } else if (item.questions || item.responses) {
            // Prefer local richer scorecard copy if present
            map.set(item.id, item);
          }
        });
        return Array.from(map.values())
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
          .slice(0, 20);
      };

      const lTs = Number(extras.extrasUpdatedAt) || 0;
      const cTs = Number(cloud.extrasUpdatedAt) || 0;
      const useLocalPref = lTs >= cTs;
      const mGoal = useLocalPref
        ? (Number(extras.dailyGoal) || Number(cloud.dailyGoal) || 25)
        : (Number(cloud.dailyGoal) || Number(extras.dailyGoal) || 25);
      const mScale = useLocalPref
        ? (Number(extras.noteFontScale) || Number(cloud.noteFontScale) || 1)
        : (Number(cloud.noteFontScale) || Number(extras.noteFontScale) || 1);

      merged.extras = {
        dailyLog: mLog,
        mistakeFixed: mFix,
        mockHistory: mergeHist(extras.mockHistory, cloud.mockHistory, false),
        pyqHistory: mergeHist(extras.pyqHistory, cloud.pyqHistory, true),
        dailyGoal: Math.min(200, Math.max(5, Math.round(mGoal))),
        noteFontScale: Math.min(1.26, Math.max(0.9, Math.round(mScale * 100) / 100)),
        extrasUpdatedAt: Math.max(lTs, cTs)
      };
    }

    return { merged, localHadMore };
  }

  function applyMergedToState(merged) {
    state.answers = merged.answers;
    state.bookmarks = merged.bookmarks;
    state.revised = merged.revised;
    state.resetAt = merged.resetAt;
    state.chapterUpdatedAt = merged.chapterUpdatedAt;
    state.chapterPos = merged.chapterPos || {};
    if (merged.mcqChapter && !state.lastAction) state.mcqChapter = merged.mcqChapter;
    if (Number.isInteger(state.chapterPos[state.mcqChapter]) && state.view !== 'mcq') {
      state.currentIdx = state.chapterPos[state.mcqChapter];
    }
    if (merged.extras && typeof extras !== 'undefined' && extras) {
      extras.dailyLog = merged.extras.dailyLog;
      extras.mistakeFixed = merged.extras.mistakeFixed;
      extras.mockHistory = merged.extras.mockHistory;
      extras.pyqHistory = merged.extras.pyqHistory;
      extras.dailyGoal = merged.extras.dailyGoal;
      extras.noteFontScale = merged.extras.noteFontScale;
      extras.extrasUpdatedAt = merged.extras.extrasUpdatedAt;
      if (typeof saveExtras === 'function') saveExtras({ localOnly: true, keepTs: true });
      if (typeof applyNoteFontScale === 'function') applyNoteFontScale();
    }
    saveState({ localOnly: true });
    refreshActiveView();
  }

  function savePreMergeBackupOnce() {
    try {
      if (!localStorage.getItem(BACKUP_KEY)) {
        localStorage.setItem(BACKUP_KEY, JSON.stringify(state));
      }
    } catch (_) {}
  }

  function setStatus(status, errMsg) {
    lastSyncStatus = status;
    if (errMsg !== undefined) lastErrorText = errMsg;
    if (status === 'synced') lastSyncTime = new Date();
    refreshUI();
  }

  function refreshUI() {
    const dot = document.getElementById('sync-dot');
    const lbl = document.getElementById('sync-label');
    const box = document.getElementById('cloud-status-box');
    const outUI = document.getElementById('cloud-signed-out-ui');
    const inUI = document.getElementById('cloud-signed-in-ui');
    const errEl = document.getElementById('cloud-err-msg');
    const fbLink = document.getElementById('popup-fallback-link');
    const sum = getLocalProgressSummary();

    if (dot && lbl) {
      dot.className = 'sync-dot';
      if (!currentUser) {
        lbl.textContent = 'Sign in';
      } else if (lastSyncStatus === 'syncing') {
        dot.classList.add('busy'); lbl.textContent = 'Syncing';
      } else if (lastSyncStatus === 'offline') {
        dot.classList.add('off'); lbl.textContent = 'Offline';
      } else if (lastSyncStatus === 'error') {
        dot.classList.add('err'); lbl.textContent = 'Retry';
      } else {
        dot.classList.add('ok'); lbl.textContent = 'Synced';
      }
    }

    if (outUI && inUI) {
      outUI.classList.toggle('hidden', !!currentUser);
      inUI.classList.toggle('hidden', !currentUser);
    }

    if (box) {
      if (!currentUser) {
        box.innerHTML =
          `<strong>Not signed in (Local Phone Mode)</strong><br/>` +
          `Currently saved on this phone: <strong>${sum.solved} solved</strong> · ${sum.saved} saved · ${sum.revised} revised.`;
      } else {
        const rawWho = currentUser.displayName || currentUser.email || 'Google Account';
        const who = typeof escHtml === 'function' ? escHtml(rawWho) : rawWho.replace(/[&<>"']/g, '');
        const when = lastSyncTime ? lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'just now';
        const statusText = lastSyncStatus === 'syncing'
          ? 'Saving to cloud…'
          : lastSyncStatus === 'offline'
            ? 'Offline — queued & will auto-sync'
            : lastSyncStatus === 'error'
              ? 'Sync paused — will retry automatically'
              : `All saved · ${when}`;
        box.innerHTML =
          `<strong>${who}</strong><span class="autosync-tag">Auto-sync ON</span><br/>` +
          `Status: <strong>${statusText}</strong><br/>` +
          `Total progress: <strong>${sum.solved} solved</strong> · ${sum.saved} saved · ${sum.revised} revised.`;
      }
    }

    if (errEl) {
      errEl.textContent = lastErrorText || '';
      errEl.classList.toggle('hidden', !lastErrorText);
    }
    if (fbLink) {
      const stand = new URL(window.location.href);
      if (stand.hostname === '127.0.0.1') stand.hostname = 'localhost';
      fbLink.href = stand.toString();
      fbLink.classList.toggle('hidden', !(showPopupFallback || window.self !== window.top));
    }
    if (typeof updateCloudBanner === 'function') updateCloudBanner();
  }

  function isDirtyLocal() {
    try { return localStorage.getItem(DIRTY_KEY) === '1'; } catch (_) { return false; }
  }
  function clearDirtyLocal() {
    try { localStorage.removeItem(DIRTY_KEY); } catch (_) {}
  }

  async function pushToCloudNow(allowRecover) {
    if (!currentUser || !initialMergeDone) return;
    clearTimeout(pushTimer);
    if (!navigator.onLine) {
      hasPendingLocalPush = false;
      setStatus('offline', '');
      return;
    }
    if (isPushing) {
      queuedPush = true;
      return;
    }
    isPushing = true;
    queuedPush = false;
    hasPendingLocalPush = true;
    const path = `userProgress/${currentUser.uid}`;
    const ref = doc(db, 'userProgress', currentUser.uid);
    setStatus('syncing', '');
    try {
      const payload = buildPayload(currentUser, false);
      delete payload.uid;
      delete payload.migratedFromLocalAt;
      const mergeFields = Object.keys(payload);
      await setDoc(ref, payload, { mergeFields });
      if (!queuedPush) {
        hasPendingLocalPush = false;
        clearDirtyLocal();
        setStatus('synced', '');
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      if (msg.includes('Missing or insufficient permissions')) {
        if (allowRecover !== false) {
          // Handle rare external document deletion gracefully by re-running initial sync once
          initialMergeDone = false;
          isPushing = false;
          hasPendingLocalPush = false;
          await initialSyncForUser(currentUser, true);
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, path);
        setStatus('error', 'Cloud rules blocked write — progress stays safe on your phone.');
      } else if (msg.includes('offline') || !navigator.onLine) {
        setStatus('offline', '');
      } else {
        console.error('Cloud push failed:', err);
        setStatus('error', 'Could not reach cloud right now — your progress is still saved locally.');
      }
      hasPendingLocalPush = false;
    } finally {
      isPushing = false;
      if (queuedPush && currentUser && initialMergeDone) {
        queuedPush = false;
        if (navigator.onLine) pushToCloudNow(allowRecover);
        else setStatus('offline', '');
      }
    }
  }

  let lastInitialRetryAt = 0;

  function schedulePush(immediate) {
    if (!currentUser) return;
    if (!initialMergeDone) {
      if (!navigator.onLine) {
        setStatus('offline', '');
        return;
      }
      const now = Date.now();
      if (!isInitialSyncing && now - lastInitialRetryAt > 8000) {
        lastInitialRetryAt = now;
        initialSyncForUser(currentUser, true);
      }
      return;
    }
    hasPendingLocalPush = true;
    clearTimeout(pushTimer);
    if (!navigator.onLine) {
      setStatus('offline', '');
      return;
    }
    if (immediate) {
      pushToCloudNow();
    } else {
      setStatus('syncing', '');
      pushTimer = setTimeout(() => pushToCloudNow(), 500);
    }
  }

  async function initialSyncForUser(user, silentRetry) {
    if (isInitialSyncing) return;
    isInitialSyncing = true;
    let activeOp = OperationType.GET;
    const path = `userProgress/${user.uid}`;
    const ref = doc(db, 'userProgress', user.uid);
    setStatus('syncing', '');
    savePreMergeBackupOnce();
    const localBefore = getLocalProgressSummary();
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        // First time ever on cloud — upload ALL existing local data immediately!
        existingMigratedAt = null;
        const payload = buildPayload(user, localBefore.solved > 0 || localBefore.saved > 0 || localBefore.revised > 0);
        activeOp = OperationType.CREATE;
        try {
          await setDoc(ref, payload);
        } catch (createErr) {
          const cMsg = createErr && createErr.message ? createErr.message : String(createErr);
          if (cMsg.includes('Missing or insufficient permissions') && !silentRetry) {
            // Two-device simultaneous first-login race: re-read & merge cleanly once!
            const raceSnap = await getDoc(ref);
            if (raceSnap.exists()) {
              const rd = raceSnap.data() || {};
              existingMigratedAt = rd.migratedFromLocalAt || null;
              const { merged } = mergeChapterProgress(state, rd, true);
              applyMergedToState(merged);
              const retryPayload = buildPayload(user, false);
              delete retryPayload.uid;
              delete retryPayload.migratedFromLocalAt;
              await setDoc(ref, retryPayload, { mergeFields: Object.keys(retryPayload) });
              initialMergeDone = true;
              clearDirtyLocal();
              setStatus('synced', '');
              return;
            }
          }
          throw createErr;
        }
        if (payload.migratedFromLocalAt) {
          const postSnap = await getDoc(ref);
          if (postSnap.exists()) existingMigratedAt = (postSnap.data() || {}).migratedFromLocalAt || existingMigratedAt;
        }
        initialMergeDone = true;
        clearDirtyLocal();
        setStatus('synced', '');
        if (!silentRetry) {
          showToast(localBefore.solved > 0
            ? `All ${localBefore.solved} solved questions backed up! ☁`
            : 'Auto-sync turned on ✓');
        }
      } else {
        const cloudData = snap.data() || {};
        existingMigratedAt = cloudData.migratedFromLocalAt || null;
        const dirtyBeforeInit = isDirtyLocal();
        const { merged, localHadMore } = mergeChapterProgress(state, cloudData, true);
        applyMergedToState(merged);
        if (localHadMore || dirtyBeforeInit) {
          const payload = buildPayload(user, !existingMigratedAt);
          activeOp = OperationType.UPDATE;
          if (existingMigratedAt) {
            delete payload.uid;
            delete payload.migratedFromLocalAt;
            await setDoc(ref, payload, { mergeFields: Object.keys(payload) });
          } else {
            try {
              await setDoc(ref, payload);
            } catch (updErr) {
              const uMsg = updErr && updErr.message ? updErr.message : String(updErr);
              if (uMsg.includes('Missing or insufficient permissions') && !silentRetry) {
                const reSnap = await getDoc(ref);
                if (reSnap.exists()) {
                  const reData = reSnap.data() || {};
                  existingMigratedAt = reData.migratedFromLocalAt || null;
                  const reMerged = mergeChapterProgress(state, reData, true);
                  applyMergedToState(reMerged.merged);
                  const safePayload = buildPayload(user, false);
                  delete safePayload.uid;
                  delete safePayload.migratedFromLocalAt;
                  await setDoc(ref, safePayload, { mergeFields: Object.keys(safePayload) });
                } else throw updErr;
              } else throw updErr;
            }
            if (payload.migratedFromLocalAt && !existingMigratedAt) {
              const postSnap = await getDoc(ref);
              if (postSnap.exists()) existingMigratedAt = (postSnap.data() || {}).migratedFromLocalAt || existingMigratedAt;
            }
          }
        }
        initialMergeDone = true;
        clearDirtyLocal();
        const after = getLocalProgressSummary();
        setStatus('synced', '');
        if (!silentRetry) showToast(`Auto-sync ON · ${after.solved} solved synced ☁`);
      }

      // Attach live listener inside authenticated scope
      if (unsubSnap) { unsubSnap(); unsubSnap = null; }
      unsubSnap = onSnapshot(
        ref,
        (s) => {
          if (!s.exists()) return;
          const d = s.data() || {};
          if (d.migratedFromLocalAt) existingMigratedAt = d.migratedFromLocalAt;
          if (s.metadata.hasPendingWrites || hasPendingLocalPush || isDirtyLocal()) return;
          const { merged } = mergeChapterProgress(state, d, false);
          applyMergedToState(merged);
          setStatus('synced', '');
        },
        (err) => {
          const msg = err && err.message ? err.message : String(err);
          if (msg.includes('Missing or insufficient permissions')) {
            handleFirestoreError(err, OperationType.GET, path);
          }
          setStatus('error', 'Live sync paused — progress stays safe locally.');
        }
      );
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, activeOp, path);
        setStatus('error', 'Cloud permission denied — your phone copy is safe.');
      } else if (msg.includes('offline') || !navigator.onLine) {
        setStatus('offline', '');
      } else {
        console.error('Initial sync error:', err);
        setStatus('error', 'Cloud unavailable right now — your phone progress is untouched.');
      }
    } finally {
      isInitialSyncing = false;
    }
  }

  async function doSignIn() {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return;
    }
    const btn = document.getElementById('btn-google-signin');
    if (btn) btn.disabled = true;
    showPopupFallback = false;
    lastErrorText = '';
    refreshUI();
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      const code = err && err.code ? err.code : '';
      if (['auth/popup-blocked', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/unauthorized-domain'].includes(code)) {
        showPopupFallback = true;
        lastErrorText = code === 'auth/unauthorized-domain'
          ? 'This URL needs to be authorized in Firebase Auth. Use the link below or try on https://iitjam.vercel.app.'
          : 'Sign-in popup was blocked or closed. Tap "Open in Browser to Sign In" below or try again.';
      } else {
        lastErrorText = 'Sign-in failed. Your local progress is completely safe — please try again.';
      }
      refreshUI();
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function doSignOut() {
    clearTimeout(pushTimer);
    if (unsubSnap) { unsubSnap(); unsubSnap = null; }
    initialMergeDone = false;
    isInitialSyncing = false;
    existingMigratedAt = null;
    hasPendingLocalPush = false;
    isPushing = false;
    queuedPush = false;
    clearDirtyLocal();
    try {
      await signOut(auth);
      showToast('Signed out — local copy kept safe');
    } catch (_) {
      showToast('Sign-out issue — try again');
    }
  }

  window.addEventListener('online', () => {
    if (currentUser && initialMergeDone) pushToCloudNow();
    else if (currentUser) initialSyncForUser(currentUser);
  });
  window.addEventListener('offline', () => {
    if (currentUser) setStatus('offline', '');
  });
  document.addEventListener('visibilitychange', () => {
    if (!currentUser) return;
    if (document.visibilityState === 'hidden') {
      if (hasPendingLocalPush || pushTimer || isDirtyLocal()) {
        clearTimeout(pushTimer);
        if (initialMergeDone && navigator.onLine) pushToCloudNow();
      }
    } else if (document.visibilityState === 'visible') {
      if (initialMergeDone && (isDirtyLocal() || hasPendingLocalPush) && navigator.onLine) {
        pushToCloudNow();
      } else if (!initialMergeDone && navigator.onLine) {
        initialSyncForUser(currentUser, true);
      }
    }
  });
  window.addEventListener('pagehide', () => {
    if (currentUser && initialMergeDone && (hasPendingLocalPush || pushTimer || isDirtyLocal()) && navigator.onLine) {
      clearTimeout(pushTimer);
      pushToCloudNow();
    }
  });

  onAuthStateChanged(auth, (user) => {
    if (unsubSnap) { unsubSnap(); unsubSnap = null; }
    currentUser = user || null;
    initialMergeDone = false;
    isInitialSyncing = false;
    hasPendingLocalPush = false;
    isPushing = false;
    queuedPush = false;
    existingMigratedAt = null;
    clearTimeout(pushTimer);
    if (!user) {
      setStatus('idle', '');
      return;
    }
    initialSyncForUser(user);
  });

  window.__bioCloud = {
    isSignedIn: () => !!currentUser,
    signIn: doSignIn,
    signOut: doSignOut,
    syncNow: () => (initialMergeDone ? pushToCloudNow() : (currentUser && initialSyncForUser(currentUser))),
    schedulePush,
    refreshUI
  };

  refreshUI();
