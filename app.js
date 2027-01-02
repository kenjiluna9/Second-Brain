import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { firebaseConfig } from './config.js';
import { DEFAULT_HABITS, activeOn, streak, dailyPercent, dayKey, keyDate, series, average } from './habits.js';
import { oneRM, confidence, records, history, ticks } from './gym.js';
import { setupUni } from './uni-view.js';
import { setupLibrary } from './library-view.js';
import { setupTransfer } from './transfer-view.js';
import { removeWithUndo } from './toast.js';
import { setupRoutines } from './gym-view.js';
import { setupGoals } from './goals-view.js';

const $ = id => document.getElementById(id);
const fail = e => { $('error').textContent = e.message; };
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });

let user, today = dayKey(), picked, range = 7, days = {}, habits = DEFAULT_HABITS;
let sets = [], weights = [];
let daysReady = false, habitsReady = false, stops = [];

const uni = setupUni(db, fail, today);
const library = setupLibrary(db, fail, () => goals.render());
const goals = setupGoals(db, fail, () => ({ sets, weights, items: library.items() }));
const routines = setupRoutines(db, fail, () => sets);
setupTransfer(db, fail, () => ({ uid: user.uid, habits, ready: habitsReady }));

function route() {
  const views = [...document.querySelectorAll('[data-view]')];
  const name = views.some(v => '#' + v.dataset.view === location.hash) ? location.hash.slice(1) : 'home';
  views.forEach(v => v.hidden = v.dataset.view !== name);
  scrollTo(0, 0);
  document.querySelectorAll('nav a').forEach(a =>
    a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}

const nice = (key, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => keyDate(key).toLocaleDateString('en-US', opts);
const text = pct => pct === null ? '–' : pct + '%';
const el = (tag, props) => Object.assign(document.createElement(tag), props);

// No await: offline, the promise only resolves once the server has the write.
const save = (key, id, value) => setDoc(doc(db, 'users', user.uid, 'days', key), { [id]: value }, { merge: true }).catch(fail);
const saveHabits = list => setDoc(doc(db, 'users', user.uid, 'config', 'habits'), { list }).catch(fail);

// Rebuilds only when the habits change, so ticking a box keeps keyboard focus.
function checklist(ul, key) {
  const list = daysReady && habitsReady ? activeOn(habits, key) : [];
  const shape = JSON.stringify(list);
  if (ul.dataset.shape !== shape) {
    ul.dataset.shape = shape;
    ul.replaceChildren(...list.map(({ id, label }) => {
      const input = id === 'gym' ? el('select') : el('input', { type: 'checkbox' });
      if (id === 'gym') input.append(...[['', 'Not set'], ['done', 'Done'], ['rest', 'R (rest)'], ['skip', 'Skip']].map(([v, t]) => new Option(t, v)));
      input.dataset.id = id;
      const row = el('label');
      row.append(...(id === 'gym' ? [el('span', { textContent: label }), input] : [input, label]));
      if (ul.id === 'habits') row.append(el('small', { className: 'muted' }));
      const li = el('li');
      li.append(row);
      return li;
    }));
  }
  const day = days[key] || {};
  for (const input of ul.querySelectorAll('[data-id]')) {
    if (input.type === 'checkbox') input.checked = !!day[input.dataset.id];
    else input.value = day[input.dataset.id] || '';
    const note = input.closest('label').querySelector('small');
    if (note) {
      const run = streak(days, list.find(h => h.id === input.dataset.id), key);
      note.textContent = run > 1 ? `${run} days` : '';
    }
  }
}

function render() {
  const ready = daysReady && habitsReady;
  const pct = ready ? dailyPercent(days[today] || {}, activeOn(habits, today)) : null;
  $('date').textContent = nice(today, { weekday: 'long', month: 'long', day: 'numeric' });
  $('pct').textContent = text(pct);
  $('ring').style.setProperty('--p', pct ?? 0);
  checklist($('habits'), today);

  const key = picked || today;
  $('pick').max = today;
  $('pick').value = key;
  $('edit-title').textContent = nice(key);
  $('edit-pct').textContent = text(ready ? dailyPercent(days[key] || {}, activeOn(habits, key)) : null);
  checklist($('edit-habits'), key);
  if (!ready) return;

  const points = series(days, habits, range, today);
  $('average').textContent = 'Average before today: ' + text(average(points, today));
  $('chart').replaceChildren(...points.map(p => {
    const bar = el('button', { title: `${nice(p.key)}: ${text(p.pct)}` });
    bar.setAttribute('aria-label', bar.title);
    bar.dataset.day = p.key;
    const fill = el('i');
    fill.style.height = (p.pct ?? 0) + '%';
    bar.append(fill);
    return bar;
  }));
  $('chart-from').textContent = nice(points[0].key);
  $('chart-to').textContent = 'Today';

  // shortcut: renders every day since the first record; paginate if this gets slow after a few years.
  const first = Object.keys(days).sort()[0] ?? today;
  const span = Math.round((keyDate(today) - keyDate(first)) / 864e5) + 1;
  $('log').replaceChildren(...series(days, habits, span, today).reverse().map(p => {
    const row = el('button', { className: 'day' });
    row.dataset.day = p.key;
    row.append(el('span', { textContent: nice(p.key, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) }), el('strong', { textContent: text(p.pct) }));
    const li = el('li');
    li.append(row);
    return li;
  }));
}

function renderManage() {
  $('manage').hidden = !habitsReady;
  const active = activeOn(habits, today);
  $('manage-list').replaceChildren(...active.map((h, i) => {
    const name = el('input', { value: h.label, maxLength: 60, ariaLabel: 'Rename ' + h.label });
    name.onchange = () => {
      const label = name.value.trim();
      if (label) saveHabits(habits.map(x => x.id === h.id ? { ...x, label } : x));
      else name.value = h.label;
    };
    const remove = el('button', { textContent: 'Remove', ariaLabel: 'Remove ' + h.label });
    remove.onclick = () => {
      if (!confirm(`Remove "${h.label}" from today on?`)) return;
      // A habit added today has no past to keep.
      saveHabits(h.from === today ? habits.filter(x => x.id !== h.id) : habits.map(x => x.id === h.id ? { ...x, to: today } : x));
    };
    const li = el('li');
    const move = (step, arrow, way) => {
      const other = active[i + step];
      const b = el('button', { textContent: arrow, ariaLabel: `Move ${h.label} ${way}`, disabled: !other });
      b.onclick = () => saveHabits(habits.map(x => x === h ? other : x === other ? h : x));
      return b;
    };
    li.append(move(-1, '↑', 'up'), move(1, '↓', 'down'), name, remove);
    return li;
  }));
}

// A list row with a delete button.
function entry(label, what, data, ...path) {
  const b = el('button', { textContent: '×', ariaLabel: 'Delete ' + what });
  b.onclick = () => removeWithUndo(doc(db, 'users', user.uid, ...path), data, what, fail);
  const li = el('li');
  li.append(el('span', { textContent: label }), b);
  return li;
}

function renderGym() {
  const best = records(sets);
  $('records').replaceChildren(...best.map(s => {
    const li = el('li');
    li.append(
      el('span', { textContent: `${s.exercise} · ${s.weight} kg × ${s.reps} · ${confidence(s)} confidence` }),
      el('strong', { textContent: `${oneRM(s).toFixed(1)} kg` }));
    return li;
  }));
  $('exercises').replaceChildren(...[...new Set(sets.map(s => s.exercise))].sort().map(x => new Option(x)));

  const dates = [...new Set(sets.map(s => s.date))].sort().reverse();
  // shortcut: shows the last 20 workout days; add paging to edit older ones.
  $('workouts').replaceChildren(...dates.slice(0, 20).flatMap(date => {
    const ul = el('ul');
    ul.append(...sets.filter(s => s.date === date).map(s =>
      entry(`${s.exercise}: ${s.weight} kg × ${s.reps}${s.rir == null ? '' : ', RIR ' + s.rir}`, `${s.exercise} set on ${nice(date)}`, s, 'sets', s.id)));
    return [el('h3', { textContent: nice(date) }), ul];
  }));

  // Document ids are the dates, so the snapshot arrives oldest first.
  $('weights').replaceChildren(...weights.slice(-10).reverse().map(w =>
    entry(`${nice(w.id)}: ${w.kg} kg`, `weigh-in of ${nice(w.id)}`, w, 'weighins', w.id)));
  lineChart('weight-chart', weights.slice(-30).map(w => ({ id: w.id, value: w.kg })), 'Body weight', 'Add two weigh-ins to see the chart.');
  progressChart();
  goals.render();
}

function progressChart() {
  const pick = $('progress-pick'), chosen = pick.value;
  const names = records(sets).map(s => s.exercise);
  pick.replaceChildren(...names.map(n => new Option(n)));
  pick.value = names.includes(chosen) ? chosen : names[0] ?? '';
  pick.hidden = !names.length;
  lineChart('progress-chart', history(sets, pick.value).slice(-30), 'Estimated 1RM', 'Log this exercise on two days to see its progress.');
}

// Points are { id: day key, value in kg }, spaced by date.
function lineChart(id, points, title, empty) {
  if (points.length < 2) { $(id).replaceChildren(el('p', { className: 'muted', textContent: empty })); return; }
  const t = points.map(p => keyDate(p.id).getTime()), v = points.map(p => p.value);
  const lo = Math.min(...v), hi = Math.max(...v);
  const marks = ticks(lo, hi), bottom = marks[0], top = marks.at(-1);
  const y = value => Number((38 - (value - bottom) / (top - bottom) * 36).toFixed(2));
  const xy = points.map((p, i) => `${((t[i] - t[0]) / (t.at(-1) - t[0]) * 100).toFixed(2)},${y(p.value)}`);
  const grid = marks.map(m => `<line x1="0" x2="100" y1="${y(m)}" y2="${y(m)}"/>`).join('');
  // Only numbers and a fixed title go into this markup.
  $(id).innerHTML = `<svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${title} from ${Number(v[0])} to ${Number(v.at(-1))} kg">${grid}<polyline points="${xy.join(' ')}"/></svg>`;
  const scale = el('div', { className: 'scale muted', ariaHidden: 'true' });
  scale.append(...marks.map(m => {
    const label = el('span', { textContent: m });
    label.style.top = y(m) / 40 * 100 + '%';
    return label;
  }));
  const plot = el('div', { className: 'plot' });
  plot.append(scale, $(id).firstChild);
  $(id).append(plot);
  const axis = el('div', { className: 'row muted' });
  axis.append(el('span', { textContent: nice(points[0].id) }), el('span', { textContent: `${lo}–${hi} kg` }), el('span', { textContent: nice(points.at(-1).id) }));
  $(id).append(axis);
}
$('progress-pick').onchange = progressChart;

// Pre-fills today; also caps both forms at today.
function resetDates() {
  for (const id of ['set', 'weigh']) Object.assign($(id).elements.date, { max: today, value: today });
}

function watch() {
  unwatch();
  // shortcut: loads every day document (about 365 a year); query a date range if reads or startup get heavy.
  stops.push(onSnapshot(collection(db, 'users', user.uid, 'days'), { includeMetadataChanges: true }, s => {
    // An empty offline cache is not proof of an empty history.
    daysReady ||= !s.empty || !s.metadata.fromCache;
    days = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    render();
  }, fail));
  stops.push(onSnapshot(doc(db, 'users', user.uid, 'config', 'habits'), { includeMetadataChanges: true }, s => {
    // Until the server answers, a missing list must not be edited: saving would overwrite the real one.
    if (!s.exists() && s.metadata.fromCache) return;
    const list = s.data()?.list ?? DEFAULT_HABITS;
    const changed = !habitsReady || JSON.stringify(list) !== JSON.stringify(habits);
    habits = list;
    habitsReady = true;
    if (changed) renderManage();
    render();
  }, fail));
}

function watchGym() {
  stops.push(onSnapshot(collection(db, 'users', user.uid, 'sets'), s => {
    sets = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.at - b.at);
    renderGym();
  }, fail));
  stops.push(onSnapshot(collection(db, 'users', user.uid, 'weighins'), s => {
    weights = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.id.localeCompare(b.id));
    renderGym();
  }, fail));
}

function unwatch() {
  stops.forEach(stop => stop());
  stops = [];
  days = {};
  habits = DEFAULT_HABITS;
  daysReady = habitsReady = false;
  picked = undefined;
  sets = [];
  weights = [];
  renderGym();
  renderManage();
  render();
}

$('habits').onchange = e => save(today, e.target.dataset.id, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
$('edit-habits').onchange = e => save(picked || today, e.target.dataset.id, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
$('add').onsubmit = e => {
  e.preventDefault();
  const label = $('new-habit').value.trim();
  if (!label || !habitsReady) return;
  saveHabits([...habits, { id: 'h' + Date.now(), label, from: today }]);
  e.target.reset();
};
$('set').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements;
  const exercise = f.exercise.value.trim();
  if (!exercise) return;
  setDoc(doc(collection(db, 'users', user.uid, 'sets')), {
    exercise, date: f.date.value, weight: Number(f.weight.value), reps: Number(f.reps.value), rir: Number(f.rir.value), at: Date.now(),
  }).catch(fail);
  // Exercise, weight and date stay filled in for the next set.
};
$('weigh').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements;
  setDoc(doc(db, 'users', user.uid, 'weighins', f.date.value), { kg: Number(f.kg.value) }).catch(fail);
  f.kg.value = '';
};
resetDates();

$('ranges').onclick = e => {
  if (!e.target.dataset.range) return;
  range = Number(e.target.dataset.range);
  for (const b of $('ranges').children) b.setAttribute('aria-pressed', b === e.target);
  render();
};
// Typed dates can bypass max, so future days are rejected here too.
$('pick').onchange = e => { picked = e.target.value && e.target.value < today ? e.target.value : undefined; render(); };
for (const id of ['chart', 'log']) $(id).onclick = e => {
  const key = e.target.closest('[data-day]')?.dataset.day;
  if (!key) return;
  picked = key === today ? undefined : key;
  render();
  $('editor').scrollIntoView({ behavior: 'smooth' });
};

$('signin').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail);
$('signout').onclick = () => signOut(auth).catch(fail);
onAuthStateChanged(auth, u => {
  user = u;
  $('gate').hidden = !!u;
  $('app').hidden = !u;
  $('error').textContent = '';
  if (u) { watch(); watchGym(); uni.watch(u.uid); library.watch(u.uid); goals.watch(u.uid); routines.watch(u.uid); } else { unwatch(); uni.unwatch(); library.unwatch(); goals.unwatch(); routines.unwatch(); }
});

const newDay = () => { if (today !== dayKey()) { today = dayKey(); resetDates(); library.render(); goals.render(); uni.render(today); renderManage(); render(); } };
document.addEventListener('visibilitychange', newDay);
setInterval(newDay, 60000);
addEventListener('hashchange', route);
route();
navigator.serviceWorker?.register('sw.js').catch(fail);
