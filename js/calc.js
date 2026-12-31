/* BioPrep JAM 2027 BT — TCS iON-Style Scientific Calculator (Safe Evaluator, No eval) */
(function initCalcModule() {
  let expr = '';
  let displayVal = '0';
  let memory = 0;
  let angleMode = 'DEG'; // 'DEG' | 'RAD'
  let justEvaluated = false;

  const isOp = (c) => ['+', '-', '*', '/', '^'].includes(c);

  function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 170) return NaN;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function toRad(x) { return angleMode === 'DEG' ? (x * Math.PI) / 180 : x; }
  function fromRad(x) { return angleMode === 'DEG' ? (x * 180) / Math.PI : x; }

  // Safe shunting-yard tokenizer + RPN evaluator (zero eval / Function)
  function tokenize(s) {
    const out = [];
    const needMul = () => {
      const prev = out[out.length - 1];
      return prev && (prev.t === 'num' || prev.t === 'post' || (prev.t === 'par' && prev.v === ')'));
    };
    let i = 0;
    const str = s.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    while (i < str.length) {
      const ch = str[i];
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        if (needMul()) out.push({ t: 'op', v: '*' });
        let num = '';
        while (i < str.length && ((str[i] >= '0' && str[i] <= '9') || str[i] === '.')) num += str[i++];
        // Scientific notation like 1.5e-3
        if (i < str.length && (str[i] === 'E' || str[i] === 'e') && /[0-9+-]/.test(str[i + 1] || '')) {
          num += str[i++];
          if (str[i] === '+' || str[i] === '-') num += str[i++];
          while (i < str.length && str[i] >= '0' && str[i] <= '9') num += str[i++];
        }
        const v = Number(num);
        if (!Number.isFinite(v)) throw new Error('Invalid number');
        out.push({ t: 'num', v });
        continue;
      }
      if (ch === 'π') { if (needMul()) out.push({ t: 'op', v: '*' }); out.push({ t: 'num', v: Math.PI }); i++; continue; }
      if (ch === 'e' && !/[a-z]/i.test(str[i + 1] || '')) { if (needMul()) out.push({ t: 'op', v: '*' }); out.push({ t: 'num', v: Math.E }); i++; continue; }
      if (/[a-z]/i.test(ch)) {
        if (needMul()) out.push({ t: 'op', v: '*' });
        let id = '';
        while (i < str.length && /[a-z0-9_]/i.test(str[i])) id += str[i++];
        out.push({ t: 'fn', v: id.toLowerCase() });
        continue;
      }
      if (ch === '(') { if (needMul()) out.push({ t: 'op', v: '*' }); out.push({ t: 'par', v: ch }); i++; continue; }
      if (ch === ')') { out.push({ t: 'par', v: ch }); i++; continue; }
      if (ch === '!') { out.push({ t: 'post', v: '!' }); i++; continue; }
      if (isOp(ch)) {
        const prev = out[out.length - 1];
        if (ch === '-' && (!prev || prev.t === 'op' || (prev.t === 'par' && prev.v === '('))) {
          out.push({ t: 'fn', v: 'neg' });
        } else {
          out.push({ t: 'op', v: ch });
        }
        i++;
        continue;
      }
      throw new Error('Bad token');
    }
    return out;
  }

  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3, neg: 4 };
  const RIGHT = { '^': true, neg: true };

  function evalSafe(input) {
    if (!input.trim()) return 0;
    const tokens = tokenize(input);
    const out = [];
    const stack = [];
    for (const tk of tokens) {
      if (tk.t === 'num') out.push(tk);
      else if (tk.t === 'fn') stack.push(tk);
      else if (tk.t === 'post') out.push(tk);
      else if (tk.t === 'op') {
        while (stack.length) {
          const top = stack[stack.length - 1];
          if (top.t === 'par') break;
          const tp = PREC[top.v] || 5;
          const cp = PREC[tk.v];
          if (tp > cp || (tp === cp && !RIGHT[tk.v])) out.push(stack.pop());
          else break;
        }
        stack.push(tk);
      } else if (tk.t === 'par' && tk.v === '(') stack.push(tk);
      else if (tk.t === 'par' && tk.v === ')') {
        while (stack.length && !(stack[stack.length - 1].t === 'par' && stack[stack.length - 1].v === '(')) {
          out.push(stack.pop());
        }
        if (!stack.length) throw new Error('Unmatched )');
        stack.pop();
        if (stack.length && stack[stack.length - 1].t === 'fn' && stack[stack.length - 1].v !== 'neg') {
          out.push(stack.pop());
        }
      }
    }
    while (stack.length) {
      const top = stack.pop();
      if (top.t === 'par') throw new Error('Unmatched (');
      out.push(top);
    }

    const st = [];
    for (const tk of out) {
      if (tk.t === 'num') { st.push(tk.v); continue; }
      if (tk.t === 'post' && tk.v === '!') {
        if (!st.length) throw new Error('Syntax');
        st.push(factorial(st.pop()));
        continue;
      }
      if (tk.t === 'fn') {
        if (!st.length) throw new Error('Syntax');
        const a = st.pop();
        const fns = {
          neg: () => -a,
          sin: () => Math.sin(toRad(a)),
          cos: () => Math.cos(toRad(a)),
          tan: () => Math.tan(toRad(a)),
          asin: () => fromRad(Math.asin(a)),
          acos: () => fromRad(Math.acos(a)),
          atan: () => fromRad(Math.atan(a)),
          ln: () => Math.log(a),
          log: () => Math.log10(a),
          sqrt: () => Math.sqrt(a),
          cbrt: () => Math.cbrt(a),
          exp: () => Math.exp(a),
          abs: () => Math.abs(a),
          inv: () => 1 / a,
          sq: () => a * a,
          cb: () => a * a * a,
          pow10: () => Math.pow(10, a)
        };
        if (!fns[tk.v]) throw new Error('Unknown fn');
        st.push(fns[tk.v]());
        continue;
      }
      if (tk.t === 'op') {
        if (st.length < 2) throw new Error('Syntax');
        const b = st.pop(), a = st.pop();
        if (tk.v === '+') st.push(a + b);
        else if (tk.v === '-') st.push(a - b);
        else if (tk.v === '*') st.push(a * b);
        else if (tk.v === '/') st.push(a / b);
        else if (tk.v === '^') st.push(Math.pow(a, b));
      }
    }
    if (st.length !== 1 || !Number.isFinite(st[0])) throw new Error('Math Error');
    return st[0];
  }

  function formatNum(v) {
    if (!Number.isFinite(v)) return 'Error';
    if (Math.abs(v) === 0) return '0';
    if (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-8) return v.toExponential(6).replace(/\.?0+e/, 'e');
    return String(Number(v.toPrecision(12)));
  }

  function updateUI() {
    const expEl = document.getElementById('calc-expr');
    const valEl = document.getElementById('calc-display');
    const memEl = document.getElementById('calc-mem-flag');
    const modeBtn = document.getElementById('calc-angle-btn');
    if (expEl) expEl.textContent = expr || '\u00A0';
    if (valEl) valEl.textContent = displayVal;
    if (memEl) memEl.classList.toggle('hidden', memory === 0);
    if (modeBtn) modeBtn.textContent = angleMode;
  }

  function autoCloseParens(s) {
    let open = 0;
    for (const c of s) { if (c === '(') open++; else if (c === ')') open--; }
    return open > 0 ? s + ')'.repeat(open) : s;
  }

  window.calcPress = function(key) {
    if (displayVal === 'Error' && !['C', 'CE'].includes(key)) {
      expr = ''; displayVal = '0'; justEvaluated = false;
    }
    if (key === 'C') {
      expr = ''; displayVal = '0'; justEvaluated = false;
    } else if (key === 'CE') {
      expr = ''; displayVal = '0';
    } else if (key === 'BACK') {
      if (justEvaluated) { expr = ''; displayVal = '0'; justEvaluated = false; }
      else { expr = expr.slice(0, -1); displayVal = expr || '0'; }
    } else if (key === 'DEG') {
      angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
    } else if (key === 'MC') {
      memory = 0;
    } else if (key === 'MR') {
      const mStr = formatNum(memory);
      expr = justEvaluated ? mStr : expr + mStr;
      displayVal = mStr; justEvaluated = false;
    } else if (key === 'M+' || key === 'M-') {
      try {
        const cur = expr ? evalSafe(autoCloseParens(expr)) : Number(displayVal) || 0;
        memory += key === 'M+' ? cur : -cur;
        showToast(key === 'M+' ? `M+ (${formatNum(memory)})` : `M− (${formatNum(memory)})`);
      } catch (_) {}
    } else if (key === '=') {
      try {
        const res = evalSafe(autoCloseParens(expr || displayVal));
        const formatted = formatNum(res);
        expr = formatted;
        displayVal = formatted;
        justEvaluated = true;
      } catch (_) {
        displayVal = 'Error';
        justEvaluated = true;
      }
    } else if (key.startsWith('fn:')) {
      const fn = key.slice(3);
      if (justEvaluated && displayVal !== 'Error') {
        expr = `${fn}(${displayVal})`;
        try {
          const r = evalSafe(expr);
          displayVal = formatNum(r);
          expr = displayVal;
          justEvaluated = true;
        } catch (_) { displayVal = 'Error'; }
      } else {
        expr += `${fn}(`;
        displayVal = expr;
        justEvaluated = false;
      }
    } else if (['+', '-', '×', '÷', '^', '!'].includes(key)) {
      if (justEvaluated) justEvaluated = false;
      if (!expr) expr = displayVal || '0';
      expr += key;
      displayVal = expr;
    } else {
      if (justEvaluated) { expr = ''; justEvaluated = false; }
      expr += key;
      displayVal = expr;
    }
    updateUI();
  };

  window.calcUseForNat = function() {
    const val = displayVal;
    if (!val || val === 'Error') return;
    const num = Number(val);
    if (!Number.isFinite(num)) return;
    const natInput = document.getElementById('exam-nat-input');
    if (natInput) {
      natInput.value = val;
      natInput.dispatchEvent(new Event('input', { bubbles: true }));
      closeCalcDialog();
      showToast(`Inserted ${val} into NAT box`);
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(() => showToast(`Copied ${val}`));
    }
  };

  window.openCalcDialog = function() {
    const dlg = document.getElementById('calc-dialog');
    if (!dlg) return;
    updateUI();
    if (!dlg.open) dlg.showModal();
  };

  window.closeCalcDialog = function() {
    const dlg = document.getElementById('calc-dialog');
    if (dlg && dlg.open) dlg.close();
  };
})();
