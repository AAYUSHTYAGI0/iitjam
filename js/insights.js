/* BioPrep JAM 2027 BT — Progress Analytics & Cross-Chapter Mistake Notebook */
(function initInsightsModule() {
  let reviewTab = 'mistakes'; // 'mistakes' | 'saved'
  let reviewChapter = 'all';
  let hideFixed = true;
  let retryPicks = {}; // "chId:origIdx" -> choiceIdx

  function todayKey(offsetDays) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function computeStreak() {
    const log = (extras && extras.dailyLog) || {};
    let streak = 0;
    const today = todayKey(0);
    const startOffset = (log[today] || 0) > 0 ? 0 : -1;
    for (let i = startOffset; i >= -365; i--) {
      if ((log[todayKey(i)] || 0) > 0) streak++;
      else break;
    }
    return streak;
  }

  function collectCrossChapterItems() {
    const mistakes = [];
    const saved = [];
    const fixedMap = (extras && extras.mistakeFixed) || {};
    CHAPTERS.forEach(ch => {
      const list = BANK[ch.id] || [];
      list.forEach((q, idx) => {
        const ans = getAnswer(ch.id, idx);
        const bm = isBookmarked(ch.id, idx);
        const key = `${ch.id}:${idx}`;
        if (ans !== null && ans !== q[5]) {
          mistakes.push({ chId: ch.id, chName: ch.name, chShort: ch.short, origIdx: idx, key, q, userAns: ans, fixed: !!fixedMap[key] });
        }
        if (bm) {
          saved.push({ chId: ch.id, chName: ch.name, chShort: ch.short, origIdx: idx, key, q, userAns: ans, fixed: !!fixedMap[key] });
        }
      });
    });
    return { mistakes, saved };
  }

  window.getInsightsSummary = function() {
    const { mistakes, saved } = collectCrossChapterItems();
    const pendingMistakes = mistakes.filter(m => !m.fixed).length;
    const todaySolved = ((extras && extras.dailyLog) || {})[todayKey(0)] || 0;
    const streak = computeStreak();
    return { mistakesCount: mistakes.length, pendingMistakes, savedCount: saved.length, todaySolved, streak };
  };

  window.updateAppBadges = function() {
    const sum = window.getInsightsSummary();
    const bnavBadge = document.getElementById('bnav-review-badge');
    if (bnavBadge) {
      bnavBadge.textContent = sum.pendingMistakes > 99 ? '99+' : String(sum.pendingMistakes);
      bnavBadge.classList.toggle('hidden', sum.pendingMistakes === 0);
    }
    const qRev = document.getElementById('qt-review-count');
    if (qRev) {
      qRev.textContent = sum.pendingMistakes > 0 ? `${sum.pendingMistakes} wrong` : `${sum.savedCount} saved`;
      qRev.classList.toggle('alert', sum.pendingMistakes > 0);
      qRev.classList.toggle('good', sum.pendingMistakes === 0);
    }
    const qMock = document.getElementById('qt-mock-count');
    if (qMock) {
      const n = (extras.mockHistory || []).length;
      qMock.textContent = extras.mockActive ? 'Resume' : (n ? `${n} done` : 'Timed');
    }
    const qAna = document.getElementById('qt-analytics-count');
    if (qAna) {
      qAna.textContent = sum.streak > 0 ? `🔥 ${sum.streak}d` : `${sum.todaySolved} today`;
    }
    const qPyq = document.getElementById('qt-pyq-count');
    if (qPyq) {
      const pn = (extras.pyqHistory || []).length;
      qPyq.textContent = extras.pyqActive ? 'Resume' : (pn ? `${pn} done` : '20 yrs');
    }
  };

  window.setDailyGoal = function(goal) {
    extras.dailyGoal = goal;
    saveExtras();
    renderAnalyticsView();
    showToast(`Daily goal set to ${goal} MCQs`);
  };

  window.drillSubtopic = function(chId, subtopic) {
    openChapterMcq(chId, { search: subtopic });
  };

  window.drillWrongChapter = function(chId) {
    openChapterMcq(chId, { status: 'wrong' });
  };

  window.renderAnalyticsView = function() {
    const host = document.getElementById('analytics-view-host');
    if (!host) return;

    let totQ = 0, totAtt = 0, totCor = 0, totRev = 0;
    const subStats = {};
    const chRows = CHAPTERS.map(ch => {
      const s = computeStats(ch.id);
      totQ += s.total; totAtt += s.attempted; totCor += s.correct;
      if (state.revised[ch.id]) totRev++;

      (BANK[ch.id] || []).forEach((q, idx) => {
        const sk = `${ch.id}|||${q[0]}`;
        if (!subStats[sk]) subStats[sk] = { chId: ch.id, chShort: ch.short, sub: q[0], total: 0, att: 0, cor: 0, wrong: 0 };
        subStats[sk].total++;
        const a = getAnswer(ch.id, idx);
        if (a !== null) {
          subStats[sk].att++;
          if (a === q[5]) subStats[sk].cor++;
          else subStats[sk].wrong++;
        }
      });

      const cov = s.total ? Math.round((s.attempted / s.total) * 100) : 0;
      const acc = s.attempted ? Math.round((s.correct / s.attempted) * 100) : 0;
      const stCol = (CH_STYLE[ch.id] || { color: 'var(--primary)' }).color;
      return `
        <div class="an-ch-row">
          <div class="an-ch-top">
            <strong>${ch.name}</strong>
            <span class="tabular-nums" style="font-size:0.78rem;font-weight:700;color:${stCol}">${s.attempted}/${s.total} · ${s.attempted ? acc + '% acc' : 'Not started'}</span>
          </div>
          <div class="prog-track"><div class="prog-fill" style="width:${cov}%;background:${stCol}"></div></div>
          <div class="an-ch-actions">
            <button class="btn-soft" style="min-height:34px;padding:0 10px" onclick="openChapterMcq('${ch.id}')">Practice</button>
            <button class="btn-soft" style="min-height:34px;padding:0 10px" onclick="openChapterNotes('${ch.id}')">Notes</button>
            ${s.wrong > 0 ? `<button class="btn-soft" style="min-height:34px;padding:0 10px;color:var(--error);background:var(--error-soft)" onclick="drillWrongChapter('${ch.id}')">Drill ${s.wrong} Wrong</button>` : ''}
          </div>
        </div>`;
    }).join('');

    const coveragePct = totQ ? Math.round((totAtt / totQ) * 100) : 0;
    const accPct = totAtt ? Math.round((totCor / totAtt) * 100) : 0;
    const readiness = totAtt ? Math.round(coveragePct * 0.5 + accPct * 0.5) : 0;
    const examDays = Math.max(1, Math.ceil((new Date('2027-02-14T14:30:00+05:30').getTime() - Date.now()) / 86400000));
    const pacePerDay = Math.max(1, Math.ceil((totQ - totAtt) / examDays));

    const goal = extras.dailyGoal || 25;
    const log = extras.dailyLog || {};
    const todaySolved = log[todayKey(0)] || 0;
    const streak = computeStreak();
    const goalCirc = 2 * Math.PI * 30;
    const goalFrac = Math.min(1, todaySolved / goal);

    // 7-day SVG bars
    const days = [];
    for (let i = -6; i <= 0; i++) {
      const k = todayKey(i);
      const dObj = new Date();
      dObj.setDate(dObj.getDate() + i);
      days.push({ label: dObj.toLocaleDateString([], { weekday: 'short' }).slice(0, 2), count: log[k] || 0, isToday: i === 0 });
    }
    const maxDay = Math.max(goal, ...days.map(d => d.count), 5);
    const barsSvg = days.map((d, idx) => {
      const x = 18 + idx * 44;
      const barH = Math.max(4, Math.round((d.count / maxDay) * 76));
      const y = 94 - barH;
      const fill = d.isToday ? 'var(--primary)' : (d.count > 0 ? 'var(--chart-2)' : 'var(--content)');
      return `
        <rect x="${x}" y="${y}" width="26" height="${barH}" rx="6" fill="${fill}" />
        <text x="${x + 13}" y="${y - 5}" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="700">${d.count}</text>
        <text x="${x + 13}" y="114" text-anchor="middle" fill="${d.isToday ? 'var(--foreground)' : 'var(--muted-foreground)'}" font-size="12" font-weight="${d.isToday ? '800' : '600'}">${d.label}</text>`;
    }).join('');

    const weakList = Object.values(subStats)
      .filter(s => s.att > 0 && (s.wrong > 0 || (s.cor / s.att) < 0.75))
      .sort((a, b) => (a.cor / a.att) - (b.cor / b.att) || b.wrong - a.wrong)
      .slice(0, 6);

    const loggedSum = Object.values(log).reduce((sum, n) => sum + (Number(n) || 0), 0);
    const chartSub = loggedSum < totAtt
      ? 'MCQs solved each day (daily log starts from today)'
      : 'MCQs solved each day on this device';

    const weakHtml = weakList.length
      ? weakList.map(w => {
          const pct = Math.round((w.cor / w.att) * 100);
          const safeSub = w.sub.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          return `
            <div class="weak-row">
              <div style="min-width:0;flex:1">
                <div class="weak-name">${w.sub} <span style="font-weight:500;color:var(--muted-foreground)">· ${w.chShort}</span></div>
                <div class="weak-meta tabular-nums">${w.wrong} wrong out of ${w.att} attempted (${pct}% accuracy)</div>
              </div>
              <button class="btn-soft js-drill-sub" style="min-height:34px;padding:0 11px;color:var(--error);background:var(--error-soft)" data-ch="${w.chId}" data-sub="${safeSub}">Drill →</button>
            </div>`;
        }).join('')
      : `<div class="an-sub" style="margin:0">${totAtt ? 'Awesome — no weak subtopics yet! Keep solving more chapters.' : 'Solve a few MCQs first and your weakest subtopics will appear here automatically.'}</div>`;

    host.innerHTML = `
      <div class="an-hero-grid">
        <div class="an-card">
          <div class="eyebrow">Exam Readiness</div>
          <div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:10px;margin:4px 0 8px">
            <span class="score-big tabular-nums">${readiness}%</span>
            <span style="font-size:0.82rem;color:var(--muted-foreground)">${totAtt}/${totQ} solved · ${totRev}/${CHAPTERS.length} revised</span>
          </div>
          <div class="prog-track" style="height:8px;margin-bottom:10px"><div class="prog-fill" style="width:${readiness}%;background:var(--primary)"></div></div>
          <div style="font-size:0.8rem;color:var(--muted-foreground);line-height:1.45">
            Accuracy: <strong style="color:var(--foreground)">${totAtt ? accPct + '%' : '—'}</strong> · Coverage: <strong style="color:var(--foreground)">${coveragePct}%</strong><br/>
            Pace needed to finish all 330 before Feb 14: <strong style="color:var(--primary)">~${pacePerDay} new Qs/day</strong>
          </div>
        </div>

        <div class="an-card">
          <div class="eyebrow">Daily Goal &amp; Streak</div>
          <div class="streak-row" style="margin-top:6px">
            <div style="position:relative;width:72px;height:72px;flex-shrink:0">
              <svg viewBox="0 0 72 72" width="72" height="72">
                <circle cx="36" cy="36" r="30" fill="none" stroke="var(--content)" stroke-width="6"/>
                <circle cx="36" cy="36" r="30" fill="none" stroke="var(--success)" stroke-width="6" stroke-linecap="round" transform="rotate(-90 36 36)" stroke-dasharray="${goalCirc.toFixed(1)}" stroke-dashoffset="${(goalCirc * (1 - goalFrac)).toFixed(1)}"/>
              </svg>
              <div class="tabular-nums" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.9rem">${todaySolved}/${goal}</div>
            </div>
            <div style="min-width:0">
              <div style="font-size:1.1rem;font-weight:800">🔥 ${streak}-day streak</div>
              <div style="font-size:0.78rem;color:var(--muted-foreground)">${todaySolved >= goal ? 'Daily goal hit! Amazing!' : `${goal - todaySolved} more today to hit goal`}</div>
            </div>
          </div>
          <div class="goal-pills">
            ${[15, 25, 40, 60].map(g => `<button class="goal-pill ${goal === g ? 'active' : ''}" onclick="setDailyGoal(${g})">${g}/day</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="info-grid" style="margin-bottom:16px">
        <div class="an-card">
          <h3>Last 7 Days Activity</h3>
          <p class="an-sub">${chartSub}</p>
          <svg viewBox="0 0 336 126" style="width:100%;height:auto;display:block" role="img" aria-label="Last 7 days MCQ activity">
            ${barsSvg}
          </svg>
        </div>
        <div class="an-card">
          <h3>Weakest Subtopics</h3>
          <p class="an-sub">Ranked by lowest accuracy so you revise highest-ROI gaps first</p>
          <div style="display:grid;gap:8px">${weakHtml}</div>
        </div>
      </div>

      <div class="an-card">
        <h3>Chapter-by-Chapter Mastery</h3>
        <p class="an-sub">Live breakdown synced directly with your solved MCQs &amp; revised notes</p>
        <div style="display:grid;gap:9px">${chRows}</div>
      </div>`;

    host.querySelectorAll('.js-drill-sub').forEach(btn => {
      btn.addEventListener('click', () => window.drillSubtopic(btn.dataset.ch, btn.dataset.sub));
    });
  };

  /* Mistake Notebook & Saved Revision Deck */
  window.setReviewTab = function(tab) {
    reviewTab = tab;
    renderReviewView();
  };

  window.setReviewChapter = function(chId) {
    reviewChapter = chId;
    renderReviewView();
  };

  window.toggleHideFixed = function() {
    hideFixed = !hideFixed;
    renderReviewView();
  };

  window.retryMistakeOption = function(key, choiceIdx, correctIdx) {
    retryPicks[key] = choiceIdx;
    if (choiceIdx === correctIdx) {
      extras.mistakeFixed = extras.mistakeFixed || {};
      extras.mistakeFixed[key] = true;
      saveExtras();
      window.updateAppBadges();
      showToast('Nailed it! Marked Fixed ✓');
    } else {
      showToast('Check the explanation below');
    }
    renderReviewView();
  };

  window.unfixMistake = function(key) {
    if (extras.mistakeFixed) delete extras.mistakeFixed[key];
    delete retryPicks[key];
    saveExtras();
    window.updateAppBadges();
    renderReviewView();
  };

  window.launchMistakeMock = function() {
    const { mistakes } = collectCrossChapterItems();
    const pending = mistakes.filter(m => !m.fixed && (reviewChapter === 'all' || m.chId === reviewChapter));
    const list = (pending.length ? pending : mistakes).slice(0, 30).map(m => ({ chId: m.chId, origIdx: m.origIdx }));
    if (!list.length) {
      showToast('No mistakes to test — great job!');
      return;
    }
    window.startMockWithQuestions(`Mistake Recovery (${list.length} Qs)`, list, Math.max(5, Math.ceil(list.length * 1.4)));
  };

  window.renderReviewView = function() {
    const host = document.getElementById('review-view-host');
    if (!host) return;
    const { mistakes, saved } = collectCrossChapterItems();
    const pendingCount = mistakes.filter(m => !m.fixed).length;

    const baseList = reviewTab === 'mistakes' ? mistakes : saved;
    const items = baseList.filter(it => {
      if (reviewChapter !== 'all' && it.chId !== reviewChapter) return false;
      if (reviewTab === 'mistakes' && hideFixed && it.fixed && retryPicks[it.key] === undefined) return false;
      return true;
    });

    const chChips = [
      `<button class="ch-chip ${reviewChapter === 'all' ? 'active' : ''}" onclick="setReviewChapter('all')"><span>All</span><span class="ch-chip-count tabular-nums">${baseList.length}</span></button>`,
      ...CHAPTERS.map(ch => {
        const c = baseList.filter(x => x.chId === ch.id).length;
        return `<button class="ch-chip ${reviewChapter === ch.id ? 'active' : ''}" onclick="setReviewChapter('${ch.id}')"><span>${ch.short}</span><span class="ch-chip-count tabular-nums">${c}</span></button>`;
      })
    ].join('');

    const cardsHtml = items.length ? items.map(it => {
      const [sub, diff, isPyq, stem, opts, correctIdx, exp] = it.q;
      const pick = retryPicks[it.key];
      const revealed = pick !== undefined || (reviewTab === 'saved' && it.userAns !== null);
      const activePick = pick !== undefined ? pick : (reviewTab === 'saved' ? it.userAns : null);
      const optsHtml = opts.map((txt, oi) => {
        let cls = 'opt-btn';
        if (revealed) {
          if (oi === correctIdx) cls += ' is-correct';
          else if (oi === activePick && activePick !== correctIdx) cls += ' is-wrong';
          else cls += ' is-dim';
        }
        return `<button class="${cls}" ${reviewTab === 'mistakes' && pick === undefined ? `onclick="retryMistakeOption('${it.key}', ${oi}, ${correctIdx})"` : 'disabled'}>
          <span class="opt-letter">${LETTERS[oi]}</span>
          <span class="opt-text">${txt}</span>
        </button>`;
      }).join('');

      const expCls = activePick === null ? 'neutral' : (activePick === correctIdx ? 'ok' : 'bad');

      return `
        <div class="rev-card">
          <div class="q-meta-row">
            <div class="q-tags">
              <span class="tag tag-num">${it.chShort}</span>
              <span class="tag">${sub}</span>
              <span class="tag">${diff}</span>
              ${isPyq ? '<span class="tag tag-pyq">PYQ</span>' : ''}
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              ${it.fixed ? `<span class="rev-fixed-badge">Fixed ✓</span>` : ''}
              <button class="save-btn ${isBookmarked(it.chId, it.origIdx) ? 'saved' : ''}" onclick="toggleBookmark('${it.chId}', ${it.origIdx});renderReviewView()">${isBookmarked(it.chId, it.origIdx) ? '★' : '☆'}</button>
            </div>
          </div>
          <div class="q-stem" style="font-size:0.94rem">${stem}</div>
          <div class="opts-list">${optsHtml}</div>
          ${revealed ? `<div class="exp-box ${expCls}" style="margin-top:10px">${exp}</div>` : `<div style="font-size:0.76rem;color:var(--muted-foreground);margin-top:8px">Tap an option above to re-attempt this question!</div>`}
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:10px">
            <button class="btn-soft" style="min-height:36px;padding:0 12px" onclick="openChapterNotes('${it.chId}')">Open ${it.chShort} Notes →</button>
            ${reviewTab === 'mistakes' && (it.fixed || pick !== undefined) ? `<button class="btn-soft" style="min-height:36px;padding:0 12px" onclick="unfixMistake('${it.key}')">Retry Again</button>` : ''}
          </div>
        </div>`;
    }).join('') : `
      <div class="empty-state">
        <div style="font-weight:800;font-size:1rem">${reviewTab === 'mistakes' ? (mistakes.length ? 'All caught up! 🎉' : 'No wrong answers yet!') : 'No saved stars yet'}</div>
        <div style="font-size:0.84rem;color:var(--muted-foreground)">${reviewTab === 'mistakes' ? 'Wrong answers from Practice MCQs appear here automatically for quick re-drilling.' : 'Tap ☆ Save on any tricky question to build your rapid-revision deck.'}</div>
        <button class="btn-primary-pill" onclick="navigate('mcq')">Practice MCQs →</button>
      </div>`;

    host.innerHTML = `
      <div class="seg-tabs" role="tablist">
        <button class="seg-tab ${reviewTab === 'mistakes' ? 'active' : ''}" role="tab" onclick="setReviewTab('mistakes')">
          Mistake Notebook <span class="seg-pill err tabular-nums">${pendingCount}</span>
        </button>
        <button class="seg-tab ${reviewTab === 'saved' ? 'active' : ''}" role="tab" onclick="setReviewTab('saved')">
          Saved Deck <span class="seg-pill warn tabular-nums">${saved.length}</span>
        </button>
      </div>
      <div class="chip-strip no-scrollbar" style="margin-bottom:10px">${chChips}</div>
      ${reviewTab === 'mistakes' && mistakes.length ? `
        <div class="rev-toolbar">
          <button class="prio-pill ${hideFixed ? 'active' : ''}" onclick="toggleHideFixed()">${hideFixed ? 'Showing Pending Only' : 'Showing All (incl. Fixed)'}</button>
          <button class="btn-primary-pill" style="min-height:38px;padding:0 14px;font-size:0.8rem" onclick="launchMistakeMock()">Test My Mistakes →</button>
        </div>` : ''}
      <div style="display:grid;gap:12px">${cardsHtml}</div>`;
  };
})();
