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
