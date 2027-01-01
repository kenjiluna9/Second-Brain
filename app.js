import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { firebaseConfig } from './config.js';
import { HABITS, dailyPercent, dayKey } from './habits.js';

const $ = id => document.getElementById(id);
const fail = e => { $('error').textContent = e.message; };
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });

let user, today, day = {}, stop;

function route() {
  const views = [...document.querySelectorAll('[data-view]')];
  const name = views.some(v => '#' + v.dataset.view === location.hash) ? location.hash.slice(1) : 'home';
  views.forEach(v => v.hidden = v.dataset.view !== name);
  document.querySelectorAll('nav a').forEach(a =>
    a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}

// No await: offline, the promise only resolves once the server has the write.
const save = (id, value) => setDoc(doc(db, 'users', user.uid, 'days', today), { [id]: value }, { merge: true }).catch(fail);

function render() {
  const pct = dailyPercent(day);
  $('pct').textContent = pct + '%';
  $('bar').value = pct;
  for (const [id] of HABITS) {
    const el = $('h-' + id);
    if (id === 'gym') el.value = day[id] || ''; else el.checked = !!day[id];
  }
}

function watchToday() {
  stop?.();
  today = dayKey();
  day = {};
  render();
  $('date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  stop = onSnapshot(doc(db, 'users', user.uid, 'days', today), s => { day = s.data() || {}; render(); }, fail);
}

for (const [id, label] of HABITS) {
  const li = document.createElement('li');
  li.innerHTML = id === 'gym'
    ? `<label for="h-gym">${label}</label><select id="h-gym"><option value="">Not set</option><option value="done">Done</option><option value="rest">R (rest)</option><option value="skip">Skip</option></select>`
    : `<label><input type="checkbox" id="h-${id}">${label}</label>`;
  li.addEventListener('change', e => save(id, id === 'gym' ? e.target.value : e.target.checked));
  $('habits').append(li);
}

$('signin').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail);
$('signout').onclick = () => signOut(auth).catch(fail);
onAuthStateChanged(auth, u => {
  user = u;
  $('gate').hidden = !!u;
  $('app').hidden = !u;
  $('error').textContent = '';
  if (u) watchToday(); else stop?.();
});

const newDay = () => { if (user && today !== dayKey()) watchToday(); };
document.addEventListener('visibilitychange', newDay);
setInterval(newDay, 60000);
addEventListener('hashchange', route);
route();
navigator.serviceWorker?.register('sw.js').catch(fail);
