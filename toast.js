import { setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';

let timer;
export function showUndo(message, undo) {
  const toast = document.getElementById('toast');
  const button = Object.assign(document.createElement('button'), { textContent: 'Undo', onclick: () => { undo(); toast.hidden = true; } });
  toast.replaceChildren(Object.assign(document.createElement('span'), { textContent: message }), button);
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.hidden = true; }, 6000);
}

// Deletes at once and offers Undo for a few seconds instead of asking first.
export function removeWithUndo(ref, { id, ...data }, label, fail) {
  deleteDoc(ref).catch(fail);
  showUndo(`Deleted ${label}`, () => setDoc(ref, data).catch(fail));
}
