// Used until the first habit edit is saved.
export const DEFAULT_HABITS = [
  ['gym', 'Gym'], ['bed', 'Make bed'], ['read', 'Read 10 pages'],
  ['learn', 'Self-Learn'], ['teeth', 'Brush Teeth'], ['sleep', 'Sleep by 10'],
].map(([id, label]) => ({ id, label }));

// `from` is the first day a habit counts, `to` the first day it no longer does,
// so adding or removing one never rewrites past percentages.
export const activeOn = (habits, key) =>
  habits.filter(h => (!h.from || key >= h.from) && (!h.to || key < h.to));

// Gym is 'done' | 'rest' | 'skip'; the rest are booleans. Rest days leave the denominator.
// null means nothing counted that day.
export function dailyPercent(day, habits) {
  const counted = habits.filter(({ id }) => day[id] !== 'rest');
  if (!counted.length) return null;
  const done = counted.filter(({ id }) => day[id] === true || day[id] === 'done');
  return Math.round((done.length / counted.length) * 100);
}

// Local date, not UTC: toISOString() would flip the day at 6 pm in Puebla.
export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Noon avoids daylight-saving edges.
export const keyDate = key => new Date(key + 'T12:00');

// The n day keys ending at `end`, oldest first.
export const lastDays = (n, end) => Array.from({ length: n }, (_, i) => {
  const d = keyDate(end);
  d.setDate(d.getDate() - (n - 1 - i));
  return dayKey(d);
});

// Days before the first record are blank (null); missed days after it count as 0.
export function series(days, habits, n, today) {
  const first = Object.keys(days).sort()[0] ?? today;
  return lastDays(n, today).map(key => ({
    key, pct: key < first ? null : dailyPercent(days[key] || {}, activeOn(habits, key)),
  }));
}

// Today is left out because it isn't over yet.
export function average(points, today) {
  const v = points.filter(p => p.key !== today && p.pct !== null).map(p => p.pct);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

// Days in a row a habit was done. An unfinished today doesn't break it, and gym rest days pause it.
export function streak(days, habit, today) {
  const d = keyDate(today);
  let count = 0;
  for (let key = today; !habit.from || key >= habit.from; d.setDate(d.getDate() - 1), key = dayKey(d)) {
    const v = days[key]?.[habit.id];
    if (v === true || v === 'done') count++;
    else if (v !== 'rest' && key !== today) break;
  }
  return count;
}
