// Only web links become clickable, so a saved "javascript:" address can never run.
export const safeUrl = url => /^https?:\/\//i.test(url || '') ? url : '';

// Newest first, filtered by type and by text in the title, author, tags or notes.
export function find(items, type, query) {
  const q = query.trim().toLowerCase();
  return items
    .filter(i => (!type || i.type === type) && `${i.title} ${i.author || ''} ${i.tags || ''} ${i.notes || ''}`.toLowerCase().includes(q))
    .sort((a, b) => b.at - a.at);
}
