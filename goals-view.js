import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { progress } from './goals.js';
import { keyDate } from './habits.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);

export function setupGoals(db, fail) {
  let uid, stop, editing, goals = [];
  const ref = id => id ? doc(db, 'users', uid, 'goals', id) : doc(collection(db, 'users', uid, 'goals'));
  const form = $('goal');
  const reset = () => { editing = undefined; form.reset(); $('goal-box').open = false; };

  function render() {
    // Dated goals first, soonest on top.
    const list = [...goals].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
    $('goals').replaceChildren(...list.map(g => {
      const pct = progress(g);
      const info = el('div');
      const due = g.due && 'by ' + keyDate(g.due).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      info.append(el('strong', { textContent: g.title }),
        el('p', { className: 'muted', textContent: [pct === null ? '' : `${g.current || 0} / ${g.target} (${pct}%)`, due].filter(Boolean).join(' · ') }));
      if (pct !== null) info.append(el('progress', { max: 100, value: pct, ariaLabel: g.title + ' progress' }));
      if (g.next) info.append(el('p', { className: 'muted', textContent: 'Next: ' + g.next }));
      const edit = el('button', { textContent: 'Edit', ariaLabel: 'Edit ' + g.title, onclick: () => {
        for (const k of ['title', 'current', 'target', 'due', 'next']) form.elements[k].value = g[k] ?? '';
        editing = g.id;
        $('goal-box').open = true;
        form.elements.title.focus();
      } });
      const del = el('button', { textContent: '×', ariaLabel: 'Delete ' + g.title, onclick: () => {
        if (!confirm(`Delete ${g.title}?`)) return;
        deleteDoc(ref(g.id)).catch(fail);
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
    // No await: offline, the promise only resolves once the server has the write.
    setDoc(ref(editing), v, { merge: true }).catch(fail);
    reset();
  };
  $('goal-cancel').onclick = reset;

  return {
    watch(id) {
      uid = id;
      stop = onSnapshot(collection(db, 'users', uid, 'goals'), s => { goals = s.docs.map(d => ({ ...d.data(), id: d.id })); render(); }, fail);
    },
    unwatch() { stop?.(); goals = []; reset(); render(); },
  };
}
