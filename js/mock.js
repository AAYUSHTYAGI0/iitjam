/* BioPrep JAM 2027 BT — Timed Mock Test Simulator */
(function initMockModule() {
  const PRESETS = [
    { id: 'quick', badge: 'Fast Mobile', title: 'Quick Drill', count: 15, mins: 20, desc: 'Balanced 15-question sprint for short breaks.' },
    { id: 'mini', badge: 'Recommended', title: 'JAM Mini-Mock', count: 30, mins: 45, desc: '30 mixed Qs across all 6 chapters with CBT timer.' },
    { id: 'full', badge: 'Full CBT', title: 'Full Bio Mock', count: 60, mins: 90, desc: '60-question marathon replicating real exam pace.' }
  ];

  let selectedPreset = 'mini';
  let selectedChapters = CHAPTERS.map(c => c.id);
  let prioritizeWeak = true;
  let useNegative = true;
  let mockTimerHandle = null;
  let reviewFilter = 'all';
  let viewingResultId = null;

  function qMarks(diff) {
    return diff === 'Hard' ? 2 : 1;
  }

  function negPenalty(diff) {
    return diff === 'Hard' ? (2 / 3) : (1 / 3);
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stopMockTimer() {
    if (mockTimerHandle) {
      clearInterval(mockTimerHandle);
      mockTimerHandle = null;
    }
  }

  function getActiveMock() {
    return extras && extras.mockActive ? extras.mockActive : null;
  }

  function saveActiveMock(m) {
    extras.mockActive = m;
    saveExtras();
  }

  function startMockTimer() {
    stopMockTimer();
    mockTimerHandle = setInterval(() => {
      const m = getActiveMock();
      if (!m || m.submitted) { stopMockTimer(); return; }
      const elapsed = Math.floor((Date.now() - m.startedAt) / 1000);
      const left = Math.max(0, m.durationSec - elapsed);
      const el = document.getElementById('mock-timer-readout');
      if (el) {
        el.textContent = fmtClock(left);
        el.classList.toggle('warn', left > 60 && left <= 300);
        el.classList.toggle('crit', left <= 60);
      }
      if (left <= 0) {
        stopMockTimer();
        submitMockTest(true);
      }
    }, 1000);
  }

  function buildQuestionPool() {
    const chs = selectedChapters.length ? selectedChapters : CHAPTERS.map(c => c.id);
    const wrongPool = [];
    const unseenPool = [];
    const restPool = [];

    chs.forEach(chId => {
      const list = BANK[chId] || [];
      list.forEach((q, idx) => {
        const ref = { chId, origIdx: idx };
        const ans = getAnswer(chId, idx);
        if (ans === null) unseenPool.push(ref);
        else if (ans !== q[5]) wrongPool.push(ref);
        else restPool.push(ref);
      });
    });

    const preset = PRESETS.find(p => p.id === selectedPreset) || PRESETS[1];
    let ordered;
    if (prioritizeWeak) {
      ordered = [...shuffleArr(wrongPool), ...shuffleArr(unseenPool), ...shuffleArr(restPool)];
    } else {
      ordered = shuffleArr([...wrongPool, ...unseenPool, ...restPool]);
    }
    return ordered.slice(0, Math.min(preset.count, ordered.length));
  }

  function createMockSession(label, qRefs, mins, negOn) {
    if (!qRefs || !qRefs.length) {
      showToast('No questions available for this mock');
      return;
    }
    const session = {
      id: 'mock_' + Date.now(),
      label,
      startedAt: Date.now(),
      durationSec: Math.max(60, Math.round(mins * 60)),
      useNegative: !!negOn,
      questions: qRefs,
      responses: {}, // pos -> choiceIdx
      marked: {},    // pos -> true
      visited: { 0: true },
      currentPos: 0,
      submitted: false
    };
    viewingResultId = null;
    reviewFilter = 'all';
    saveActiveMock(session);
    renderMockView();
    startMockTimer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  window.startMockWithQuestions = function(label, qRefs, mins) {
    createMockSession(label, qRefs, mins || Math.max(5, Math.ceil(qRefs.length * 1.4)), true);
    navigate('mock');
  };

  window.selectMockPreset = function(id) {
    selectedPreset = id;
    renderMockView();
  };

  window.toggleMockChapter = function(chId) {
    if (selectedChapters.includes(chId)) {
      if (selectedChapters.length === 1) {
        showToast('Keep at least 1 chapter selected');
        return;
      }
      selectedChapters = selectedChapters.filter(id => id !== chId);
    } else {
      selectedChapters = [...selectedChapters, chId];
    }
    renderMockView();
  };

  window.toggleMockPrioritize = function() {
    prioritizeWeak = !prioritizeWeak;
    renderMockView();
  };

  window.toggleMockNegative = function() {
    useNegative = !useNegative;
    renderMockView();
  };

  window.launchSelectedMock = function() {
    const preset = PRESETS.find(p => p.id === selectedPreset) || PRESETS[1];
    const qRefs = buildQuestionPool();
    const label = selectedChapters.length === CHAPTERS.length
      ? `${preset.title} (${qRefs.length} Qs)`
      : `Custom Mix (${qRefs.length} Qs)`;
    createMockSession(label, qRefs, preset.mins, useNegative);
  };

  window.resumeActiveMock = function() {
    const m = getActiveMock();
    if (!m) return renderMockView();
    viewingResultId = null;
    renderMockView();
    startMockTimer();
  };

  window.discardActiveMock = function() {
    stopMockTimer();
    saveActiveMock(null);
    showToast('Mock test discarded');
    renderMockView();
  };

  function syncMockExamInPlace(m) {
    const pos = m.currentPos;
    const picked = m.responses[pos];
    const isMarked = !!m.marked[pos];
    const ansCnt = Object.keys(m.responses).length;

    document.querySelectorAll('#mock-opts-list .opt-btn').forEach(btn => {
      btn.classList.toggle('mock-opt-sel', Number(btn.dataset.oi) === picked);
    });
    const clearBtn = document.getElementById('mock-clear-btn');
    if (clearBtn) clearBtn.disabled = picked === undefined;
    const markBtn = document.getElementById('mock-mark-btn');
    if (markBtn) {
      markBtn.classList.toggle('saved', isMarked);
      markBtn.textContent = isMarked ? '⚑ Marked' : '⚐ Mark';
    }
    const metaSub = document.getElementById('mock-q-meta-sub');
    if (metaSub) metaSub.textContent = `Q${pos + 1} of ${m.questions.length} · ${ansCnt} answered`;
    const palBtn = document.getElementById('mock-palette-btn');
    if (palBtn) palBtn.textContent = `Palette (${ansCnt}/${m.questions.length})`;
    const deskCnt = document.getElementById('mock-desk-count');
    if (deskCnt) deskCnt.textContent = `${ansCnt}/${m.questions.length}`;
    const deskPal = document.getElementById('mock-desk-palette');
    if (deskPal) deskPal.innerHTML = buildMockPaletteHtml(m);
    const mobPal = document.getElementById('mock-palette-sheet-grid');
    if (mobPal && !document.getElementById('mock-palette-sheet').classList.contains('hidden')) {
      mobPal.innerHTML = buildMockPaletteHtml(m);
    }
  }

  window.selectMockOption = function(choiceIdx) {
    const m = getActiveMock();
    if (!m) return;
    m.responses[m.currentPos] = choiceIdx;
    m.visited[m.currentPos] = true;
    saveActiveMock(m);
    syncMockExamInPlace(m);
  };

  window.clearMockResponse = function() {
    const m = getActiveMock();
    if (!m) return;
    delete m.responses[m.currentPos];
    saveActiveMock(m);
    syncMockExamInPlace(m);
  };

  window.toggleMockMark = function() {
    const m = getActiveMock();
    if (!m) return;
    if (m.marked[m.currentPos]) delete m.marked[m.currentPos];
    else m.marked[m.currentPos] = true;
    saveActiveMock(m);
    syncMockExamInPlace(m);
  };

  window.jumpMockPos = function(pos) {
    const m = getActiveMock();
    if (!m || pos < 0 || pos >= m.questions.length) return;
    m.currentPos = pos;
    m.visited[pos] = true;
    saveActiveMock(m);
    closeMockPalette();
    renderMockExam(m);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.stepMockPos = function(delta) {
    const m = getActiveMock();
    if (!m) return;
    jumpMockPos(m.currentPos + delta);
  };

  window.openMockPalette = function() {
    const m = getActiveMock();
    if (!m) return;
    const host = document.getElementById('mock-palette-sheet-grid');
    if (host) host.innerHTML = buildMockPaletteHtml(m);
    document.getElementById('mock-palette-sheet').classList.remove('hidden');
  };

  window.closeMockPalette = function() {
    const el = document.getElementById('mock-palette-sheet');
    if (el) el.classList.add('hidden');
  };

  window.toggleMockSubmitConfirm = function(show) {
    const box = document.getElementById('mock-submit-confirm');
    if (!box) return;
    const m = getActiveMock();
    if (m && show) {
      const ansCnt = Object.keys(m.responses).length;
      const unCnt = m.questions.length - ansCnt;
      const markCnt = Object.keys(m.marked).length;
      document.getElementById('mock-submit-summary').textContent =
        `Answered: ${ansCnt} · Marked for Review: ${markCnt} · Unanswered: ${unCnt}.`;
    }
    box.classList.toggle('hidden', !show);
    if (show) {
      requestAnimationFrame(() => box.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }
  };

  const cleanNum = (v) => {
    const r = Math.round(v * 100) / 100;
    return r === 0 ? 0 : r;
  };

  window.submitMockTest = function(autoSubmitted) {
    const m = getActiveMock();
    if (!m) return;
    stopMockTimer();
    const elapsed = Math.min(m.durationSec, Math.max(1, Math.floor((Date.now() - m.startedAt) / 1000)));
    let maxMarks = 0, rawScore = 0, gained = 0, lost = 0, attempted = 0, correct = 0, wrong = 0;
    const perCh = {};

    m.questions.forEach((ref, pos) => {
      const q = BANK[ref.chId][ref.origIdx];
      const marks = qMarks(q[1]);
      maxMarks += marks;
      if (!perCh[ref.chId]) perCh[ref.chId] = { total: 0, correct: 0, wrong: 0, skipped: 0 };
      perCh[ref.chId].total++;

      const picked = m.responses[pos];
      if (picked === undefined) {
        perCh[ref.chId].skipped++;
        return;
      }
      attempted++;
      if (picked === q[5]) {
        correct++;
        gained += marks;
        rawScore += marks;
        perCh[ref.chId].correct++;
      } else {
        wrong++;
        const pen = m.useNegative ? negPenalty(q[1]) : 0;
        lost += pen;
        rawScore -= pen;
        perCh[ref.chId].wrong++;
      }
    });

    const record = {
      id: m.id,
      date: new Date().toISOString(),
      label: m.label,
      total: m.questions.length,
      attempted,
      correct,
      wrong,
      skipped: m.questions.length - attempted,
      score: cleanNum(rawScore),
      maxMarks,
      gained: cleanNum(gained),
      lost: cleanNum(lost),
      pct: maxMarks ? Math.round((Math.max(0, rawScore) / maxMarks) * 100) : 0,
      acc: attempted ? Math.round((correct / attempted) * 100) : 0,
      timeSec: elapsed,
      useNegative: m.useNegative,
      perCh,
      questions: m.questions,
      responses: m.responses
    };

    extras.mockHistory = [record, ...(extras.mockHistory || [])].slice(0, 20);
    extras.mockActive = null;
    saveExtras();
    viewingResultId = record.id;
    reviewFilter = 'all';
    showToast(autoSubmitted ? 'Time up! Test auto-submitted' : 'Mock test submitted ✓');
    renderMockView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.openMockHistoryResult = function(id) {
    viewingResultId = id;
    reviewFilter = 'all';
    renderMockView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.closeMockResult = function() {
    viewingResultId = null;
    renderMockView();
  };

  window.setMockReviewFilter = function(f) {
    reviewFilter = f;
    renderMockView();
  };

  function buildMockPaletteHtml(m) {
    return m.questions.map((_, pos) => {
      const cls = [
        'm-dot tabular-nums',
        m.responses[pos] !== undefined ? 'ans' : '',
        m.marked[pos] ? 'rev' : '',
        pos === m.currentPos ? 'cur' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${cls}" onclick="jumpMockPos(${pos})">${pos + 1}</button>`;
    }).join('');
  }

  function renderMockLobby(host) {
    const active = getActiveMock();
    const resumeHtml = active ? `
      <div class="cloud-banner" style="margin:14px 0">
        <div>
          <div class="cloud-banner-title">Resume: ${active.label}</div>
          <div class="cloud-banner-sub tabular-nums">${Object.keys(active.responses).length}/${active.questions.length} answered · Timer running</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button class="btn-soft" style="min-height:36px;padding:0 10px;color:var(--error);background:var(--error-soft)" onclick="discardActiveMock()">Discard</button>
          <button class="cloud-banner-cta" onclick="resumeActiveMock()">Resume →</button>
        </div>
      </div>` : '';

    const presetsHtml = PRESETS.map(p => `
      <button class="preset-card ${selectedPreset === p.id ? 'selected' : ''}" onclick="selectMockPreset('${p.id}')">
        <span class="preset-badge">${p.badge}</span>
        <div class="preset-title">${p.title}</div>
        <div class="preset-meta tabular-nums"><strong>${p.count} Qs</strong> · ${p.mins} min</div>
        <div class="preset-meta">${p.desc}</div>
      </button>`).join('');

    const chPills = CHAPTERS.map(ch => `
      <button class="mock-ch-pill ${selectedChapters.includes(ch.id) ? 'active' : ''}" onclick="toggleMockChapter('${ch.id}')">${ch.short}</button>`).join('');

    const hist = extras.mockHistory || [];
    const histHtml = hist.length ? `
      <div style="margin-top:20px">
        <h3 style="font-family:'Fraunces',serif;font-size:1.08rem;margin:0 0 6px">Past Mock History</h3>
        ${hist.slice(0, 6).map(h => `
          <div class="history-item">
            <div>
              <strong>${h.label}</strong>
              <div style="font-size:0.74rem;color:var(--muted-foreground)">${new Date(h.date).toLocaleDateString()} · ${h.correct}✓ ${h.wrong}✗ ${h.skipped} skipped · ${fmtClock(h.timeSec)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <span class="tabular-nums" style="font-weight:800;color:var(--primary)">${h.score}/${h.maxMarks}</span>
              <button class="btn-soft" style="min-height:34px;padding:0 10px" onclick="openMockHistoryResult('${h.id}')">Review</button>
            </div>
          </div>`).join('')}
      </div>` : '';

    host.innerHTML = `
      <div class="mock-shell">
        <div class="eyebrow">CBT Exam Simulator</div>
        <h2 class="notes-h2" style="margin-top:2px">Timed IIT JAM BT Mock Test</h2>
        <p class="notes-meta" style="margin-top:6px">Practice under real clock pressure with Mark for Review, Clear Response, and authentic Section A negative marking (Easy/Med: +1 / −⅓ · Hard: +2 / −⅔).</p>
        ${resumeHtml}
        <div class="mock-presets">${presetsHtml}</div>
        <div class="mock-config-box">
          <div style="font-size:0.78rem;font-weight:700;color:var(--muted-foreground);text-transform:uppercase;letter-spacing:0.04em">Include Chapters (${selectedChapters.length}/6)</div>
          <div class="mock-ch-pills">${chPills}</div>
          <div class="toggle-row">
            <span>Prioritize Wrong &amp; Unseen Questions</span>
            <button class="switch-btn ${prioritizeWeak ? 'on' : ''}" role="switch" aria-checked="${prioritizeWeak}" onclick="toggleMockPrioritize()"><span class="switch-knob"></span></button>
          </div>
          <div class="toggle-row">
            <span>JAM Negative Marking (+1/−⅓, +2/−⅔)</span>
            <button class="switch-btn ${useNegative ? 'on' : ''}" role="switch" aria-checked="${useNegative}" onclick="toggleMockNegative()"><span class="switch-knob"></span></button>
          </div>
        </div>
        <button class="btn-primary-pill" style="width:100%;min-height:48px;justify-content:center;font-size:0.95rem" onclick="launchSelectedMock()">Start Timed Mock Test →</button>
        ${histHtml}
      </div>`;
  }

  function renderMockExam(m) {
    const host = document.getElementById('mock-view-host');
    const pos = m.currentPos;
    const ref = m.questions[pos];
    const [sub, diff, isPyq, stem, opts] = BANK[ref.chId][ref.origIdx];
    const ch = CHAPTERS.find(c => c.id === ref.chId);
    const marks = qMarks(diff);
    const pen = m.useNegative ? (diff === 'Hard' ? '−2/3' : '−1/3') : '0';
    const picked = m.responses[pos];
    const isMarked = !!m.marked[pos];
    const elapsed = Math.floor((Date.now() - m.startedAt) / 1000);
    const left = Math.max(0, m.durationSec - elapsed);
    const ansCount = Object.keys(m.responses).length;

    const optsHtml = opts.map((txt, oi) => `
      <button class="opt-btn ${picked === oi ? 'mock-opt-sel' : ''}" data-oi="${oi}" onclick="selectMockOption(${oi})">
        <span class="opt-letter">${LETTERS[oi]}</span>
        <span class="opt-text">${txt}</span>
      </button>`).join('');

    host.innerHTML = `
      <div class="exam-topbar">
        <div>
          <div style="font-size:0.75rem;color:var(--muted-foreground);font-weight:700">${m.label}</div>
          <div id="mock-q-meta-sub" class="tabular-nums" style="font-size:0.84rem;font-weight:700">Q${pos + 1} of ${m.questions.length} · ${ansCount} answered</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span id="mock-timer-readout" class="exam-timer ${left <= 60 ? 'crit' : (left <= 300 ? 'warn' : '')}">${fmtClock(left)}</span>
          <button class="btn-soft" style="min-height:36px;padding:0 12px;color:var(--primary);font-weight:800" onclick="toggleMockSubmitConfirm(true)">Submit</button>
        </div>
      </div>

      <div id="mock-submit-confirm" class="confirm-box hidden" style="background:var(--warning-soft);color:var(--foreground);border:1px solid var(--warning);margin:0 0 12px">
        <div style="min-width:0;flex:1">
          <strong>Submit this mock test?</strong>
          <div id="mock-submit-summary" style="font-size:0.78rem;color:var(--muted-foreground);margin-top:2px"></div>
        </div>
        <div style="display:flex;gap:8px;flex-shrink:0">
          <button class="btn-soft" style="min-height:36px;padding:0 12px;background:var(--card)" onclick="toggleMockSubmitConfirm(false)">Keep Going</button>
          <button class="btn-primary-pill" style="min-height:36px;padding:0 14px" onclick="submitMockTest(false)">Submit Now</button>
        </div>
      </div>

      <div class="mcq-grid is-quiz">
        <div>
          <div class="q-card">
            <div class="q-meta-row">
              <div class="q-tags">
                <span class="tag tag-num">${ch ? ch.short : ''}</span>
                <span class="tag">${sub}</span>
                <span class="tag tabular-nums">+${marks} / ${pen}</span>
                ${isPyq ? '<span class="tag tag-pyq">PYQ Concept</span>' : ''}
              </div>
              <button id="mock-mark-btn" class="save-btn ${isMarked ? 'saved' : ''}" onclick="toggleMockMark()">${isMarked ? '⚑ Marked' : '⚐ Mark'}</button>
            </div>
            <div class="q-stem">${stem}</div>
            <div id="mock-opts-list" class="opts-list">${optsHtml}</div>
            <div class="mock-exam-actions">
              <button class="btn-soft" style="min-height:42px;padding:0 14px" onclick="stepMockPos(-1)" ${pos === 0 ? 'disabled' : ''}>← Prev</button>
              <button id="mock-clear-btn" class="btn-soft" style="min-height:42px;padding:0 12px" onclick="clearMockResponse()" ${picked === undefined ? 'disabled' : ''}>Clear</button>
              <button id="mock-palette-btn" class="btn-soft" style="min-height:42px;padding:0 12px" onclick="openMockPalette()">Palette (${ansCount}/${m.questions.length})</button>
              <button class="btn-primary-pill" style="min-height:42px;padding:0 16px;margin-left:auto" onclick="${pos === m.questions.length - 1 ? 'toggleMockSubmitConfirm(true)' : 'stepMockPos(1)'}">${pos === m.questions.length - 1 ? 'Finish →' : 'Next →'}</button>
            </div>
          </div>
        </div>
        <aside class="palette-aside">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:0.86rem">Exam Palette</strong>
            <span id="mock-desk-count" class="tabular-nums" style="font-size:0.75rem;color:var(--muted-foreground)">${ansCount}/${m.questions.length}</span>
          </div>
          <div id="mock-desk-palette" class="mock-dot-grid">${buildMockPaletteHtml(m)}</div>
          <div class="legend-row" style="margin-top:12px">
            <span class="leg-item"><span class="leg-sw" style="background:var(--primary)"></span>Answered</span>
            <span class="leg-item"><span class="leg-sw" style="background:var(--warning)"></span>Review</span>
            <span class="leg-item"><span class="leg-sw" style="background:var(--content);border:1px solid var(--border)"></span>Left</span>
          </div>
        </aside>
      </div>`;
    startMockTimer();
  }

  function renderMockResult(host, rec) {
    const chRows = Object.entries(rec.perCh).map(([chId, st]) => {
      const ch = CHAPTERS.find(c => c.id === chId);
      const stCol = (CH_STYLE[chId] || { color: 'var(--primary)' }).color;
      const pct = st.total ? Math.round((st.correct / st.total) * 100) : 0;
      return `
        <div class="an-ch-row">
          <div class="an-ch-top">
            <strong>${ch ? ch.name : chId}</strong>
            <span class="tabular-nums" style="font-weight:700;color:${stCol}">${st.correct}/${st.total} (${pct}%)</span>
          </div>
          <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:${stCol}"></div></div>
          <div style="font-size:0.74rem;color:var(--muted-foreground)">${st.wrong} wrong · ${st.skipped} skipped</div>
        </div>`;
    }).join('');

    const filtered = rec.questions.map((ref, pos) => ({ ref, pos, picked: rec.responses[pos], q: BANK[ref.chId][ref.origIdx] }))
      .filter(item => {
        if (reviewFilter === 'wrong') return item.picked !== undefined && item.picked !== item.q[5];
        if (reviewFilter === 'correct') return item.picked === item.q[5];
        if (reviewFilter === 'skipped') return item.picked === undefined;
        return true;
      });

    const revCards = filtered.map(item => {
      const [sub, diff, , stem, opts, correctIdx, exp] = item.q;
      const ch = CHAPTERS.find(c => c.id === item.ref.chId);
      const status = item.picked === undefined ? 'Skipped' : (item.picked === correctIdx ? 'Correct ✓' : 'Wrong ✗');
      const statusColor = item.picked === undefined ? 'var(--muted-foreground)' : (item.picked === correctIdx ? 'var(--success)' : 'var(--error)');
      const expCls = item.picked === undefined ? 'neutral' : (item.picked === correctIdx ? 'ok' : 'bad');
      return `
        <div class="rev-card">
          <div class="q-meta-row">
            <div class="q-tags">
              <span class="tag tag-num">Q${item.pos + 1}</span>
              <span class="tag">${ch ? ch.short : ''} · ${sub}</span>
              <span class="tag">${diff}</span>
            </div>
            <span style="font-size:0.75rem;font-weight:800;color:${statusColor}">${status}</span>
          </div>
          <div class="q-stem" style="font-size:0.93rem">${stem}</div>
          <div style="font-size:0.84rem;line-height:1.5;margin-top:8px">
            ${item.picked !== undefined && item.picked !== correctIdx ? `<div style="color:var(--error)">Your pick: <strong>${LETTERS[item.picked]}.</strong> ${opts[item.picked]}</div>` : ''}
            <div style="color:var(--success)">Correct: <strong>${LETTERS[correctIdx]}.</strong> ${opts[correctIdx]}</div>
          </div>
          <div class="exp-box ${expCls}" style="margin-top:10px">${exp}</div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end">
            <button class="btn-soft" style="min-height:36px;padding:0 12px" onclick="openChapterNotes('${item.ref.chId}')">Read ${ch ? ch.short : ''} Notes →</button>
          </div>
        </div>`;
    }).join('') || `<div class="empty-state"><div>No questions in this filter.</div></div>`;

    host.innerHTML = `
      <div class="mock-shell">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px">
          <div>
            <div class="eyebrow">Mock Scorecard</div>
            <h2 class="notes-h2" style="margin-top:2px">${rec.label}</h2>
          </div>
          <button class="btn-soft" style="min-height:38px;padding:0 14px" onclick="closeMockResult()">← New Mock</button>
        </div>

        <div class="score-hero">
          <div>
            <div class="score-big tabular-nums">${rec.score} <span style="font-size:1.1rem;color:var(--muted-foreground)">/ ${rec.maxMarks}</span></div>
            <div style="font-size:0.82rem;color:var(--muted-foreground);margin-top:4px">${rec.useNegative ? 'JAM negative marking applied' : 'No negative marking'} · Time: ${fmtClock(rec.timeSec)}</div>
          </div>
          <div class="metric-strip" style="margin:0;flex:1 1 240px;min-width:min(100%,240px);border:none;padding:0">
            <div class="metric-cell"><div class="metric-val tabular-nums" style="color:var(--success)">${rec.correct}</div><div class="metric-lbl">Correct</div></div>
            <div class="metric-cell"><div class="metric-val tabular-nums" style="color:var(--error)">${rec.wrong}</div><div class="metric-lbl">Wrong</div></div>
            <div class="metric-cell"><div class="metric-val tabular-nums">${rec.skipped}</div><div class="metric-lbl">Skipped</div></div>
            <div class="metric-cell"><div class="metric-val tabular-nums">${rec.acc}%</div><div class="metric-lbl">Accuracy</div></div>
          </div>
        </div>
        ${rec.useNegative ? `<div class="callout callout-trap" style="margin:0 0 14px">Marks gained: <strong>+${rec.gained}</strong> · Lost to negative marking: <strong>${rec.lost > 0 ? '−' + rec.lost : '0'}</strong>. <em>In real JAM Section A, skipping an unsure guess often beats risking −⅓ or −⅔!</em></div>` : ''}

        <h3 style="font-family:'Fraunces',serif;font-size:1.05rem;margin:0 0 8px">Chapter Breakdown</h3>
        <div style="display:grid;gap:8px;margin-bottom:18px">${chRows}</div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <h3 style="font-family:'Fraunces',serif;font-size:1.05rem;margin:0">Solution Review</h3>
          <div class="prio-pills">
            <button class="prio-pill ${reviewFilter === 'all' ? 'active' : ''}" onclick="setMockReviewFilter('all')">All (${rec.total})</button>
            <button class="prio-pill ${reviewFilter === 'wrong' ? 'active' : ''}" onclick="setMockReviewFilter('wrong')">Wrong (${rec.wrong})</button>
            <button class="prio-pill ${reviewFilter === 'correct' ? 'active' : ''}" onclick="setMockReviewFilter('correct')">Correct (${rec.correct})</button>
            <button class="prio-pill ${reviewFilter === 'skipped' ? 'active' : ''}" onclick="setMockReviewFilter('skipped')">Skipped (${rec.skipped})</button>
          </div>
        </div>
        <div style="display:grid;gap:12px">${revCards}</div>
      </div>`;
  }

  window.renderMockView = function() {
    const host = document.getElementById('mock-view-host');
    if (!host) return;
    if (viewingResultId) {
      const rec = (extras.mockHistory || []).find(h => h.id === viewingResultId);
      if (rec) { stopMockTimer(); renderMockResult(host, rec); return; }
      viewingResultId = null;
    }
    const active = getActiveMock();
    if (active && !active.submitted) {
      renderMockExam(active);
      return;
    }
    stopMockTimer();
    renderMockLobby(host);
  };

  window.stopMockTimerIfHidden = stopMockTimer;
})();
