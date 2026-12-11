// Profil du joueur (niveau, XP, crédits, achats), gardé dans ce navigateur.
import { levelOf, xpForLevel, UNLOCKS, isUnlocked } from '../shared/progression.js';
const KEY = 'retrofury.profile.v1';
export const profile = (() => {
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && typeof p.xp === 'number') return { owned: { car: [], track: [] }, ...p }; } catch {}
  return { xp: 0, credits: 0, owned: { car: [], track: [] } };
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch {} };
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
