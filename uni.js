export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// "Mon 07:00-09:00, Fri 07:00-08:00" -> [{ day: 0, start, end }]. null if any part is invalid.
export function parseSlots(text) {
  const out = [];
  for (const part of text.split(',').map(x => x.trim()).filter(Boolean)) {
    const m = part.match(/^([a-z]{3}) +([01]\d|2[0-3]):([0-5]\d) *[-–] *([01]\d|2[0-3]):([0-5]\d)$/i);
    const day = m && DAYS.findIndex(d => d.toLowerCase() === m[1].toLowerCase());
    if (!m || day < 0) return null;
    const start = `${m[2]}:${m[3]}`, end = `${m[4]}:${m[5]}`;
    if (end <= start) return null;
    out.push({ day, start, end });
  }
  return out;
}

export const classesOn = (classes, day) => classes
  .flatMap(c => (parseSlots(c.slots || '') || []).filter(s => s.day === day).map(s => ({ ...s, name: c.name })))
  .sort((a, b) => a.start.localeCompare(b.start));

// Weighted average (0-10) of what has been graded, and how much of the course that is.
export function standing(grades) {
  const graded = grades.reduce((a, g) => a + g.weight, 0);
  return { graded, average: graded ? grades.reduce((a, g) => a + g.score * g.weight, 0) / graded : null };
}

export const openTasks = tasks => tasks.filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due));
