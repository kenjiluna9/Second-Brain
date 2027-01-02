import { collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { progress, pace, currentValue } from './goals.js';
import { records } from './gym.js';
import { keyDate, dayKey } from './habits.js';
import { removeWithUndo } from './toast.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);

export function setupGoals(db, fail, getData) {
  let uid, stop, editing, goals = [];
  const ref = id => id ? doc(db, 'users', uid, 'goals', id) : doc(collection(db, 'users', uid, 'goals'));
  const form = $('goal');
  // A linked goal reads its number from the app, so there is nothing to type.
  const toggle = () => { $('goal-current').hidden = !!form.elements.source.value; };
  const reset = () => { editing = undefined; form.reset(); toggle(); $('goal-box').open = false; };

  // Exercises come from logged sets, so a linked name always matches.
  function sources(keep) {
    const select = form.elements.source, chosen = keep ?? select.value;
    const list = [['', 'Typed by hand'], ['weight', 'Body weight (latest weigh-in)'], ['books', 'Books marked Done'],
      ...records(getData().sets).map(s => ['1rm:' + s.exercise.trim(), 'Estimated 1RM: ' + s.exercise.trim()])];
    if (chosen && !list.some(([v]) => v === chosen)) list.push([chosen, chosen.replace('1rm:', 'Estimated 1RM: ')]);
    select.replaceChildren(...list.map(([v, t]) => new Option(t, v)));
    select.value = chosen;
  }

  function render() {
    sources();
    // Dated goals first, soonest on top.
    const list = [...goals].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
    $('goals').replaceChildren(...list.map(g => {
      const current = currentValue(g, getData()), pct = progress(g, current), speed = pace(g, current, dayKey());
      const info = el('div');
      const due = g.due && 'by ' + keyDate(g.due).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      info.append(el('strong', { textContent: g.title }),
        el('p', { className: 'muted', textContent: [pct === null ? (g.source && current === null ? 'No data yet' : '') : `${current ?? 0} / ${g.target} (${pct}%)`, due, speed].filter(Boolean).join(' · ') }));
      if (pct !== null) info.append(el('progress', { max: 100, value: pct, ariaLabel: g.title + ' progress' }));
      if (g.next) info.append(el('p', { className: 'muted', textContent: 'Next: ' + g.next }));
      const edit = el('button', { textContent: 'Edit', ariaLabel: 'Edit ' + g.title, onclick: () => {
        sources(g.source || '');
        for (const k of ['title', 'current', 'target', 'due', 'next']) form.elements[k].value = g[k] ?? '';
        toggle();
        editing = g.id;
        $('goal-box').open = true;
        form.elements.title.focus();
      } });
      const del = el('button', { textContent: '×', ariaLabel: 'Delete ' + g.title, onclick: () => {
        removeWithUndo(ref(g.id), g, g.title, fail);
        if (editing === g.id) reset();
      } });
      const li = el('li');
      li.append(info, edit, del);
      return li;
    }));
    if (!list.length) $('goals').append(el('li', { className: 'muted', textContent: 'No goals yet.' }));
  }

  form.onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, x.trim()]));
    if (!v.title) return;
    for (const k of ['current', 'target']) v[k] = v[k] === '' ? null : Number(v[k]);
    // The starting point for pace is kept until the goal measures something else.
    const old = goals.find(g => g.id === editing);
    if (!old || old.start == null || (old.source || '') !== v.source || old.target !== v.target) {
      v.start = currentValue(v, getData()) ?? (v.source ? null : 0);
      v.since = dayKey();
    }
    // No await: offline, the promise only resolves once the server has the write.
    setDoc(ref(editing), v, { merge: true }).catch(fail);
    reset();
  };
  $('goal-cancel').onclick = reset;
  form.elements.source.onchange = toggle;

  return {
    render,
    watch(id) {
      uid = id;
      stop = onSnapshot(collection(db, 'users', uid, 'goals'), s => { goals = s.docs.map(d => ({ ...d.data(), id: d.id })); render(); }, fail);
    },
    unwatch() { stop?.(); goals = []; reset(); render(); },
  };
}
