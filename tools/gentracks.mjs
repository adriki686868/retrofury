// Génère les circuits du Tour du monde (tracés uniques, difficulté croissante pays après pays),
// vérifie chacun (rayon mini, pas de chevauchement, IA sans sortie de piste) et écrit src/shared/worldTracks.js.
import { writeFileSync } from 'node:fs';
import { buildTrack, roundedPoly } from '../src/shared/track.js';
import { CARS, AI_NAMES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { SHAPES } from './shapes.mjs';
import { COUNTRY_LIST } from '../src/shared/tour.js';
// Difficulté 0..1 : monte pays après pays, et le dernier circuit de chaque pays est le plus dur
const diff = (ci, name) => Math.min(1, ci / 19 + (COUNTRY_LIST[ci][3].findIndex(([n]) => n === name) === 3 ? 0.15 : 0));

// [index du pays dans le Tour (0..19), nom, style] ; style : coast, fast, city, snow, ice
const SPECS = [
  [0, 'Champs de Lavande', 'coast'], [0, 'Boulevards de Paris', 'city'], [0, 'Col du Mont-Blanc', 'snow'],
  [1, 'Côte Amalfitaine', 'coast'], [1, 'Colisée Express', 'city'], [1, 'Canaux de Venise', 'city'], [1, 'Collines de Toscane', 'coast'],
  [2, 'Sierra Andalouse', 'coast'], [2, 'Ramblas de Minuit', 'city'], [2, 'Plaza Flamenca', 'city'], [2, 'Costa Brava', 'coast'],
  [3, 'Brouillard de Londres', 'city'], [3, 'Lacs des Highlands', 'coast'], [3, 'Falaises Blanches', 'coast'], [3, 'Docks de Liverpool', 'city'],
  [4, 'Forêt-Noire', 'coast'], [4, 'Berlin Néon', 'city'],
  [5, 'Aurore Boréale', 'ice'],
  [6, 'Delta du Nil', 'coast'], [6, 'Dunes du Sinaï', 'fast'], [6, 'Bazar du Caire', 'city'],
  [7, 'Allée des Baobabs', 'fast'], [7, 'Forêt des Lémuriens', 'coast'], [7, 'Tsingy de Pierre', 'city'], [7, 'Plages de Nosy Be', 'coast'],
  [8, 'Cap des Tempêtes', 'coast'], [8, 'Piste du Safari', 'fast'], [8, 'Montagne de la Table', 'coast'], [8, 'Route des Vins', 'fast'],
  [9, 'Copacabana', 'coast'], [9, 'Chutes d\'Iguaçu', 'coast'], [9, 'Christ du Corcovado', 'coast'],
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

const perim = (P) => P.reduce((a, p, i) => a + Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), 0);
function makeDef(spec, tryN) {
  const [ci, name, style] = spec, d = diff(ci, name), r = rng(ci * 101 + name.length);
  const city = style === 'city', snowy = style === 'snow' || style === 'ice';
  const def = {
    id: slug(name), name, region: COUNTRY[ci], tourOnly: true, world: true, relief: +d.toFixed(2),
    width: Math.round(city ? lerp(19, 16, d) : style === 'fast' ? lerp(23, 20, d) : lerp(21, 17, d)),
    grassWidth: city ? 2.5 : snowy ? 9 : Math.round(lerp(13, 9, d)),
    edge: city ? 'wall' : snowy ? 'snow' : 'grass', laps: 3,
    theme: city ? 'city' : snowy ? 'snow' : 'coast',
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  };
  if (snowy) def.surface = 'snow';
  if (def.theme === 'coast') def.seaSide = r() < 0.5 ? -1 : 1;
  const S = SHAPES[name]; if (!S) throw new Error('forme manquante ' + name);
  const target = { fast: 3600, coast: lerp(2700, 3000, d), city: lerp(2300, 2600, d), snow: 2600, ice: 2600 }[style] * (1 + 0.15 * (tryN >> 2));
  const rad = { fast: lerp(110, 60, d), coast: lerp(60, 28, d), city: lerp(42, 20, d), snow: lerp(55, 28, d), ice: lerp(55, 28, d) }[style] * (1 + 0.3 * (tryN & 3));
  let k = target / perim(S);
  for (let it = 0; it < 3; it++) {
    const L = buildTrack({ ...def, points: roundedPoly(S.map(([x, y]) => [x * k, y * k]), rad), scale: 1 }).length;
    k *= target / L;
  }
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
  const minR = 1 / maxC, needR = def.edge === 'wall' ? 15 : lerp(20, 14, d);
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
  const d = diff(spec[0], spec[1]);
  let res = null, why = '';
  for (let seed = 0; seed < 16 && !res; seed++) {
    const def0 = makeDef(spec, seed);
    let def = def0, g = geomOk(def, d);
    // virages trop serrés : on adoucit le tracé (lissage) tant que la forme reste lisible
    for (let pass = 0; !g.ok && g.why.startsWith('rayon') && pass < 30; pass++) {
      def = { ...def, points: smooth(def.points, 6) }; g = geomOk(def, d);
    }
    if (!g.ok) { why = g.why; continue; }
    if (def.theme === 'snow' && spec[2] === 'ice') {
      const n = 1 + Math.floor(d * 2);
      def.ice = [];
      for (let k = 0; k < n; k++) { const i = Math.floor(g.T.N * (0.25 + k * 0.35)); def.ice.push([Math.round(g.T.px[i]), Math.round(g.T.pz[i]), 70 + 15 * k]); }
    }
    const s = simOk(def);
    if (!s.ok) { why = `sim hors ${s.off} murs ${s.walls}`; continue; }
    res = { def, s, g, seed };
  }
  if (!res) { console.log('ÉCHEC', spec[1], why); continue; }
  out[res.def.id] = res.def; ref[res.def.id] = +res.s.best.toFixed(1); maps[spec[1]] = res.def.id;
  console.log(spec[0], spec[1].padEnd(28), res.def.id.padEnd(30), 'L', res.s.len.toFixed(0), 'Rmin', res.g.minR.toFixed(1), 'tour', res.s.best.toFixed(1), 'hors', res.s.off, 'murs', res.s.walls, 'essai', res.seed);
}
writeFileSync(new URL('../src/shared/worldTracks.js', import.meta.url),
  '// Généré par tools/gentracks.mjs : circuits du Tour du monde (plus techniques pays après pays).\n' +
  'export const WORLD_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const WORLD_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const WORLD_MAPS = ' + JSON.stringify(maps) + ';\n');
