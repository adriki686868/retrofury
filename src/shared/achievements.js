// Succès : objectifs qui rapportent XP et crédits (versés une seule fois, automatiquement).
import { levelOf, UNLOCKS, isUnlocked, countryDone, LEVEL_IDS, tourLevelFull } from './progression.js';
import { REGIONS, totalStars, bestTour, TOUR_MAX, EVENTS, TOUR_LEVELS } from './tour.js';
import { CAREER_MODES, careerLevels, careerMaps, careerCount } from './career.js';

const wins = (p) => Object.values(p.stats || {}).reduce((s, m) => s + (m.wins || 0), 0);
const podiums = (p) => Object.values(p.stats || {}).reduce((s, m) => s + (m.podiums || 0), 0);
const races = (p) => Object.values(p.stats || {}).reduce((s, m) => s + (m.races || 0), 0);
const anyDone = (p, pre) => Object.keys(p.done || {}).some((k) => k.startsWith(pre) || k.startsWith('free:' + pre)); // free: = partie libre (hors carrière)
const doneAt = (p, lvl) => Object.keys(p.done || {}).filter((k) => !k.startsWith('tev:') && !k.startsWith('full:') && k.endsWith(':' + lvl)).length;
const countries = (p) => REGIONS.filter((r) => countryDone(p, r.id)).length;
const cars = (p) => Object.keys(UNLOCKS.car).filter((id) => isUnlocked(p, 'car', id)).length;
const online = (p) => p.stats?.online?.races || 0;

// [id, nom, description, valeur(profil), objectif, xp, crédits]
const LIST = [
  ['start', 'Premier départ', 'Termine une course', races, 1, 100, 100],
  ['win1', 'Première victoire', 'Gagne une course', wins, 1, 200, 150],
  ['win10', 'Habitué du podium', 'Gagne 10 courses', wins, 10, 600, 500],
  ['win50', 'Machine à gagner', 'Gagne 50 courses', wins, 50, 2000, 1500],
  ['pod5', 'Sur la boîte', '5 podiums', podiums, 5, 300, 200],
  ['pod25', 'Abonné au podium', '25 podiums', podiums, 25, 900, 700],
  ['elim', 'Dernier debout', 'Gagne une élimination', (p) => +anyDone(p, 'elim:'), 1, 300, 250],
  ['champ', 'Champion', 'Gagne un championnat', (p) => +anyDone(p, 'champ:'), 1, 400, 300],
  ['tt', 'Chrono d’or', 'Décroche l’or en contre-la-montre', (p) => +anyDone(p, 'tt:'), 1, 300, 250],
  ['exp', 'Pilote expert', 'Réussis 3 modes en Expert', (p) => doneAt(p, 'expert'), 3, 1200, 1000],
  ['star', 'All Star', 'Réussis 3 modes en All Star', (p) => doneAt(p, 'allstar'), 3, 2500, 2000],
  ['c1', 'Premier tampon', 'Prends 10 étoiles sur 12 dans un pays du Tour', countries, 1, 300, 250],
  ['c5', 'Globe-trotteur', 'Termine 5 pays', countries, 5, 900, 700],
  ['c10', 'Grand voyageur', 'Termine 10 pays', countries, 10, 1800, 1400],
  ['c20', 'Tour du monde bouclé', 'Termine les 20 pays', countries, 20, 5000, 4000],
  ['s60', 'Pluie d’étoiles', '60 étoiles dans le Tour', (p) => totalStars(bestTour(p)), 60, 800, 600],
  ['s240', 'Constellation', `Toutes les étoiles du Tour dans les 4 niveaux (${TOUR_MAX * 4})`, (p) => TOUR_LEVELS.reduce((s, L) => s + tourLevelStars(p, L), 0), TOUR_MAX * 4, 6000, 5000],
  ['lv5', 'Niveau 5', 'Atteins le niveau 5', (p) => levelOf(p.xp), 5, 0, 500],
  ['lv10', 'Niveau 10', 'Atteins le niveau 10', (p) => levelOf(p.xp), 10, 0, 1200],
  ['lv20', 'Niveau 20', 'Atteins le niveau 20', (p) => levelOf(p.xp), 20, 0, 3000],
  ['car5', 'Petit garage', 'Possède 5 voitures', cars, 5, 400, 300],
  ['car15', 'Collectionneur', 'Possède 15 voitures', cars, 15, 1200, 900],
  ['car30', 'Grand garage', 'Possède 30 voitures', cars, 30, 2500, 2000],
  ['carAll', 'Musée roulant', `Possède les ${Object.keys(UNLOCKS.car).length} voitures`, cars, Object.keys(UNLOCKS.car).length, 8000, 6000], // nombre réel (l’ancien « 51 » datait d’avant les versions S/SX)
  ['on1', 'Entre potes', 'Fais une course en ligne', online, 1, 200, 150],
  ['on25', 'Pilier du salon', '25 courses en ligne', online, 25, 1000, 800],
];
// Niveaux finis à 100 % (Adrien 13/12 : tous les niveaux sont ouverts, la récompense et le succès viennent à 100 %)
const FULL_NAMES = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', fracas: 'Fracas', endur: 'Endurance', tour: 'Tour du monde' };
const FULL_LVL = { debutant: ['Débutant', 400, 300], intermediaire: ['Intermédiaire', 800, 600], expert: ['Expert', 1500, 1200], allstar: ['All Star', 3000, 2500] };
for (const [m, mn] of Object.entries(FULL_NAMES)) for (const [l, [ln, xp, cr]] of Object.entries(FULL_LVL)) {
  if (l === 'allstar' && !['endur', 'tour'].includes(m)) continue; // les carrières ont 3 niveaux
  const how = m === 'tour' ? 'Toutes les étoiles du Tour' : m === 'endur' ? 'Gagne l’endurance' : 'Réussis les 20 épreuves';
  LIST.push([`full_${m}_${l}`, `${mn} ${ln} à 100 %`, `${how} en ${ln}`, (p) => +!!(p.done || {})[`full:${m}:${l}`], 1, xp, cr]);
}
// Adrien 15/12 : crédits des succès divisés par 2 (51 350 au total avant, soit l'équivalent de centaines de courses)
export const ACHIEVEMENTS = LIST.map(([id, name, desc, value, goal, xp, cr]) => ({ id, name, desc, value, goal, xp, cr: Math.round(cr / 2) }));
export const achProgress = (p, a) => Math.min(a.goal, a.value(p) || 0);
// Succès atteints mais pas encore versés.
export const newAchievements = (p) => ACHIEVEMENTS.filter((a) => !(p.ach || {})[a.id] && achProgress(p, a) >= a.goal);

// Progression d'un mode hors ligne (0..1), pour la jauge à côté du bouton.
// Toujours entre 0 et 1 (bug 14/12 : le Tour affichait 101 % car il comptait 12 étoiles par pays au lieu de 15).
const clamp01 = (x) => (x > 0 ? Math.min(1, x) : 0);
/** Étoiles d'un niveau du Tour, seulement sur les épreuves qui existent (3 max chacune). */
export const tourLevelStars = (p, L) => Object.entries((p.tourL || {})[L] || {}).reduce((s, [id, v]) => s + (EVENTS[id] ? Math.min(3, v || 0) : 0), 0);
/** Progression d'un niveau du Tour (0..1). */
export const tourLevelProgress = (p, L) => clamp01(tourLevelStars(p, L) / TOUR_MAX);
export function modeProgress(p, mode) {
  // Tour du monde : progression totale, les 4 niveaux confondus (Adrien 14/12)
  if (mode === 'tour') return clamp01(TOUR_LEVELS.reduce((s, L) => s + tourLevelStars(p, L), 0) / (TOUR_LEVELS.length * TOUR_MAX));
  // Carrières : épreuves réussies sur toutes les épreuves de tous les niveaux
  if (CAREER_MODES.includes(mode)) {
    const LV = careerLevels(mode), tot = LV.reduce((s, L) => s + careerMaps(mode, L).length, 0);
    return tot ? clamp01(LV.reduce((s, L) => s + careerCount(p, mode, L), 0) / tot) : 0;
  }
  // Heure de pointe : épreuves réussies sur les 3 niveaux (avant : niveaux finis sur 4, plafonné à 75 %)
  // (clés rushKey de rush.js, 3 niveaux × 20 ; rush.js n'est pas importé ici : il créerait une boucle d'imports avec track.js)
  if (mode === 'rush') return clamp01(Object.keys(p.done || {}).filter((k) => /^cev:rush:(debutant|intermediaire|expert):\d+$/.test(k)).length / 60);
  return clamp01(LEVEL_IDS.filter((l) => (p.done || {})[`${mode}:${l}`]).length / LEVEL_IDS.length);
}
