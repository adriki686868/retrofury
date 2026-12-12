// Génère les circuits supplémentaires :
//  - 1 circuit LONG par pays du Tour du monde (5e circuit du pays) ;
//  - 4 à 5 circuits propres à chaque mode hors Tour (simples, techniques, longs, courts, mixtes).
// Tracés originaux en polygone « étoilé » (jamais croisé), virages arrondis à rayons variés, chicanes
// dans les longues lignes droites. Chaque tracé est vérifié (rayon mini, pas de chevauchement, IA qui finit
// sans sortir) puis écrit dans src/shared/extraTracks.js.
import { writeFileSync } from 'node:fs';
import { buildTrack, roundedPoly } from '../src/shared/track.js';
import { CARS, AI_NAMES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';

const lerp = (a, b, t) => a + (b - a) * t;
const perim = (P) => P.reduce((a, p, i) => a + Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), 0);
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Profils de tracé : nombre de sommets, creusement (épingles), longueur visée, rayons, chicane
// Tous dans l'esprit « Autodrome de la Rade » (choisi par Adrien) : beaucoup de sommets, épingles, chicane.
const KINDS = {
  simple: { n: [13, 14], pull: 0.28, deep: 3, len: 3600, rad: [24, 80], chicane: 1, esses: 0, aspect: 2.1 },
  court: { n: [11, 12], pull: 0.3, deep: 3, len: 2500, rad: [20, 60], chicane: 1, esses: 0, aspect: 2.0 },
  mixte: { n: [14, 16], pull: 0.3, deep: 4, len: 4400, rad: [20, 70], chicane: 1, esses: 0, aspect: 2.2 },
  technique: { n: [16, 17], pull: 0.32, deep: 5, len: 5000, rad: [20, 65], chicane: 1, esses: 0, aspect: 2.3 },
  complexe: { n: [8, 9], pull: 0.18, deep: 1, len: 5200, rad: [30, 70], chicane: 0, esses: 0, aspect: 1.9 },
  long: { n: [17, 18], pull: 0.3, deep: 5, len: 6000, rad: [20, 80], chicane: 2, esses: 0, aspect: 2.3 },
};

function shape(kind, r) {
  const K = KINDS[kind], n = K.n[0] + Math.floor(r() * (K.n[1] - K.n[0] + 1));
  // angles un peu irréguliers, rayon d'une ellipse allongée, quelques sommets tirés vers le centre (épingles)
  const ang = [...Array(n)].map((_, i) => (i + 0.5 + (r() - 0.5) * 0.5) / n * Math.PI * 2).sort((a, b) => a - b);
  const deepIdx = new Set(); while (deepIdx.size < K.deep) deepIdx.add(1 + Math.floor(r() * (n - 2)));
  const P = ang.map((a, i) => {
    let k = 1 + (r() - 0.5) * 2 * K.pull;
    if (deepIdx.has(i)) k *= 0.5 + r() * 0.15;
    return [Math.cos(a) * K.aspect * 50 * k, Math.sin(a) * 50 * k];
  });
  const radii = P.map((_, i) => (deepIdx.has(i) ? K.rad[0] : lerp(K.rad[0], K.rad[1], r())));
  return { P, radii };
}
// Silhouettes très différentes (30 % des circuits) : déformations sans croisement possible
// (chaque point ne bouge que perpendiculairement à l'axe long, d'une quantité qui ne dépend que de x).
function warp(P, fam, r) {
  const W = Math.max(...P.map((p) => Math.abs(p[0])));
  const f1 = 1.5 + r() * 1.5, f2 = 3.5 + r() * 3, ph1 = r() * 6.3, ph2 = r() * 6.3, a1 = 14 + r() * 18, a2 = 6 + r() * 12, sk = (r() - 0.5) * 70;
  for (const p of P) {
    const u = p[0] / W; // -1..1 le long du circuit
    if (fam === 'tordu') p[1] += a1 * Math.sin(u * f1 + ph1) + a2 * Math.sin(u * f2 + ph2);
    if (fam === 'biais') p[1] += sk * u + a2 * Math.sin(u * f2 + ph2);
    if (fam === 'banane') p[1] += 55 * (u * u - 0.4);
    if (fam === 's') p[1] += 38 * Math.sin(u * Math.PI);
    if (fam === 'serpent') { p[0] *= 1.6; p[1] = p[1] * 0.55 + 34 * Math.sin(u * Math.PI * 2); }
    if (fam === 'fleur') { const a = Math.atan2(p[1], p[0]), d = Math.hypot(p[0], p[1]) * (1 + 0.28 * Math.cos(a * 5)); p[0] = Math.cos(a) * d * 0.7; p[1] = Math.sin(a) * d * 1.25; }
  }
}
// Figures enchaînées sur les lignes droites (en mètres) : S, zigzag, chicane, à tour de rôle
function addFeatures(P, radii, r, W) {
  const edges = P.map((p, i) => [p, P[(i + 1) % P.length]]);
  const out = [], rad = [], kinds = ['s', 'zigzag', 'chicane', 's', 'zigzag'];
  let f = Math.floor(r() * 3);
  edges.forEach(([a, b], i) => {
    out.push(a); rad.push(radii[i]);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 260) return;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, sg = r() < 0.5 ? 1 : -1;
    const at = (t, o) => [a[0] + ux * L * t + nx * o, a[1] + uz * L * t + nz * o];
    const kind = kinds[f++ % kinds.length];
    if (kind === 's') { const A = Math.min(L * 0.22, W * (3 + r() * 1.2)); out.push(at(0.3, sg * A), at(0.7, -sg * A)); rad.push(36, 36); }
    if (kind === 'zigzag') {
      const m = Math.max(3, Math.min(6, Math.floor(L / 120))), A = W * (1.4 + r() * 0.4);
      for (let j = 1; j <= m; j++) { out.push(at(j / (m + 1), (j % 2 ? 1 : -1) * sg * A)); rad.push(30); }
    }
    if (kind === 'chicane') { const A = W * 1.1; out.push(at(0.42, 0), at(0.5, sg * A), at(0.58, 0)); rad.push(26, 30, 26); }
  });
  P.splice(0, P.length, ...out); radii.splice(0, radii.length, ...rad);
}
// Enchaînement en S : deux sommets décalés de part et d'autre d'une ligne droite assez longue
function addEsses(P, radii, off, r) {
  const edges = P.map((p, i) => [i, Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1])]).sort((x, y) => y[1] - x[1]);
  const [bi, L] = edges[1 + Math.floor(r() * 2)] || edges[0];
  if (L < perim(P) * 0.08) return;
  const a = P[bi], b = P[(bi + 1) % P.length], ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, s = r() < 0.5 ? 1 : -1;
  const at = (t, o) => [a[0] + ux * L * t + nx * o, a[1] + uz * L * t + nz * o];
  P.splice(bi + 1, 0, at(0.35, s * off), at(0.65, -s * off)); radii.splice(bi + 1, 0, 30, 30);
}
// Chicane : petit décrochement latéral au milieu de la plus longue ligne droite
function addChicane(P, radii, off) {
  let best = 0, bi = 0;
  for (let i = 0; i < P.length; i++) { const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - P[i][0], b[1] - P[i][1]); if (L > best) { best = L; bi = i; } }
  if (best < perim(P) * 0.09) return;
  const a = P[bi], b = P[(bi + 1) % P.length], ux = (b[0] - a[0]) / best, uz = (b[1] - a[1]) / best, nx = -uz, nz = ux;
  const at = (t, o) => [a[0] + ux * best * t + nx * o, a[1] + uz * best * t + nz * o];
  const pts = [at(0.44, 0), at(0.5, off), at(0.56, 0)];
  P.splice(bi + 1, 0, ...pts); radii.splice(bi + 1, 0, 26, 30, 26);
}
// (défini plus haut pour addChicane)
const perim0 = (P) => P.reduce((a, p, i) => a + Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), 0);

function makeDef(spec, tryN) {
  const { name, kind, style, region, tourOnly, modes, d = 0.5 } = spec;
  const r = rng(hash(name) + tryN * 977);
  const city = style === 'city', snowy = style === 'snow' || style === 'ice';
  const def = {
    id: (tourOnly ? 'l_' : 'm_') + slug(name), name, region, laps: kind === 'long' || kind === 'complexe' ? 2 : kind === 'court' ? 4 : 3,
    relief: +(kind === 'technique' ? 0.6 : kind === 'long' ? 0.5 : 0.3).toFixed(2),
    width: Math.round(city ? lerp(19, 17, d) : lerp(22, 18, d)),
    grassWidth: city ? 2.5 : snowy ? 9 : Math.round(lerp(13, 9, d)),
    edge: city ? 'wall' : snowy ? 'snow' : 'grass',
    theme: city ? 'city' : snowy ? 'snow' : 'coast',
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  };
  if (tourOnly) { def.tourOnly = true; def.world = true; } else def.modes = modes;
  if (snowy) def.surface = 'snow';
  if (def.theme === 'coast') def.seaSide = r() < 0.5 ? -1 : 1;
  const { P, radii } = shape(kind, r);
  // Proportions très variées (de très plat à presque carré) + déformation irrégulière, fixées par le nom du circuit
  const hr = rng(hash(name) * 7 + 3), ASP = [0.55, 0.75, 1, 1.5, 2, 2.6];
  const ky = ASP[Math.floor(hr() * ASP.length)];
  if (!spec.plain) for (const p of P) p[1] *= ky / (KINDS[kind].aspect > 1.8 ? 1.2 : 1);
  const fam = spec.plain ? null : spec.family || ['tordu', 'biais', 'tordu', 'banane', null, 's', 'tordu'][Math.floor(hr() * 7)];
  if (fam) warp(P, fam, hr);
  if (kind === 'complexe') { // en mètres : S, zigzags et chicanes enchaînés sur les lignes droites
    const u0 = KINDS[kind].len / perim(P) * 0.8;
    for (const p of P) { p[0] *= u0; p[1] *= u0; }
    addFeatures(P, radii, r, def.width);
  }
  const unit = KINDS[kind].len / perim(P);
  for (let e = 0; e < KINDS[kind].esses; e++) addEsses(P, radii, (def.width * (1.6 + r() * 1.4)) / unit, r);
  for (let c = 0; c < KINDS[kind].chicane; c++) addChicane(P, radii, (def.width * 1.1) / unit);
  const rk = 1 + 0.25 * (tryN & 3);
  let k = KINDS[kind].len / perim(P);
  const build = () => roundedPoly(P.map(([x, y]) => [x * k, y * k]), radii.map((v) => v * rk));
  for (let it = 0; it < 3; it++) k *= KINDS[kind].len / buildTrack({ ...def, points: build(), scale: 1 }).length;
  def.points = build().map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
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
  const minR = 1 / maxC;
  if (minR < (def.edge === 'wall' ? 15 : 16)) return { ok: false, why: 'rayon ' + minR.toFixed(1) };
  const clear = def.width + 2 * def.grassWidth + 8, gap = Math.ceil(80 / T.ds);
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
  for (let f = 0; f < 60 * 420 && !R.cars.every((c) => c.finished); f++) {
    stepRace(R, new Map());
    for (const c of R.cars) { if (c.offroad) off++; if (c.hit > 0.29) walls++; }
    R.events.length = 0;
  }
  const done = R.cars.every((c) => c.finished);
  const best = Math.min(...R.cars.map((c) => c.lapTimes[1] ?? 999));
  return { ok: done && off < 40 && walls < 10, off, walls, best, len: T.length };
}

// --- Circuits longs du Tour : un par pays (style selon le pays) ---
const LONG = [
  ['Grand Circuit de Provence', 'coast'], ['Anneau des Apennins', 'coast'], ['Ruta de la Meseta', 'coast'], ['Grand Prix des Landes Écossaises', 'coast'],
  ['Ring des Forêts', 'coast'], ['Route du Cap Nord', 'snow'], ['Traversée du Désert', 'coast'], ['Grand Raid de l’Île Rouge', 'coast'],
  ['Boucle du Karoo', 'coast'], ['Circuit de l’Amazonie', 'coast'], ['Route des Andes', 'snow'], ['Carrera del Sol', 'coast'],
  ['Transcanadienne', 'snow'], ['Grand Ring de Honshū', 'coast'], ['Route de la Soie', 'coast'], ['Grand Trunk Road', 'coast'],
  ['Nullarbor Infini', 'coast'], ['Alpes du Sud', 'snow'], ['Route Circulaire', 'snow'], ['Grand Prix d’Amérique', 'coast'],
];
const COUNTRY = ['France', 'Italie', 'Espagne', 'Royaume-Uni', 'Allemagne', 'Norvège', 'Égypte', 'Madagascar', 'Afrique du Sud', 'Brésil', 'Argentine', 'Mexique', 'Canada', 'Japon', 'Chine', 'Inde', 'Australie', 'Nouvelle-Zélande', 'Islande', 'États-Unis'];
// --- Circuits par mode (hors Tour) ---
const MODE_SPECS = {
  race: [['Baie des Mouettes', 'simple', 'coast'], ['Corso Néon', 'mixte', 'city'], ['Circuit du Grand Phare', 'technique', 'coast'], ['Route des Sommets', 'long', 'snow'], ['Petit Port', 'court', 'coast']],
  elim: [['Arène Rouge', 'court', 'city'], ['Dédale des Docks', 'technique', 'city'], ['Plateau Venteux', 'mixte', 'coast'], ['Lac Gelé du Nord', 'simple', 'snow']],
  tt: [['Ligne Droite d’Or', 'simple', 'coast'], ['Épingles du Col', 'technique', 'snow'], ['Chrono Express', 'court', 'city'], ['Grand Anneau', 'long', 'coast'], ['Lacets de Corail', 'mixte', 'coast']],
  champ: [['Circuit des Pins', 'simple', 'coast'], ['Autodrome de la Rade', 'technique', 'coast'], ['Ville Haute', 'mixte', 'city'], ['Grand Prix des Neiges', 'long', 'snow']],
  endur: [['Marathon des Dunes', 'long', 'coast'], ['Boucle des Cols', 'long', 'snow'], ['Anneau de Vitesse', 'simple', 'coast'], ['Grande Ceinture', 'mixte', 'city']],
  fracas: [['Boulevard du Chaos', 'mixte', 'city'], ['Autoroute Rouge', 'long', 'coast'], ['Carrefours Fous', 'court', 'city'], ['Rocade des Glaces', 'simple', 'snow']],
};
const SPECS = [
  ...LONG.map(([name, style], i) => ({ name, kind: 'complexe', style, region: COUNTRY[i], tourOnly: true, d: Math.min(1, i / 19), ci: i })),
  ...Object.entries(MODE_SPECS).flatMap(([mode, list]) => list.map(([name, kind, style]) => ({ name, kind, style, region: { simple: 'Simple', court: 'Court', mixte: 'Mixte', technique: 'Technique', long: 'Long', complexe: 'Complexe' }[kind], modes: [mode], d: 0.4 }))),
];

// Un circuit « complexe » de plus par mode (S, virages, zigzags enchaînés), ajouté à la fin pour ne pas changer les autres
const COMPLEX = { race: ['Serpentin Infernal', 'coast'], elim: ['Labyrinthe Néon', 'city'], tt: ['Zigzag du Diable', 'coast'], champ: ['Grand Slalom', 'coast'], endur: ['Tortillard des Neiges', 'snow'], fracas: ['Chicanes en Folie', 'city'] };
const COMPLEX_SPECS = Object.entries(COMPLEX).map(([mode, [name, style]]) => ({ name, kind: 'complexe', style, region: 'Complexe', modes: [mode], d: 0.5 }));
const FAMS = ['banane', 's', 'serpent', 'fleur'];
SPECS.forEach((sp, i) => { if (i % 10 === 1 || i % 10 === 4 || i % 10 === 7) sp.family = FAMS[(i / 3 | 0) % 4]; });
SPECS.push(...COMPLEX_SPECS);
const out = {}, ref = {}, longMaps = [], modeTracks = {};
for (const spec of SPECS) {
  let res = null, why = '';
  for (let tryN = 0; tryN < 80 && !res; tryN++) {
    let def = makeDef(spec, tryN), g = geomOk(def);
    // virages trop serrés : on adoucit un peu le tracé (lissage) jusqu'au rayon minimum
    for (let pass = 0; !g.ok && g.why.startsWith('rayon') && pass < 12; pass++) { def = { ...def, points: smooth(def.points, 4) }; g = geomOk(def); }
    if (!g.ok) { why = g.why; continue; }
    if (spec.style === 'ice') def.ice = [[Math.round(g.T.px[Math.floor(g.T.N * 0.4)]), Math.round(g.T.pz[Math.floor(g.T.N * 0.4)]), 80]];
    const s = simOk(def);
    if (!s.ok) { why = `sim hors ${s.off} murs ${s.walls}`; continue; }
    res = { def, s, g, tryN };
  }
  if (!res && spec.family) { console.log('forme', spec.family, 'impossible pour', spec.name, '→ forme classique'); delete spec.family; SPECS.splice(SPECS.indexOf(spec) + 1, 0, spec); continue; }
  if (!res && !spec.plain) { console.log('déformation impossible pour', spec.name, '→ sans déformation'); spec.plain = true; SPECS.splice(SPECS.indexOf(spec) + 1, 0, spec); continue; }
  if (!res) { console.log('ÉCHEC', spec.name, why); continue; }
  out[res.def.id] = res.def; ref[res.def.id] = +res.s.best.toFixed(1);
  if (spec.tourOnly) longMaps[spec.ci] = [spec.name, res.def.id];
  else for (const m of spec.modes) (modeTracks[m] || (modeTracks[m] = [])).push(res.def.id);
  console.log((spec.modes?.[0] || 'tour').padEnd(6), (spec.family || '').padEnd(8), spec.name.padEnd(34), spec.kind.padEnd(9), 'L', res.s.len.toFixed(0), 'Rmin', res.g.minR.toFixed(1), 'tour', res.s.best.toFixed(1), 'hors', res.s.off, 'murs', res.s.walls, 'essai', res.tryN);
}
writeFileSync(new URL('../src/shared/extraTracks.js', import.meta.url),
  '// Généré par tools/genextra.mjs : circuits longs du Tour (1 par pays) et circuits propres à chaque mode.\n' +
  'export const EXTRA_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const EXTRA_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const LONG_MAPS = ' + JSON.stringify(longMaps) + ';\n' +
  'export const MODE_TRACKS = ' + JSON.stringify(modeTracks) + ';\n');
