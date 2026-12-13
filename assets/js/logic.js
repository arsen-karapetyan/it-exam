'use strict';
/* Pure logic: validation, selection, scoring, progress model. */
const SIZE = 35, MAX = 12;

function parseBank(data) {
  const list = Array.isArray(data) ? data : data && data.questions;
  if (!Array.isArray(list)) throw new Error('bad-structure');
  const key = data.answerKey || {}, byId = new Map(); let skipped = 0;
  for (const q of list) {
    const id = q && String(q.id ?? '');
    const o = q && q.options;
    const opts = Array.isArray(o) ? o.map((t, i) => [String(i + 1), t]) : Object.entries(o || {});
    const k = key[id] ?? q?.correctAnswer ?? q?.answer;
    const ans = String(k && typeof k === 'object' ? k.answer : k);
    if (!id || byId.has(id) || typeof q.question !== 'string' || !q.question.trim() || opts.length < 2 ||
        opts.some(([, t]) => typeof t !== 'string' || !t.trim()) || !opts.some(([l]) => l === ans)) { skipped++; continue; }
    byId.set(id, { id, text: q.question, opts, ans, why: k?.explanation || q.explanation || '' });
  }
  return { byId, skipped };
}

function shuffle(a, rnd = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const blank = () => ({ v: 1, q: {}, h: [], active: null });
const isWrong = s => !!s && s.n > 0 && !s.lastOk;

/* mode: 'e' exam, 'm' mistakes, 'p' free practice */
function select(ids, stats, mode) {
  if (mode === 'p') return shuffle(ids).slice(0, SIZE);
  if (mode === 'm') return shuffle(ids.filter(i => isWrong(stats[i])))
    .sort((a, b) => stats[b].w - stats[a].w).slice(0, SIZE);
  const fresh = shuffle(ids.filter(i => !stats[i])).slice(0, SIZE);
  const known = shuffle(ids.filter(i => stats[i] && stats[i].lastOk)).slice(0, SIZE - fresh.length);
  return shuffle([...fresh, ...known]);
}

/* Records a submitted session and returns its history entry. */
function submit(state, bank, now = new Date().toISOString()) {
  const { mode, ids, ans } = state.active;
  let ok = 0, bad = 0, skip = 0;
  ids.forEach((id, i) => {
    if (ans[i] == null) { skip++; return; }
    const right = ans[i] === bank.byId.get(id).ans;
    const s = state.q[id] || { n: 0, c: 0, w: 0 };
    state.q[id] = { n: s.n + 1, c: s.c + +right, w: s.w + +!right, lastOk: right, at: now };
    right ? ok++ : bad++;
  });
  const entry = { at: now, mode, ids, ans, ok, bad, skip, score: Math.round(ok / ids.length * MAX * 100) / 100 };
  state.h.push(entry); state.active = null;
  return entry;
}

/* Returns a safe copy of stored/imported data, or null if unusable. */
function clean(d) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const num = x => Number.isFinite(x) && x >= 0;
  const session = s => obj(s) && ['e', 'm', 'p'].includes(s.mode) && Array.isArray(s.ids) && s.ids.length > 0 &&
    Array.isArray(s.ans) && s.ans.length === s.ids.length;
  if (!obj(d) || d.v !== 1 || !obj(d.q) || !Array.isArray(d.h)) return null;
  return {
    v: 1,
    q: Object.fromEntries(Object.entries(d.q).filter(([, s]) => obj(s) && num(s.n) && num(s.c) && num(s.w))),
    h: d.h.filter(e => session(e) && [e.ok, e.bad, e.skip, e.score].every(num)),
    active: session(d.active) ? d.active : null
  };
}
if (typeof module !== 'undefined') module.exports = { parseBank, select, submit, clean, blank, isWrong, SIZE };
