// Indice de performance affiché au garage (Adrien 15/12) : 1000 = Solstice R, plus haut = plus rapide.
// Mesuré par le banc tools/balance.mjs (même IA dans chaque voiture, 12 circuits). À relancer après tout réglage de voiture.
// Usage : node tools/genperf.mjs  -> écrit src/shared/carPerf.js
import { writeFileSync } from 'node:fs';
import { CAR_IDS } from '../src/shared/cars.js';
import { perf } from './balance.mjs';
const out = {};
for (const id of CAR_IDS) out[id] = Math.round(1000 / perf(id));
writeFileSync(new URL('../src/shared/carPerf.js', import.meta.url),
  '// Généré par tools/genperf.mjs : indice de performance par voiture (1000 = Solstice R, plus haut = plus rapide).\n' +
  'export const CAR_PERF = ' + JSON.stringify(out) + ';\n' +
  '/** Rang de la voiture parmi toutes (1 = la plus rapide). */\n' +
  'export const perfRank = (id) => (CAR_PERF[id] == null ? null : 1 + Object.values(CAR_PERF).filter((v) => v > CAR_PERF[id]).length);\n' +
  'export const PERF_COUNT = Object.keys(CAR_PERF).length;\n');
console.log(Object.keys(out).length, 'voitures');
