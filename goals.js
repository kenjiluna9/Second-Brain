// Percent of the way to the target, capped at 100. null when there is no target.
export const progress = g => g.target > 0 ? Math.min(100, Math.round((g.current || 0) / g.target * 100)) : null;

// Same quote all day on every device, a different pick from day to day.
export function quoteOfDay(items, day) {
  const quotes = items.filter(i => i.type === 'Quote').sort((a, b) => a.id.localeCompare(b.id));
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return quotes[((h ^ (h >>> 13)) >>> 0) % quotes.length] ?? null;
}
