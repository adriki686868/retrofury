// Calibrage de toutes les voitures du joueur (refait le 27/12). Avant, chaque voiture était calée sur une IA prudente en virage
// (tools/balance.mjs) : à indice égal, les voitures lourdes et rapides en ligne droite (Geysir, Liberty) écrasaient les autres
// dès qu'un bon joueur gardait le pied au plancher. Ici, on cherche la VITESSE MAX qui donne l'indice visé au banc
// « bon joueur » (tools/probench.mjs ; 1000 = Solstice, plus haut = plus rapide). Accélération, tenue de route, drift et boost
// ne bougent pas : chaque voiture garde son caractère. Les IA gardent leurs réglages figés (AI_CFG).
// Usage : node tools/calibrate.mjs [ids...]  -> affiche TOP_SPEED (à recopier dans cars.js), puis lancer tools/genperf.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { CARS, TOP_SPEED, COUNTRY_CARS } from '../src/shared/cars.js';
import { STEP_CARS, RUSH_CARS } from '../src/shared/progression.js';
import { proPerf } from './probench.mjs';

// Règles d'Adrien : dans chaque suite, chaque voiture gagnée est meilleure que la précédente (15/12) ; toutes les voitures doivent
// servir, S et SX comprises, et aucune voiture du Tour ne bat celles des ères (27/12) ; La flèche reste la plus rapide du jeu (15/12).
export const TARGETS = { lynx: 1045, tempete: 1065, vivace: 1085 };
const span = (ids, a, b) => ids.forEach((id, i) => { TARGETS[id] = Math.round(a + (b - a) * i / (ids.length - 1)); });
const STEP9 = [1090, 1098, 1106, 1130, 1137, 1144, 1158, 1165, 1172]; // carrières : 3 voitures par niveau
for (const lv of Object.values(STEP_CARS)) Object.values(lv).flat().forEach((id, i) => { TARGETS[id] = STEP9[i]; });
Object.values(RUSH_CARS).forEach((id, i) => { TARGETS[id] = STEP9[3 * i + 2]; });
for (const ids of [['globetrotter', 'escale', 'meridien', 'equateur'], ['laurier', 'podium', 'comete', 'couronne'], ['marathon', 'relais', 'sentinelle', 'infini']])
  ids.forEach((id, i) => { TARGETS[id] = [1100, 1140, 1168, 1195][i]; });
Object.assign(TARGETS, { orbite: 1112, tournee: 1130, saphir: 1147, taxi90: 1161, vortex: 1171, corbeau: 1181, patrouille: 1190, intercepteur: 1198, fulgur: 1206 });
span(COUNTRY_CARS, 1140, 1182); // France → États-Unis
span(COUNTRY_CARS.map((id) => id + '_s'), 1190, 1216); // toute S bat toute voiture de pays normale
span(COUNTRY_CARS.map((id) => id + '_sx'), 1221, 1241); // toute SX bat toute S
span(['vespera', 'monolithe', 'aerolys', 'prisme', 'seraphin'], 1250, 1274); // voitures des ères : au-dessus de tout le Tour
TARGETS.apex = 1283;

function solve(id) {
  const goal = TARGETS[id], pts = [];
  const at = (v) => { v = +v.toFixed(2); const p = 1000 / proPerf({ ...CARS[id], maxSpeed: v }); pts.push([v, p]); return p; };
  let v = TOP_SPEED[id] || CARS[id].maxSpeed;
  for (let k = 0; k < 7; k++) {
    const e = goal - at(v); if (Math.abs(e) < 1.5) break;
    // au-dessus et en dessous de la cible : on interpole ; sinon on avance (≈ 13 points d'indice par m/s)
    const lo = pts.filter((q) => q[1] < goal).sort((a, b) => b[1] - a[1])[0], hi = pts.filter((q) => q[1] >= goal).sort((a, b) => a[1] - b[1])[0];
    v = lo && hi && hi[0] > lo[0] + 0.02 ? lo[0] + (hi[0] - lo[0]) * (goal - lo[1]) / (hi[1] - lo[1]) : v + e / 13;
  }
  return pts.sort((a, b) => Math.abs(a[1] - goal) - Math.abs(b[1] - goal))[0];
}
if (!isMainThread) { parentPort.on('message', (id) => parentPort.postMessage([id, ...solve(id)])); }
else {
  const only = process.argv.slice(2), todo = Object.keys(TARGETS).filter((id) => !only.length || only.includes(id)), out = { ...TOP_SPEED };
  let left = todo.length;
  for (let n = Math.min(availableParallelism(), todo.length); n > 0; n--) {
    const w = new Worker(new URL(import.meta.url), { workerData });
    const next = () => { const id = todo.shift(); if (id) w.postMessage(id); else w.terminate(); };
    w.on('message', ([id, v, p]) => {
      out[id] = v; console.error(id.padEnd(14), 'cible', TARGETS[id], 'mesuré', p.toFixed(1), '→', v, 'm/s');
      if (!--left) console.log(JSON.stringify(out)); next();
    });
    next();
  }
}
