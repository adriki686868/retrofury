// Tour du monde : régions, épreuves par mode, étoiles, et voitures exclusives gagnées par mode.
export const MODE_NAMES = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', champ: 'Championnat' };

// Points de championnat par place (1er -> 6e)
export const CHAMP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

// Temps de référence (meilleur tour d'une IA rapide) par circuit, pour les étoiles en contre-la-montre.
const REF = { autobahn: 69.5, autobahn_inv: 69.5, corniche: 64.1, corniche_inv: 64.1, neon: 64.5, neon_inv: 63.7, givre: 69.4, givre_inv: 69.1, cristal: 66.1, cristal_inv: 65.2 };
// Chronos de référence [bronze, argent, or] d'un circuit (aussi affichés en contre-la-montre libre).
// Contre-la-montre : 3 tours pour réussir UN tour sous le chrono de référence (bronze, argent, or).
export const TT_LAPS = 3;
export const ttTargets = (track) => [1.09, 1.045, 1.0].map((k) => +((REF[track] || 65) * k).toFixed(1));
const tt = (track) => ({ mode: 'tt', track, laps: TT_LAPS, targets: ttTargets(track) });

export const REGIONS = [
  { id: 'ambre', name: 'Côte d’Ambre', country: 'FR', countryName: 'France', need: 0, ai: 0.86, events: [
    { mode: 'race', track: 'corniche', laps: 2 },
    tt('corniche_inv'),
    { mode: 'elim', track: 'corniche', cars: 4 },
    { mode: 'champ', tracks: ['corniche', 'corniche_inv'], laps: 2 },
  ] },
  { id: 'lumiere', name: 'Port-Lumière', country: 'JP', countryName: 'Japon', need: 6, ai: 0.9, events: [
    { mode: 'race', track: 'neon', laps: 2 },
    tt('neon_inv'),
    { mode: 'elim', track: 'neon_inv', cars: 5 },
    { mode: 'champ', tracks: ['neon', 'neon_inv', 'corniche'], laps: 2 },
  ] },
  { id: 'boreal', name: 'Monts Boréaux', country: 'NO', countryName: 'Norvège', need: 14, ai: 0.93, events: [
    { mode: 'race', track: 'givre', laps: 2 },
    tt('cristal'),
    { mode: 'elim', track: 'givre_inv', cars: 5 },
    { mode: 'champ', tracks: ['givre', 'cristal', 'givre_inv'], laps: 2 },
  ] },
  { id: 'final', name: 'Grande Finale', country: 'US', countryName: 'États-Unis', need: 24, ai: 0.96, events: [
    { mode: 'race', track: 'cristal_inv', laps: 3 },
    tt('givre_inv'),
    { mode: 'elim', track: 'neon', cars: 6 },
    { mode: 'champ', tracks: ['corniche_inv', 'neon', 'givre', 'cristal_inv'], laps: 2 },
  ] },
];
REGIONS.forEach((r) => r.events.forEach((e, i) => { e.id = `${r.id}.${i}`; e.region = r.id; e.ai = r.ai; }));
export const EVENTS = Object.fromEntries(REGIONS.flatMap((r) => r.events.map((e) => [e.id, e])));

// Voiture exclusive gagnée avec les étoiles d'un mode (12 étoiles possibles par mode).
export const TOUR_CARS = { race: { car: 'mistral', stars: 6 }, elim: { car: 'kodiak', stars: 6 }, tt: { car: 'phenix', stars: 6 }, champ: { car: 'comete', stars: 6 } };

export const starsOf = (tour, id) => (tour && tour[id]) || 0;
export const totalStars = (tour) => Object.values(tour || {}).reduce((s, v) => s + v, 0);
export const modeStars = (tour, mode) => Object.entries(tour || {}).reduce((s, [id, v]) => s + (EVENTS[id]?.mode === mode ? v : 0), 0);
export const regionOpen = (tour, r) => totalStars(tour) >= r.need;

// Étoiles d'un résultat : place (course, élimination, championnat) ou meilleur des 3 tours (contre-la-montre).
export function eventStars(ev, { place, bestLap }) {
  if (ev.mode === 'tt') return bestLap ? ev.targets.filter((t) => bestLap <= t).length : 0;
  return place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0;
}
