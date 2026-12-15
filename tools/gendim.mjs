// Génère les 15 circuits de l'Ère dimensionnelle (5 destinations × 3), place vrilles, murs, plafonds, failles,
// cristaux d'antimatière et surfaces propres, vérifie chaque carte (rayon, chevauchement, course d'IA) et écrit src/shared/dimGen.js.
// Lancer : node tools/gendim.mjs
import { writeFileSync } from 'node:fs';
import { buildTrack, roundedPoly } from '../src/shared/track.js';
import { CARS, AI_NAMES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { DIM_SHAPES } from './dimShapes.mjs';

// [destination, vitesse, circuits]
const DESTS = [
  ['oort', 1.45, ['Traîne de Comète', 'Banquise Noire', 'Le Grand Froid']],
  ['proxima', 1.5, ['Ligne d\'Aube', 'Mer de Magma', 'Crépuscule Éternel']],
  ['nebuleuse', 1.6, ['Ruban Prisme', 'Tube d\'Iris', 'Tempête Pastel']],
  ['pulsar', 1.7, ['Battement', 'Contretemps', 'Fréquence Limite']],
  ['horizon', 1.8, ['Disque d\'Accrétion', 'Lentille', 'Singularité']],
];
// Rotations par destination (la 3e carte en a une de plus) : v = vrille, m = mur, p = plafond, w = double vrille
const TWISTS = { oort: 'vm', proxima: 'mmp', nebuleuse: 'vvmp', pulsar: 'vmp', horizon: 'vpwm' };
const PORTALS = { oort: 1, proxima: 1, nebuleuse: 3, pulsar: 2, horizon: 2 };
const DA = {
  oort: { neon: 0x8fe4ff, neon2: 0xe8f8ff, lamp: 0xd8f4ff, wet: 0.35, night: true },
  proxima: { neon: 0xff5a2a, neon2: 0xffc04a, lamp: 0xffd0a0, wet: 0.25, night: true },
  nebuleuse: { neon: 0xff7ad8, neon2: 0x7affe4, lamp: 0xffe0f4, wet: 0.3, night: true },
  pulsar: { neon: 0x4aa8ff, neon2: 0xffffff, lamp: 0xd0e4ff, wet: 0.3, night: true },
  horizon: { neon: 0xffb43a, neon2: 0xb44bff, lamp: 0xffe0b0, wet: 0.3, night: true },
};
const slug = (s) => 'd_' + s.replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const lerp = (a, b, t) => a + (b - a) * t;
const perim = (P) => P.reduce((a, p, i) => a + Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), 0);
const r3 = (x) => Math.round(x * 1000) / 1000;

function makeDef(di, k, tryN) {
  const [dest, speedMul, names] = DESTS[di], name = names[k], d = di / 4;
  const def = {
    id: slug(name), name, region: dest, astre: dest, dest, dim: true, space: true, hover: true, tourOnly: true, theme: 'space',
    width: Math.round(lerp(22, 19, d)), grassWidth: 5, edge: 'wall', laps: 3, weather: 'clear', flat: true, speedMul,
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]], da: DA[dest],
  };
  const S = DIM_SHAPES[name];
  const target = lerp(3500, 4300, d) * (1 + 0.04 * k) * (1 + 0.12 * (tryN >> 2));
  const rad = lerp(85, 60, d) * (1 + 0.3 * (tryN & 3));
  let kk = target / perim(S);
  for (let it = 0; it < 3; it++) { const L = buildTrack({ ...def, points: roundedPoly(S.map(([x, y]) => [x * kk, y * kk]), rad), scale: 1 }).length; kk *= target / L; }
  def.points = roundedPoly(S.map(([x, y]) => [x * kk, y * kk]), rad).map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
  def.scale = 1;
  return def;
}
function smooth(P, n) {
  for (let k = 0; k < n; k++) P = P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length]; return [Math.round((a[0] + 2 * p[0] + b[0]) * 2.5) / 10, Math.round((a[1] + 2 * p[1] + b[1]) * 2.5) / 10]; });
  return P;
}
function geomOk(def) {
  const T = buildTrack(def);
  let maxC = 0; for (let i = 0; i < T.N; i++) maxC = Math.max(maxC, Math.abs(T.curv[i]));
  const minR = 1 / maxC, needR = 18 * def.speedMul ** 2;
  if (minR < needR) return { ok: false, why: 'rayon ' + minR.toFixed(1) };
  const clear = def.width + 2 * def.grassWidth + 14, gap = Math.ceil(90 / T.ds);
  for (let i = 0; i < T.N; i += 3) for (let j = i + gap; j < T.N - (gap - i > 0 ? gap - i : 0); j += 3) {
    if ((T.px[i] - T.px[j]) ** 2 + (T.pz[i] - T.pz[j]) ** 2 < clear * clear) return { ok: false, why: 'chevauchement' };
  }
  return { ok: true, T, minR };
}

// Place les éléments dimensionnels sur les parties les plus droites du tracé
function placeDim(def, T, di, k) {
  const N = T.N, ds = T.ds, dest = DESTS[di][0];
  const used = new Uint8Array(N); // 1 = occupé
  const flatAt = (i, lim) => Math.abs(T.curv[(i + N) % N]) < lim;
  const free = (a, n) => { for (let j = a; j < a + n; j++) if (used[(j + N) % N]) return false; return true; };
  const take = (a, n) => { for (let j = a; j < a + n; j++) used[(j + N) % N] = 1; };
  const run = (a, n, lim) => { for (let j = a; j < a + n; j++) if (!flatAt(j, lim)) return false; return true; };
  // départ et arrivée : on laisse libre (grille, ligne)
  take(N - Math.round(120 / ds), Math.round(260 / ds));
  // cherche le meilleur endroit (le plus droit) pour une zone de n points, en commençant à « from »
  const find = (n, lim, from = 0) => {
    for (let pass = 0; pass < 4; pass++, lim *= 1.6) for (let s = 0; s < N; s += 4) {
      const a = (from + s) % N; if (free(a - 20, n + 40) && run(a, n, lim)) return a;
    }
    return -1;
  };
  const twists = [], kinds = (TWISTS[dest] + (k === 2 ? 'v' : '')).split('');
  let sign = 1;
  kinds.forEach((kd, j) => {
    const len = { v: 240, m: 320, p: 340, w: 380 }[kd], n = Math.round(len / ds);
    const a = find(n, 0.004, Math.round(N * (0.1 + 0.8 * j / kinds.length)));
    if (a < 0) return;
    take(a, n);
    const ang = kd === 'v' ? sign * 2 * Math.PI : kd === 'w' ? sign * 4 * Math.PI : kd === 'm' ? sign * Math.PI / 2 : Math.PI;
    twists.push([r3(a / N), r3((a + n) / N), +ang.toFixed(4), kd === 'm' || kd === 'p' ? 'mur' : 'vrille']);
    sign = -sign;
  });
  def.twist = twists.sort((x, y) => x[0] - y[0]);
  // Failles : entrée sur du droit, sortie 6 à 9 % plus loin, puis 80 m de droit
  const portals = [];
  for (let j = 0; j < PORTALS[dest] + (k === 2 && dest !== 'oort' ? 1 : 0); j++) {
    const from = Math.round(N * (0.15 + 0.75 * j / (PORTALS[dest] + 1)));
    let ok = false;
    for (let s = 0; s < N && !ok; s += 5) {
      const a = (from + s) % N, skip = Math.round(N * (0.06 + 0.03 * ((j + k) % 2))), b = (a + skip) % N;
      const na = Math.round(30 / ds), nb = Math.round(90 / ds);
      if (free(a - na, 2 * na) && free(b - na, nb + na) && run(a - na, 2 * na, 0.006) && run(b, nb, 0.005) && a + skip < N - Math.round(160 / ds)) {
        take(a - na, 2 * na); take(b - na, nb + na);
        portals.push([r3(a / N), r3(b / N), j % 2 ? -6 : 6, 4]); ok = true;
      }
    }
  }
  def.portals = portals;
  // Antimatière : rangées de 3 cristaux sur du droit
  const anti = [];
  for (let j = 0; j < 3; j++) {
    const n = Math.round(60 / ds), a = find(n, 0.005, Math.round(N * (0.2 + 0.3 * j)));
    if (a < 0) continue;
    take(a, n);
    const f = a / N, df = (30 / ds) / N;
    anti.push([r3(f), -5], [r3(f + df), 0], [r3(f + 2 * df), 5]);
  }
  def.anti = anti;
  // Règles propres
  if (dest === 'oort') { // plaques de glace noire
    def.ice = [];
    for (let j = 0; j < 2 + k; j++) { const a = find(Math.round(90 / ds), 0.006, Math.round(N * (0.25 + 0.6 * j / (2 + k)))); if (a < 0) continue; take(a, Math.round(90 / ds)); const m = a + Math.round(45 / ds); def.ice.push([Math.round(T.px[m % N]), Math.round(T.pz[m % N]), 40]); }
  }
  if (dest === 'proxima') { // face éclairée : la lumière recharge le boost ; face nuit : verglas
    def.solar = [[0.02, 0.48]];
    def.ice = [];
    for (let j = 0; j < 2 + k; j++) { const s0 = Math.round(N * (0.55 + 0.4 * j / (2 + k))); const a = find(Math.round(80 / ds), 0.006, s0); if (a < 0 || a < N * 0.5) continue; take(a, Math.round(80 / ds)); const m = a + Math.round(40 / ds); def.ice.push([Math.round(T.px[m % N]), Math.round(T.pz[m % N]), 35]); }
  }
  if (dest === 'pulsar') { // faisceaux : boost à chaque battement
    def.pulse = [4, 3.5, 3][k];
    def.beam = [];
    for (let j = 0; j < 4; j++) { const n = Math.round(110 / ds), a = find(n, 0.008, Math.round(N * (0.05 + 0.24 * j))); if (a < 0) continue; take(a, n); def.beam.push([r3(a / N), r3((a + n) / N)]); }
  }
  if (dest === 'horizon') def.lens = true; // ciel déformé autour du trou noir (rendu seul)
}

function simOk(def) {
  let rs = 12345; Math.random = () => ((rs = (rs * 16807) % 2147483647) - 1) / 2147483646; // IA reproductibles
  const T = buildTrack(def);
  const ent = AI_NAMES.slice(0, 4).map((n, i) => ({ id: 'ai' + i, name: n, cfg: CARS[['solstice', 'tempete', 'lynx'][i % 3]], ai: true, skill: 0.95 }));
  const R = createRace(T, 'race', ent); R.laps = 2;
  let off = 0, walls = 0, warps = 0;
  for (let f = 0; f < 60 * 300 && !R.cars.every((c) => c.finished); f++) {
    stepRace(R, new Map());
    for (const c of R.cars) { if (c.offroad) off++; if (c.hit > 0.29) walls++; if (c.warpT > 0.99) warps++; }
    R.events.length = 0;
  }
  const done = R.cars.every((c) => c.finished);
  const best = Math.min(...R.cars.map((c) => c.lapTimes[1] ?? 999));
  return { ok: done && off < 80 && walls < 20, off, walls, best, len: T.length };
}

const out = {}, ref = {}, maps = {};
DESTS.forEach(([dest, , names], di) => names.forEach((name, k) => {
  let res = null, why = '';
  for (let seed = 0; seed < 24 && !res; seed++) {
    let def = makeDef(di, k, seed), g = geomOk(def);
    for (let pass = 0; !g.ok && g.why.startsWith('rayon') && pass < 30; pass++) { def = { ...def, points: smooth(def.points, 6) }; g = geomOk(def); }
    if (!g.ok) { why = g.why; continue; }
    placeDim(def, g.T, di, k);
    const s = simOk(def);
    if (!s.ok) { why = `sim hors ${s.off} murs ${s.walls} tour ${s.best}`; continue; }
    res = { def, s, g, seed };
  }
  if (!res) { console.log('ÉCHEC', name, why); return; }
  if (res.s.len > 6000) res.def.laps = 2; // très longues cartes : 2 tours
  out[res.def.id] = res.def; ref[res.def.id] = +res.s.best.toFixed(1); maps[name] = res.def.id;
  console.log(dest.padEnd(10), name.padEnd(22), 'L', res.s.len.toFixed(0), 'Rmin', res.g.minR.toFixed(0), 'tour', res.s.best.toFixed(1), 'hors', res.s.off, 'murs', res.s.walls,
    'rot', res.def.twist.length, 'failles', res.def.portals.length, 'anti', res.def.anti.length, 'essai', res.seed);
}));
writeFileSync(new URL('../src/shared/dimGen.js', import.meta.url),
  '// Généré par tools/gendim.mjs : les 15 circuits de l\'Ère dimensionnelle.\n' +
  'export const DIM_GEN_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const DIM_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const DIM_MAPS = ' + JSON.stringify(maps) + ';\n');
