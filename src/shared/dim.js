// Ère dimensionnelle (Adrien 15/12) : la suite de l'ère spatiale, hors du système solaire.
// 5 destinations × 3 circuits (course, contre-la-montre, élimination sur la plus dure), vitesses ×1,45 → ×1,8, IA plus fortes.
// S'ouvre quand l'ère spatiale est à 100 % dans un niveau ; étoiles rangées avec celles du Tour (ids « oort.0 », « horizon.2 »…).
import { DIM_MAPS } from './dimGen.js';
import { ttTargets, TT_LAPS, starsOf, TOUR_LEVELS } from './tour.js';
import { spaceStars, SPACE_MAX, SPACE_EVENTS } from './space.js';

export const DIM_LIST = [
  ['oort', 'Lisière d\'Oort', 'Glace noire : les plaques bleues ne tiennent pas', ['Traîne de Comète', 'Banquise Noire', 'Le Grand Froid']],
  ['proxima', 'Proxima Écarlate', 'Face jour : la lumière recharge ton boost · face nuit : verglas', ['Ligne d\'Aube', 'Mer de Magma', 'Crépuscule Éternel']],
  ['nebuleuse', 'Nébuleuse Chromatique', 'Vrilles et failles en série', ['Ruban Prisme', 'Tube d\'Iris', 'Tempête Pastel']],
  ['pulsar', 'Pulsar Métronome', 'Faisceau : sois dessus au battement pour un plein de boost', ['Battement', 'Contretemps', 'Fréquence Limite']],
  ['horizon', 'Horizon Noir', '×1,8 · plafonds, doubles vrilles, la lumière se tord', ['Disque d\'Accrétion', 'Lentille', 'Singularité']],
];
// Gardiens (un par destination) : duel en 3 tours sur la carte du contre-la-montre. Victoire = 3 étoiles, défaite = 0.
export const GUARDS = {
  oort: { name: 'Sentinelle Givre', style: 'parfait', car: 'halo', desc: 'ne fait jamais d\'erreur' },
  proxima: { name: 'Braise', style: 'agressif', car: 'orage', desc: 'freine tard, boost tôt' },
  nebuleuse: { name: 'Prisma', style: 'anti', car: 'prisme', desc: 'folle d\'antimatière' },
  pulsar: { name: 'Tempo', style: 'metronome', car: 'nova', desc: 'régulier comme un métronome' },
  horizon: { name: 'Néant', style: 'agressif', car: 'seraphin', desc: 'le plus rapide de tous' },
};
export const REFLET_GAP = 0.97; // le Reflet tourne 3 % plus vite que ton meilleur tour
export const DIM_SPEED = { oort: 1.45, proxima: 1.5, nebuleuse: 1.6, pulsar: 1.7, horizon: 1.8 };

export const DESTS = DIM_LIST.map(([id, name, rule, names], i) => {
  const maps = names.map((n) => ({ name: n, track: DIM_MAPS[n] }));
  const aiOff = +(0.06 + i * 0.008).toFixed(3); // IA plus fortes que dans l'espace (≈ 5 % plus rapides en tête)
  const events = [
    { mode: 'race', track: maps[0].track, name: maps[0].name, laps: 3 },
    { mode: 'tt', track: maps[1].track, name: maps[1].name, laps: TT_LAPS, targets: ttTargets(maps[1].track) },
    { mode: 'elim', track: maps[2].track, name: maps[2].name, cars: 6 },
    { mode: 'race', track: maps[1].track, name: maps[1].name, laps: 3, cars: 2, duel: true, guard: { ...GUARDS[id], skill: 0.05 + i * 0.01 } },
  ];
  // Finale : le Reflet, ton double en antimatière, sur Singularité
  if (id === 'horizon') events.push({ mode: 'race', track: maps[2].track, name: maps[2].name, laps: 3, cars: 2, duel: true, reflet: true, guard: { name: 'Le Reflet', style: 'reflet', skill: 0.12 } });
  events.forEach((e, k) => { e.id = `${id}.${k}`; e.region = id; e.aiOff = aiOff; e.dim = true; });
  return { id, name, rule, maps, events, need: i * 5, speed: DIM_SPEED[id] };
});
export const DIM_EVENTS = Object.fromEntries(DESTS.flatMap((d) => d.events.map((e) => [e.id, e])));
export const DIM_MAX = DESTS.reduce((s, d) => s + d.events.length * 3, 0);
export const dimStars = (tour) => Object.entries(tour || {}).reduce((s, [id, v]) => s + (DIM_EVENTS[id] ? Math.min(3, v || 0) : 0), 0);
export const destStars = (tour, d) => d.events.reduce((s, e) => s + Math.min(3, starsOf(tour, e.id)), 0);
export const destOpen = (tour, d) => dimStars(tour) >= d.need;
// Niveau unique des deux ères (Adrien 16/12) : All Star, puisqu'elles s'ouvrent après le Tour All Star.
// Les étoiles déjà gagnées dans un autre niveau sont reprises (meilleur résultat) par mergeEraStars.
export const ERA_L = 'allstar';
export const isEraEv = (id) => !!(SPACE_EVENTS[id] || DIM_EVENTS[id]);
export function mergeEraStars(tourL) {
  if (!tourL || typeof tourL !== 'object') return false;
  const E = (tourL[ERA_L] = tourL[ERA_L] || {}); let changed = false;
  for (const L of TOUR_LEVELS) if (L !== ERA_L) for (const [id, v] of Object.entries(tourL[L] || {})) if (isEraEv(id) && (v || 0) > (E[id] || 0)) { E[id] = v; changed = true; }
  return changed;
}
export const PF_TITLE = 'Passeur de Faille'; // titre gagné en battant le Reflet
/** Gardien de la destination battu en duel (3 étoiles au duel dans au moins un niveau). reflet = le boss final. */
export const guardBeaten = (profile, dest, reflet = false) => TOUR_LEVELS.some((L) => starsOf(profile?.tourL?.[L], `${dest}.${reflet ? 4 : 3}`) >= 3);
/** Ouverte quand l'ère spatiale est finie à 100 % dans au moins un niveau (choix d'Adrien 15/12). */
export const dimOpen = (profile) => TOUR_LEVELS.some((L) => spaceStars(profile?.tourL?.[L]) >= SPACE_MAX);

// Univers miroir (Adrien 15/12) : dernier secteur de chaque tour à l'Horizon Noir. Couleurs en négatif, ciel à l'envers,
// musique à rebours. Rendu et son seulement : la physique, les commandes et les IA ne changent pas.
export const MIRROR = { from: 0.8, ramp: 0.03, out: 0.012 };
/** Intensité du miroir (0 à 1) à la distance s sur la piste T : montée sur 3 % du tour, retour net juste avant la ligne. */
export function mirrorK(T, s) {
  if (!T?.def || T.def.dest !== 'horizon' || !(T.length > 0)) return 0;
  const f = (((s % T.length) + T.length) % T.length) / T.length;
  if (f < MIRROR.from) return 0;
  return Math.max(0, Math.min(1, (f - MIRROR.from) / MIRROR.ramp, (1 - f) / MIRROR.out));
}
