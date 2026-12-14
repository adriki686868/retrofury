// Calibrage des voitures à gagner (équilibrage 15/12) : pour chaque voiture qui a une cible, cherche le décalage de « tier »
// (même formule que TUNE dans cars.js) qui donne l'indice de performance visé (tools/balance.mjs : 1 = Solstice, plus petit = plus rapide).
// Les cibles suivent l'ordre où l'on gagne les voitures : chaque voiture d'une suite est un peu plus rapide que la précédente.
// Les trois voitures des IA (Solstice, Tempête, Lynx) ne sont jamais touchées : les chronos des IA et du contre-la-montre en dépendent.
// Usage : node tools/calibrate.mjs  -> affiche les nouvelles valeurs de TUNE (à recopier dans cars.js)
import { CARS, TUNE, tierShift, COUNTRY_CARS } from '../src/shared/cars.js';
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
// Par niveau d'XP : Solstice (1), Lynx (3) et Tempête (5) restent telles quelles (voitures des IA)
Object.assign(TARGETS, { vivace: 0.991, orbite: 0.984, saphir: 0.974, vortex: 0.962 });
// Voitures de pays : de plus en plus rapides de la France (1er pays) aux États-Unis (finale)
COUNTRY_CARS.forEach((id, i) => { TARGETS[id] = +(0.99 - 0.038 * i / (COUNTRY_CARS.length - 1)).toFixed(4); });

const only = process.argv.slice(2);
const out = { ...TUNE };
for (const [id, goal] of Object.entries(TARGETS)) {
  if (only.length && !only.includes(id)) continue;
  const orig = CARS[id];
  const at = (d) => { const c = { ...orig }; tierShift(c, d); CARS[id] = c; const p = perf(id); CARS[id] = orig; return p; };
  let lo = -2, hi = 2.5; // perf décroît quand d augmente
  for (let k = 0; k < 11; k++) { const m = (lo + hi) / 2; if (at(m) > goal) lo = m; else hi = m; }
  const d = (lo + hi) / 2;
  out[id] = +((TUNE[id] || 0) + d).toFixed(2);
  console.error(id.padEnd(14), 'cible', goal, 'Δtier', d.toFixed(2), '→ TUNE', out[id]);
}
console.log(JSON.stringify(out));
