import { collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { DAYS, parseSlots, classesOn, isClassDay, standing, openTasks, category } from './uni.js';
import { removeWithUndo, showUndo } from './toast.js';
import { keyDate } from './habits.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
const row = (...kids) => { const li = el('li'); li.append(...kids); return li; };
const span = textContent => el('span', { textContent });

export function setupUni(db, fail, today) {
  let uid, stops = [], data = { classes: [], tasks: [], grades: [] };
  const ref = (kind, id) => id ? doc(db, 'users', uid, kind, id) : doc(collection(db, 'users', uid, kind));
  // No await: offline, the promise only resolves once the server has the write.
  const put = (kind, id, value) => setDoc(ref(kind, id), value, { merge: true }).catch(fail);
  const button = (textContent, label, onclick) => el('button', { type: 'button', textContent, ariaLabel: label, onclick });
  const remove = (kind, id, what) => button('×', 'Delete ' + what, () => removeWithUndo(ref(kind, id), data[kind].find(x => x.id === id), what, fail));
  const className = id => data.classes.find(c => c.id === id)?.name ?? 'No class';
  const empty = text => row(el('span', { className: 'muted', textContent: text }));

  function taskRow(t) {
    const box = el('input', { type: 'checkbox', checked: t.done, onchange: () => {
      const done = box.checked;
      put('tasks', t.id, { done });
      if (done) showUndo(`Done: ${t.title}`, () => put('tasks', t.id, { done: false }));
    } });
    const due = t.due ? keyDate(t.due).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'No date';
    const label = el('label');
    label.append(box, span(`${t.title} · ${t.classId ? className(t.classId) : category(t)}${t.priority && t.priority !== 'Normal' ? ` · ${t.priority} priority` : ''} · ${!t.done && t.due && t.due < today ? 'Overdue, ' : ''}${due}`));
    return row(label, remove('tasks', t.id, t.title));
  }

  function render(day = today) {
    today = day;
    const open = openTasks(data.tasks);
    const ahead = keyDate(today);
    ahead.setDate(ahead.getDate() + 14);
    const soon = open.filter(t => keyDate(t.due) <= ahead);
    const uni = t => category(t) === 'Uni';
    const only = $('task-filter').value, shown = t => !only || category(t) === only;
    const fill = (id, list) => $(id).replaceChildren(...list.map(taskRow));
    for (const [id, list] of [['home-upcoming', soon], ['upcoming', soon.filter(uni)]]) {
      fill(id, list);
      if (!list.length) $(id).append(empty('Nothing due in the next 14 days.'));
    }
    fill('tasks', open.filter(uni));
    fill('done', data.tasks.filter(t => t.done && uni(t)));
    fill('all-tasks', open.filter(shown));
    fill('all-done', data.tasks.filter(t => t.done && shown(t)));
    $('class-tags').replaceChildren(...data.classes.map(c => new Option(c.name)));

    const weekday = (keyDate(today).getDay() + 6) % 7; // Monday = 0
    const slot = s => row(span(s.name), el('span', { className: 'muted', textContent: `${s.start}–${s.end}` }));
    // shortcut: the calendar in uni.js covers Primavera 2027 only; add the next term when it starts.
    const now = isClassDay(today) ? classesOn(data.classes, weekday) : [];
    $('home-classes').replaceChildren(...(now.length ? now.map(slot) : [empty('No classes today.')]));
    $('schedule').replaceChildren(...DAYS.flatMap((d, i) => {
      const list = classesOn(data.classes, i);
      if (!list.length) return [];
      const ul = el('ul');
      ul.append(...list.map(slot));
      return [el('h3', { textContent: i === weekday ? d + ' · today' : d }), ul];
    }));

    const select = $('task').elements.classId, chosen = select.value;
    select.replaceChildren(new Option('No class', ''), ...data.classes.map(c => new Option(c.name, c.id)));
    select.value = chosen;
    const gradeSelect = $('grade').elements.classId, picked = gradeSelect.value;
    gradeSelect.replaceChildren(...data.classes.map(c => new Option(c.name, c.id)));
    if (picked) gradeSelect.value = picked;

    $('grades').replaceChildren(...data.classes.flatMap(c => {
      const list = data.grades.filter(g => g.classId === c.id);
      const { graded, average } = standing(list);
      const ul = el('ul');
      ul.append(...list.map(g => row(span(`${g.name} · ${g.weight}% · ${g.score}`), remove('grades', g.id, g.name))));
      return [el('h3', { textContent: average === null ? `${c.name}: no grades yet` : `${c.name}: ${average.toFixed(2)} (${graded}% graded)` }), ul];
    }));

    $('classes').replaceChildren(...data.classes.map(c => row(
      span([c.name, c.code, c.nrc && 'NRC ' + c.nrc, c.prof].filter(Boolean).join(' · ')),
      button('Library', 'Library items for ' + c.name, () => {
        $('filter').value = '';
        $('search').value = c.name;
        $('search').dispatchEvent(new Event('input'));
        location.hash = 'library';
      }),
      button('Edit', 'Edit ' + c.name, () => {
        const f = $('class').elements;
        for (const k of ['name', 'code', 'nrc', 'prof', 'slots']) f[k].value = c[k] || '';
        $('class').dataset.id = c.id;
        $('class-form').open = true;
        f.name.focus();
      }),
      remove('classes', c.id, c.name))));
  }

  const values = form => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
  $('task').onsubmit = $('home-task').onsubmit = e => {
    e.preventDefault();
    const v = values(e.target);
    if (!v.title) return;
    put('tasks', null, { category: 'Uni', ...v, done: false });
    e.target.elements.title.value = '';
  };
  $('task-filter').onchange = () => render();
  $('grade').onsubmit = e => {
    e.preventDefault();
    const v = values(e.target);
    if (!v.name || !v.classId) return;
    put('grades', null, { ...v, weight: Number(v.weight), score: Number(v.score) });
    e.target.elements.name.value = e.target.elements.score.value = '';
  };
  $('class').onsubmit = e => {
    e.preventDefault();
    const v = values(e.target), slots = e.target.elements.slots;
    if (!v.name) return;
    if (!parseSlots(v.slots)) { slots.setCustomValidity('Use: Mon 07:00-09:00, Fri 07:00-08:00'); slots.reportValidity(); return; }
    put('classes', e.target.dataset.id || null, v);
    delete e.target.dataset.id;
    e.target.reset();
  };
  $('class').elements.slots.oninput = e => e.target.setCustomValidity('');
  $('import').onchange = async e => {
    try {
      const list = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(list) || !list.every(c => c.name && c.nrc && typeof c.slots === 'string' && parseSlots(c.slots))) throw new Error('That file is not a class list.');
      // The NRC is the id, so importing twice does not duplicate.
      for (const { name, code, nrc, prof, slots } of list) put('classes', String(nrc), { name, code, nrc, prof, slots });
    } catch (err) { fail(err); }
    e.target.value = '';
  };

  return {
    render,
    watch(id) {
      uid = id;
      for (const kind of Object.keys(data)) stops.push(onSnapshot(collection(db, 'users', uid, kind), s => {
        data[kind] = s.docs.map(d => ({ ...d.data(), id: d.id }));
        if (kind === 'classes') data[kind].sort((a, b) => a.name.localeCompare(b.name));
        render();
      }, fail));
    },
    unwatch() {
      stops.forEach(stop => stop());
      stops = [];
      data = { classes: [], tasks: [], grades: [] };
      render();
    },
  };

}
