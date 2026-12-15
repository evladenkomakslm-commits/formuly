'use strict';
// pick() и uniq() приходят из content/trainers.js
// ===== Устройство: телефон/сенсор определяем сами, спрашивать не нужно =====
const mqCoarse = window.matchMedia('(pointer: coarse)');
const mqNarrow = window.matchMedia('(max-width: 600px)');
const isTouch = () => mqCoarse.matches || mqNarrow.matches;
const applyMode = () => document.body.classList.toggle('touch', isTouch());
applyMode();
mqCoarse.addEventListener('change', applyMode);
mqNarrow.addEventListener('change', applyMode);

// ===== Хранилище и расписание (Leitner, 5 коробок) =====
const KEY = 'formuly.v1';
const INTERVALS = [0, 1, 2, 4, 8, 16]; // дни до повтора по номеру коробки
const NEW_PER_DAY = 10;

const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const fresh = () => ({ cards: {}, written: {}, solved: [], pending: [], seen: [], bonus: { day: null, n: 0 }, streak: 0, lastDay: null, newToday: { day: null, n: 0 } });

function load() {
  try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY))); }
  catch { return fresh(); }
}
let state = load();
state.written = state.written || {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

function touchStreak() {
  const t = today();
  if (state.lastDay !== t) {
    state.streak = state.lastDay && dayDiff(state.lastDay, t) === 1 ? state.streak + 1 : 1;
    state.lastDay = t;
  }
}
function grade(card, ok) {
  const t = today();
  let s = state.cards[card.id];
  if (!s) {
    s = state.cards[card.id] = { box: 0, due: t };
    if (state.newToday.day !== t) state.newToday = { day: t, n: 0 };
    state.newToday.n++;
  }
  const wasMax = s.box >= 5;
  s.box = ok ? Math.min(5, s.box + 1) : 1;
  if (ok && wasMax) s.arch = true; // выучена окончательно — уходит во вкладку «Решённые», по кругу не ходит
  const d = new Date(); d.setDate(d.getDate() + INTERVALS[s.box]);
  s.due = ymd(d);
  touchStreak();
  save();
}

const isDue = (c) => { const s = state.cards[c.id]; return s && !s.arch && s.due <= today(); };
const isNew = (c) => !state.cards[c.id];
const bonusToday = () => (state.bonus.day === today() ? state.bonus.n : 0);
const newLeft = () => Math.max(0, NEW_PER_DAY + bonusToday() - (state.newToday.day === today() ? state.newToday.n : 0));

// ===== Рендер текста с формулами =====
function fmt(text) {
  return text.split('$').map((part, i) => {
    if (i % 2 === 0) return part.replace(/<(?!\/?small>)/g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    try { return katex.renderToString(part, { throwOnError: false }); } catch { return part; }
  }).join('');
}
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ===== Черновик: рисование мышью, пальцем или стилусом =====
const COLORS = ['#eceef4', '#6c8cff', '#ff7b72', '#3fb950'];
function scratch() {
  const wrap = document.createElement('div');
  wrap.className = 'scratch';
  wrap.innerHTML = `
    <div class="stools">
      <span class="slabel">Черновик</span>
      <button type="button" data-tool="pen" class="on" aria-label="Ручка">✏️</button>
      <button type="button" data-tool="eraser" aria-label="Ластик">🧽</button>
      <button type="button" data-color aria-label="Цвет"><i class="sw"></i></button>
      <button type="button" data-undo aria-label="Отменить штрих">↶</button>
      <button type="button" data-clear aria-label="Очистить">🗑</button>
    </div>
    <div class="sboard"><canvas></canvas><div class="hint">Пиши решение здесь</div></div>`;
  const canvas = wrap.querySelector('canvas');
  const board = wrap.querySelector('.sboard');
  const hint = wrap.querySelector('.hint');
  const ctx = canvas.getContext('2d');
  const strokes = [];
  let tool = 'pen', ci = 0, cur = null, penSeen = false, dpr = 1;
  const sw = wrap.querySelector('.sw');
  const paintSwatch = () => { sw.style.background = COLORS[ci]; };
  paintSwatch();

  const widthFor = (erase) => (erase ? (isTouch() ? 28 : 20) : (isTouch() ? 3.2 : 2.6));
  function seg(s, a, b) {
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.color; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  function drawStroke(s) {
    const p = s.pts;
    if (p.length === 1) { seg(s, p[0], [p[0][0] + 0.01, p[0][1]]); return; }
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.color; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) { // сглаживание по средним точкам
      ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    }
    ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
  }
  function redraw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(drawStroke);
    hint.style.display = strokes.length ? 'none' : '';
  }
  function resize() {
    const r = board.getBoundingClientRect();
    if (!r.width || !r.height) return; // скрыт — перерисуем при показе
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    redraw();
  }
  new ResizeObserver(resize).observe(board);

  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    if (e.pointerType === 'touch' && penSeen) return; // стилус в руке — касание ладонью игнорируем
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const erase = tool === 'eraser';
    cur = { erase, color: COLORS[ci], w: widthFor(erase), pts: [pos(e)], id: e.pointerId };
    strokes.push(cur); hint.style.display = 'none';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seg(cur, cur.pts[0], [cur.pts[0][0] + 0.01, cur.pts[0][1]]);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const ev of (evs.length ? evs : [e])) {
      const p = pos(ev), last = cur.pts[cur.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.8) continue;
      cur.pts.push(p); seg(cur, last, p);
    }
  });
  const end = (e) => { if (cur && e.pointerId === cur.id) { cur = null; redraw(); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  wrap.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => {
    tool = b.dataset.tool;
    wrap.querySelectorAll('[data-tool]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  wrap.querySelector('[data-color]').onclick = () => {
    ci = (ci + 1) % COLORS.length; paintSwatch();
    tool = 'pen'; wrap.querySelectorAll('[data-tool]').forEach((x) => x.classList.toggle('on', x.dataset.tool === 'pen'));
  };
  wrap.querySelector('[data-undo]').onclick = () => { strokes.pop(); redraw(); };
  wrap.querySelector('[data-clear]').onclick = () => { strokes.length = 0; redraw(); };
  wrap.refit = resize; // вызвать после показа скрытого черновика
  return wrap;
}

// ===== Формулы пункта: список с отметкой «выписал» =====
function formulaList(t) {
  return t.formulas.map((f) => `<div class="fm">
      <div class="fmn">${f.name}</div>
      <div class="fmt">${fmt('$' + f.tex + '$')}</div>
      <label class="wr"><input type="checkbox" data-fw="${f.id}" ${state.written[f.id] ? 'checked' : ''}> выписал</label>
    </div>`).join('');
}
function bindWritten(root) {
  root.querySelectorAll('[data-fw]').forEach((cb) => (cb.onchange = () => {
    if (cb.checked) state.written[cb.dataset.fw] = 1; else delete state.written[cb.dataset.fw];
    save();
    const c = document.getElementById('wcount'); if (c) c.textContent = countWritten();
  }));
}
const countWritten = () => Object.keys(state.written).length;

// Кнопки-подсказки под заданием: 💡 Теория, 📌 Формулы, ✏️ Черновик
function studyTools(slot, topic, withScratch = true) {
  const hasT = topic && topic.theory.length, hasF = topic && topic.formulas.length;
  slot.innerHTML = `<div class="trow">${hasT ? '<button type="button" class="ghost" id="ttog">💡 Теория</button>' : ''}${hasF ? '<button type="button" class="ghost" id="ftog">📌 Формулы</button>' : ''}${withScratch ? '<button type="button" class="ghost" id="stog">✏️ Черновик</button>' : ''}</div>
    <div class="fpanel hidden" id="tpanel"></div><div class="fpanel hidden" id="fpanel"></div>`;
  const toggle = (btn, panel) => (btn.onclick = () => {
    const show = panel.classList.toggle('hidden') === false;
    btn.classList.toggle('on', show);
    if (show) panel.scrollIntoView({ block: 'nearest' });
  });
  if (hasT) {
    const panel = slot.querySelector('#tpanel');
    panel.innerHTML = `<div class="fmhead">💡 п.${topic.num} · ${topic.title}</div>${topic.theory.map((x) => `<p class="tp">${fmt(x)}</p>`).join('')}`;
    toggle(slot.querySelector('#ttog'), panel);
  }
  if (hasF) {
    const panel = slot.querySelector('#fpanel');
    panel.innerHTML = `<div class="fmhead">📌 Формулы п.${topic.num}</div>${formulaList(topic)}`;
    bindWritten(panel);
    toggle(slot.querySelector('#ftog'), panel);
  }
  if (withScratch) {
    const pad = scratch(); pad.classList.add('hidden'); slot.appendChild(pad);
    const btn = slot.querySelector('#stog');
    btn.onclick = () => {
      const show = pad.classList.toggle('hidden') === false;
      btn.classList.toggle('on', show);
      if (show) { pad.refit(); pad.scrollIntoView({ block: 'nearest' }); }
    };
  }
}

// ===== Задачи: уникальные условия, архив решённых =====
const TOPIC_OF = {};
window.CHAPTERS.forEach((c) => c.topics.forEach((t) => t.trainers.forEach((id) => { if (!TOPIC_OF[id]) TOPIC_OF[id] = t; })));

// Новая задача, которой человек ещё не решал и не видел недавно. null — подходящие условия закончились.
function uniqueProblem(tid, avoid) {
  const gen = TRAINERS[tid];
  if (!gen) return null;
  const solved = new Set(state.solved.map((x) => x.sig)), seen = new Set(state.seen);
  for (let i = 0; i < 120; i++) {
    let p;
    try { p = gen.make(); } catch { continue; }
    const sig = tid + '|' + p.q;
    if (solved.has(sig) || seen.has(sig) || (avoid && avoid.has(sig))) continue;
    p.sig = sig; p.tid = tid;
    return p;
  }
  return null;
}
function recordProblem(p, ok, user) {
  state.seen.push(p.sig);
  if (state.seen.length > 800) state.seen.splice(0, state.seen.length - 800);
  if (ok) {
    state.pending = state.pending.filter((x) => x.sig !== p.sig);
    if (!state.solved.some((x) => x.sig === p.sig)) {
      state.solved.push({ sig: p.sig, tid: p.tid, q: p.q, explain: p.explain, answers: p.answers, ordered: !!p.ordered, user, ts: Date.now() });
    }
  }
  touchStreak();
  save();
}
function checkAnswer(p, input) {
  const got = input.replace(/−/g, '-').replace(/,/g, '.').split(/[\s;]+/).filter(Boolean).map(Number);
  if (!got.length || got.some(Number.isNaN)) return false;
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  if (p.ordered) return got.length === p.answers.length && got.every((v, i) => near(v, p.answers[i]));
  const want = uniq(p.answers).sort((x, y) => x - y), g = uniq(got).sort((x, y) => x - y);
  return g.length === want.length && g.every((v, i) => near(v, want[i]));
}
const eligibleTrainers = () => {
  const ids = [];
  allTopics().forEach((t) => { if (t.cards.some((c) => state.cards[c.id])) t.trainers.forEach((id) => ids.push(id)); });
  return uniq(ids);
};

// ===== Экраны =====
const $app = document.getElementById('app');
let isHome = false, flash = '';
const h = (html) => { isHome = false; $app.innerHTML = html; window.scrollTo(0, 0); };
const CH = () => window.CHAPTERS;
const allTopics = () => CH().flatMap((c) => c.topics);
const allCards = () => allTopics().flatMap((t) => t.cards);
const learnedPct = (cards) => cards.length ? Math.round(cards.filter((c) => state.cards[c.id] && state.cards[c.id].box >= 4).length / cards.length * 100) : 0;
const topBar = (title, right = '') => `<header class="top"><button class="back" id="back" aria-label="Назад">←</button><span class="ttl">${title}</span><span class="muted" id="rt">${right}</span></header>`;

// Ежедневный набор: карточки к повторению + новые + изредка задачи (≈ одна на шесть карточек) + вынутые из «Решённых»
function buildDaily() {
  const cards = allCards();
  const list = shuffle(cards.filter(isDue).concat(cards.filter(isNew).slice(0, newLeft())));
  const elig = eligibleTrainers();
  const probs = state.pending.slice(0, 3).map((p) => ({ type: 'problem', ready: p }));
  if (elig.length) {
    const np = list.length ? Math.min(4, Math.max(1, Math.round(list.length / 6))) : 5;
    let last = null;
    for (let i = 0; i < np; i++) {
      let tid; do { tid = pick(elig); } while (elig.length > 1 && tid === last);
      last = tid; probs.push({ type: 'problem', tid });
    }
  }
  const out = []; let pi = 0; const m = probs.length;
  list.forEach((c, i) => {
    out.push(c);
    while (pi < m && i + 1 >= Math.round((pi + 1) * list.length / (m + 1))) out.push(probs[pi++]);
  });
  while (pi < m) out.push(probs[pi++]);
  return out;
}

function home() {
  const cards = allCards();
  const dueTotal = cards.filter(isDue).length;
  const newTotal = Math.min(newLeft(), cards.filter(isNew).length);
  const hasWork = dueTotal + newTotal > 0 || state.pending.length > 0;
  const canMore = cards.some(isNew) || eligibleTrainers().length > 0;
  const f = flash; flash = '';
  h(`
    <header class="top"><h1>Формулы</h1><span class="streak" title="Дней подряд">🔥 ${state.lastDay && dayDiff(state.lastDay, today()) <= 1 ? state.streak : 0}</span></header>
    ${f ? `<div class="flash">${f}</div>` : ''}
    ${hasWork
      ? `<button class="primary big" id="today">Учить сегодня <small>повторить ${dueTotal} · новых ${newTotal}${eligibleTrainers().length ? ' · плюс несколько задач' : ''}</small></button>`
      : `<div class="card center doneday"><div class="big-emoji">🎉</div><div class="q">На сегодня всё!</div><div class="muted">Новые задания появятся в 00:00</div></div>
         <button class="primary big" id="more" ${canMore ? '' : 'disabled'}>🔄 Ещё задания <small>${canMore ? 'новые карточки и свежие задачи' : 'пока нечего добавить'}</small></button>`}
    <div class="btns two"><button class="wide" id="cheat">📌 Шпаргалка</button><button class="wide" id="arch">📦 Решённые${state.solved.length ? ' · ' + state.solved.length : ''}</button></div>
    <h2>Алгебра 8 класс</h2>
    <div class="list">${CH().map((c) => {
      const cs = c.topics.flatMap((t) => t.cards);
      const pct = learnedPct(cs);
      return `<button class="topic chap" data-ch="${c.id}">
        <div class="row"><div class="grow"><b>${c.title}</b><div class="muted">${c.topics.length} пунктов · ${cs.length} карточек · выучено ${pct}%</div></div><span class="chev">›</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div></button>`;
    }).join('')}</div>`);
  isHome = true;
  const t = document.getElementById('today');
  if (t) t.onclick = () => session(buildDaily(), 'Сегодня', false, home);
  const more = document.getElementById('more');
  if (more) more.onclick = () => {
    if (cards.some(isNew)) state.bonus = { day: today(), n: bonusToday() + NEW_PER_DAY };
    save();
    const q = buildDaily();
    if (!q.length) { flash = 'Новых заданий пока нет'; return home(); }
    session(q, 'Ещё задания', false, home);
  };
  document.getElementById('cheat').onclick = cheatScreen;
  document.getElementById('arch').onclick = () => archiveScreen('tasks');
  $app.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => chapterScreen(CH().find((c) => c.id === b.dataset.ch))));
}

// В 00:00 задания обновляются сами: таймер до полуночи + проверка при возвращении на вкладку
let appDay = today();
function onNewDay() {
  if (today() === appDay) return;
  appDay = today();
  flash = '☀️ Новый день — задания обновились';
  if (isHome) home();
}
function scheduleMidnight() {
  const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 0, 500);
  setTimeout(() => { onNewDay(); scheduleMidnight(); }, Math.max(1000, next - n));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) onNewDay(); });
window.addEventListener('focus', onNewDay);

// ----- Шпаргалка: все формулы по главам и пунктам -----
function cheatScreen() {
  const total = allTopics().reduce((n, t) => n + t.formulas.length, 0);
  h(`${topBar('Шпаргалка', 'выписано <span id="wcount">' + countWritten() + '</span>/' + total)}
    <div class="noprint"><button class="wide" id="print">🖨 Распечатать / сохранить в PDF</button></div>
    ${CH().map((c) => `<h2>${c.title}</h2>${c.topics.filter((t) => t.formulas.length).map((t) => `<div class="card fcard"><div class="fmhead">п.${t.num} · ${t.title}</div>${formulaList(t)}</div>`).join('')}`).join('')}`);
  document.getElementById('back').onclick = home;
  document.getElementById('print').onclick = () => window.print();
  bindWritten($app);
}

// ----- Решённые: задачи и выученные карточки; оттуда их можно достать обратно -----
function archiveScreen(tab) {
  const solved = state.solved.slice().reverse();
  const archCards = allCards().filter((c) => state.cards[c.id] && state.cards[c.id].arch);
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('ru-RU');
  const tasks = solved.map((p, i) => `<div class="card arc">
      <div class="tag">📝 ${TRAINERS[p.tid] ? TRAINERS[p.tid].title : 'Задача'} · ${fmtDate(p.ts)}</div>
      <div class="q">${fmt(p.q)}</div>
      <div class="muted">Твой ответ: ${p.user || '—'}</div>
      <div class="a hidden" id="ex-${i}">${fmt(p.explain)}</div>
      <div class="actions"><button data-ex="${i}">Решение</button><button class="primary" data-pull="${p.sig.replace(/"/g, '&quot;')}">↩ Достать</button></div>
    </div>`).join('');
  const cs = archCards.map((c) => `<div class="card arc">
      <div class="tag">п.${c.topic.num} · ${c.topic.title}</div>
      <div class="q">${fmt(c.q)}</div>
      <div class="a">${c.type === 'qa' ? fmt(c.a) : fmt(c.options[0])}</div>
      <div class="actions"><button class="primary" data-back-card="${c.id}">↩ Вернуть в повторение</button></div>
    </div>`).join('');
  h(`${topBar('Решённые')}
    <div class="tabs"><button class="tab ${tab === 'tasks' ? 'on' : ''}" data-tab="tasks">Задачи · ${solved.length}</button><button class="tab ${tab === 'cards' ? 'on' : ''}" data-tab="cards">Карточки · ${archCards.length}</button></div>
    <p class="muted hint2">${tab === 'tasks'
      ? 'Решённые задачи не повторяются. Нажми «Достать», чтобы решить задачу ещё раз.'
      : 'Карточки, которые ты ответил верно много раз подряд, больше не повторяются.'}</p>
    ${tab === 'tasks' ? (tasks || '<div class="card center muted">Пока пусто — решённые задачи появятся здесь</div>') : (cs || '<div class="card center muted">Пока пусто — выученные карточки появятся здесь</div>')}`);
  document.getElementById('back').onclick = home;
  $app.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => archiveScreen(b.dataset.tab)));
  $app.querySelectorAll('[data-ex]').forEach((b) => (b.onclick = () => document.getElementById('ex-' + b.dataset.ex).classList.toggle('hidden')));
  $app.querySelectorAll('[data-pull]').forEach((b) => (b.onclick = () => {
    const k = state.solved.findIndex((x) => x.sig === b.dataset.pull);
    if (k < 0) return;
    const o = state.solved.splice(k, 1)[0];
    const p = { sig: o.sig, tid: o.tid, q: o.q, explain: o.explain, answers: o.answers, ordered: o.ordered };
    state.pending.push(p); save();
    problemView({ p, topic: TOPIC_OF[p.tid], title: 'Решённая задача', back: () => archiveScreen('tasks'), onResult: (ok, u) => recordProblem(p, ok, u), onNext: () => archiveScreen('tasks') });
  }));
  $app.querySelectorAll('[data-back-card]').forEach((b) => (b.onclick = () => {
    const s = state.cards[b.dataset.backCard]; s.arch = false; s.box = 3; s.due = today(); save(); archiveScreen('cards');
  }));
}

// ----- Глава: пункты, сгруппированные по параграфам -----
function chapterScreen(ch) {
  const groups = [];
  ch.topics.forEach((t) => {
    let g = groups[groups.length - 1];
    if (!g || g.par !== t.par) { g = { par: t.par, topics: [] }; groups.push(g); }
    g.topics.push(t);
  });
  const cs = ch.topics.flatMap((t) => t.cards);
  h(`${topBar(ch.title.replace(/^Глава\s+/, 'Гл. '))}
    <button class="primary big" id="all">Учить всю главу <small>выучено ${learnedPct(cs)}% · ${cs.length} карточек</small></button>
    ${groups.map((g) => `${g.par ? `<h2>${g.par}</h2>` : ''}<div class="list">${g.topics.map((t) => `
      <button class="topic chap" data-t="${t.id}">
        <div class="row"><span class="num">п.${t.num}</span><div class="grow"><b>${t.title}</b><div class="muted">${t.cards.length} карточек${t.trainers.length ? ' · ' + t.trainers.length + ' тип. задач' : ''}</div></div><span class="chev">›</span></div>
        <div class="bar"><i style="width:${learnedPct(t.cards)}%"></i></div></button>`).join('')}</div>`).join('')}`);
  document.getElementById('back').onclick = home;
  document.getElementById('all').onclick = () => {
    const q = cs.filter(isDue).concat(cs.filter(isNew).slice(0, 15));
    session(shuffle(q.length ? q : cs), ch.title.replace(/^Глава\s+/, 'Гл. '), !q.length, () => chapterScreen(ch));
  };
  $app.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => topicScreen(ch.topics.find((t) => t.id === b.dataset.t))));
}

// ----- Пункт: теория, формулы, затем карточки и задачи -----
function topicScreen(t) {
  const ch = t.chapter;
  const due = t.cards.filter(isDue).length, fresh = t.cards.filter(isNew).length;
  h(`${topBar('п.' + t.num)}
    <h1 class="tt">${t.title}</h1>
    ${t.theory.length ? `<div class="card theory">${t.theory.map((x) => `<p>${fmt(x)}</p>`).join('')}</div>` : ''}
    ${t.formulas.length ? `<div class="card fcard"><div class="fmhead">📌 Формулы — выучи или выпиши себе</div>${formulaList(t)}</div>` : ''}
    <div class="dock">
      <button class="primary big" id="cards">Учить карточки <small>${due ? `повторить ${due} · ` : ''}новых ${fresh} · всего ${t.cards.length}</small></button>
      ${t.trainers.map((id) => `<button class="wide" data-tr="${id}">🎯 Задачи: ${TRAINERS[id].title}</button>`).join('')}
    </div>`);
  document.getElementById('back').onclick = () => chapterScreen(ch);
  bindWritten($app);
  document.getElementById('cards').onclick = () => {
    const q = t.cards.filter(isDue).concat(t.cards.filter(isNew));
    session(shuffle(q.length ? q : t.cards), 'п.' + t.num, !q.length, () => topicScreen(t));
  };
  $app.querySelectorAll('[data-tr]').forEach((b) => (b.onclick = () => trainer(b.dataset.tr, () => topicScreen(t), t)));
}

// ----- Сессия: карточки и задачи вперемешку -----
function session(queue, title, practice, back) {
  let i = 0, right = 0, wrong = 0;
  const retried = new Set(), usedSigs = new Set();
  const counter = () => `${Math.min(i + 1, queue.length)}/${queue.length}`;
  const top = () => topBar(title + (practice ? ' · повторение' : ''), counter());

  function next() {
    if (i >= queue.length) return done();
    const c = queue[i];
    if (c.type === 'problem') return renderProblem(c);
    if (c.type === 'choice') renderChoice(c); else renderQA(c);
    document.getElementById('back').onclick = back;
    studyTools(document.getElementById('sslot'), c.topic);
  }
  function finish(c, ok) {
    if (!practice) grade(c, ok);
    if (ok) right++; else {
      wrong++;
      if (!retried.has(c.id)) { retried.add(c.id); queue.push(c); }
    }
    i++; next();
  }
  function renderProblem(item) {
    const p = item.ready || uniqueProblem(item.tid, usedSigs);
    if (!p) { i++; return next(); } // подходящие новые условия закончились — пропускаем
    usedSigs.add(p.sig);
    problemView({
      p, topic: TOPIC_OF[p.tid], title: title, right: counter(), back,
      onResult: (ok, u) => { recordProblem(p, ok, u); if (ok) right++; else wrong++; },
      onNext: () => { i++; next(); }
    });
  }
  function renderQA(c) {
    h(`${top()}<div class="card"><div class="q">${fmt(c.q)}</div><div class="a hidden" id="ans">${fmt(c.a)}</div></div>
       <div id="sslot" class="sslot"></div>
       <div class="dock actions" id="act"><button class="primary" id="show">Показать ответ</button></div>`);
    document.getElementById('show').onclick = () => {
      document.getElementById('ans').classList.remove('hidden');
      document.getElementById('act').innerHTML = '<button class="bad" id="no">Не знал</button><button class="good" id="yes">Знал</button>';
      document.getElementById('no').onclick = () => finish(c, false);
      document.getElementById('yes').onclick = () => finish(c, true);
    };
  }
  function renderChoice(c) {
    const opts = shuffle(c.options.map((o, k) => ({ o, ok: k === 0 })));
    h(`${top()}<div class="card"><div class="q">${fmt(c.q)}</div></div>
       <div class="opts">${opts.map((x, k) => `<button class="opt" data-k="${k}">${fmt(x.o)}</button>`).join('')}</div>
       <div id="sslot" class="sslot"></div>
       <div class="dock actions" id="act"></div>`);
    let answered = false;
    $app.querySelectorAll('.opt').forEach((b) => (b.onclick = () => {
      if (answered) return; answered = true;
      const ok = opts[+b.dataset.k].ok;
      $app.querySelectorAll('.opt').forEach((x) => { x.disabled = true; if (opts[+x.dataset.k].ok) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      document.getElementById('act').innerHTML = '<button class="primary" id="nx">Дальше</button>';
      document.getElementById('nx').onclick = () => finish(c, ok);
    }));
  }
  function done() {
    h(`${topBar(title)}
       <div class="card center"><div class="big-emoji">${wrong === 0 ? '🏆' : '💪'}</div>
       <div class="q">Готово!</div><div class="muted">Верно: ${right} · ошибок: ${wrong}</div></div>
       <div class="dock actions"><button class="primary" id="ok">Продолжить</button></div>`);
    document.getElementById('back').onclick = document.getElementById('ok').onclick = back;
  }
  queue.length ? next() : back();
}

// ----- Экран задачи: условие → черновик → ответ -----
const KEYS = ['1', '2', '3', '4', '5', '6', '⌫', '7', '8', '9', '0', '-', ',', '␣'];

function problemView({ p, topic, title, right = '', back, onResult, onNext }) {
  const touch = isTouch();
  h(`${topBar(title, right)}
     <div class="card qcard"><div class="tag">📝 Задача</div><div class="q">${fmt(p.q)}</div></div>
     <div id="fslot" class="fslot"></div>
     <div id="sslot" class="sslot open"></div>
     <div id="fb"></div>
     <div class="dock">
       <div class="ansrow">
         <input id="in" autocomplete="off" placeholder="Ответ" ${touch ? 'readonly inputmode="none"' : ''}>
         <button class="primary" id="chk">Проверить</button>
       </div>
       ${touch ? `<div class="keypad">${KEYS.map((k) => `<button type="button" data-k="${k}" class="key">${k === '-' ? '−' : k}</button>`).join('')}</div>` : ''}
     </div>`);
  document.getElementById('back').onclick = back;
  studyTools(document.getElementById('fslot'), topic, false);
  document.getElementById('sslot').appendChild(scratch());

  const input = document.getElementById('in'), btn = document.getElementById('chk');
  if (!touch) input.focus();
  let checked = false;
  function check() {
    if (checked) return onNext();
    const ok = checkAnswer(p, input.value);
    checked = true;
    const nr = onResult(ok, input.value.trim());
    if (typeof nr === 'string') document.getElementById('rt').innerHTML = nr;
    document.getElementById('fb').innerHTML = `<div class="card ${ok ? 'okc' : 'badc'}"><b>${ok ? 'Верно ✓' : 'Неверно ✗'}</b><div>${fmt(p.explain)}</div>${ok ? '<div class="muted">Задача перенесена во вкладку «Решённые»</div>' : ''}</div>`;
    btn.textContent = 'Дальше'; input.disabled = true;
    document.querySelectorAll('.key').forEach((k) => (k.disabled = true));
    document.getElementById('fb').scrollIntoView({ block: 'nearest' });
  }
  btn.onclick = check;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  document.querySelectorAll('.key').forEach((k) => (k.onclick = () => {
    const v = k.dataset.k;
    if (v === '⌫') input.value = input.value.slice(0, -1);
    else if (v === '␣') input.value += ' ';
    else input.value += v;
  }));
}

// ----- Тренажёр одного типа задач: бесконечно, но без повторов -----
function trainer(tid, back, topic) {
  const gen = TRAINERS[tid], used = new Set();
  let streak = 0;
  function round() {
    const p = uniqueProblem(tid, used);
    if (!p) {
      h(`${topBar(gen.title)}
         <div class="card center"><div class="big-emoji">🎉</div><div class="q">Новые задачи этого типа закончились</div>
         <div class="muted">Реши другие типы или достань старые из «Решённых»</div></div>
         <div class="dock actions"><button class="primary" id="ok">Назад</button></div>`);
      document.getElementById('back').onclick = document.getElementById('ok').onclick = back;
      return;
    }
    used.add(p.sig);
    problemView({
      p, topic, title: gen.title, right: 'серия ' + streak, back,
      onResult: (ok, u) => { recordProblem(p, ok, u); streak = ok ? streak + 1 : 0; return 'серия ' + streak; },
      onNext: round
    });
  }
  round();
}

home();
scheduleMidnight();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
