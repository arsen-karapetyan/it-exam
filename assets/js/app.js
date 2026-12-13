'use strict';
const KEY = 'mso-exam-v1', $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const NAMES = { e: 'Քննություն', m: 'Սխալների կրկնություն', p: 'Վարժանք' };
let bank, ids, state = blank(), view = '';

const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
let timer;
function toast(t) { $('#toast').textContent = t; clearTimeout(timer); timer = setTimeout(() => $('#toast').textContent = '', 6000); }
function save() { if (!store.set(KEY, JSON.stringify(state))) toast('Չհաջողվեց պահպանել առաջընթացը դիտարկչում։'); }
function load() {
  const raw = store.get(KEY); if (!raw) return blank();
  let d = null; try { d = clean(JSON.parse(raw)); } catch {}
  if (d) return d;
  store.set(KEY + '-corrupt', raw); toast('Պահպանված տվյալները վնասված էին, ուստի սկսվել է նոր առաջընթաց։');
  return blank();
}
function ask(text, yes, fn, no = 'Չեղարկել') {
  const d = $('#dlg'), [n, y] = d.querySelectorAll('button');
  d.querySelector('p').textContent = text; n.textContent = no; y.textContent = yes; d.returnValue = '';
  d.onclose = () => d.returnValue === 'yes' && fn(); d.showModal(); n.focus();
}
function theme(t) {
  document.documentElement.dataset.theme = t;
  $('#theme').textContent = t === 'dark' ? 'Լուսավոր ռեժիմ' : 'Մուգ ռեժիմ';
}
const rows = a => `<dl>${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const btn = (act, label, cls = '', extra = '') => `<button type="button" data-act="${act}" class="${cls}" ${extra}>${label}</button>`;
const date = s => { const d = new Date(s), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
function totals() {
  const s = ids.map(i => state.q[i]).filter(Boolean), sum = k => s.reduce((a, x) => a + x[k], 0);
  return { seen: s.length, right: s.filter(x => x.c > 0).length, weak: s.filter(isWrong).length,
    mastered: s.filter(x => x.lastOk).length, acc: sum('n') ? (sum('c') / sum('n') * 100).toFixed(1) + '%' : '—' };
}
function show(v, html) { view = v; app.innerHTML = html; scrollTo(0, 0); }

function home() {
  const t = totals(), last = [...state.h].reverse().find(e => e.mode === 'e');
  show('home', `<div class="center"><h1>Տվյալների հավաքագրում և մշակում</h1><h2>Քննություն</h2>
  <p>Բազայում կա՝ ${ids.length} հարց</p>
  <div class="row">${state.active ? btn('resume', `Շարունակել (${NAMES[state.active.mode]})`, 'primary') : ''}${btn('e', 'Սկսել', state.active ? '' : 'primary')}</div>
  <div class="row">${btn('m', 'Կրկնել սխալները')}${btn('p', 'Վարժանք')}</div>
  ${bank.skipped ? `<p>Սխալ կառուցվածքի պատճառով բաց է թողնվել ${bank.skipped} հարց։</p>` : ''}
  ${rows([['Ընդհանուր հարցեր', ids.length], ['Պատասխանված հարցեր', t.seen], ['Ճիշտ պատասխանված հարցեր', t.right],
    ['Սովորելու ենթակա հարցեր', ids.length - t.mastered], ['Վերջին արդյունք', last ? `${last.score} / 12` : '—']])}</div>`);
}
function start(mode) {
  const go = () => {
    const pick = select(ids, state.q, mode);
    if (!pick.length) return toast(mode === 'm' ? 'Կրկնելու սխալ պատասխաններ չկան։' : 'Հասանելի հարցեր չկան։ Կրկնեք սխալները կամ ընտրեք «Վարժանք» ռեժիմը։');
    const run = () => { state.active = { mode, ids: pick, ans: pick.map(() => null), i: 0 }; save(); quiz(); };
    if (pick.length < SIZE) ask(`Այս ռեժիմի պայմաններին համապատասխանում է միայն ${pick.length} հարց։ Հարցերը չեն կրկնվի։`, 'Սկսել', run);
    else run();
  };
  state.active ? ask('Ունեք անավարտ փորձ։ Նորը սկսելու դեպքում այն կջնջվի։', 'Սկսել նորը', go) : go();
}
function quiz() {
  const a = state.active; if (!a) return home();
  const q = bank.byId.get(a.ids[a.i]), n = a.ids.length, done = a.ans.filter(x => x != null).length;
  show('quiz', `<div class="row" style="justify-content:space-between;margin-top:0"><strong>${NAMES[a.mode]}</strong><span>${a.i + 1} / ${n}</span></div>
  <progress max="${n}" value="${done}" aria-label="Պատասխանված՝ ${done}"></progress>
  <p class="q">${esc(q.text)}</p>
  ${q.opts.map(([l, t]) => btn('pick', `<b>${esc(l)}</b><span>${esc(t)}</span>`, 'opt', `data-v="${esc(l)}" aria-pressed="${a.ans[a.i] === l}"`)).join('')}
  <div class="row" style="justify-content:space-between">${btn('go', 'Նախորդ', '', `data-v="${a.i - 1}" ${a.i ? '' : 'disabled'}`)}${btn('go', 'Հաջորդ', '', `data-v="${a.i + 1}" ${a.i < n - 1 ? '' : 'disabled'}`)}</div>
  <div class="map" aria-label="Հարցերի ցանկ">${a.ids.map((_, i) => btn('go', i + 1, `${a.ans[i] != null ? 'done' : ''} ${i === a.i ? 'cur' : ''}`, `data-v="${i}"`)).join('')}</div>
  <div class="row">${btn('finish', a.mode === 'e' ? 'Ավարտել քննությունը' : 'Ավարտել վարժանքը', 'primary')}</div>`);
}
function move(i) {
  const a = state.active; if (i < 0 || i >= a.ids.length) return;
  const y = scrollY; a.i = i; save(); quiz(); scrollTo(0, y);
}
function result(e, filter = 'all') {
  const n = e.ids.length, pct = e.ok / n * 100;
  const msg = pct >= 90 ? 'Գերազանց արդյունք։' : pct >= 75 ? 'Շատ լավ արդյունք։' : pct >= 50 ? 'Լավ է, բայց դեռ կրկնելու բան կա։' : 'Արժե կրկնել նյութը և նորից փորձել։';
  const review = e.ids.map((id, i) => {
    const q = bank.byId.get(id), u = e.ans[i];
    if ((filter === 'bad' && (u == null || u === q?.ans)) || (filter === 'skip' && u != null)) return '';
    if (!q) return `<article><p>${i + 1}. Հարցն այլևս բազայում չէ։</p></article>`;
    return `<article><h3>${i + 1}. ${esc(q.text)}</h3>${q.opts.map(([l, t]) => {
      const good = l === q.ans, mine = l === u;
      return `<p class="ans ${good ? 'good' : mine ? 'wrong' : ''}">${esc(l)}. ${esc(t)}${mine ? ' <strong>(Ձեր պատասխանը)</strong>' : ''}${good ? ' <strong>✓ Ճիշտ պատասխան</strong>' : mine ? ' <strong>✗ Սխալ</strong>' : ''}</p>`;
    }).join('')}${u == null ? '<p><strong>Դուք պատասխան չեք ընտրել։</strong></p>' : ''}${q.why ? `<p><strong>Բացատրություն՝</strong> ${esc(q.why)}</p>` : ''}</article>`;
  }).join('');
  show('result', `<div class="center"><h2>${NAMES[e.mode]}. արդյունք</h2><div class="score">${e.score} / 12</div>
  <progress max="12" value="${e.score}" aria-label="Գնահատական"></progress><p>${msg}</p>
  ${rows([['Ճիշտ պատասխաններ', `${e.ok} / ${n}`], ['Սխալ պատասխաններ', e.bad], ['Չպատասխանված', e.skip], ['Ճիշտ պատասխանների տոկոս', pct.toFixed(1) + '%'], ['Ամսաթիվ', date(e.at)]])}</div>
  <h2 style="margin-top:2rem">Պատասխանների վերլուծություն</h2>
  <div class="row">${[['all', 'Բոլորը'], ['bad', 'Սխալները'], ['skip', 'Չպատասխանվածները']].map(([k, l]) => btn('filter', l, k === filter ? 'primary' : '', `data-v="${k}"`)).join('')}</div>
  ${review || '<p class="center">Այս խմբում հարցեր չկան։</p>'}<div class="row">${btn('home', 'Վերադառնալ գլխավոր էջ')}</div>`);
  result.cur = e;
}
function stats() {
  const t = totals(), ex = state.h.filter(e => e.mode === 'e'), sc = ex.map(e => e.score);
  show('stats', `<h2>Վիճակագրություն</h2>${rows([['Բազայի հարցերի քանակը', ids.length], ['Երբեք չպատասխանված', ids.length - t.seen],
    ['Գոնե մեկ անգամ ճիշտ պատասխանված', t.right], ['Բարելավում պահանջող', t.weak], ['Ընդհանուր ճշգրտություն', t.acc],
    ['Ավարտված քննություններ', ex.length], ['Միջին գնահատական', sc.length ? (sc.reduce((a, b) => a + b) / sc.length).toFixed(2) : '—'],
    ['Բարձրագույն գնահատական', sc.length ? Math.max(...sc) : '—']])}
  <h2 style="margin-top:2rem">Պատմություն</h2>
  ${state.h.map((e, i) => btn('open', `<span>${date(e.at)}<br>${NAMES[e.mode]}։ ճիշտ՝ ${e.ok}, սխալ՝ ${e.bad}, չպատասխանված՝ ${e.skip}</span><strong style="margin-left:auto">${e.score} / 12</strong>`, 'opt', `data-v="${i}"`)).reverse().join('') || '<p>Դեռ ավարտված փորձեր չկան։ Սկսեք գլխավոր էջից։</p>'}
  <h2 style="margin-top:2rem">Տվյալների կառավարում</h2>
  <p>Ձեր առաջընթացը պահվում է միայն այս դիտարկչում և ինքնաբերաբար չի համաժամեցվում այլ սարքերի հետ։</p>
  <div class="row">${btn('export', 'Արտահանել տվյալները')}${btn('import', 'Ներմուծել տվյալները')}${btn('reset', 'Զրոյացնել առաջընթացը')}</div>
  <input type="file" id="file" accept=".json,application/json" hidden>`);
  $('#file').onchange = async ev => {
    let d = null; try { d = clean(JSON.parse(await ev.target.files[0].text())); } catch {}
    ev.target.value = '';
    if (!d) return toast('Ֆայլը վավեր պահուստային պատճեն չէ։');
    ask('Ներմուծումը կփոխարինի ընթացիկ առաջընթացը։', 'Ներմուծել', () => { state = d; save(); stats(); toast('Տվյալները ներմուծվեցին։'); });
  };
}
const route = () => location.hash === '#stats' ? stats() : home();
const nav = () => location.hash === '#home' ? home() : location.hash = 'home';
const acts = {
  e: () => start('e'), m: () => start('m'), p: () => start('p'), resume: quiz, home: nav,
  go: v => move(+v),
  pick: v => { const a = state.active; a.ans[a.i] = v; const y = scrollY; save(); quiz(); scrollTo(0, y); app.querySelector(`[data-act=pick][data-v="${CSS.escape(v)}"]`).focus({ preventScroll: true }); },
  finish: () => {
    const left = state.active.ans.filter(x => x == null).length;
    ask(`${left ? `Դեռ չպատասխանված է ${left} հարց։ ` : ''}Ավարտելուց հետո պատասխանները հնարավոր չէ փոխել։`, 'Ավարտել', () => {
      if (!state.active) return;
      const e = submit(state, bank); save(); result(e);
    }, 'Շարունակել');
  },
  filter: v => result(result.cur, v), open: v => result(state.h[+v]),
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })); a.download = 'exam-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  import: () => $('#file').click(),
  reset: () => ask('Ջնջե՞լ ամբողջ առաջընթացն ու պատմությունը։ Այս գործողությունը հետ շրջել հնարավոր չէ։', 'Ջնջել', () => { state = blank(); save(); stats(); })
};
/* Drop saved sessions that refer to questions no longer in the bank. */
function prune() { if (state.active && !state.active.ids.every(i => bank.byId.has(i))) { state.active = null; save(); } }

theme(store.get('mso-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('mso-theme', t); theme(t); };
(async () => {
  try {
    const r = await fetch('exam_questions.json'); if (!r.ok) throw new Error(r.status);
    bank = parseBank(await r.json()); ids = [...bank.byId.keys()];
    if (!ids.length) throw new Error('empty');
  } catch (err) {
    app.innerHTML = '<h2>Չհաջողվեց բեռնել հարցաշարը</h2><p>Ստուգեք, որ exam_questions.json ֆայլը գտնվում է կայքի հիմնական թղթապանակում և վավեր է, իսկ կայքը բացված է վեբ սերվերից, ոչ թե անմիջապես ֆայլից։ Այնուհետև թարմացրեք էջը։</p>';
    return;
  }
  state = load(); prune();
  app.onclick = e => { const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act](b.dataset.v); };
  document.querySelector('nav').addEventListener('click', e => { if (e.target.closest('a[href="#home"]') && location.hash === '#home') home(); if (e.target.closest('a[href="#stats"]') && location.hash === '#stats') stats(); });
  addEventListener('hashchange', route);
  addEventListener('storage', e => { if (e.key === KEY) { state = load(); prune(); view === 'quiz' ? quiz() : route(); } });
  addEventListener('keydown', e => {
    if (view !== 'quiz' || $('#dlg').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = state.active;
    if (e.key === 'ArrowLeft') move(a.i - 1);
    else if (e.key === 'ArrowRight') move(a.i + 1);
    else if (/^[1-9]$/.test(e.key)) { const o = bank.byId.get(a.ids[a.i]).opts[e.key - 1]; if (o) acts.pick(o[0]); }
  });
  route();
})();
