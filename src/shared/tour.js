import { WORLD_REF, WORLD_MAPS } from './worldTracks.js';
import { EXTRA_REF, LONG_MAPS } from './extraTracks.js';
import { CAREER_REF } from './careerTracks.js';
import { TT_FLOOR } from './ttRef.js';
import { SPACE_REF } from './spaceTracks.js';
import { DIM_REF } from './dimGen.js';
// Tour du monde : régions, épreuves par mode, étoiles, et voitures exclusives gagnées par mode.
// Meilleur résultat de chaque épreuve, tous niveaux confondus (déblocages « quel que soit le niveau »).
export const bestTour = (p) => {
  const o = { ...(p.tour || {}) };
  for (const l of Object.values(p.tourL || {})) for (const [k, v] of Object.entries(l || {})) o[k] = Math.max(o[k] || 0, v);
  return o;
};
export const MODE_NAMES = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', champ: 'Championnat' };

// Points de championnat par place (1er -> 6e)
export const CHAMP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

// Temps de référence (meilleur tour d'une IA rapide) par circuit, pour les étoiles en contre-la-montre.
export const REF = { autobahn: 67.4, autobahn_inv: 67.5, corniche: 65.1, corniche_inv: 64.4, neon: 64.5, neon_inv: 63.7, givre: 70.1, givre_inv: 68.7, cristal: 66.2, cristal_inv: 65.4, oktoberfest: 52.3, oktoberfest_inv: 52.7, pyramides: 46.3, pyramides_inv: 46.0, carnaval: 53.9, carnaval_inv: 53.2, fjord: 83.6, fjord_inv: 82.8, ...WORLD_REF, ...EXTRA_REF, ...CAREER_REF, ...SPACE_REF, ...DIM_REF };
// Chronos de référence [bronze, argent, or] d'un circuit (aussi affichés en contre-la-montre libre).
// Contre-la-montre : 3 tours pour réussir UN tour sous le chrono de référence (bronze, argent, or).
export const TT_LAPS = 3;
// Référence relevée si la physique actuelle la rend trop serrée (tools/genttref.mjs, 14/12 : Piste du Safari impossible en Débutant)
export const ttRef = (track) => Math.max(REF[track] || 65, TT_FLOOR[track] || 0);
export const ttTargets = (track) => [0.745, 0.69, 0.636].map((k) => +(ttRef(track) * k).toFixed(1));
const tt = (track) => ({ mode: 'tt', track, laps: TT_LAPS, targets: ttTargets(track) });

const REAL_MAPS = new Set(['Autobahn Infinie', 'Boulevard Néon', 'Col Givré', 'Corniche Ambrée', 'Lac Cristal', 'Oktoberfest', 'Plateau des Pyramides', 'Carnaval de Rio', 'Fjords d\'Argent']);
// Tour du monde : 20 pays dans l'ordre du voyage, 4 circuits chacun (validé par Adrien le 2026-12-11).
// Circuits pas encore construits : tracé provisoire d'un circuit existant (temp: true), thème à venir.
export const COUNTRY_LIST = [
  ['ambre', 'FR', 'France', [['Corniche Ambrée', 'corniche'], ['Champs de Lavande', 'corniche_inv'], ['Boulevards de Paris', 'autobahn'], ['Col du Mont-Blanc', 'givre']]],
  ['italie', 'IT', 'Italie', [['Côte Amalfitaine', 'corniche_inv'], ['Colisée Express', 'neon'], ['Canaux de Venise', 'neon_inv'], ['Collines de Toscane', 'corniche']]],
  ['espagne', 'ES', 'Espagne', [['Sierra Andalouse', 'corniche'], ['Ramblas de Minuit', 'neon'], ['Plaza Flamenca', 'neon_inv'], ['Costa Brava', 'corniche_inv']]],
  ['royaumeuni', 'GB', 'Royaume-Uni', [['Brouillard de Londres', 'neon'], ['Lacs des Highlands', 'givre_inv'], ['Falaises Blanches', 'corniche'], ['Docks de Liverpool', 'carnaval']]],
  ['allemagne', 'DE', 'Allemagne', [['Oktoberfest', 'oktoberfest'], ['Autobahn Infinie', 'autobahn'], ['Forêt-Noire', 'oktoberfest_inv'], ['Berlin Néon', 'neon_inv']]],
  ['boreal', 'NO', 'Norvège', [['Col Givré', 'givre'], ['Lac Cristal', 'cristal'], ['Fjords d\'Argent', 'fjord'], ['Aurore Boréale', 'cristal_inv']]],
  ['egypte', 'EG', 'Égypte', [['Plateau des Pyramides', 'pyramides'], ['Delta du Nil', 'corniche_inv'], ['Dunes du Sinaï', 'pyramides_inv'], ['Bazar du Caire', 'carnaval_inv']]],
  ['madagascar', 'MG', 'Madagascar', [['Allée des Baobabs', 'autobahn_inv'], ['Forêt des Lémuriens', 'corniche'], ['Royaume de Pipo', 'neon_inv'], ['Plages de Nosy Be', 'corniche_inv']]],
  ['afriquesud', 'ZA', 'Afrique du Sud', [['Cap des Tempêtes', 'corniche_inv'], ['Piste du Safari', 'autobahn'], ['Montagne de la Table', 'corniche'], ['Route des Vins', 'autobahn_inv']]],
  ['bresil', 'BR', 'Brésil', [['Copacabana', 'corniche'], ['Carnaval de Rio', 'carnaval'], ['Chutes d\'Iguaçu', 'autobahn'], ['Christ du Corcovado', 'corniche_inv']]],
  ['argentine', 'AR', 'Argentine', [['Pampa Infinie', 'autobahn'], ['Tango de Buenos Aires', 'neon_inv'], ['Patagonie', 'givre'], ['Glaciers du Sud', 'cristal']]],
  ['mexique', 'MX', 'Mexique', [['Día de los Muertos', 'neon'], ['Cité Maya', 'corniche_inv'], ['Lagon de Cancún', 'corniche'], ['Volcan de Feu', 'autobahn_inv']]],
  ['canada', 'CA', 'Canada', [['Rocheuses', 'fjord_inv'], ['Chutes du Niagara', 'corniche'], ['Vieux-Québec', 'neon_inv'], ['Toundra Polaire', 'cristal']]],
  ['lumiere', 'JP', 'Japon', [['Boulevard Néon', 'neon'], ['Mont Fuji', 'givre'], ['Cerisiers de Kyoto', 'corniche_inv'], ['Carrefour de Tokyo', 'neon_inv']]],
  ['chine', 'CN', 'Chine', [['Grande Muraille', 'autobahn'], ['Rizières en Terrasses', 'corniche'], ['Shanghai de Nuit', 'neon'], ['Pics de Guilin', 'corniche_inv']]],
  ['inde', 'IN', 'Inde', [['Palais de Marbre', 'neon_inv'], ['Bazar de Delhi', 'neon'], ['Plages de Goa', 'corniche'], ['Contreforts de l\'Himalaya', 'givre_inv']]],
  ['australie', 'AU', 'Australie', [['Outback Rouge', 'autobahn'], ['Rocher Sacré', 'autobahn_inv'], ['Baie de Sydney', 'corniche'], ['Grande Barrière', 'corniche_inv']]],
  ['nz', 'NZ', 'Nouvelle-Zélande', [['Fjords du Sud', 'givre'], ['Terre des Volcans', 'corniche'], ['Glaciers Bleus', 'cristal_inv'], ['Collines Vertes', 'corniche_inv']]],
  ['islande', 'IS', 'Islande', [['Geysers', 'givre_inv'], ['Plages Noires', 'corniche_inv'], ['Lagon Fumant', 'cristal'], ['Champs de Lave', 'autobahn']]],
  ['final', 'US', 'États-Unis', [['Route 66', 'autobahn'], ['Las Vegas Strip', 'neon'], ['Golden Gate', 'corniche'], ['Manhattan', 'neon_inv']]],
];
export const REGIONS = COUNTRY_LIST.map(([id, country, countryName, list], i) => {
  // Chaque circuit a son tracé propre (WORLD_MAPS : générés, de plus en plus techniques au fil du Tour)
  const maps = list.map(([name, track]) => ({ name, track: WORLD_MAPS[name] || track, temp: !REAL_MAPS.has(name) && !WORLD_MAPS[name] }));
  if (LONG_MAPS[i]) maps.push({ name: LONG_MAPS[i][0], track: LONG_MAPS[i][1], long: true }); // 5e circuit : le grand circuit long du pays
  const laps = i < 6 ? 2 : 3;
  return {
    id, country, countryName, name: countryName, maps,
    need: i * 4,                       // étoiles nécessaires pour ouvrir le pays (15/12 : 12 étoiles par pays au lieu de 15, sans Championnat)
    aiOff: +(-0.03 + i * 0.003).toFixed(3), // ajouté à la force du niveau choisi : un peu plus forts à chaque pays
    events: [
      // Adrien 15/12 : Course = 20 voitures ; Élimination = 8 voitures, 2 sortent à chaque tour, puis duel final
      { mode: 'race', track: maps[0].track, name: maps[0].name, laps, cars: 20 },
      { ...tt(maps[1].track), name: maps[1].name },
      { mode: 'elim', track: maps[2].track, name: maps[2].name, cars: 8, elimPer: 2 },
      // Adrien 15/12 : plus d'épreuve Championnat dans le Tour (le mode Championnat hors ligne reste). Son numéro (.3) n'est
      // pas réattribué : la course longue garde l'identifiant .4, donc les étoiles déjà gagnées restent à leur place.
      ...(maps[4] ? [{ mode: 'race', track: maps[4].track, name: maps[4].name, laps: 2, long: true, cars: 20, slot: 4 }] : []),
    ],
  };
});

REGIONS.forEach((r) => r.events.forEach((e, i) => { e.id = `${r.id}.${e.slot ?? i}`; delete e.slot; e.region = r.id; e.aiOff = r.aiOff; }));
/** Ancienne épreuve Championnat d'un pays (retirée le 15/12) : ses étoiles enregistrées ne comptent plus, sauf pour ne retirer aucune voiture déjà gagnée. */
export const OLD_CHAMP_ID = (regionId) => `${regionId}.3`;
export const EVENTS = Object.fromEntries(REGIONS.flatMap((r) => r.events.map((e) => [e.id, e])));

// Voiture exclusive gagnée avec les étoiles d'un mode (12 étoiles possibles par mode).
// (anciennes règles : ces voitures se gagnent maintenant dans les carrières ; la Comète 77 dans le Championnat hors ligne, niveau Expert)
export const TOUR_CARS = { race: { car: 'mistral', stars: 6 }, elim: { car: 'kodiak', stars: 6 }, tt: { car: 'phenix', stars: 6 }, champ: { car: 'comete', stars: 6 } };

export const starsOf = (tour, id) => (tour && tour[id]) || 0;
export const TOUR_MAX = REGIONS.reduce((s, r) => s + r.events.length * 3, 0);
// seules les épreuves du Tour comptent (les étoiles de l'étape spatiale sont rangées au même endroit)
const SPACE_IDS = new Set(['lune', 'mars', 'saturne', 'jupiter', 'soleil']); // étoiles de l'espace rangées à part (space.js)
// (seules les épreuves actuelles comptent : les étoiles des anciennes épreuves Championnat restent enregistrées mais sont ignorées)
export const totalStars = (tour) => Object.entries(tour || {}).reduce((s, [id, v]) => s + (EVENTS[id] && !SPACE_IDS.has(id.split('.')[0]) ? Math.min(3, v || 0) : 0), 0);
export const modeStars = (tour, mode) => Object.entries(tour || {}).reduce((s, [id, v]) => s + (EVENTS[id]?.mode === mode ? v : 0), 0);
export const regionOpen = (tour, r) => totalStars(tour) >= r.need;
/** Tour terminé = au moins 1 étoile sur chacune des épreuves du dernier pays (la Grande Finale). */
export const tourDone = (tour) => REGIONS[REGIONS.length - 1].events.every((e) => starsOf(tour, e.id) > 0);
/** Niveaux du Tour dans l'ordre : chacun s'ouvre quand le Tour est terminé au niveau précédent. */
export const TOUR_LEVELS = ['debutant', 'intermediaire', 'expert', 'allstar'];
// Adrien 13/12 : tous les niveaux ouverts dès le départ ; un niveau n'est « terminé » (récompense, succès) qu'avec toutes ses étoiles
export const tourLevelOpen = (tourL, l) => TOUR_LEVELS.includes(l);
/** Tour fini à 100 % dans le niveau L (3 étoiles partout) : ouvre l'étape spatiale de ce niveau. */
export const tourLevelFullOf = (p, L) => Object.keys(EVENTS).every((id) => ((((p && p.tourL) || {})[L] || {})[id] || 0) >= 3);
export const tourComplete = (tour) => totalStars(tour) >= TOUR_MAX;

// Étoiles d'un résultat : place (course, élimination, championnat hors ligne) ou meilleur des 3 tours (contre-la-montre).
// Chronos du contre-la-montre selon le niveau (Expert = chronos de référence)
export const TT_LEVEL_K = { debutant: 0.92, intermediaire: 0.85, expert: 0.77, allstar: 0.7 }; // resserré le 13/12 (Adrien : débutant fini avec 13 s d'avance en faisant des erreurs)
export function eventStars(ev, { place, bestLap }, level = 'expert') {
  if (ev.mode === 'tt') { const k = TT_LEVEL_K[level] || 1; return bestLap ? ev.targets.filter((t) => bestLap <= +(t * k).toFixed(2)).length : 0; }
  if (ev.duel) return place === 1 ? 3 : 0; // duel (gardien, Reflet) : il faut gagner
  return place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0;
}

// Liste des courses d'un championnat ou d'une endurance : le circuit choisi d'abord, puis les autres
// mélangés, en boucle jusqu'au nombre voulu (0 = chaque circuit une fois).
export function champTracks(first, pool, n, rnd = Math.random) {
  const rest = pool.filter((t) => t !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const cycle = [first, ...rest].filter(Boolean);
  const count = n > 0 ? n : cycle.length;
  return Array.from({ length: count }, (_, i) => cycle[i % cycle.length]);
}
