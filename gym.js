// Epley estimate. A single rep is already a 1RM.
export const oneRM = ({ weight, reps }) => reps === 1 ? weight : weight * (1 + reps / 30);

// The further a set is from failure-at-few-reps, the rougher the estimate.
// Imported sets have no RIR, so nothing backs a higher rating.
export const confidence = ({ reps, rir }) => rir == null ? 'Low' : reps + rir <= 5 ? 'High' : reps + rir <= 10 ? 'Medium' : 'Low';

// Best estimate per exercise. Names match ignoring case and outer spaces.
export function records(sets) {
  const best = new Map();
  for (const s of sets) {
    const name = s.exercise.trim().toLowerCase();
    if (s.weight > 0 && (!best.has(name) || oneRM(s) > oneRM(best.get(name)))) best.set(name, s);
  }
  return [...best.values()].sort((a, b) => a.exercise.localeCompare(b.exercise));
}

// Best estimated 1RM per date for one exercise, oldest first.
export function history(sets, exercise) {
  const name = exercise.trim().toLowerCase(), best = {};
  for (const s of sets) {
    if (s.weight > 0 && s.exercise.trim().toLowerCase() === name) best[s.date] = Math.max(best[s.date] ?? 0, oneRM(s));
  }
  return Object.keys(best).sort().map(id => ({ id, value: Math.round(best[id] * 10) / 10 }));
}

// Round numbers that enclose the values, for the chart's side lines.
export function ticks(lo, hi) {
  const raw = (hi - lo || 2) / 3, base = 10 ** Math.floor(Math.log10(raw));
  const step = base * [1, 2, 2.5, 5, 10].find(m => m * base >= raw);
  const first = Math.floor(lo / step) - (lo === hi ? 1 : 0), last = Math.ceil(hi / step) + (lo === hi ? 1 : 0);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(2)));
}
