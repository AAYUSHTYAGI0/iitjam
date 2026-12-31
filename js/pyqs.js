/* BioPrep JAM 2027 BT — 20-Year PYQ Practice Engine (Full CBT: MCQ + MSQ + NAT) */
(function initPyqModule() {
  let pyqFilter = 'all'; // 'all' | 'inapp' | 'pdf'
  let pyqTimerHandle = null;
  let pyqReviewFilter = 'all';
  let pyqResultId = null;
  let pyqSectionFilter = 'all'; // 'all' | 'MCQ' | 'MSQ' | 'NAT'
  let qEnterTime = Date.now();
  const loadingYears = new Set();

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function cleanNum(v) {
    const r = Math.round(v * 100) / 100;
    return r === 0 ? 0 : r;
  }

  function stopPyqTimer() {
    if (pyqTimerHandle) {
      clearInterval(pyqTimerHandle);
      pyqTimerHandle = null;
    }
  }

  function getActivePyq() {
    return extras && extras.pyqActive ? extras.pyqActive : null;
  }

  function saveActivePyq(s) {
    extras.pyqActive = s;
    saveExtras();
  }

  function recordQTime(s) {
    if (!s || s.submitted) return;
    const now = Date.now();
    const delta = Math.max(0, Math.min(600, Math.round((now - qEnterTime) / 1000)));
    qEnterTime = now;
    if (delta > 0) {
      s.timePerQ = s.timePerQ || {};
      s.timePerQ[s.currentPos] = (s.timePerQ[s.currentPos] || 0) + delta;
    }
  }

  function loadPaperScript(year) {
    window.__PYQ_DATA = window.__PYQ_DATA || {};
    if (window.__PYQ_DATA[year]) return Promise.resolve(window.__PYQ_DATA[year]);
    if (loadingYears.has(year)) {
      return new Promise((res, rej) => {
        const iv = setInterval(() => {
          if (window.__PYQ_DATA[year]) { clearInterval(iv); res(window.__PYQ_DATA[year]); }
          else if (!loadingYears.has(year)) { clearInterval(iv); rej(new Error('Failed')); }
        }, 80);
      });
    }
    loadingYears.add(year);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `./js/pyqs/bt-${year}.js`;
      s.async = true;
      s.onload = () => {
        loadingYears.delete(year);
        if (window.__PYQ_DATA[year]) resolve(window.__PYQ_DATA[year]);
        else reject(new Error('Missing data'));
      };
      s.onerror = () => {
        loadingYears.delete(year);
        reject(new Error('Network error'));
      };
      document.head.appendChild(s);
    });
  }

  function isSameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    const sa = [...new Set(a)].sort((x, y) => x - y);
    const sb = [...new Set(b)].sort((x, y) => x - y);
    return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
  }

  function gradeQuestion(q, resp) {
    const marks = q.m || 1;
    if (q.mta) {
      return { status: 'mta', gained: marks, lost: 0, correct: true, attempted: resp !== undefined && resp !== '' && !(Array.isArray(resp) && resp.length === 0) };
    }
    if (resp === undefined || resp === null || resp === '' || (Array.isArray(resp) && resp.length === 0)) {
      return { status: 'skipped', gained: 0, lost: 0, correct: false, attempted: false };
    }
    if (q.t === 'MCQ') {
      if (Number(resp) === q.a) return { status: 'correct', gained: marks, lost: 0, correct: true, attempted: true };
      const pen = marks === 2 ? 2 / 3 : 1 / 3;
      return { status: 'wrong', gained: 0, lost: pen, correct: false, attempted: true };
    }
    if (q.t === 'MSQ') {
      const ok = isSameSet(resp, q.a) || (Array.isArray(q.alt) && q.alt.some(alt => isSameSet(resp, alt)));
      return ok
        ? { status: 'correct', gained: marks, lost: 0, correct: true, attempted: true }
        : { status: 'wrong', gained: 0, lost: 0, correct: false, attempted: true };
    }
    if (q.t === 'NAT') {
      const val = Number(String(resp).trim());
      if (!Number.isFinite(val)) return { status: 'wrong', gained: 0, lost: 0, correct: false, attempted: true };
      const inMain = val >= q.min - 1e-9 && val <= q.max + 1e-9;
      const inAlt = Array.isArray(q.alts) && q.alts.some(([mn, mx]) => val >= mn - 1e-9 && val <= mx + 1e-9);
      return (inMain || inAlt)
        ? { status: 'correct', gained: marks, lost: 0, correct: true, attempted: true }
        : { status: 'wrong', gained: 0, lost: 0, correct: false, attempted: true };
    }
    return { status: 'skipped', gained: 0, lost: 0, correct: false, attempted: false };
  }

  function formatKeyLabel(q) {
    if (q.mta) return 'Marks to All (MTA)';
    if (q.t === 'MCQ') return `Option ${LETTERS[q.a]}`;
    if (q.t === 'MSQ') {
      let s = (q.a || []).map(i => LETTERS[i]).join(', ');
      if (q.alt && q.alt.length) s += ' or ' + q.alt.map(arr => arr.map(i => LETTERS[i]).join(', ')).join(' or ');
      return s;
    }
    if (q.t === 'NAT') {
      const fmtR = (mn, mx) => mn === mx ? String(mn) : `${mn} to ${mx}`;
      let s = fmtR(q.min, q.max);
      if (q.alts && q.alts.length > 1) s = q.alts.map(([mn, mx]) => fmtR(mn, mx)).join(' or ');
      return s;
    }
    return '—';
  }

  function startPyqTimer() {
    stopPyqTimer();
    pyqTimerHandle = setInterval(() => {
      const s = getActivePyq();
      if (!s || s.submitted) { stopPyqTimer(); return; }
      const elapsed = Math.floor((Date.now() - s.startedAt) / 1000);
      const left = Math.max(0, s.durationSec - elapsed);
      const el = document.getElementById('pyq-timer-readout');
      if (el) {
        el.textContent = fmtClock(left);
        el.classList.toggle('warn', left > 60 && left <= 600);
        el.classList.toggle('crit', left <= 60);
      }
      if (left <= 0) {
        stopPyqTimer();
        submitPyqPaper(true);
      }
    }, 1000);
  }

  window.setPyqListFilter = function(f) {
    pyqFilter = f;
    renderPyqView();
  };

  window.openPyqPaper = async function(year) {
    const meta = PYQ_PAPERS.find(p => p.year === Number(year));
    if (!meta || meta.mode !== 'inapp') {
      showToast('This archive paper opens via official PDF');
      return;
    }
    const host = document.getElementById('pyq-view-host');
    if (state.view !== 'pyqs') navigate('pyqs');
    if (host) {
      host.innerHTML = `<div class="empty-state"><div style="font-weight:800">Loading JAM ${year} BT Paper…</div><div style="font-size:0.82rem;color:var(--muted-foreground)">Fetching official questions &amp; final answer key</div></div>`;
    }
    try {
      const data = await loadPaperScript(year);
      const session = {
        id: `pyq_${year}_${Date.now()}`,
        year: data.year,
        host: data.host,
        label: `JAM ${data.year} BT (${data.host})`,
        startedAt: Date.now(),
        durationSec: (meta.durationMin || 180) * 60,
        useNegative: true,
        responses: {}, // pos -> number | number[] | string
        marked: {},
        timePerQ: {},
        currentPos: 0,
        submitted: false
      };
      qEnterTime = Date.now();
      pyqResultId = null;
      pyqReviewFilter = 'all';
      pyqSectionFilter = 'all';
      saveActivePyq(session);
      renderPyqExam(session, data);
      startPyqTimer();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast('Could not load paper offline — open once while online to cache');
      renderPyqLobby();
      if (host) {
        const msg = document.createElement('div');
        msg.className = 'callout callout-trap';
        msg.setAttribute('role', 'alert');
        msg.style.margin = '12px 0';
        msg.textContent = `Could not load JAM ${year} paper bundle (${err && err.message ? err.message : 'network error'}). Reconnect once to cache it offline or use the Official PDF link below.`;
        host.prepend(msg);
      }
    }
  };

  window.resumeActivePyq = async function() {
    const s = getActivePyq();
    if (!s) return renderPyqView();
    pyqResultId = null;
    try {
      const data = await loadPaperScript(s.year);
      qEnterTime = Date.now();
      renderPyqExam(s, data);
      startPyqTimer();
    } catch (_) {
      showToast('Could not reload paper data');
      renderPyqLobby();
    }
  };

  window.discardActivePyq = function() {
    stopPyqTimer();
    saveActivePyq(null);
    showToast('PYQ attempt discarded');
    renderPyqView();
  };

  function isAnswered(val) {
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  }

  function buildPyqPaletteHtml(s, data) {
    return data.questions.map((q, pos) => {
      const cls = [
        'm-dot tabular-nums',
        isAnswered(s.responses[pos]) ? 'ans' : '',
        s.marked[pos] ? 'rev' : '',
        pos === s.currentPos ? 'cur' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${cls}" title="Q.${q.n} (${q.t})" onclick="jumpPyqPos(${pos})">${q.n}</button>`;
    }).join('');
  }

  function syncPyqInPlace(s, data) {
    const pos = s.currentPos;
    const q = data.questions[pos];
    const resp = s.responses[pos];
    const ansCnt = Object.keys(s.responses).filter(k => isAnswered(s.responses[k])).length;

    if (q.t === 'MCQ') {
      document.querySelectorAll('#pyq-opts-list .opt-btn').forEach(b => {
        b.classList.toggle('mock-opt-sel', Number(b.dataset.oi) === Number(resp));
      });
    } else if (q.t === 'MSQ') {
      const arr = Array.isArray(resp) ? resp : [];
      document.querySelectorAll('#pyq-opts-list .opt-btn').forEach(b => {
        const oi = Number(b.dataset.oi);
        const sel = arr.includes(oi);
        b.classList.toggle('mock-opt-sel', sel);
        const box = b.querySelector('.opt-check');
        if (box) box.textContent = sel ? '✓' : '';
      });
    }
    const clearBtn = document.getElementById('pyq-clear-btn');
    if (clearBtn) clearBtn.disabled = !isAnswered(resp);
    const markBtn = document.getElementById('pyq-mark-btn');
    if (markBtn) {
      const isM = !!s.marked[pos];
      markBtn.classList.toggle('saved', isM);
      markBtn.textContent = isM ? '⚑ Marked' : '⚐ Mark';
    }
    const metaSub = document.getElementById('pyq-q-meta-sub');
    if (metaSub) metaSub.textContent = `Q.${q.n} (${q.t}) · ${pos + 1}/${data.questions.length} · ${ansCnt} answered`;
    const palBtn = document.getElementById('pyq-pal-btn');
    if (palBtn) palBtn.textContent = `Palette (${ansCnt}/${data.questions.length})`;
    const deskCnt = document.getElementById('pyq-desk-count');
    if (deskCnt) deskCnt.textContent = `${ansCnt}/${data.questions.length}`;
    const dp = document.getElementById('pyq-desk-palette');
    if (dp) dp.innerHTML = buildPyqPaletteHtml(s, data);
    const mp = document.getElementById('mock-palette-sheet-grid');
    if (mp && !document.getElementById('mock-palette-sheet').classList.contains('hidden')) {
      mp.innerHTML = buildPyqPaletteHtml(s, data);
    }
  }

  window.selectPyqMcq = function(oi) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    s.responses[s.currentPos] = oi;
    saveActivePyq(s);
    try { navigator.vibrate && navigator.vibrate(10); } catch (_) {}
    syncPyqInPlace(s, data);
  };

  window.togglePyqMsq = function(oi) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    const cur = Array.isArray(s.responses[s.currentPos]) ? [...s.responses[s.currentPos]] : [];
    const idx = cur.indexOf(oi);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(oi);
    cur.sort((a, b) => a - b);
    if (cur.length) s.responses[s.currentPos] = cur;
    else delete s.responses[s.currentPos];
    saveActivePyq(s);
    try { navigator.vibrate && navigator.vibrate(10); } catch (_) {}
    syncPyqInPlace(s, data);
  };

  window.onPyqNatInput = function(val) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    const trimmed = String(val).trim();
    if (trimmed === '') delete s.responses[s.currentPos];
    else s.responses[s.currentPos] = trimmed;
    saveActivePyq(s);
    syncPyqInPlace(s, data);
  };

  window.pyqNatKey = function(key) {
    const inp = document.getElementById('exam-nat-input');
    if (!inp) return;
    let v = inp.value || '';
    if (key === 'CLR') v = '';
    else if (key === 'BS') v = v.slice(0, -1);
    else if (key === '-') v = v.startsWith('-') ? v.slice(1) : '-' + v;
    else if (key === '.') { if (!v.includes('.')) v = (v === '' || v === '-' ? v + '0' : v) + '.'; }
    else v += key;
    inp.value = v;
    window.onPyqNatInput(v);
  };

  window.clearPyqResponse = function() {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    delete s.responses[s.currentPos];
    const inp = document.getElementById('exam-nat-input');
    if (inp) inp.value = '';
    saveActivePyq(s);
    syncPyqInPlace(s, data);
  };

  window.togglePyqMark = function() {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    if (s.marked[s.currentPos]) delete s.marked[s.currentPos];
    else s.marked[s.currentPos] = true;
    saveActivePyq(s);
    syncPyqInPlace(s, data);
  };

  window.jumpPyqPos = function(pos) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    if (pos < 0 || pos >= data.questions.length) return;
    recordQTime(s);
    s.currentPos = pos;
    saveActivePyq(s);
    if (typeof closeMockPalette === 'function') closeMockPalette();
    renderPyqExam(s, data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.jumpPyqSection = function(type) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    const idx = data.questions.findIndex(q => q.t === type);
    if (idx >= 0) jumpPyqPos(idx);
  };

  window.stepPyqPos = function(delta) {
    const s = getActivePyq(); if (!s) return;
    jumpPyqPos(s.currentPos + delta);
  };

  window.openPyqPalette = function() {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    const host = document.getElementById('mock-palette-sheet-grid');
    if (host) host.innerHTML = buildPyqPaletteHtml(s, data);
    document.getElementById('mock-palette-sheet').classList.remove('hidden');
  };

  window.togglePyqSubmitConfirm = function(show) {
    const box = document.getElementById('pyq-submit-confirm');
    const s = getActivePyq();
    if (!box || !s) return;
    const data = window.__PYQ_DATA[s.year];
    if (show && data) {
      const ansCnt = Object.keys(s.responses).filter(k => isAnswered(s.responses[k])).length;
      const markCnt = Object.keys(s.marked).length;
      document.getElementById('pyq-submit-summary').textContent =
        `Answered: ${ansCnt} · Marked for Review: ${markCnt} · Unanswered: ${data.questions.length - ansCnt}.`;
    }
    box.classList.toggle('hidden', !show);
    if (show) requestAnimationFrame(() => box.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };

  window.submitPyqPaper = function(autoSubmitted) {
    const s = getActivePyq(); if (!s) return;
    const data = window.__PYQ_DATA[s.year]; if (!data) return;
    stopPyqTimer();
    recordQTime(s);
    const elapsed = Math.min(s.durationSec, Math.max(1, Math.floor((Date.now() - s.startedAt) / 1000)));
    let maxMarks = 0, rawScore = 0, gained = 0, lost = 0, attempted = 0, correct = 0, wrong = 0, mtaCnt = 0;
    const perSec = { MCQ: { tot: 0, cor: 0, wrg: 0, marks: 0 }, MSQ: { tot: 0, cor: 0, wrg: 0, marks: 0 }, NAT: { tot: 0, cor: 0, wrg: 0, marks: 0 } };
    const perSubj = {};

    data.questions.forEach((q, pos) => {
      const g = gradeQuestion(q, s.responses[pos]);
      maxMarks += q.m || 1;
      perSec[q.t].tot++;
      if (!perSubj[q.s]) perSubj[q.s] = { tot: 0, cor: 0, wrg: 0, skp: 0 };
      perSubj[q.s].tot++;
      if (g.status === 'mta') { mtaCnt++; gained += g.gained; rawScore += g.gained; perSec[q.t].cor++; perSec[q.t].marks += g.gained; perSubj[q.s].cor++; if (g.attempted) attempted++; return; }
      if (!g.attempted) { perSubj[q.s].skp++; return; }
      attempted++;
      if (g.correct) {
        correct++; gained += g.gained; rawScore += g.gained;
        perSec[q.t].cor++; perSec[q.t].marks += g.gained; perSubj[q.s].cor++;
      } else {
        wrong++; lost += g.lost; rawScore -= g.lost;
        perSec[q.t].wrg++; perSec[q.t].marks -= g.lost; perSubj[q.s].wrg++;
      }
    });

    const record = {
      id: s.id,
      year: s.year,
      host: s.host,
      label: s.label,
      date: new Date().toISOString(),
      total: data.questions.length,
      attempted, correct, wrong, mtaCnt,
      skipped: data.questions.length - attempted,
      score: cleanNum(rawScore),
      maxMarks,
      gained: cleanNum(gained),
      lost: cleanNum(lost),
      acc: attempted ? Math.round((correct / attempted) * 100) : 0,
      timeSec: elapsed,
      perSec: {
        MCQ: { ...perSec.MCQ, marks: cleanNum(perSec.MCQ.marks) },
        MSQ: { ...perSec.MSQ, marks: cleanNum(perSec.MSQ.marks) },
        NAT: { ...perSec.NAT, marks: cleanNum(perSec.NAT.marks) }
      },
      perSubj,
      responses: s.responses
    };

    extras.pyqHistory = [record, ...(extras.pyqHistory || [])].slice(0, 20);
    extras.pyqActive = null;
    saveExtras();
    pyqResultId = record.id;
    pyqReviewFilter = 'all';
    showToast(autoSubmitted ? 'Time up! Paper auto-submitted' : `JAM ${s.year} BT submitted ✓`);
    renderPyqResult(record, data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.openPyqHistoryResult = async function(id) {
    const rec = (extras.pyqHistory || []).find(h => h.id === id);
    if (!rec) return;
    pyqResultId = id;
    pyqReviewFilter = 'all';
    try {
      const data = await loadPaperScript(rec.year);
      renderPyqResult(rec, data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      showToast('Could not load paper solutions');
    }
  };

  window.closePyqResult = function() {
    pyqResultId = null;
    renderPyqLobby();
  };

  window.setPyqReviewFilter = async function(f) {
    pyqReviewFilter = f;
    const rec = (extras.pyqHistory || []).find(h => h.id === pyqResultId);
    if (!rec) return;
    const data = await loadPaperScript(rec.year);
    renderPyqResult(rec, data);
  };

  function renderPyqLobby() {
    const host = document.getElementById('pyq-view-host');
    if (!host) return;
    const active = getActivePyq();
    const resumeHtml = active ? `
      <div class="cloud-banner" style="margin:14px 0">
        <div>
          <div class="cloud-banner-title">Resume: ${escHtml(active.label)}</div>
          <div class="cloud-banner-sub tabular-nums">${Object.keys(active.responses).filter(k => isAnswered(active.responses[k])).length} answered · Timer running</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button class="btn-soft" style="min-height:36px;padding:0 10px;color:var(--error);background:var(--error-soft)" onclick="discardActivePyq()">Discard</button>
          <button class="cloud-banner-cta" onclick="resumeActivePyq()">Resume →</button>
        </div>
      </div>` : '';

    const hist = extras.pyqHistory || [];
    const bestByYear = {};
    hist.forEach(h => {
      if (!bestByYear[h.year] || h.score > bestByYear[h.year].score) bestByYear[h.year] = h;
    });

    const inappCount = PYQ_PAPERS.filter(p => p.mode === 'inapp').length;
    const totalInappQs = PYQ_PAPERS.reduce((sum, p) => sum + (p.mode === 'inapp' ? p.qCount : 0), 0);

    const list = PYQ_PAPERS.filter(p => {
      if (pyqFilter === 'inapp') return p.mode === 'inapp';
      if (pyqFilter === 'pdf') return p.mode === 'pdf';
      return true;
    });

    const cardsHtml = list.map(p => {
      const best = bestByYear[p.year];
      if (p.mode === 'inapp') {
        const cutTxt = p.cutoffGen ? `GEN Cutoff: ${p.cutoffGen}` : 'Official Answer Key';
        return `
          <div class="pyq-card is-ready">
            <div class="pyq-card-top">
              <div>
                <div class="pyq-year-row">
                  <span class="pyq-year tabular-nums">JAM ${p.year}</span>
                  <span class="tag" style="background:var(--success-soft);color:var(--success)">CBT READY</span>
                  ${best ? `<span class="tag tag-num tabular-nums">Best ${best.score}/${best.maxMarks}</span>` : ''}
                </div>
                <div class="pyq-sub">${escHtml(p.host)} · ${escHtml(p.pattern)}</div>
              </div>
              <button class="btn-primary-pill" style="min-height:40px;padding:0 16px;flex-shrink:0" onclick="openPyqPaper(${p.year})">${best ? 'Retake' : 'Start Paper'} →</button>
            </div>
            <div class="pyq-stats tabular-nums">
              <span><strong>${p.qCount}</strong>/${p.totalInPaper} Qs</span>
              <span>MCQ <strong>${p.mcq}</strong> · MSQ <strong>${p.msq}</strong> · NAT <strong>${p.nat}</strong></span>
              <span><strong>${p.maxMarks}</strong> marks · ${p.durationMin}m</span>
              <span>${cutTxt}</span>
            </div>
            <div class="pyq-note">${escHtml(p.syllabusNote)}${p.skippedFigures ? ` (${p.skippedFigures} diagram-only Q${p.skippedFigures > 1 ? 's' : ''} excluded so every Q is answerable.)` : ''}</div>
            <div class="pyq-links">
              <a class="sec-link" href="${p.pdfUrl}" target="_blank" rel="noopener noreferrer">Official PDF ↗</a>
              ${p.keyUrl && p.keyUrl !== p.pdfUrl ? `<a class="sec-link" href="${p.keyUrl}" target="_blank" rel="noopener noreferrer">Final Key ↗</a>` : ''}
              ${best ? `<button class="sec-link" onclick="openPyqHistoryResult('${best.id}')">View Scorecard</button>` : ''}
            </div>
          </div>`;
      }
      return `
        <div class="pyq-card is-archive">
          <div class="pyq-card-top">
            <div>
              <div class="pyq-year-row">
                <span class="pyq-year tabular-nums">JAM ${p.year}</span>
                <span class="tag">ARCHIVE PDF</span>
              </div>
              <div class="pyq-sub">${escHtml(p.host)} · ${escHtml(p.pattern)} · ${p.maxMarks} marks</div>
            </div>
            <a class="btn-soft" style="min-height:38px;padding:0 14px;flex-shrink:0;text-decoration:none" href="${p.pdfUrl}" target="_blank" rel="noopener noreferrer">Open PDF ↗</a>
          </div>
          <div class="pyq-note">${escHtml(p.syllabusNote)}</div>
        </div>`;
    }).join('');

    host.innerHTML = `
      <div class="mock-shell">
        <div class="eyebrow">20-Year Archive · 2007–2026</div>
        <h2 class="notes-h2" style="margin-top:2px">Practice Complete JAM BT Papers</h2>
        <p class="notes-meta" style="margin-top:6px">
          Verified against the official <strong>JAM 2027 BT Syllabus</strong> (IIT Kharagpur). Play <strong>${inappCount} full CBT papers (${totalInappQs} official MCQ + MSQ + NAT Qs)</strong> offline with official IIT Final Answer Keys &amp; scientific calculator, plus direct official PDF/NDLI links for all 20 years.
        </p>

        ${resumeHtml}

        <div class="callout callout-core" style="margin:12px 0">
          <strong>Authentic Exam Marking:</strong>
          Section A (MCQ): <strong>+1 / −⅓</strong> (Q1–10) &amp; <strong>+2 / −⅔</strong> (Q11–30) ·
          Section B (MSQ): <strong>+2 / 0</strong> (exact match, no partial credit) ·
          Section C (NAT): <strong>+1 or +2 / 0</strong> (official key range).
        </div>

        <div class="notes-prio-bar" style="margin-top:10px">
          <div class="prio-pills">
            <button class="prio-pill ${pyqFilter === 'all' ? 'active' : ''}" onclick="setPyqListFilter('all')">All 20 Years</button>
            <button class="prio-pill ${pyqFilter === 'inapp' ? 'active' : ''}" onclick="setPyqListFilter('inapp')">⚡ Playable CBT (${inappCount})</button>
            <button class="prio-pill ${pyqFilter === 'pdf' ? 'active' : ''}" onclick="setPyqListFilter('pdf')">Archive PDFs (${20 - inappCount})</button>
          </div>
          <button class="mini-pill" onclick="openCalcDialog()">🧮 Calc</button>
        </div>

        <div class="pyq-list">${cardsHtml}</div>
      </div>`;
  }

  function renderPyqExam(s, data) {
    const host = document.getElementById('pyq-view-host');
    if (!host) return;
    const pos = s.currentPos;
    const q = data.questions[pos];
    const resp = s.responses[pos];
    const isMarked = !!s.marked[pos];
    const elapsed = Math.floor((Date.now() - s.startedAt) / 1000);
    const left = Math.max(0, s.durationSec - elapsed);
    const ansCnt = Object.keys(s.responses).filter(k => isAnswered(s.responses[k])).length;
    const negLabel = q.t === 'MCQ' ? (q.m === 2 ? '−2/3' : '−1/3') : '0';

    let bodyHtml = '';
    if (q.t === 'MCQ') {
      bodyHtml = `<div id="pyq-opts-list" class="opts-list">${q.o.map((txt, oi) => `
        <button class="opt-btn ${Number(resp) === oi ? 'mock-opt-sel' : ''}" data-oi="${oi}" onclick="selectPyqMcq(${oi})">
          <span class="opt-letter">${LETTERS[oi]}</span>
          <span class="opt-text">${escHtml(txt)}</span>
        </button>`).join('')}</div>`;
    } else if (q.t === 'MSQ') {
      const selArr = Array.isArray(resp) ? resp : [];
      bodyHtml = `
        <div class="msq-hint">Multiple Select — select <strong>all</strong> correct options (no negative marking, no partial credit).</div>
        <div id="pyq-opts-list" class="opts-list">${q.o.map((txt, oi) => {
          const on = selArr.includes(oi);
          return `<button class="opt-btn ${on ? 'mock-opt-sel' : ''}" data-oi="${oi}" onclick="togglePyqMsq(${oi})">
            <span class="opt-check">${on ? '✓' : ''}</span>
            <span class="opt-letter" style="border-radius:6px">${LETTERS[oi]}</span>
            <span class="opt-text">${escHtml(txt)}</span>
          </button>`;
        }).join('')}</div>`;
    } else if (q.t === 'NAT') {
      bodyHtml = `
        <div class="nat-box">
          <label class="sheet-label" for="exam-nat-input">Numerical Answer (no negative marking)</label>
          <input id="exam-nat-input" class="nat-input tabular-nums" type="text" inputmode="decimal" placeholder="Type or use keypad…" value="${escHtml(resp !== undefined ? resp : '')}" oninput="onPyqNatInput(this.value)" />
          <div class="nat-keypad">
            ${['7','8','9','BS','4','5','6','-','1','2','3','.','0','CLR'].map(k =>
              `<button type="button" class="nat-key ${k === 'CLR' ? 'span2' : ''}" onclick="pyqNatKey('${k}')">${k === 'BS' ? '⌫' : k === 'CLR' ? 'Clear' : k}</button>`
            ).join('')}
          </div>
          <div style="font-size:0.74rem;color:var(--muted-foreground);margin-top:6px">Need logs, powers, or trig? Tap <strong>Calc</strong> above and press <em>Use in NAT</em>.</div>
        </div>`;
    }

    const secCounts = { MCQ: 0, MSQ: 0, NAT: 0 };
    data.questions.forEach(item => secCounts[item.t]++);

    host.innerHTML = `
      <div class="exam-topbar">
        <div style="min-width:0">
          <div style="font-size:0.75rem;color:var(--muted-foreground);font-weight:700">${escHtml(s.label)}</div>
          <div id="pyq-q-meta-sub" class="tabular-nums" style="font-size:0.84rem;font-weight:700">Q.${q.n} (${q.t}) · ${pos + 1}/${data.questions.length} · ${ansCnt} answered</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <button class="mini-pill" onclick="openCalcDialog()" title="Virtual Scientific Calculator">🧮 Calc</button>
          <span id="pyq-timer-readout" class="exam-timer ${left <= 60 ? 'crit' : (left <= 600 ? 'warn' : '')}">${fmtClock(left)}</span>
          <button class="btn-soft" style="min-height:36px;padding:0 12px;color:var(--primary);font-weight:800" onclick="togglePyqSubmitConfirm(true)">Submit</button>
        </div>
      </div>

      <div class="sec-jump-bar">
        <button class="prio-pill ${q.t === 'MCQ' ? 'active' : ''}" onclick="jumpPyqSection('MCQ')">Sec A · MCQ (${secCounts.MCQ})</button>
        <button class="prio-pill ${q.t === 'MSQ' ? 'active' : ''}" onclick="jumpPyqSection('MSQ')">Sec B · MSQ (${secCounts.MSQ})</button>
        <button class="prio-pill ${q.t === 'NAT' ? 'active' : ''}" onclick="jumpPyqSection('NAT')">Sec C · NAT (${secCounts.NAT})</button>
      </div>

      <div id="pyq-submit-confirm" class="confirm-box hidden" style="background:var(--warning-soft);color:var(--foreground);border:1px solid var(--warning);margin:0 0 12px">
        <div style="min-width:0;flex:1">
          <strong>Submit ${escHtml(s.label)}?</strong>
          <div id="pyq-submit-summary" style="font-size:0.78rem;color:var(--muted-foreground);margin-top:2px"></div>
        </div>
        <div style="display:flex;gap:8px;flex-shrink:0">
          <button class="btn-soft" style="min-height:36px;padding:0 12px;background:var(--card)" onclick="togglePyqSubmitConfirm(false)">Keep Going</button>
          <button class="btn-primary-pill" style="min-height:36px;padding:0 14px" onclick="submitPyqPaper(false)">Submit Paper</button>
        </div>
      </div>

      <div class="mcq-grid is-quiz">
        <div>
          <div class="q-card">
            <div class="q-meta-row">
              <div class="q-tags">
                <span class="tag tag-num tabular-nums">Q.${q.n}</span>
                <span class="tag ${q.t === 'MSQ' ? 'tag-msq' : (q.t === 'NAT' ? 'tag-nat' : '')}">${q.t}</span>
                <span class="tag">${escHtml(q.s)}</span>
                <span class="tag tabular-nums">+${q.m} / ${negLabel}</span>
              </div>
              <button id="pyq-mark-btn" class="save-btn ${isMarked ? 'saved' : ''}" onclick="togglePyqMark()">${isMarked ? '⚑ Marked' : '⚐ Mark'}</button>
            </div>
            <div class="q-stem">${escHtml(q.q)}</div>
            ${bodyHtml}
            <div class="mock-exam-actions">
              <button class="btn-soft" style="min-height:42px;padding:0 14px" onclick="stepPyqPos(-1)" ${pos === 0 ? 'disabled' : ''}>← Prev</button>
              <button id="pyq-clear-btn" class="btn-soft" style="min-height:42px;padding:0 12px" onclick="clearPyqResponse()" ${!isAnswered(resp) ? 'disabled' : ''}>Clear</button>
              <button id="pyq-pal-btn" class="btn-soft" style="min-height:42px;padding:0 12px" onclick="openPyqPalette()">Palette (${ansCnt}/${data.questions.length})</button>
              <button class="btn-primary-pill" style="min-height:42px;padding:0 16px;margin-left:auto" onclick="${pos === data.questions.length - 1 ? 'togglePyqSubmitConfirm(true)' : 'stepPyqPos(1)'}">${pos === data.questions.length - 1 ? 'Finish →' : 'Next →'}</button>
            </div>
          </div>
        </div>
        <aside class="palette-aside">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:0.86rem">Paper Palette</strong>
            <span id="pyq-desk-count" class="tabular-nums" style="font-size:0.75rem;color:var(--muted-foreground)">${ansCnt}/${data.questions.length}</span>
          </div>
          <div id="pyq-desk-palette" class="mock-dot-grid">${buildPyqPaletteHtml(s, data)}</div>
          <div class="legend-row" style="margin-top:12px">
            <span class="leg-item"><span class="leg-sw" style="background:var(--primary)"></span>Answered</span>
            <span class="leg-item"><span class="leg-sw" style="background:var(--warning)"></span>Review</span>
            <span class="leg-item"><span class="leg-sw" style="background:var(--content);border:1px solid var(--border)"></span>Left</span>
          </div>
        </aside>
      </div>`;
    startPyqTimer();
  }

  function renderPyqResult(rec, data) {
    const host = document.getElementById('pyq-view-host');
    if (!host) return;
    const meta = PYQ_PAPERS.find(p => p.year === rec.year);
    const secRows = ['MCQ', 'MSQ', 'NAT'].map(t => {
      const st = rec.perSec[t] || { tot: 0, cor: 0, wrg: 0, marks: 0 };
      return `<div class="metric-cell"><div class="metric-val tabular-nums">${st.cor}/${st.tot}</div><div class="metric-lbl">Sec ${t === 'MCQ' ? 'A' : t === 'MSQ' ? 'B' : 'C'} · ${t} (${st.marks >= 0 ? '+' : ''}${st.marks})</div></div>`;
    }).join('');

    const subjRows = Object.entries(rec.perSubj || {}).sort((a, b) => b[1].tot - a[1].tot).map(([subj, st]) => {
      const pct = st.tot ? Math.round((st.cor / st.tot) * 100) : 0;
      return `<div class="an-ch-row">
        <div class="an-ch-top"><strong>${escHtml(subj)}</strong><span class="tabular-nums">${st.cor}/${st.tot} (${pct}%)</span></div>
        <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:var(--primary)"></div></div>
        <div style="font-size:0.74rem;color:var(--muted-foreground)">${st.wrg} wrong · ${st.skp} skipped</div>
      </div>`;
    }).join('');

    const respMap = rec.responses || {};
    const items = data.questions.map((q, pos) => {
      const resp = respMap[pos];
      const g = gradeQuestion(q, resp);
      return { q, pos, resp, g };
    }).filter(x => {
      if (pyqReviewFilter === 'wrong') return x.g.status === 'wrong';
      if (pyqReviewFilter === 'correct') return x.g.status === 'correct' || x.g.status === 'mta';
      if (pyqReviewFilter === 'skipped') return x.g.status === 'skipped';
      return true;
    });

    const cards = items.map(({ q, resp, g }) => {
      const stLabel = g.status === 'mta' ? 'MTA (Full Marks)' : g.status === 'correct' ? 'Correct ✓' : g.status === 'wrong' ? 'Wrong ✗' : 'Skipped';
      const stCol = g.status === 'skipped' ? 'var(--muted-foreground)' : (g.correct ? 'var(--success)' : 'var(--error)');
      const yourTxt = !g.attempted ? 'Not answered'
        : q.t === 'MCQ' ? `${LETTERS[resp]}. ${q.o[resp]}`
        : q.t === 'MSQ' ? (Array.isArray(resp) ? resp.map(i => LETTERS[i]).join(', ') : '')
        : String(resp);
      return `<div class="rev-card">
        <div class="q-meta-row">
          <div class="q-tags">
            <span class="tag tag-num tabular-nums">Q.${q.n}</span>
            <span class="tag ${q.t === 'MSQ' ? 'tag-msq' : (q.t === 'NAT' ? 'tag-nat' : '')}">${q.t} · +${q.m}</span>
            <span class="tag">${escHtml(q.s)}</span>
          </div>
          <span style="font-size:0.75rem;font-weight:800;color:${stCol}">${stLabel}</span>
        </div>
        <div class="q-stem" style="font-size:0.93rem">${escHtml(q.q)}</div>
        ${q.o ? `<ul style="margin:6px 0 8px 18px;font-size:0.82rem;color:var(--muted-foreground);line-height:1.5">${q.o.map((t, i) => `<li><strong>${LETTERS[i]}.</strong> ${escHtml(t)}</li>`).join('')}</ul>` : ''}
        <div style="font-size:0.83rem;line-height:1.55">
          ${g.attempted && !g.correct ? `<div style="color:var(--error)">Your answer: <strong>${escHtml(yourTxt)}</strong></div>` : ''}
          <div style="color:var(--success)">Official Key: <strong>${escHtml(formatKeyLabel(q))}</strong></div>
        </div>
      </div>`;
    }).join('') || `<div class="empty-state">No questions in this filter.</div>`;

    const cutBanner = meta && meta.cutoffGen
      ? `<div class="callout ${rec.score >= meta.cutoffGen ? 'callout-core' : 'callout-trap'}" style="margin:0 0 14px">Official JAM ${rec.year} BT Cut-off: GEN <strong>${meta.cutoffGen}</strong> · OBC-NCL/EWS <strong>${meta.cutoffObc}</strong> · SC/ST/PwD <strong>${meta.cutoffSc}</strong>. Your score: <strong>${rec.score}/${rec.maxMarks}</strong>${rec.score >= meta.cutoffGen ? ' — Above GEN cutoff! 🎉' : '.'}</div>`
      : '';

    host.innerHTML = `
      <div class="mock-shell">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px">
          <div>
            <div class="eyebrow">Official PYQ Scorecard</div>
            <h2 class="notes-h2" style="margin-top:2px">${escHtml(rec.label)}</h2>
          </div>
          <button class="btn-soft" style="min-height:38px;padding:0 14px" onclick="closePyqResult()">← All 20 Papers</button>
        </div>

        <div class="score-hero">
          <div>
            <div class="score-big tabular-nums">${rec.score} <span style="font-size:1.1rem;color:var(--muted-foreground)">/ ${rec.maxMarks}</span></div>
            <div style="font-size:0.82rem;color:var(--muted-foreground);margin-top:4px">Time: ${fmtClock(rec.timeSec)} · Accuracy: ${rec.acc}% · +${rec.gained} / −${rec.lost}</div>
          </div>
          <div class="metric-strip" style="margin:0;flex:1 1 240px;border:none;padding:0">${secRows}</div>
        </div>
        ${cutBanner}

        <h3 style="font-family:'Fraunces',serif;font-size:1.05rem;margin:0 0 8px">Subject Breakdown</h3>
        <div style="display:grid;gap:8px;margin-bottom:18px">${subjRows}</div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <h3 style="font-family:'Fraunces',serif;font-size:1.05rem;margin:0">Official Answer Key Review</h3>
          <div class="prio-pills">
            <button class="prio-pill ${pyqReviewFilter === 'all' ? 'active' : ''}" onclick="setPyqReviewFilter('all')">All (${rec.total})</button>
            <button class="prio-pill ${pyqReviewFilter === 'wrong' ? 'active' : ''}" onclick="setPyqReviewFilter('wrong')">Wrong (${rec.wrong})</button>
            <button class="prio-pill ${pyqReviewFilter === 'correct' ? 'active' : ''}" onclick="setPyqReviewFilter('correct')">Correct (${rec.correct + (rec.mtaCnt || 0)})</button>
            <button class="prio-pill ${pyqReviewFilter === 'skipped' ? 'active' : ''}" onclick="setPyqReviewFilter('skipped')">Skipped (${rec.skipped})</button>
          </div>
        </div>
        <div style="display:grid;gap:12px">${cards}</div>
      </div>`;
  }

  window.renderPyqView = function() {
    const host = document.getElementById('pyq-view-host');
    if (!host) return;
    if (pyqResultId) {
      const rec = (extras.pyqHistory || []).find(h => h.id === pyqResultId);
      if (rec) {
        loadPaperScript(rec.year).then(d => renderPyqResult(rec, d)).catch(() => renderPyqLobby());
        return;
      }
      pyqResultId = null;
    }
    const active = getActivePyq();
    if (active && !active.submitted) {
      loadPaperScript(active.year).then(d => renderPyqExam(active, d)).catch(() => renderPyqLobby());
      return;
    }
    stopPyqTimer();
    renderPyqLobby();
  };

  window.stopPyqTimerIfHidden = stopPyqTimer;
  window.isPyqExamActive = () => {
    const s = getActivePyq();
    return state.view === 'pyqs' && !!s && !s.submitted;
  };
})();
