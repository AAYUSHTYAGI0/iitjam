/* BioPrep JAM 2027 BT — Global Instant Search across MCQs, Notes & Loaded PYQs */
(function initSearchModule() {
  let noteSectionsCache = null;
  let notesLoadingPromise = null;
  let lastQuery = '';
  let searchFilter = 'all'; // 'all' | 'mcq' | 'notes' | 'pyq'

  window.ensureNotesLoaded = function() {
    if (typeof NOTES_HTML !== 'undefined' && NOTES_HTML) return Promise.resolve();
    if (notesLoadingPromise) return notesLoadingPromise;
    notesLoadingPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = './js/data-notes.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        notesLoadingPromise = null;
        reject(new Error('Could not load notes'));
      };
      document.head.appendChild(s);
    });
    return notesLoadingPromise;
  };

  function getNoteSectionsIndex() {
    if (noteSectionsCache) return noteSectionsCache;
    if (typeof NOTES_HTML === 'undefined' || !NOTES_HTML) return [];
    const out = [];
    const doc = new DOMParser();
    CHAPTERS.forEach(ch => {
      const html = NOTES_HTML[ch.id] || '';
      if (!html) return;
      const parsed = doc.parseFromString(`<div>${html}</div>`, 'text/html');
      parsed.querySelectorAll('.note-sec').forEach(sec => {
        const h3 = sec.querySelector('h3');
        const title = h3 ? h3.textContent.trim() : sec.id;
        const text = (sec.textContent || '').replace(/\s+/g, ' ').trim();
        out.push({
          chId: ch.id,
          chName: ch.name,
          chShort: ch.short,
          secId: sec.id,
          prio: sec.dataset.priority || 'low',
          title,
          text,
          hay: (ch.name + ' ' + title + ' ' + text).toLowerCase()
        });
      });
    });
    noteSectionsCache = out;
    return out;
  }

  function snippetAround(text, q) {
    const lo = text.toLowerCase();
    const idx = lo.indexOf(q);
    if (idx === -1) return escHtml(text.slice(0, 110)) + (text.length > 110 ? '…' : '');
    const start = Math.max(0, idx - 38);
    const end = Math.min(text.length, idx + q.length + 72);
    const raw = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    const safe = escHtml(raw);
    const qEsc = escHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(`(${qEsc})`, 'ig'), '<mark class="srch-hl">$1</mark>');
  }

  function renderResults(rawQ) {
    const host = document.getElementById('search-results-host');
    if (!host) return;
    const q = (rawQ || '').trim().toLowerCase();
    lastQuery = q;

    if (q.length < 2) {
      host.innerHTML = `
        <div class="srch-empty">
          <div style="font-weight:700;margin-bottom:6px">Search across 330 MCQs, 6 Notes chapters &amp; PYQs</div>
          <div style="font-size:0.78rem;color:var(--muted-foreground)">Try: <code>IgG</code>, <code>phytochrome</code>, <code>BLOSUM</code>, <code>GPCR</code>, <code>Ti plasmid</code>, <code>apoptosis</code></div>
          <div class="srch-chips">
            ${['IgG', 'GPCR', 'phytochrome', 'Ti plasmid', 'BLOSUM', 'apoptosis', 'nephron'].map(term =>
              `<button type="button" class="mini-pill" onclick="setGlobalSearchQuery('${term}')">${term}</button>`
            ).join('')}
          </div>
        </div>`;
      return;
    }

    const qRaw = (rawQ || '').trim();
    const qEsc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRe = new RegExp(`\\b${qEsc}\\b`, 'i');
    const exactCaseRe = new RegExp(`\\b${qRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    const matchBonus = (text) => {
      if (!text) return 0;
      if (exactCaseRe.test(text)) return 10;
      if (wordRe.test(text)) return 6;
      if (text.toLowerCase().includes(q)) return 1;
      return 0;
    };

    const hits = [];

    if (searchFilter === 'all' || searchFilter === 'mcq') {
      if (typeof BANK !== 'undefined') {
        CHAPTERS.forEach(ch => {
          const list = BANK[ch.id] || [];
          list.forEach((item, idx) => {
            const hay = item[0] + ' ' + item[3] + ' ' + item[4].join(' ') + ' ' + item[6];
            const score = matchBonus(item[0]) * 2 + matchBonus(item[3]) * 2 + matchBonus(hay);
            if (score > 0) {
              hits.push({
                kind: 'mcq',
                score,
                chId: ch.id,
                chShort: ch.short,
                sub: item[0],
                diff: item[1],
                origIdx: idx,
                title: item[3],
                snippetSource: item[3] + ' — ' + item[6]
              });
            }
          });
        });
      }
    }

    if (searchFilter === 'all' || searchFilter === 'notes') {
      const secs = getNoteSectionsIndex();
      secs.forEach(sec => {
        const hay = sec.chName + ' ' + sec.title + ' ' + sec.text;
        const score = matchBonus(sec.title) * 3 + matchBonus(hay);
        if (score > 0) {
          hits.push({
            kind: 'notes',
            score,
            chId: sec.chId,
            chShort: sec.chShort,
            secId: sec.secId,
            prio: sec.prio,
            title: sec.title,
            snippetSource: sec.text
          });
        }
      });
    }

    if (searchFilter === 'all' || searchFilter === 'pyq') {
      const cache = window.__PYQ_DATA || {};
      Object.keys(cache).forEach(yr => {
        const paper = cache[yr];
        if (!paper || !paper.questions) return;
        paper.questions.forEach(pq => {
          const hay = pq.s + ' ' + pq.q + ' ' + (pq.o || []).join(' ');
          const score = matchBonus(pq.q) * 2 + matchBonus(hay);
          if (score > 0) {
            hits.push({
              kind: 'pyq',
              score,
              year: Number(yr),
              qNum: pq.n,
              qType: pq.t,
              subj: pq.s,
              title: `JAM ${yr} Q.${pq.n} (${pq.t}) — ${pq.q}`,
              snippetSource: pq.q
            });
          }
        });
      });
    }

    hits.sort((a, b) => b.score - a.score);
    const shown = hits.slice(0, 35);

    if (!shown.length) {
      host.innerHTML = `<div class="srch-empty">No matches for <strong>"${escHtml(rawQ)}"</strong>.<br/><span style="font-size:0.78rem;color:var(--muted-foreground)">Try a shorter keyword or open a PYQ paper to include its questions in search.</span></div>`;
      return;
    }

    const notesReady = typeof NOTES_HTML !== 'undefined' && !!NOTES_HTML;
    host.innerHTML = `
      <div class="srch-meta tabular-nums">${hits.length} result${hits.length === 1 ? '' : 's'}${hits.length > 35 ? ' (showing top 35)' : ''}${!notesReady ? ' · Loading notes…' : ''}</div>
      ${shown.map(h => {
        if (h.kind === 'notes') {
          const pr = h.prio === 'high' ? '🔥 HIGH' : (h.prio === 'med' ? 'MED' : 'LOW');
          return `<button type="button" class="srch-row js-srch-hit" data-kind="notes" data-ch="${escHtml(h.chId)}" data-sec="${escHtml(h.secId)}">
            <div class="srch-row-top"><span class="tag" style="background:var(--success-soft);color:var(--success)">NOTE · ${escHtml(h.chShort)}</span><span class="tag">${pr}</span></div>
            <div class="srch-row-title">${snippetAround(h.title, q)}</div>
            <div class="srch-row-sub">${snippetAround(h.snippetSource, q)}</div>
          </button>`;
        }
        if (h.kind === 'pyq') {
          return `<button type="button" class="srch-row js-srch-hit" data-kind="pyq" data-year="${Number(h.year) || 0}">
            <div class="srch-row-top"><span class="tag tag-pyq">PYQ ${Number(h.year) || 0} · Q.${Number(h.qNum) || 0}</span><span class="tag">${escHtml(h.qType)} · ${escHtml(h.subj)}</span></div>
            <div class="srch-row-sub">${snippetAround(h.snippetSource, q)}</div>
          </button>`;
        }
        return `<button type="button" class="srch-row js-srch-hit" data-kind="mcq" data-ch="${escHtml(h.chId)}" data-idx="${Number(h.origIdx) || 0}">
          <div class="srch-row-top"><span class="tag" style="background:var(--primary-soft);color:var(--primary)">MCQ · ${escHtml(h.chShort)}</span><span class="tag">${escHtml(h.sub)} · ${escHtml(h.diff)}</span></div>
          <div class="srch-row-sub">${snippetAround(h.title, q)}</div>
        </button>`;
      }).join('')}`;

    host.querySelectorAll('.js-srch-hit').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.kind;
        if (k === 'notes') window.jumpFromSearchNote(btn.dataset.ch, btn.dataset.sec);
        else if (k === 'pyq') window.jumpFromSearchPyq(Number(btn.dataset.year));
        else window.jumpFromSearchMcq(btn.dataset.ch, Number(btn.dataset.idx));
      });
    });
  }

  window.setGlobalSearchFilter = function(f) {
    searchFilter = f;
    document.querySelectorAll('.srch-tab').forEach(b => b.classList.toggle('active', b.dataset.sf === f));
    const inp = document.getElementById('global-search-input');
    renderResults(inp ? inp.value : lastQuery);
  };

  window.setGlobalSearchQuery = function(term) {
    const inp = document.getElementById('global-search-input');
    if (inp) { inp.value = term; inp.focus(); }
    renderResults(term);
  };

  window.onGlobalSearchInput = function(val) {
    renderResults(val);
  };

  window.jumpFromSearchMcq = function(chId, origIdx) {
    closeGlobalSearch();
    // Ensure we land directly on that question index inside the chapter order
    state.mcqChapter = chId;
    const order = getOrder(chId);
    const pos = order.indexOf(origIdx);
    state.chapterPos = state.chapterPos || {};
    state.chapterPos[chId] = pos >= 0 ? pos : 0;
    state.currentIdx = state.chapterPos[chId];
    state.mcqLayout = 'quiz';
    ['d-filter-status', 'm-filter-status'].forEach(id => { const el = document.getElementById(id); if (el) el.value = 'all'; });
    ['d-filter-diff', 'm-filter-diff'].forEach(id => { const el = document.getElementById(id); if (el) el.value = 'all'; });
    ['d-filter-search', 'm-filter-search'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    state.lastAction = { type: 'mcq', chId };
    saveState();
    navigate('mcq');
  };

  window.jumpFromSearchNote = function(chId, secId) {
    closeGlobalSearch();
    state.notesChapter = chId;
    state.notesPriority = 'all';
    state.lastAction = { type: 'notes', chId };
    saveState();
    navigate('notes');
    setTimeout(() => {
      if (typeof jumpToNoteSec === 'function') jumpToNoteSec(secId);
    }, 120);
  };

  window.jumpFromSearchPyq = function(year) {
    closeGlobalSearch();
    if (typeof window.openPyqPaper === 'function') window.openPyqPaper(year);
    else navigate('pyqs');
  };

  window.openGlobalSearch = function() {
    const dlg = document.getElementById('search-dialog');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    const inp = document.getElementById('global-search-input');
    renderResults(inp ? inp.value : '');
    if (inp) setTimeout(() => inp.focus(), 20);
    // Lazy-load notes in background so full note search works seamlessly
    window.ensureNotesLoaded().then(() => {
      if (dlg.open && inp && inp.value.trim().length >= 2) renderResults(inp.value);
    }).catch(() => {});
  };

  window.closeGlobalSearch = function() {
    const dlg = document.getElementById('search-dialog');
    if (dlg && dlg.open) dlg.close();
  };
})();
