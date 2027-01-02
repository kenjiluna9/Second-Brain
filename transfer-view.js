import { collection, doc, getDocsFromServer, writeBatch } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { COLLECTIONS, parseCSV, fromNotion } from './transfer.js';
import { dayKey } from './habits.js';

const $ = id => document.getElementById(id);

// current() returns { uid, habits, ready } from the app.
export function setupTransfer(db, fail, current) {
  $('backup').onclick = async () => {
    try {
      const { uid } = current();
      const data = {};
      // From the server on purpose: an offline cache could give a partial backup.
      for (const name of COLLECTIONS) {
        const snap = await getDocsFromServer(collection(db, 'users', uid, name));
        data[name] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'second-brain', data }, null, 1)], { type: 'application/json' }));
      a.download = `second-brain-backup-${dayKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { fail(e); }
  };

  $('restore').onchange = async e => {
    try {
      const { uid, habits, ready } = current();
      if (!ready) throw new Error('Still loading. Try again in a moment.');
      const docs = [];
      let list = habits, skipped = 0;
      for (const file of e.target.files) {
        const text = await file.text();
        if (file.name.endsWith('.json')) {
          const backup = JSON.parse(text);
          if (backup.app !== 'second-brain') throw new Error(file.name + ' is not a backup of this app.');
          for (const name of COLLECTIONS) for (const [id, value] of Object.entries(backup.data[name] ?? {})) docs.push([name, id, value]);
        } else {
          const result = fromNotion(parseCSV(text), list);
          docs.push(...result.docs);
          list = result.habits;
          skipped += result.skipped;
        }
      }
      if (list !== habits) docs.push(['config', 'habits', { list }]);
      if (!docs.length || !confirm(`Import ${docs.length} records (${skipped} skipped)? Records with the same date or name are replaced.`)) return;
      // Firestore takes at most 500 writes per batch.
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const [name, id, value] of docs.slice(i, i + 400)) batch.set(doc(db, 'users', uid, name, id), value);
        batch.commit().catch(fail);
      }
    } catch (err) { fail(err); }
    finally { e.target.value = ''; }
  };
}
