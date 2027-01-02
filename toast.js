import { setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';

let timer;
// Deletes at once and offers Undo for a few seconds instead of asking first.
export function removeWithUndo(ref, { id, ...data }, label, fail) {
  deleteDoc(ref).catch(fail);
  const toast = document.getElementById('toast');
  const undo = Object.assign(document.createElement('button'), { textContent: 'Undo', onclick: () => { setDoc(ref, data).catch(fail); toast.hidden = true; } });
  toast.replaceChildren(`Deleted ${label}`, undo);
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.hidden = true; }, 6000);
}
