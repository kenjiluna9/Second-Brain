import { collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { safeUrl, find } from './library.js';
import { quoteOfDay } from './goals.js';
import { dayKey } from './habits.js';
import { removeWithUndo } from './toast.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);

export function setupLibrary(db, fail, changed) {
  let uid, stop, editing, items = [];
  const ref = id => id ? doc(db, 'users', uid, 'library', id) : doc(collection(db, 'users', uid, 'library'));
  const form = $('item');

  function reset() {
    editing = undefined;
    form.reset();
    $('item-box').open = false;
  }

  function render() {
    const q = quoteOfDay(items, dayKey());
    $('quote').hidden = !q;
    $('quote').replaceChildren(...(q ? [el('p', { textContent: q.title }), el('cite', { textContent: q.author || '' })] : []));
    const list = find(items, $('filter').value, $('search').value);
    $('items').replaceChildren(...list.map(i => {
      const url = safeUrl(i.url);
      const title = url ? el('a', { href: url, target: '_blank', rel: 'noopener', textContent: i.title }) : el('strong', { textContent: i.title });
      const info = el('div');
      info.append(title, el('p', { className: 'muted', textContent: [i.type, i.author, i.type === 'Book' && i.status, i.tags, i.type === 'Quote' && i.fav && '★ On Home'].filter(Boolean).join(' · ') }));
      if (i.notes) info.append(el('p', { className: 'notes', textContent: i.notes }));
      const edit = el('button', { textContent: 'Edit', ariaLabel: 'Edit ' + i.title, onclick: () => {
        for (const k of ['type', 'title', 'url', 'status', 'notes']) form.elements[k].value = i[k] || form.elements[k].value;
        form.elements.url.value = i.url || '';
        form.elements.author.value = i.author || '';
        form.elements.tags.value = i.tags || '';
        form.elements.fav.checked = !!i.fav;
        form.elements.notes.value = i.notes || '';
        editing = i.id;
        $('item-box').open = true;
        form.elements.title.focus();
      } });
      const del = el('button', { textContent: '×', ariaLabel: 'Delete ' + i.title, onclick: () => {
        removeWithUndo(ref(i.id), i, i.title, fail);
        if (editing === i.id) reset();
      } });
      const li = el('li');
      li.append(info, edit, del);
      return li;
    }));
    if (!list.length) $('items').append(el('li', { className: 'muted', textContent: items.length ? 'Nothing matches.' : 'Nothing saved yet.' }));
  }

  form.onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, x.trim()]));
    if (!v.title) return;
    v.fav = form.elements.fav.checked;
    // No await: offline, the promise only resolves once the server has the write.
    setDoc(ref(editing), editing ? v : { ...v, at: Date.now() }, { merge: true }).catch(fail);
    reset();
  };
  $('cancel').onclick = reset;
  $('search').oninput = $('filter').onchange = render;

  return {
    render,
    items: () => items,
    watch(id) {
      uid = id;
      stop = onSnapshot(collection(db, 'users', uid, 'library'), s => { items = s.docs.map(d => ({ ...d.data(), id: d.id })); render(); changed(); }, fail);
    },
    unwatch() {
      stop?.();
      items = [];
      reset();
      render();
    },
  };
}
