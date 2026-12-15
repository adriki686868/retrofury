// Semaines du défi (ISO, lundi 0 h UTC). Module sans dépendance : utilisé par custom.js (trophées) et daily.js.
const DAY = 864e5;
const mondayOf = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); };
/** Semaine ISO de l'instant t : « 2026-51 ». */
export function weekOf(t = Date.now()) {
  const thu = new Date(mondayOf(t) + 3 * DAY), y = thu.getUTCFullYear();
  const n = 1 + Math.floor((thu - Date.UTC(y, 0, 1)) / (7 * DAY));
  return `${y}-${String(n).padStart(2, '0')}`;
}
export const prevWeek = (t = Date.now()) => weekOf(mondayOf(t) - DAY);
/** Fin de la semaine en cours (lundi suivant, 0 h UTC), en ms. */
export const weekEnd = (t = Date.now()) => mondayOf(t) + 7 * DAY;
/** Lundi (date UTC) d'une semaine « 2026-51 ». */
export function weekStart(week) {
  const [y, n] = week.split('-').map(Number), jan4 = Date.UTC(y, 0, 4);
  return mondayOf(jan4) + (n - 1) * 7 * DAY;
}
export const weekLabel = (week) => `semaine ${+week.split('-')[1]} · ${week.split('-')[0]}`;
export const WEEK_RE = /^\d{4}-\d{2}$/;
/** Toutes les semaines de trophée possibles (depuis le lancement du défi de la semaine). */
export function trophyWeeks(from = '2026-50', count = 270) {
  const out = []; let t = weekStart(from);
  for (let i = 0; i < count; i++, t += 7 * DAY) out.push(weekOf(t));
  return out;
}
