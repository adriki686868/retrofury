// Profil du joueur (niveau, XP, crédits, achats), gardé dans ce navigateur.
import { levelOf, xpForLevel, UNLOCKS, isUnlocked, grandfatherShopCars } from '../shared/progression.js';
import { modeStars } from '../shared/tour.js';
import { newAchievements } from '../shared/achievements.js';
import { ERA_L, isEraEv, mergeEraStars } from '../shared/dim.js';
const KEY = 'retrofury.profile.v1';
export const profile = (() => {
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && typeof p.xp === 'number') return (p.tourL ? (x) => x : legacy)({ owned: { car: [], track: [] }, tour: {}, stats: {}, done: {}, ...p }); } catch {}
  return { xp: 0, credits: 0, owned: { car: [], track: [] }, tour: {}, stats: {}, done: {}, ach: {} };
})();
// Anciennes voitures du Tour (6 étoiles d'un mode) : gardées par ceux qui les avaient déjà.
function legacy(p) {
  for (const [m, id] of [['race', 'mistral'], ['elim', 'kodiak'], ['tt', 'phenix'], ['champ', 'comete']]) if (modeStars(p.tour, m) >= 6 && !p.owned.car.includes(id)) p.owned.car.push(id);
  p.done = p.done || {}; p.ach = p.ach || {};
  return p;
}
let onSave = null; // compte connecté : envoi au serveur
export const setSaveHook = (fn) => { onSave = fn; };
// Tour du monde : une progression par niveau d'IA ; profile.tour pointe sur celle du niveau courant.
const TL = ['debutant', 'intermediaire', 'expert', 'allstar'];
let tourLvl = (() => { try { return JSON.parse(localStorage.getItem('retrofury.settings.v1'))?.aiLevel || 'intermediaire'; } catch { return 'intermediaire'; } })();
function pointTour(p) {
  if (!p.tourL || typeof p.tourL !== 'object') p.tourL = { [tourLvl]: p.tour || {} }; // ancienne progression -> niveau en cours
  for (const l of TL) p.tourL[l] = p.tourL[l] || {};
  mergeEraStars(p.tourL); // ères spatiale et dimensionnelle : un seul niveau (All Star)
  p.tour = p.tourL[tourLvl];
}
export function setTourLevel(l) { if (TL.includes(l)) { tourLvl = l; pointTour(profile); } }
pointTour(profile);
grandfatherShopCars(profile); // voitures devenues « boutique uniquement » : gardées si l'ancien niveau était atteint
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch {} if (onSave) onSave(profile); };
// Remplace le profil local (profil du compte, fusionné par le serveur).
export function replaceProfile(p) {
  if (!p) return;
  Object.assign(profile, { xp: p.xp || 0, credits: p.credits || 0, owned: { car: [], track: [], ...p.owned }, tour: p.tour || {}, tourL: p.tourL, custom: p.custom || {}, stats: p.stats || {}, done: p.done || {}, ach: p.ach || {}, endur: p.endur || {}, endurOn: p.endurOn || {}, trophies: Array.isArray(p.trophies) ? p.trophies : [] });
  grandfatherShopCars(profile);
  pointTour(profile); // (plus de legacy ici : il donnait des voitures Expert avec 6 étoiles du Tour Débutant)
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch {}
}
// Endurance : partie en cours par niveau, sauvegardée après chaque circuit (Adrien 13/12). null = effacer.
export function saveEndurOn(L, run) { profile.endurOn = profile.endurOn || {}; if (run) profile.endurOn[L] = run; else delete profile.endurOn[L]; save(); }
export function saveEndur(L, run) { profile.endur = profile.endur || {}; if (run) profile.endur[L] = run; else delete profile.endur[L]; save(); }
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
// Boutique : achat d'une jante, d'un sticker ou d'un son moteur avec les crédits gagnés en jeu
export function buyPart(kind, id, price) {
  const key = `${kind}_${id}`;
  profile.owned.part = profile.owned.part || [];
  if (profile.owned.part.includes(key) || profile.credits < price) return false;
  profile.credits -= price; profile.owned.part = [...profile.owned.part, key]; save();
  return true;
}
export function buy(kind, id) {
  const u = UNLOCKS[kind][id];
  if (!u || !(u.price > 0) || unlocked(kind, id) || profile.credits < u.price) return false; // jamais une voiture gagnée par un succès (S, SX, carrière…)
  profile.credits -= u.price; profile.owned[kind] = [...(profile.owned[kind] || []), id]; save();
  return true;
}

// Tour du monde : garde le meilleur nombre d'étoiles de l'épreuve ; renvoie les voitures gagnées.
const openCars = () => Object.keys(UNLOCKS.car).filter((id) => unlocked('car', id));
// level : niveau réel de l'épreuve (en ligne = niveau du salon, pas celui des Réglages) ; sans lui, niveau courant.
export function recordStars(evId, stars, level) {
  const before = openCars();
  if (isEraEv(evId)) level = ERA_L; // les ères n'ont qu'un niveau
  const T = TL.includes(level) ? (profile.tourL[level] = profile.tourL[level] || {}) : profile.tour;
  const prev = T[evId] || 0;
  if (stars > prev) { T[evId] = stars; save(); }
  return { prev, fresh: openCars().filter((id) => !before.includes(id)) };
}
// Succès (ex. « race:expert », « tev:expert:allemagne.1 ») ; renvoie les voitures que ça débloque.
export function markDone(keys) {
  const before = openCars();
  let changed = false;
  for (const k of keys) if (!profile.done[k]) { profile.done[k] = 1; changed = true; }
  if (changed) save();
  return openCars().filter((id) => !before.includes(id));
}

// Succès atteints : versés une fois (XP + crédits). Renvoie la liste pour l'afficher.
export function claimAchievements() {
  const got = newAchievements(profile);
  for (const a of got) { profile.ach[a.id] = 1; profile.xp += a.xp; profile.credits += a.cr; }
  if (got.length) save();
  return got;
}

/** Enregistre un choix de personnalisation pour une voiture. */
export function setCustom(carId, kind, id) {
  const c = profile.custom || (profile.custom = {});
  (c[carId] || (c[carId] = {}))[kind] = id;
  save();
}
