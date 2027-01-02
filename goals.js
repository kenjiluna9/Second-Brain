import { records, oneRM } from './gym.js';

// A goal's current number: typed by hand, or read from the app's data. null when there is no data yet.
export function currentValue(g, { sets, weights, items }) {
  if (g.source === 'weight') return weights.at(-1)?.kg ?? null;
  if (g.source === 'books') return items.filter(i => i.type === 'Book' && i.status === 'Done').length;
  if (g.source?.startsWith('1rm:')) {
    const name = g.source.slice(4).toLowerCase();
    const best = records(sets).find(s => s.exercise.trim().toLowerCase() === name);
    return best ? Math.round(oneRM(best) * 10) / 10 : null;
  }
  return g.current ?? null;
}

// Share of the way from where the goal started to its target.
const covered = (g, current) => g.target === g.start ? Number(current === g.target) : (current - g.start) / (g.target - g.start);

// Percent for the bar, 0 to 100. null when it cannot be known.
// Body weight may need to go down, so it is measured from the starting weight.
export function progress(g, current = g.current) {
  if (!(g.target > 0)) return null;
  if (g.source === 'weight' && (current == null || g.start == null)) return null;
  const share = g.source === 'weight' ? covered(g, current) : (current || 0) / g.target;
  return Math.max(0, Math.min(100, Math.round(share * 100)));
}

// Compares the distance covered with the time used between the day the goal was saved and its date.
export function pace(g, current, today) {
  if (!(g.target > 0) || !g.due || !g.since || g.start == null || current == null || g.due <= g.since) return null;
  const done = covered(g, current);
  if (done >= 1) return 'Reached';
  if (today > g.due) return 'Past due';
  const time = (Date.parse(today) - Date.parse(g.since)) / (Date.parse(g.due) - Date.parse(g.since));
  return done - time > 0.05 ? 'Ahead of pace' : time - done > 0.05 ? 'Behind pace' : 'On pace';
}

// Same quote all day on every device, a different pick from day to day.
export function quoteOfDay(items, day) {
  const all = items.filter(i => i.type === 'Quote').sort((a, b) => a.id.localeCompare(b.id));
  // Favorites take over the rotation; with none marked, every quote rotates.
  const favorites = all.filter(i => i.fav), quotes = favorites.length ? favorites : all;
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return quotes[((h ^ (h >>> 13)) >>> 0) % quotes.length] ?? null;
}
