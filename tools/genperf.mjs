// Indice de performance affiché au garage (Adrien 15/12) : 1000 = Solstice R, plus haut = plus rapide.
// Mesuré par le banc « bon joueur » (tools/probench.mjs, depuis le 27/12) : même pilote dans chaque voiture, 12 circuits.
// À relancer après tout réglage de voiture.
// Usage : node tools/genperf.mjs  -> écrit src/shared/carPerf.js (≈ 2 min 30 sur 4 cœurs)
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { CARS, CAR_IDS } from '../src/shared/cars.js';
import { proPerf } from './probench.mjs';

if (!isMainThread) parentPort.on('message', (id) => parentPort.postMessage([id, Math.round(1000 / proPerf(CARS[id]))]));
else {
  const got = {}, todo = [...CAR_IDS];
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), todo.length) }, () => new Promise((ok, ko) => {
    const w = new Worker(new URL(import.meta.url)), next = () => { const id = todo.shift(); if (id) w.postMessage(id); else { w.terminate(); ok(); } };
    w.on('message', ([id, v]) => { got[id] = v; next(); }); w.on('error', ko); next();
  })));
  const out = Object.fromEntries(CAR_IDS.map((id) => [id, got[id]]));
  writeFileSync(new URL('../src/shared/carPerf.js', import.meta.url),
    '// Généré par tools/genperf.mjs : indice de performance par voiture (1000 = Solstice R, plus haut = plus rapide).\n' +
    'export const CAR_PERF = ' + JSON.stringify(out) + ';\n' +
    '/** Rang de la voiture parmi toutes (1 = la plus rapide). */\n' +
    'export const perfRank = (id) => (CAR_PERF[id] == null ? null : 1 + Object.values(CAR_PERF).filter((v) => v > CAR_PERF[id]).length);\n' +
    'export const PERF_COUNT = Object.keys(CAR_PERF).length;\n');
  console.log(CAR_IDS.length, 'voitures');
}
