// Calibrage des voitures à gagner (équilibrage 15/12) : pour chaque voiture qui a une cible, cherche le décalage de « tier »
// (même formule que TUNE dans cars.js) qui donne l'indice de performance visé (tools/balance.mjs : 1 = Solstice, plus petit = plus rapide).
// Les cibles suivent l'ordre où l'on gagne les voitures : chaque voiture d'une suite est un peu plus rapide que la précédente.
// Les IA gardent leurs réglages figés (AI_CFG) ; Lynx et Tempête du joueur passent par PLAYER_TUNE, la Solstice ne bouge jamais.
// Usage : node tools/calibrate.mjs  -> affiche les nouvelles valeurs de TUNE (à recopier dans cars.js)
import { CARS, TUNE, PLAYER_TUNE, tierShift, COUNTRY_CARS } from '../src/shared/cars.js';
import { STEP_CARS, RUSH_CARS } from '../src/shared/progression.js';
import { perf } from './balance.mjs';

// Indices visés par rang d'obtention : les 9 voitures d'un mode à épreuves (3 par niveau) reprennent la Course, déjà calée.
const STEP9 = [0.9975, 0.9925, 0.988, 0.976, 0.9725, 0.968, 0.961, 0.9565, 0.954];
export const TARGETS = {};
for (const lv of Object.values(STEP_CARS)) Object.values(lv).flat().forEach((id, i) => { TARGETS[id] = STEP9[i]; });
// Heure de pointe : 1 voiture par niveau, gagnée en finissant les 20 épreuves = la 3e voiture du niveau
Object.values(RUSH_CARS).forEach((id, i) => { TARGETS[id] = STEP9[3 * i + 2]; });
// Tour du monde, Championnat, Endurance : 1 voiture par niveau (Débutant, Intermédiaire, Expert, All Star)
const LVL4 = [0.99, 0.975, 0.961, 0.948];
for (const ids of [['globetrotter', 'escale', 'meridien', 'equateur'], ['laurier', 'podium', 'comete', 'couronne'], ['marathon', 'relais', 'sentinelle', 'infini']])
  ids.forEach((id, i) => { TARGETS[id] = LVL4[i]; });
// Adrien 15/12 : 3 voitures de niveau (Lynx 3, Tempête 5, Vivace 6), puis la boutique (plus fortes, par prix croissant),
// La flèche (Apex) au-dessus de tout, versions SX comprises.
Object.assign(TARGETS, { lynx: 0.993, tempete: 0.986, vivace: 0.98,
  orbite: 0.975, tournee: 0.97, saphir: 0.965, taxi90: 0.96, vortex: 0.955, corbeau: 0.951, patrouille: 0.948, intercepteur: 0.946, fulgur: 0.944, apex: 0.925 });
// Ère dimensionnelle (15/12) : 5 glisseurs entre la Séraphin (≈ 0,936) et La flèche (0,925), chacun plus rapide que le précédent
Object.assign(TARGETS, { givrecoeur: 0.9345, braise: 0.933, chromaflux: 0.9315, metronomex: 0.93, neant: 0.9285 });
// Voitures de pays : de plus en plus rapides de la France (1er pays) aux États-Unis (finale)
COUNTRY_CARS.forEach((id, i) => { TARGETS[id] = +(0.99 - 0.038 * i / (COUNTRY_CARS.length - 1)).toFixed(4); });

const only = process.argv.slice(2);
const out = { ...TUNE }, outP = { ...PLAYER_TUNE };
for (const [id, goal] of Object.entries(TARGETS)) {
  if (only.length && !only.includes(id)) continue;
  const orig = CARS[id];
  const at = (d) => { const c = { ...orig }; tierShift(c, d); CARS[id] = c; const p = perf(id); CARS[id] = orig; return p; };
  let lo = -2, hi = 4; // perf décroît quand d augmente
  for (let k = 0; k < 11; k++) { const m = (lo + hi) / 2; if (at(m) > goal) lo = m; else hi = m; }
  const d = (lo + hi) / 2;
  const dst = id in PLAYER_TUNE ? outP : out;
  dst[id] = +(((id in PLAYER_TUNE ? PLAYER_TUNE : TUNE)[id] || 0) + d).toFixed(2);
  console.error(id.padEnd(14), 'cible', goal, 'Δtier', d.toFixed(2), '→', dst[id]);
}
console.log(JSON.stringify({ TUNE: out, PLAYER_TUNE: outP }));
