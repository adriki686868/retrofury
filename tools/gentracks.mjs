// Génère les circuits du Tour du monde (tracés uniques, difficulté croissante pays après pays),
// vérifie chacun (rayon mini, pas de chevauchement, IA sans sortie de piste) et écrit src/shared/worldTracks.js.
import { writeFileSync } from 'node:fs';
import { buildTrack, roundedPoly } from '../src/shared/track.js';
import { CARS, AI_NAMES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';

// [index du pays dans le Tour (0..19), nom, style] ; style : coast, fast, city, snow, ice
const SPECS = [
  [0, 'Champs de Lavande', 'coast'], [0, 'Route des Châteaux', 'fast'], [0, 'Col du Mont-Blanc', 'snow'],
  [1, 'Côte Amalfitaine', 'coast'], [1, 'Colisée Express', 'city'], [1, 'Canaux de Venise', 'city'], [1, 'Collines de Toscane', 'coast'],
  [2, 'Sierra Andalouse', 'coast'], [2, 'Ramblas de Minuit', 'city'], [2, 'Plaza Flamenca', 'city'], [2, 'Costa Brava', 'coast'],
  [3, 'Brouillard de Londres', 'city'], [3, 'Lacs des Highlands', 'coast'], [3, 'Falaises Blanches', 'coast'], [3, 'Docks de Liverpool', 'city'],
  [4, 'Forêt-Noire', 'coast'], [4, 'Berlin Néon', 'city'],
  [5, 'Aurore Boréale', 'ice'],
  [6, 'Delta du Nil', 'coast'], [6, 'Dunes du Sinaï', 'fast'], [6, 'Bazar du Caire', 'city'],
  [7, 'Allée des Baobabs', 'fast'], [7, 'Forêt des Lémuriens', 'coast'], [7, 'Tsingy de Pierre', 'city'], [7, 'Plages de Nosy Be', 'coast'],
  [8, 'Cap des Tempêtes', 'coast'], [8, 'Piste du Safari', 'fast'], [8, 'Montagne de la Table', 'coast'], [8, 'Route des Vins', 'fast'],
  [9, 'Copacabana', 'coast'], [9, 'Fleuve Amazone', 'coast'], [9, 'Chutes d\'Iguaçu', 'coast'],
  [10, 'Pampa Infinie', 'fast'], [10, 'Tango de Buenos Aires', 'city'], [10, 'Patagonie', 'snow'], [10, 'Glaciers du Sud', 'ice'],
  [11, 'Día de los Muertos', 'city'], [11, 'Cité Maya', 'coast'], [11, 'Lagon de Cancún', 'coast'], [11, 'Volcan de Feu', 'fast'],
  [12, 'Rocheuses', 'snow'], [12, 'Chutes du Niagara', 'coast'], [12, 'Vieux-Québec', 'city'], [12, 'Toundra Polaire', 'ice'],
  [13, 'Mont Fuji', 'snow'], [13, 'Cerisiers de Kyoto', 'coast'], [13, 'Carrefour de Tokyo', 'city'],
  [14, 'Grande Muraille', 'fast'], [14, 'Rizières en Terrasses', 'coast'], [14, 'Shanghai de Nuit', 'city'], [14, 'Pics de Guilin', 'coast'],
  [15, 'Palais de Marbre', 'city'], [15, 'Bazar de Delhi', 'city'], [15, 'Plages de Goa', 'coast'], [15, 'Contreforts de l\'Himalaya', 'snow'],
  [16, 'Outback Rouge', 'fast'], [16, 'Rocher Sacré', 'coast'], [16, 'Baie de Sydney', 'coast'], [16, 'Grande Barrière', 'coast'],
  [17, 'Fjords du Sud', 'snow'], [17, 'Terre des Volcans', 'coast'], [17, 'Glaciers Bleus', 'ice'], [17, 'Collines Vertes', 'coast'],
  [18, 'Geysers', 'snow'], [18, 'Plages Noires', 'coast'], [18, 'Lagon Fumant', 'ice'], [18, 'Champs de Lave', 'fast'],
  [19, 'Route 66', 'fast'], [19, 'Las Vegas Strip', 'city'], [19, 'Golden Gate', 'coast'], [19, 'Manhattan', 'city'],
];
const COUNTRY = ['France', 'Italie', 'Espagne', 'Royaume-Uni', 'Allemagne', 'Norvège', 'Égypte', 'Madagascar', 'Afrique du Sud', 'Brésil', 'Argentine', 'Mexique', 'Canada', 'Japon', 'Chine', 'Inde', 'Australie', 'Nouvelle-Zélande', 'Islande', 'États-Unis'];
const slug = (s) => 'w_' + s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t;

// Boucle fluide : points de contrôle autour d'un centre, rayon bruité (plus de points et plus de bruit = plus technique)
function loopPoints(r, d, style) {
  const fast = style === 'fast';
  const K = Math.round(fast ? lerp(7, 10, d) : lerp(9, 15, d)) + Math.floor(r() * 2);
  const noise = fast ? lerp(0.12, 0.22, d) : lerp(0.2, 0.36, d);
  const ax = 1 + r() * 0.6, rot = r() * Math.PI;
  const pts = [];
  for (let i = 0; i < K; i++) {
    const a = (i / K) * Math.PI * 2 + (r() - 0.5) * (Math.PI / K) * 0.6;
    const rad = 200 * (1 + (r() * 2 - 1) * noise) * (i % 2 && !fast ? 1 - noise * 0.6 * r() : 1);
    const x = Math.cos(a) * rad * ax, z = Math.sin(a) * rad;
    pts.push([x * Math.cos(rot) - z * Math.sin(rot), x * Math.sin(rot) + z * Math.cos(rot)]);
  }
  return pts;
}
// Ville : rectangle entaillé de rues (plus d'entailles et virages plus serrés avec la difficulté)
function cityPoints(r, d) {
  const W = 420 + r() * 160, H = 300 + r() * 120;
  const sides = [[[0, 0], [W, 0]], [[W, 0], [W, H]], [[W, H], [0, H]], [[0, H], [0, 0]]];
  const pts = [];
  const pNotch = lerp(0.35, 0.85, d);
  for (const [[ax, az], [bx, bz]] of sides) {
    pts.push([ax, az]);
    if (r() < pNotch) {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux; // normale vers l'intérieur (sens horaire écran)
      const span = Math.min(L, 400) * (0.26 + r() * 0.1), depth = (ux ? H : W) * (0.26 + r() * 0.1);
      const s0 = L * 0.3 + r() * (L * 0.4 - span);
      const p = (s, dd) => [ax + ux * s + nx * dd, az + uz * s + nz * dd];
      pts.push(p(s0, 0), p(s0, depth), p(s0 + span, depth), p(s0 + span, 0));
    }
  }
  const rad = lerp(58, 34, d);
  return roundedPoly(pts, pts.map(() => rad * (0.85 + r() * 0.3)));
}

function makeDef(spec, seed) {
  const [ci, name, style] = spec, d = ci / 19, r = rng(seed);
  const city = style === 'city', snowy = style === 'snow' || style === 'ice';
  const def = {
    id: slug(name), name, region: COUNTRY[ci], tourOnly: true, world: true,
    width: Math.round(city ? lerp(19, 16, d) : style === 'fast' ? lerp(23, 20, d) : lerp(21, 17, d)),
    grassWidth: city ? 2.5 : snowy ? 9 : Math.round(lerp(13, 9, d)),
    edge: city ? 'wall' : snowy ? 'snow' : 'grass', laps: 3,
    theme: city ? 'city' : snowy ? 'snow' : 'coast',
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  };
  if (snowy) def.surface = 'snow';
  if (def.theme === 'coast') def.seaSide = r() < 0.5 ? -1 : 1;
  let pts = city ? cityPoints(r, d) : loopPoints(r, d, style);
  // échelle pour une longueur de tour cible
  const target = { fast: 3600, coast: lerp(2700, 3000, d), city: lerp(2300, 2600, d), snow: 2500, ice: 2500 }[style];
  const L0 = buildTrack({ ...def, points: pts, scale: 1 }).length;
  const k = target / L0;
  def.points = pts.map(([x, z]) => [Math.round(x * k * 10) / 10, Math.round(z * k * 10) / 10]);
  def.scale = 1;
  return def;
}

function geomOk(def, d) {
  const T = buildTrack(def);
  let maxC = 0; for (let i = 0; i < T.N; i++) maxC = Math.max(maxC, Math.abs(T.curv[i]));
  const minR = 1 / maxC, needR = def.edge === 'wall' ? 15 : lerp(24, 15, d);
  if (minR < needR) return { ok: false, why: 'rayon ' + minR.toFixed(1) };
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
  for (let f = 0; f < 60 * 300 && !R.cars.every((c) => c.finished); f++) {
    stepRace(R, new Map());
    for (const c of R.cars) { if (c.offroad) off++; if (c.hit > 0.29) walls++; }
    R.events.length = 0;
  }
  const done = R.cars.every((c) => c.finished);
  const best = Math.min(...R.cars.map((c) => c.lapTimes[1] ?? 999));
  return { ok: done && off < 30 && walls < 8, off, walls, best, len: T.length };
}

const out = {}, ref = {}, maps = {};
for (const spec of SPECS) {
  const d = spec[0] / 19;
  let res = null;
  for (let seed = 1; seed < 400 && !res; seed++) {
    const def = makeDef(spec, seed * 7919 + spec[1].length * 31 + spec[0]);
    const g = geomOk(def, d);
    if (!g.ok) continue;
    if (def.theme === 'snow' && spec[2] === 'ice') {
      const n = 1 + Math.floor(d * 2);
      def.ice = [];
      for (let k = 0; k < n; k++) { const i = Math.floor(g.T.N * (0.25 + k * 0.35)); def.ice.push([Math.round(g.T.px[i]), Math.round(g.T.pz[i]), 70 + 15 * k]); }
    }
    const s = simOk(def);
    if (!s.ok) continue;
    res = { def, s, g, seed };
  }
  if (!res) { console.log('ÉCHEC', spec[1]); continue; }
  out[res.def.id] = res.def; ref[res.def.id] = +res.s.best.toFixed(1); maps[spec[1]] = res.def.id;
  console.log(spec[0], spec[1].padEnd(28), res.def.id.padEnd(30), 'L', res.s.len.toFixed(0), 'Rmin', res.g.minR.toFixed(1), 'tour', res.s.best.toFixed(1), 'hors', res.s.off, 'murs', res.s.walls, 'essai', res.seed);
}
writeFileSync(new URL('../src/shared/worldTracks.js', import.meta.url),
  '// Généré par tools/gentracks.mjs : circuits du Tour du monde (plus techniques pays après pays).\n' +
  'export const WORLD_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const WORLD_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const WORLD_MAPS = ' + JSON.stringify(maps) + ';\n');
