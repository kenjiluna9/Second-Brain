import { collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { removeWithUndo } from './toast.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);

// A routine is a named list of exercises. Tapping one fills the set form with the last numbers used.
export function setupRoutines(db, fail, getSets) {
  let uid, stop, routines = [];
  const ref = id => id ? doc(db, 'users', uid, 'routines', id) : doc(collection(db, 'users', uid, 'routines'));

  function fill(exercise) {
    const form = $('set'), f = form.elements;
    const last = getSets().filter(s => s.exercise.toLowerCase() === exercise.toLowerCase())
      .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at).at(-1);
    f.exercise.value = exercise;
    f.weight.value = last?.weight ?? '';
    f.reps.value = last?.reps ?? '';
    f.rir.value = last?.rir ?? 2;
    form.closest('details').open = true;
    form.scrollIntoView({ behavior: 'smooth' });
  }

  function render() {
    $('routines').replaceChildren(...routines.map(r => {
      const chips = el('div', { className: 'chips' });
      chips.append(...r.exercises.map(x => el('button', { type: 'button', textContent: x, onclick: () => fill(x) })));
      const info = el('div');
      info.append(el('strong', { textContent: r.name }), chips);
      const li = el('li');
      li.append(info, el('button', { textContent: '×', ariaLabel: 'Delete ' + r.name, onclick: () => removeWithUndo(ref(r.id), r, r.name, fail) }));
      return li;
    }));
  }

  $('routine').onsubmit = e => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim();
    const exercises = e.target.elements.exercises.value.split(',').map(x => x.trim()).filter(Boolean);
    if (!name || !exercises.length) return;
    // The name is matched so saving it again replaces the routine.
    const old = routines.find(r => r.name.toLowerCase() === name.toLowerCase());
    setDoc(ref(old?.id), { name, exercises }).catch(fail);
    e.target.reset();
    e.target.closest('details').open = false;
  };

  return {
    watch(id) {
      uid = id;
      stop = onSnapshot(collection(db, 'users', uid, 'routines'), s => {
        routines = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.name.localeCompare(b.name));
        render();
      }, fail);
    },
    unwatch() { stop?.(); routines = []; render(); },
  };
}
