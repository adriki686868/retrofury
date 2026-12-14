// Génère les 20 circuits de l'étape spatiale (Lune, Mars, Saturne, Jupiter, Soleil ; 4 par astre),
// vérifie chacun (rayon mini, pas de chevauchement, IA sans sortie de piste) et écrit src/shared/spaceTracks.js.
// Lancer : node tools/genspace.mjs
import { writeFileSync } from 'node:fs';
import { buildTrack, roundedPoly } from '../src/shared/track.js';
import { CARS, AI_NAMES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { SPACE_SHAPES } from './spaceShapes.mjs';

// [astre, nom, style] ; styles : moon (régolithe, adhérence basse), mars (roche rouge), float (piste suspendue, murs néon),
// ice (glace par endroits), sun (piste suspendue, vitesse ×1,35)
const SPECS = [
  ['lune', 'Mer de la Tranquillité', 'moon'], ['lune', 'Cratère Copernic', 'moon'], ['lune', 'Base Séléné', 'moonbase'], ['lune', 'Face Cachée', 'moon'],
  ['mars', 'Plaines d\'Utopia', 'mars'], ['mars', 'Canyon Valles', 'mars'], ['mars', 'Olympus Mons', 'mars'], ['mars', 'Tempête Rouge', 'mars'],
  ['saturne', 'Anneau de Glace', 'float'], ['saturne', 'Division de Cassini', 'float'], ['saturne', 'Brumes de Titan', 'mars'], ['saturne', 'Hexagone Polaire', 'float'],
  ['jupiter', 'Grande Tache', 'float'], ['jupiter', 'Bandes d\'Orage', 'float'], ['jupiter', 'Io Volcanique', 'mars'], ['jupiter', 'Europe Gelée', 'ice'],
  ['soleil', 'Couronne', 'sun'], ['soleil', 'Arches de Plasma', 'sun'], ['soleil', 'Taches Solaires', 'sun'], ['soleil', 'Cœur de l\'Étoile', 'sun'],
];
const slug = (s) => 's_' + s.replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const lerp = (a, b, t) => a + (b - a) * t;
const perim = (P) => P.reduce((a, p, i) => a + Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), 0);
// difficulté : l'espace commence au niveau de la fin du Tour (0,55) et monte jusqu'à 1 ; 4e carte de chaque astre = la plus dure
const diffOf = (i) => Math.min(1, 0.55 + 0.42 * Math.floor(i / 4) / 4 + (i % 4 === 3 ? 0.1 : (i % 4) * 0.02));

function makeDef(i, tryN) {
  const [astre, name, style] = SPECS[i], d = diffOf(i);
  const floating = style === 'float' || style === 'sun';
  const def = {
    id: slug(name), name, region: astre, astre, tourOnly: true, space: true, theme: 'space', relief: floating ? 0 : +(0.2 + d * 0.5).toFixed(2),
    width: Math.round(floating ? lerp(20, 17, d) : lerp(21, 17, d)),
    grassWidth: floating || style === 'moonbase' ? 2.5 : Math.round(lerp(12, 8, d)),
    edge: floating || style === 'moonbase' ? 'wall' : 'grass', laps: 3, weather: 'clear',
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  };
  if (astre === 'lune') def.grip = 0.86;
  if (astre === 'soleil') def.speedMul = 1.35;
  else if (floating) def.speedMul = 1.15;
  if (floating) def.hover = true;
  if (name === 'Tempête Rouge') def.dust = true;
  if (name === 'Brumes de Titan') def.haze = true;
  const S = SPACE_SHAPES[name];
  const target = (floating ? lerp(3000, 3400, d) : lerp(2700, 3100, d)) * (1 + 0.12 * (tryN >> 2));
  const rad = (floating ? lerp(70, 40, d) : lerp(55, 30, d)) * (1 + 0.3 * (tryN & 3));
  let k = target / perim(S);
  for (let it = 0; it < 3; it++) { const L = buildTrack({ ...def, points: roundedPoly(S.map(([x, y]) => [x * k, y * k]), rad), scale: 1 }).length; k *= target / L; }
  def.points = roundedPoly(S.map(([x, y]) => [x * k, y * k]), rad).map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
  def.scale = 1;
  return def;
}
function smooth(P, n) {
  for (let k = 0; k < n; k++) P = P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length]; return [Math.round((a[0] + 2 * p[0] + b[0]) * 2.5) / 10, Math.round((a[1] + 2 * p[1] + b[1]) * 2.5) / 10]; });
  return P;
}
function geomOk(def, d) {
  const T = buildTrack(def);
  let maxC = 0; for (let i = 0; i < T.N; i++) maxC = Math.max(maxC, Math.abs(T.curv[i]));
  const minR = 1 / maxC, needR = (def.edge === 'wall' ? 16 : lerp(20, 15, d)) * (def.speedMul || 1) ** 2;
  if (minR < needR) return { ok: false, why: 'rayon ' + minR.toFixed(1) };
  const clear = def.width + 2 * def.grassWidth + 10, gap = Math.ceil(80 / T.ds);
  for (let i = 0; i < T.N; i += 3) for (let j = i + gap; j < T.N - (gap - i > 0 ? gap - i : 0); j += 3) {
    if ((T.px[i] - T.px[j]) ** 2 + (T.pz[i] - T.pz[j]) ** 2 < clear * clear) return { ok: false, why: 'chevauchement' };
  }
  return { ok: true, T, minR };
}
function simOk(def) {
  const T = buildTrack(def);
  const ent = AI_NAMES.slice(0, 4).map((n, i) => ({ id: 'ai' + i, name: n, cfg: CARS[['solstice', 'tempete', 'lynx'][i % 3]], ai: true, skill: 0.95 }));
  const R = createRace(T, 'race', ent); R.laps = 2;
  let off = 0, walls = 0;
  for (let f = 0; f < 60 * 300 && !R.cars.every((c) => c.finished); f++) {
    stepRace(R, new Map());
    for (const c of R.cars) { if (c.offroad) off++; if (c.hit > 0.29) walls++; }
    R.events.length = 0;
  }
  const done = R.cars.every((c) => c.finished);
  const best = Math.min(...R.cars.map((c) => c.lapTimes[1] ?? 999));
  return { ok: done && off < 60 && walls < 14, off, walls, best, len: T.length };
}

const out = {}, ref = {}, maps = {};
SPECS.forEach((spec, i) => {
  const d = diffOf(i);
  let res = null, why = '';
  for (let seed = 0; seed < 24 && !res; seed++) {
    let def = makeDef(i, seed), g = geomOk(def, d);
    for (let pass = 0; !g.ok && g.why.startsWith('rayon') && pass < 30; pass++) { def = { ...def, points: smooth(def.points, 6) }; g = geomOk(def, d); }
    if (!g.ok) { why = g.why; continue; }
    if (spec[2] === 'ice') { def.ice = []; { const j = Math.floor(g.T.N * 0.5); def.ice.push([Math.round(g.T.px[j]), Math.round(g.T.pz[j]), 55]); } }
    const s = simOk(def);
    if (!s.ok) { why = `sim hors ${s.off} murs ${s.walls} fini ${s.best}`; continue; }
    res = { def, s, g, seed };
  }
  if (!res) { console.log('ÉCHEC', spec[1], why); return; }
  out[res.def.id] = res.def; ref[res.def.id] = +res.s.best.toFixed(1); maps[spec[1]] = res.def.id;
  console.log(spec[0].padEnd(8), spec[1].padEnd(26), res.def.id.padEnd(28), 'L', res.s.len.toFixed(0), 'Rmin', res.g.minR.toFixed(1), 'tour', res.s.best.toFixed(1), 'hors', res.s.off, 'murs', res.s.walls, 'essai', res.seed);
});
writeFileSync(new URL('../src/shared/spaceTracks.js', import.meta.url),
  '// Généré par tools/genspace.mjs : circuits de l\'étape spatiale (Lune, Mars, Saturne, Jupiter, Soleil).\n' +
  'export const SPACE_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const SPACE_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const SPACE_MAPS = ' + JSON.stringify(maps) + ';\n');
