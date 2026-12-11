// Profil du joueur (niveau, XP, crédits, achats), gardé dans ce navigateur.
import { levelOf, xpForLevel, UNLOCKS, isUnlocked } from '../shared/progression.js';
import { TOUR_CARS } from '../shared/tour.js';
const KEY = 'retrofury.profile.v1';
export const profile = (() => {
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && typeof p.xp === 'number') return { owned: { car: [], track: [] }, tour: {}, stats: {}, ...p }; } catch {}
  return { xp: 0, credits: 0, owned: { car: [], track: [] }, tour: {}, stats: {} };
})();
let onSave = null; // compte connecté : envoi au serveur
export const setSaveHook = (fn) => { onSave = fn; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch {} if (onSave) onSave(profile); };
// Remplace le profil local (profil du compte, fusionné par le serveur).
export function replaceProfile(p) {
  if (!p) return;
  Object.assign(profile, { xp: p.xp || 0, credits: p.credits || 0, owned: { car: [], track: [], ...p.owned }, tour: p.tour || {}, stats: p.stats || {} });
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch {}
}
// Statistiques : courses (hors contre-la-montre), victoires, podiums, par mode.
export function recordResult(mode, place, total) {
  const st = profile.stats || (profile.stats = {});
  const m = st[mode] || (st[mode] = { races: 0, wins: 0, podiums: 0 });
  m.races++; if (place === 1) m.wins++; if (place <= 3 && total > 1) m.podiums++;
  save();
}
export const level = () => levelOf(profile.xp);
export const unlocked = (kind, id) => isUnlocked(profile, kind, id);
export function levelProgress() {
  const n = level(), a = xpForLevel(n), b = xpForLevel(n + 1);
  return { level: n, frac: (profile.xp - a) / (b - a), toNext: b - profile.xp };
}
// Ajoute des gains ; renvoie les niveaux gagnés et ce qui vient d'être débloqué.
export function grant(xp, cr) {
  const before = level();
  const was = { car: Object.keys(UNLOCKS.car).filter((id) => unlocked('car', id)), track: Object.keys(UNLOCKS.track).filter((id) => unlocked('track', id)) };
  profile.xp += Math.max(0, Math.round(xp)); profile.credits += Math.max(0, Math.round(cr));
  save();
  const fresh = [];
  for (const kind of ['car', 'track']) for (const id of Object.keys(UNLOCKS[kind])) if (!was[kind].includes(id) && unlocked(kind, id)) fresh.push({ kind, id });
  return { levelUp: level() > before ? level() : 0, fresh };
}
export function buy(kind, id) {
  const u = UNLOCKS[kind][id];
  if (!u || unlocked(kind, id) || profile.credits < u.price) return false;
  profile.credits -= u.price; profile.owned[kind] = [...(profile.owned[kind] || []), id]; save();
  return true;
}

// Tour du monde : garde le meilleur nombre d'étoiles de l'épreuve ; renvoie les voitures gagnées.
export function recordStars(evId, stars) {
  const tourCars = Object.values(TOUR_CARS).map((t) => t.car);
  const before = tourCars.filter((id) => unlocked('car', id));
  const prev = profile.tour[evId] || 0;
  if (stars > prev) { profile.tour[evId] = stars; save(); }
  return { prev, fresh: tourCars.filter((id) => !before.includes(id) && unlocked('car', id)) };
}
