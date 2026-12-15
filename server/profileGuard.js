// Progression vérifiée par le serveur (choix d'Adrien 15/12 : plus de triche par la console).
// Les courses hors ligne tournent dans le navigateur, le serveur ne peut donc pas les rejouer. Il vérifie à chaque envoi du profil :
//  - les achats : seules les voitures, circuits et pièces qui ont un prix entrent dans « owned », et leur prix est retiré des crédits ;
//  - les succès : un succès n'est accepté que si sa condition est vraiment remplie, et c'est le serveur qui ajoute sa récompense ;
//  - les gains : XP, crédits, épreuves réussies et étoiles ne peuvent pas monter plus vite qu'en jouant (réserve qui se remplit avec le temps).
import { UNLOCKS, levelOf } from '../src/shared/progression.js';
import { ACHIEVEMENTS, newAchievements } from '../src/shared/achievements.js';
import { CUSTOM_PARTS } from '../src/shared/custom.js';
import { modeStars } from '../src/shared/tour.js';

// Débit maximal en jouant sans arrêt (bien au-dessus du vrai : une course de 2 min rapporte au plus ≈ 700 XP et 170 crédits),
// et réserve de 3 h de jeu pour une longue session hors connexion.
export const RATE = { xp: 12, cr: 3, done: 0.2, stars: 0.1 }; // par seconde
const RESERVE_S = 3 * 3600;
export const CAP = Object.fromEntries(Object.entries(RATE).map(([k, v]) => [k, v * RESERVE_S]));
const START = Object.fromEntries(Object.entries(CAP).map(([k, v]) => [k, v / 6])); // compte sans réserve enregistrée : 30 min de jeu

/** Réserve de gains à l'instant now (remplie depuis la dernière synchro). */
export function refill(meta, now) {
  const m = meta && typeof meta === 'object' && meta.t ? meta : { ...START, t: now };
  const dt = Math.max(0, (now - m.t) / 1000);
  const out = { t: now };
  for (const k of Object.keys(RATE)) out[k] = Math.min(CAP[k], (+m[k] || 0) + RATE[k] * dt);
  return out;
}
// Voitures données par d'anciennes règles (gardées par ceux qui les avaient), gratuites si la règle est remplie
const LEGACY_TOUR = { mistral: 'race', kodiak: 'elim', phenix: 'tt', comete: 'champ' };
function freeCar(prev, id) {
  const u = UNLOCKS.car[id];
  if (u?.oldLevel && !(prev.done || {})['mig:shop1'] && levelOf(prev.xp || 0) >= u.oldLevel) return true; // grandfatherShopCars
  if (LEGACY_TOUR[id] && modeStars(prev.tour || {}, LEGACY_TOUR[id]) >= 6) return true;
  return false;
}
function partPrice(key) {
  const i = key.indexOf('_'); if (i < 1) return null;
  const p = (CUSTOM_PARTS[key.slice(0, i)] || []).find((x) => x.id === key.slice(i + 1));
  return p && p.price > 0 ? p.price : null;
}
const starSum = (p) => Object.values(p.tourL || {}).reduce((s, T) => s + Object.values(T || {}).reduce((a, v) => a + (+v || 0), 0), 0);

/**
 * prev : profil enregistré sur le serveur ; merged : prev fusionné avec le profil envoyé (mergeProfile).
 * Renvoie { profile, meta, fixed } ; fixed liste ce qui a été refusé (pour les journaux et les tests).
 */
export function guardProfile(prev, merged, meta, now = Date.now()) {
  if (!prev) return { profile: merged, meta: refill(null, now), fixed: [] };
  const B = refill(meta, now), fixed = [], p = { ...merged, owned: { ...merged.owned } };
  // 1. Épreuves réussies (done) : pas plus vite qu'en jouant
  const prevDone = prev.done || {}, done = { ...prevDone };
  let nDone = 0;
  for (const k of Object.keys(p.done || {})) {
    if (prevDone[k]) continue;
    if (k.startsWith('mig:') || nDone + 1 <= B.done) { done[k] = 1; if (!k.startsWith('mig:')) nDone++; } else fixed.push('done:' + k);
  }
  p.done = done;
  // 2. Étoiles du Tour (tous niveaux) : idem
  const gain = starSum(p) - starSum(prev);
  if (gain > B.stars) { p.tourL = prev.tourL; p.tour = prev.tour; fixed.push('stars:' + gain); }
  // 3. Succès : condition vérifiée ici, récompense ajoutée ici
  const prevAch = prev.ach || {}, ach = { ...prevAch };
  let achXp = 0, achCr = 0;
  const met = new Set(newAchievements({ ...p, ach: prevAch, xp: Math.min(p.xp, (prev.xp || 0) + B.xp) }).map((a) => a.id));
  for (const id of Object.keys(p.ach || {})) {
    if (prevAch[id]) continue;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a && met.has(id)) { ach[id] = 1; achXp += a.xp || 0; achCr += a.cr || 0; } else fixed.push('ach:' + id);
  }
  p.ach = ach;
  // 4. Achats : prix retirés des crédits ; ce qui n'a pas de prix (voiture gagnée en jouant…) n'entre pas dans owned
  let spend = 0;
  const buys = [];
  for (const kind of ['car', 'track']) {
    const was = new Set(prev.owned?.[kind] || []), keep = [...was];
    for (const id of p.owned[kind] || []) {
      if (was.has(id)) continue;
      const u = UNLOCKS[kind][id];
      if (kind === 'car' && freeCar(prev, id)) keep.push(id);
      else if (u && u.price > 0) buys.push({ kind, id, price: u.price, keep });
      else fixed.push(`owned:${kind}:${id}`);
    }
    p.owned[kind] = keep;
  }
  const wasPart = new Set(prev.owned?.part || []), parts = [...wasPart];
  for (const k of p.owned.part || []) {
    if (wasPart.has(k)) continue;
    const price = partPrice(k);
    if (price) buys.push({ kind: 'part', id: k, price, keep: parts }); else fixed.push('owned:part:' + k);
  }
  p.owned.part = parts;
  // 5. Gains : au plus la réserve (+ récompenses des succès vérifiés)
  const xpMax = (prev.xp || 0) + B.xp + achXp;
  if (p.xp > xpMax) { fixed.push('xp:' + Math.round(p.xp - xpMax)); p.xp = xpMax; }
  if (p.xp < (prev.xp || 0)) p.xp = prev.xp || 0;
  let budget = (prev.credits || 0) + B.cr + achCr; // crédits possibles avant achats
  buys.sort((a, b) => a.price - b.price); // les moins chers d'abord si tout ne passe pas
  for (const b of buys) { if (spend + b.price <= budget) { spend += b.price; b.keep.push(b.id); } else fixed.push(`achat:${b.kind}:${b.id}`); }
  const crMax = budget - spend;
  if (p.credits > crMax) { if (p.credits - crMax > 1) fixed.push('cr:' + Math.round(p.credits - crMax)); p.credits = crMax; }
  p.credits = Math.max(0, Math.round(p.credits)); p.xp = Math.round(p.xp);
  // réserve consommée par ce qui a été accepté
  const xpGain = Math.max(0, p.xp - (prev.xp || 0) - achXp), crGain = Math.max(0, p.credits + spend - (prev.credits || 0) - achCr);
  const starGain = Math.max(0, starSum(p) - starSum(prev));
  const m2 = { t: now, xp: Math.max(0, B.xp - xpGain), cr: Math.max(0, B.cr - crGain), done: Math.max(0, B.done - nDone), stars: Math.max(0, B.stars - starGain) };
  return { profile: p, meta: m2, fixed };
}
