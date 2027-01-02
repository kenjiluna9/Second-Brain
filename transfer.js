import { dayKey } from './habits.js';

export const COLLECTIONS = ['days', 'config', 'sets', 'weighins', 'classes', 'tasks', 'grades', 'library', 'goals', 'routines'];

// Quoted fields may hold commas, quotes and line breaks.
export function parseCSV(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      rows.at(-1).push(cell); cell = '';
      if (c === '\n') rows.push([]);
    } else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  const [head, ...body] = rows;
  return body.filter(r => r.some(Boolean)).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

// "December 30, 2026" or "2026-12-30" -> day key, '' if unreadable.
export function toKey(text = '') {
  const iso = text.match(/^\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const d = /^[A-Z][a-z]+ \d{1,2}, \d{4}/.test(text) ? new Date(text.split(' → ')[0]) : NaN;
  return isNaN(d) ? '' : dayKey(d);
}

// Ids come from the content, so importing the same file twice adds nothing.
const idFor = (...parts) => 'n-' + parts.join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 150);
const yes = v => v === 'Yes' || v === '__YES__';

// One Notion CSV -> { docs: [[collection, id, data]], habits, skipped }.
export function fromNotion(rows, habits) {
  const docs = [];
  let list = habits, skipped = 0;
  const has = k => rows.length && k in rows[0];

  if (has('Gym') && has('Make bed')) {
    const columns = Object.entries({ 'Make bed': 'bed', 'Read 10 pages': 'read', 'Self-Learn': 'learn', 'Brush Teeth': 'teeth', 'Sleep by 10': 'sleep' });
    if (has('NP')) {
      const first = rows.map(r => toKey(r.Date)).filter(Boolean).sort()[0];
      const old = list.find(h => h.label === 'NP');
      if (!old) list = [...list, { id: 'np', label: 'NP', from: first }];
      else if (old.from > first) list = list.map(h => h === old ? { ...h, from: first } : h);
      columns.push(['NP', old?.id ?? 'np']);
    }
    for (const r of rows) {
      const key = toKey(r.Date);
      if (!key) { skipped++; continue; }
      const day = Object.fromEntries(columns.map(([name, id]) => [id, yes(r[name])]));
      day.gym = { Done: 'done', R: 'rest', Skip: 'skip' }[r.Gym] ?? '';
      docs.push(['days', key, day]);
    }
  } else if (has('Weight (kg)')) {
    for (const r of rows) {
      const key = toKey(r.Date), kg = Number(r['Weight (kg)']);
      if (key && kg > 0) docs.push(['weighins', key, { kg }]); else skipped++;
    }
  } else if (has('Top Sets')) {
    for (const r of rows) {
      const date = toKey(r.Date);
      if (!date) { skipped++; continue; }
      r['Top Sets'].split(';').forEach((part, i) => {
        // Timed and distance entries have no weight x reps and are left out.
        const m = part.trim().match(/^(.*\S) (BW|\d+(?:\.\d+)?)x(\d+)$/);
        if (!m) { if (part.trim()) skipped++; return; }
        docs.push(['sets', idFor(date, m[1], m[2], m[3]), { date, exercise: m[1], weight: m[2] === 'BW' ? 0 : Number(m[2]), reps: Number(m[3]), rir: null, at: i }]);
      });
    }
  } else if (has('Goal') && has('Target')) {
    for (const r of rows) {
      if (!r.Goal) continue;
      const number = v => v ? Number(v.replace(/,/g, '')) : null;
      docs.push(['goals', idFor(r.Goal), { title: r.Goal, current: number(r.Current), target: number(r.Target), due: toKey(r['Target Date']), next: r['Next Action'] ?? '' }]);
    }
  } else if (has('Task')) {
    for (const r of rows) {
      if (r.Task) docs.push(['tasks', idFor(r.Task, r['Due Date']), { title: r.Task, classId: '', due: toKey(r['Due Date']), done: yes(r.Done) }]);
    }
  } else if (has('Quote') || (has('Title') && has('Status'))) {
    for (const r of rows) {
      const title = r.Quote || r.Title;
      if (!title || title.startsWith('Example')) { skipped++; continue; }
      const status = { Reading: 'Reading', Finished: 'Done' }[r.Status] ?? 'To read';
      docs.push(['library', idFor(title), { type: r.Quote ? 'Quote' : 'Book', title, author: r.Author ?? '', url: '', status, notes: r.Notes ?? '', at: Date.now() }]);
    }
  } else throw new Error('Not a file this app can import.');
  return { docs, habits: list, skipped };
}
