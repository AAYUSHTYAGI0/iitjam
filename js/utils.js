/* BioPrep JAM 2027 BT — Shared Safe Utilities (Zero Duplication) */
(function initBioUtils() {
  const SAFE_ID_RE = /^[a-zA-Z0-9_:-]{1,64}$/;
  const HTML_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  window.JAM_EXAM_DATE_ISO = '2027-02-14T14:30:00+05:30';

  window.escHtml = function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => HTML_MAP[c]);
  };

  window.safeId = function safeId(id) {
    const s = String(id == null ? '' : id);
    return SAFE_ID_RE.test(s) ? s : '';
  };

  window.safeExternalUrl = function safeExternalUrl(url) {
    try {
      const parsed = new URL(String(url || ''));
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (_) {}
    return '#';
  };

  window.isSafeKey = function isSafeKey(k) {
    return k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
  };

  window.fmtClock = function fmtClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  window.isExamAnswered = function isExamAnswered(val) {
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  };

  window.isSameSet = function isSameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    const sa = [...new Set(a)].sort((x, y) => x - y);
    const sb = [...new Set(b)].sort((x, y) => x - y);
    return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
  };

  window.applyNatKey = function applyNatKey(inputEl, key, onChange) {
    if (!inputEl) return;
    let v = inputEl.value || '';
    if (key === 'CLR') v = '';
    else if (key === 'BS') v = v.slice(0, -1);
    else if (key === '-') v = v.startsWith('-') ? v.slice(1) : '-' + v;
    else if (key === '.') { if (!v.includes('.')) v = (v === '' || v === '-' ? v + '0' : v) + '.'; }
    else if (/^[0-9]$/.test(key)) v += key;
    inputEl.value = v;
    if (typeof onChange === 'function') onChange(v);
  };
})();
