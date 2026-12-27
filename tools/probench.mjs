// Banc « bon joueur » (équilibrage du 27/12) : l'ancien banc (tools/balance.mjs) fait rouler une IA prudente en virage,
// qui récompense surtout la maniabilité. Un vrai joueur garde le pied au plancher, drifte presque chaque virage et enchaîne
// les boosts : pour lui, c'est la vitesse max (et la recharge de boost) qui compte. Ce pilote-là joue comme lui, et cherche
// pour chaque voiture et chaque circuit la façon de piloter la plus rapide (meilleur tour lancé).
// Usage : node tools/probench.mjs [ids...]   (OUT=fichier.json pour garder les résultats)
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { CARS, CAR_IDS } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { emptyInput } from '../src/shared/physics.js';

// Circuits du Tour du monde, du premier au dernier pays : ville, campagne, neige, circuits longs exclus (même profil, bien plus lents à simuler).
export const PRO_BENCH = ['corniche', 'w_cote_amalfitaine', 'oktoberfest', 'autobahn', 'givre', 'pyramides', 'carnaval', 'neon', 'w_outback_rouge', 'w_baie_de_sydney', 'w_route_66', 'w_golden_gate'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const built = new Map();
const trackOf = (id) => { if (!built.has(id)) built.set(id, buildTrack(TRACKS[id])); return built.get(id); };

/** Courbure lissée sur ± 14 m : un joueur utilise toute la largeur de la piste. */
function lineCurv(T) {
  if (T._lc) return T._lc;
  const w = Math.round(14 / T.ds), N = T.N, out = new Float64Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -w; k <= w; k++) s += T.curv[(i + k + N) % N]; out[i] = s / (2 * w + 1); }
  return (T._lc = out);
}
/** Entrées d'un bon joueur. P.m : audace en virage ; P.d : courbure à partir de laquelle il drifte. */
export function proInput(c, T, P) {
  const inp = emptyInput(), k = c.cfg, N = T.N, K = lineCurv(T);
  const v = Math.hypot(c.vx, c.vz), at = (m) => (c.idx + Math.round(m / T.ds)) % N;
  // corde : on vise l'intérieur du virage à venir, sans quitter la route
  const kc = K[at(v * 0.5)], lat = clamp(-Math.sign(kc) * Math.min(1, Math.abs(kc) / 0.012) * (T.half - 3) * P.side, -T.half + 2, T.half - 2);
  const j = at(8 + v * 0.42), tx = T.px[j] + T.rx[j] * lat, tz = T.pz[j] + T.rz[j] * lat;
  const move = Math.atan2(c.vx, c.vz), diff = wrap(Math.atan2(tx - c.x, tz - c.z) - (v > 8 ? c.h * 0.5 + (c.h + wrap(move - c.h)) * 0.5 : c.h));
  inp.steer = clamp(diff * 3.2, -1, 1);
  // vitesse permise : braquage maximal (drift compris) dans chaque virage à venir, ramenée ici par la distance de freinage
  let vMax = Infinity;
  const top = k.maxSpeed, slip = c.ice ? 0.45 : c.snow ? 0.75 : 1;
  for (let d = 0; d < 20 + v * 1.6; d += T.ds * 2) {
    const i = at(d), q = Math.abs(K[i]); if (q < 0.004) continue;
    const drift = q > P.d ? k.driftTurn : 1, w = k.turnRate * drift * P.m * (T.surf && T.surf[i] === 1 ? 0.5 : T.surf && T.surf[i] === 2 ? 0.75 : 1);
    // v·q = w·(1 − hst·min(1, v/top))
    let a = w / (q + w * k.highSpeedTurn / top); if (a > top) a = w * (1 - k.highSpeedTurn) / q;
    vMax = Math.min(vMax, Math.sqrt(a * a + 2 * k.brake * 0.6 * slip * d));
  }
  if (v < vMax) inp.throttle = 1; else if (v > vMax + 2) inp.brake = clamp((v - vMax) / 8, 0, 1);
  const here = Math.abs(K[at(v * 0.15)]), side = Math.sign(diff);
  if (c.drifting) inp.drift = here > P.d * 0.5 && !(side === -c.driftDir && Math.abs(diff) > 0.1);
  else inp.drift = here > P.d && Math.abs(inp.steer) > 0.3 && v > 18;
  let far = 0; for (let d = 0; d < 45; d += T.ds * 2) far = Math.max(far, Math.abs(K[at(d)]));
  inp.boost = c.boost > 0.05 && v < vMax - 3 && far < 0.03;
  return inp;
}
const GRID = [];
for (const m of [0.7, 0.85, 1.2]) for (const d of [0.004, 0.014, 1]) for (const side of [0.35, 0.8]) GRID.push({ m, d, side });
function lap(cfg, T, P) {
  const R = createRace(T, 'race', [{ id: 'p', name: 'P', cfg, ai: false }]), c = R.cars[0], inp = new Map(); R.laps = 2;
  for (let f = 0; f < 60 * 260 && !c.finished; f++) { inp.set('p', proInput(c, T, P)); stepRace(R, inp); R.events.length = 0; }
  return c.lapTimes[1] ?? Infinity;
}
/** Meilleur tour lancé d'une voiture sur un circuit : moyenne des 3 meilleures façons de piloter (résultat plus stable que la seule meilleure). */
export function proLap(cfg, trackId, grid = GRID) { const T = trackOf(trackId), t = grid.map((P) => lap(cfg, T, P)).sort((a, b) => a - b); return (t[0] + t[1] + t[2]) / 3; }
/** Indice « bon joueur » : temps moyen relatif à la Solstice (plus petit = plus rapide). */
let ref = null;
export function proPerf(cfg, tracks = PRO_BENCH) {
  ref = ref || Object.fromEntries(PRO_BENCH.map((t) => [t, proLap(CARS.solstice, t)]));
  return tracks.reduce((s, t) => s + proLap(cfg, t) / ref[t], 0) / tracks.length;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), ids = a.length ? a : CAR_IDS;
  const res = {};
  for (const id of ids) { res[id] = +(1000 / proPerf(CARS[id])).toFixed(1); console.log(id.padEnd(16), res[id]); }
  if (process.env.OUT) (await import('node:fs')).writeFileSync(process.env.OUT, JSON.stringify(res));
}
