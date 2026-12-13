// Génère la carrière « Course » hors ligne (Adrien 13/12) : 3 niveaux × 20 épreuves,
// cartes tirées au hasard du plus simple au plus complexe, mode tiré au hasard par épreuve.
// + ordre fixe des circuits de l'Endurance.
// Usage : node tools/gencourse.mjs > src/shared/courseCareer.js
import { TRACKS, buildTrack } from '../src/shared/track.js';
const all = Object.keys(TRACKS).filter((id) => !id.endsWith('_inv'));
const ids = all;
const rows = [];
for (const id of ids) {
  let T; try { T = buildTrack(TRACKS[id]); } catch { continue; }
  let total = 0, tight = 0;
  for (let i = 0; i < T.N; i++) {
    const j = (i + 1) % T.N; let d = T.heading[j] - T.heading[i]; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    const ds = Math.hypot(T.px[j] - T.px[i], T.pz[j] - T.pz[i]) || 1;
    total += d; if (ds / Math.max(d, 1e-6) < 45) tight += d; // rayon < 45 m : virage serré
  }
  const w = TRACKS[id].width || 20;
  rows.push({ id, score: (total - 2 * Math.PI) + 2 * tight + 0.25 * Math.max(0, 22 - w) + (TRACKS[id].ice ? 1.5 : 0) });
}
rows.sort((a, b) => a.score - b.score);
// Endurance (Adrien 13/12 17h11) : TOUS les circuits du jeu dans un ordre fixe, du plus simple au plus complexe
const ENDUR = rows.map((r) => r.id);
const courseRows = rows.filter((r) => !r.id.startsWith('l_') && r.id !== 'autobahn' && !TRACKS[r.id].speedMul);
let seed = 20261213; const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const N = 60, picks = [];
for (let i = 0; i < N; i++) { // une carte au hasard dans chaque tranche de difficulté
  const a = Math.floor((i * courseRows.length) / N), b = Math.max(a + 1, Math.floor(((i + 1) * courseRows.length) / N));
  picks.push(courseRows[a + Math.floor(rand() * (b - a))].id);
}
// Élimination, Contre-la-montre, Fracas (Adrien 13/12 18h35) : même carrière que la Course, chacun son tirage de cartes
function pick60(sd) {
  seed = sd; const out = [];
  for (let i = 0; i < N; i++) { const a = Math.floor((i * courseRows.length) / N), b = Math.max(a + 1, Math.floor(((i + 1) * courseRows.length) / N)); out.push(courseRows[a + Math.floor(rand() * (b - a))].id); }
  return out;
}
const MODES = ['race']; // Adrien 13/12 18h25 : la Course ne contient que des courses (plus d'élimination, CLM ni Fracas)
const LV = ['debutant', 'intermediaire', 'expert'], out = {};
LV.forEach((L, li) => {
  out[L] = [];
  for (let k = 0; k < 20; k++) {
    let m = k === 0 ? 'race' : MODES[Math.floor(rand() * MODES.length)];
    const prev = out[L].slice(-2).map((e) => e[1]);
    out[L].push([picks[li * 20 + k], m]);
  }
});
console.log('// Généré par tools/gencourse.mjs : carrière Course hors ligne, [carte, mode] du plus simple au plus complexe.');
console.log('export const COURSE_CAREER = ' + JSON.stringify(out) + ';');
const MODE = {}; [['elim', 20261214], ['tt', 20261215], ['fracas', 20261216]].forEach(([m, sd]) => { const p = pick60(sd); MODE[m] = {}; LV.forEach((L, li) => { MODE[m][L] = p.slice(li * 20, li * 20 + 20).map((id) => [id, m]); }); });
console.log('// Élimination, Contre-la-montre, Fracas : 3 niveaux × 20 cartes, du plus simple au plus complexe.');
console.log('export const MODE_CAREER = { race: COURSE_CAREER, ...' + JSON.stringify(MODE) + ' };');
console.log('// Endurance : tous les circuits, ordre fixe du plus simple au plus complexe.');
console.log('export const ENDUR_ORDER = ' + JSON.stringify(ENDUR) + ';');
