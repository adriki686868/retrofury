// Étape spatiale (Adrien 14/12) : débloquée quand le Tour du monde est fini à 100 % dans un niveau.
// 5 astres dans l'ordre (Lune, Mars, Saturne, Jupiter, Soleil), 3 cartes chacun (Adrien 14/12 : course, contre-la-montre, élimination ; la plus dure en dernier).
// Les étoiles sont rangées avec celles du Tour (profile.tourL[niveau]) sous des ids « lune.0 », « mars.2 »…
import { SPACE_MAPS, SPACE_REF } from './spaceTracks.js';
import { ttTargets, TT_LAPS, starsOf, tourLevelFullOf, TOUR_LEVELS } from './tour.js';

export const ASTRES_LIST = [
  ['lune', 'Lune', 'roues', ['Mer de la Tranquillité', 'Cratère Copernic', 'Face Cachée']],
  ['mars', 'Mars', 'roues', ['Plaines d\'Utopia', 'Canyon Valles', 'Tempête Rouge']],
  ['saturne', 'Saturne', 'vol', ['Anneau de Glace', 'Division de Cassini', 'Hexagone Polaire']],
  ['jupiter', 'Jupiter', 'vol', ['Grande Tache', 'Bandes d\'Orage', 'Europe Gelée']],
  ['soleil', 'Soleil', 'vol', ['Couronne', 'Arches de Plasma', 'Cœur de l\'Étoile']],
];
// Voitures gagnées (Adrien 15/12) : une par planète, à 6 étoiles sur 9. Modèles Sketchfab choisis par Adrien (1, 6, 10, 14 de la planche).
// Les 9 voitures en code restent les carrosseries des IA dans l'espace.
export const SPACE_CAR_OF = { lune: ['vespera'], mars: ['monolithe'], saturne: ['aerolys'], jupiter: ['prisme'], soleil: ['seraphin'] };

export const ASTRES = ASTRES_LIST.map(([id, name, kind, names], i) => {
  const maps = names.map((n) => ({ name: n, track: SPACE_MAPS[n] }));
  const aiOff = +(0.03 + i * 0.006).toFixed(3); // un cran au-dessus de la fin du Tour, et plus fort à chaque astre
  const events = [
    { mode: 'race', track: maps[0].track, name: maps[0].name, laps: 3 },
    { mode: 'tt', track: maps[1].track, name: maps[1].name, laps: TT_LAPS, targets: ttTargets(maps[1].track) },
    { mode: 'elim', track: maps[2].track, name: maps[2].name, cars: 6 }, // la carte la plus dure de l'astre
  ];
  events.forEach((e, k) => { e.id = `${id}.${k}`; e.region = id; e.aiOff = aiOff; e.space = true; });
  return { id, name, kind, maps, events, need: i * 5 }; // étoiles de l'espace nécessaires pour ouvrir l'astre
});
export const SPACE_EVENTS = Object.fromEntries(ASTRES.flatMap((a) => a.events.map((e) => [e.id, e])));
export const SPACE_MAX = ASTRES.reduce((s, a) => s + a.events.length * 3, 0);
export const spaceStars = (tour) => Object.entries(tour || {}).reduce((s, [id, v]) => s + (SPACE_EVENTS[id] ? Math.min(3, v || 0) : 0), 0);
export const astreStars = (tour, a) => a.events.reduce((s, e) => s + Math.min(3, starsOf(tour, e.id)), 0);
export const astreOpen = (tour, a) => spaceStars(tour) >= a.need;
/** L'espace s'ouvre quand le Tour du monde est fini à 100 % dans les 4 niveaux (choix d'Adrien 14/12) ;
 *  ensuite on le joue dans le niveau de son choix, étoiles séparées par niveau comme le Tour. */
export const spaceOpen = (profile) => TOUR_LEVELS.every((L) => tourLevelFullOf(profile, L));
export { SPACE_REF };
