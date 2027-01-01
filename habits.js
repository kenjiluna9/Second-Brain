export const HABITS = [
  ['gym', 'Gym'], ['bed', 'Make bed'], ['read', 'Read 10 pages'],
  ['learn', 'Self-Learn'], ['teeth', 'Brush Teeth'], ['sleep', 'Sleep by 10'],
];

// Gym is 'done' | 'rest' | 'skip'; the rest are booleans. Rest days leave the denominator.
export function dailyPercent(day) {
  const counted = HABITS.filter(([id]) => day[id] !== 'rest');
  const done = counted.filter(([id]) => day[id] === true || day[id] === 'done');
  return Math.round((done.length / counted.length) * 100);
}

// Local date, not UTC: toISOString() would flip the day at 6 pm in Puebla.
export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
