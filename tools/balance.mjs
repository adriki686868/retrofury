// Banc d'équilibrage des voitures : meilleur tour d'une IA d'habileté fixe dans chaque voiture, sur quelques circuits variés.
// Sert à vérifier que, dans chaque suite de voitures à gagner, chaque voiture est un peu plus rapide que la précédente.
// Depuis le 27/12, le réglage des voitures se fait au banc « bon joueur » (probench.mjs) ; celui-ci reste pour vérifier
// ce que ressent un joueur prudent, qui freine tôt.
// Usage : node tools/balance.mjs [ids...]   (sans argument : toutes les voitures)
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { CARS, CAR_IDS } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';

export const BENCH = ['corniche', 'neon', 'oktoberfest', 'givre', 'autobahn', 'pyramides', 'carnaval', 'fjord', 'cristal', 'w_champs_de_lavande', 'w_cote_amalfitaine', 'w_sierra_andalouse'];
const SEEDS = [1, 2, 3];
let seed = 1; Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const built = Object.fromEntries(BENCH.map((id) => [id, buildTrack(TRACKS[id])]));
export function lapOf(carId, trackId, skill = 1.0) {
  let sum = 0;
  for (const sd of SEEDS) { seed = sd * 7919; sum += lap1(carId, trackId, skill); }
  return sum / SEEDS.length;
}
function lap1(carId, trackId, skill) {
  const R = createRace(built[trackId], 'race', [{ id: 'a', name: 'A', cfg: CARS[carId], ai: true, skill }]);
  R.laps = 2;
  for (let f = 0; f < 60 * 400 && !R.cars[0].finished; f++) { stepRace(R, new Map()); R.events.length = 0; }
  const laps = R.cars[0].lapTimes.filter((x) => x != null);
  return laps.length ? Math.min(...laps) : NaN;
}
const ref = Object.fromEntries(BENCH.map((t) => [t, lapOf('solstice', t)]));
/** Indice de performance : temps moyen relatif à la Solstice (1,000 = Solstice ; plus petit = plus rapide). */
export function perf(carId) { const r = BENCH.map((t) => lapOf(carId, t) / ref[t]); return r.reduce((a, b) => a + b, 0) / r.length; }
if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : CAR_IDS;
  const res = {};
  for (const id of ids) { res[id] = +perf(id).toFixed(4); console.log(id.padEnd(16), res[id]); }
  if (process.env.OUT) (await import('node:fs')).writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
}
