// Performances lisibles d'une voiture (vitesse max en km/h, 0-100 km/h en secondes), mesurées en faisant
// tourner la vraie physique sur une longue ligne droite (sans boost). Résultat mis en cache.
import { buildTrack } from './track.js';
import { createCar, stepCar, emptyInput, DT } from './physics.js';
import { CARS } from './cars.js';

let STRAIGHT = null;
const cache = new Map();
export function perfOf(id) {
  if (cache.has(id)) return cache.get(id);
  STRAIGHT ||= buildTrack({ id: '_perf', name: '', width: 30, grassWidth: 20, edge: 'grass', scale: 1, points: [[0, -4000], [0, 4000], [600, 4000], [600, -4000]] });
  const T = STRAIGHT, cfg = CARS[id] || CARS.solstice;
  const c = createCar('p', cfg, T.px[0], T.pz[0], Math.atan2(T.px[1] - T.px[0], T.pz[1] - T.pz[0]));
  const inp = { ...emptyInput(), throttle: 1 };
  let t = 0, t100 = null, top = 0;
  for (let f = 0; f < 60 * 45; f++) {
    stepCar(c, inp, T, DT); t += DT;
    const v = Math.hypot(c.vx, c.vz);
    if (t100 == null && v >= 100 / 3.6) t100 = t;
    top = Math.max(top, v);
  }
  const r = { top: Math.round(top * 3.6), t100: t100 == null ? null : Math.round(t100 * 10) / 10 };
  cache.set(id, r);
  return r;
}
