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
// BUAP calendar, Primavera 2027: first and last day of classes, and days off in between.
const TERM = ['2027-01-05', '2027-05-28'];
const OFF = ['02-01', '03-12', '03-15', '03-22', '03-23', '03-24', '03-25', '03-26', '03-27', '03-29', '03-30', '03-31',
  '04-01', '04-02', '05-01', '05-05', '05-10', '05-15'].map(d => '2027-' + d);
export const isClassDay = key => key >= TERM[0] && key <= TERM[1] && !OFF.includes(key);

export function standing(grades) {
  const graded = grades.reduce((a, g) => a + g.weight, 0);
  return { graded, average: graded ? grades.reduce((a, g) => a + g.score * g.weight, 0) / graded : null };
}

// Tasks saved before categories existed all came from the Uni tab.
export const category = t => t.category || 'Uni';

// Soonest first, undated last; on the same day, higher priority first.
const RANK = { High: 0, Normal: 1, Low: 2 };
export const openTasks = tasks => tasks.filter(t => !t.done)
  .sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || RANK[a.priority || 'Normal'] - RANK[b.priority || 'Normal']);
