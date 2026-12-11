// Logique de course : grille, compte à rebours, tours, positions, bonus.
// Indépendant du rendu => sera exécuté par le serveur en multijoueur.
// Les modes (course, contre-la-montre, et plus tard élimination/endurance) réagissent
// aux mêmes événements : 'lap', 'finish', 'pickup', 'go'.
import { createCar, stepCar, collideCars, DT, emptyInput } from './physics.js';
import { pointAt, queryTrack } from './track.js';
import { createBrain, think } from './ai.js';

export const COUNTDOWN = 3;

export function createRace(T, mode, entrants) {
  // entrants : [{ id, name, cfg, ai: bool, skill }]
  const cars = entrants.map((e, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
    const p = pointAt(T, -8 - row * 10 - (i % 2) * 4, side * 3.6);
    const c = createCar(e.id, e.cfg, p.x, p.z, p.h);
    c.idx = queryTrack(T, p.x, p.z).idx;
    Object.assign(c, {
      name: e.name, isAI: !!e.ai, brain: e.ai ? createBrain(e.skill, side * 2.5) : null,
      lap: 0, lapStart: 0, lapTimes: [], half: false, finished: false, finishTime: 0, prevS: c.s, place: i + 1,
    });
    return c;
  });
  return {
    T, mode, cars, t: -COUNTDOWN, frame: 0, events: [],
    laps: mode === 'race' ? T.def.laps : Infinity,
    pickups: T.def.pickups.map(([f, lat], i) => {
      const p = pointAt(T, f * T.length, lat);
      return { i, x: p.x, z: p.z };
    }),
    over: false,
  };
}

/** Avance la course d'un pas fixe. inputs : Map id -> entrée du joueur. */
export function stepRace(R, inputs) {
  const { T } = R;
  R.t += DT; R.frame++;
  const started = R.t >= 0;
  if (started && R.t - DT < 0) R.events.push({ type: 'go' });

  for (const c of R.cars) {
    let inp = c.isAI ? think(c.brain, c, T, R.cars, R.t) : (inputs.get(c.id) || emptyInput());
    if (!started || c.finished) {
      inp = { ...emptyInput(), steer: c.finished ? inp.steer : 0 };
      if (c.finished && c.isAI) inp.throttle = 0.3;
    }
    stepCar(c, inp, T);
  }
  collideCars(R.cars);

  for (const c of R.cars) {
    // Bonus de boost
    for (const p of R.pickups) {
      const cd = c.pickupCd[p.i] || 0;
      if (cd > R.t) continue;
      if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 3.2 * 3.2) {
        c.boost = Math.min(1, c.boost + 0.34);
        c.pickupCd[p.i] = R.t + 4;
        R.events.push({ type: 'pickup', car: c.id, i: p.i });
      }
    }
    // Ligne d'arrivée : passage de la fin du tour au début
    const L = T.length;
    if (c.s > L * 0.45 && c.s < L * 0.55) c.half = true;
    const crossed = c.prevS > L * 0.8 && c.s < L * 0.2;
    const back = c.prevS < L * 0.2 && c.s > L * 0.8;
    c.prevS = c.s;
    if (back && c.lap > 0) { c.lap--; c.half = true; }
    if (!crossed || !started || c.finished) continue;
    if (c.lap === 0) { c.lap = 1; c.lapStart = R.t; c.half = false; continue; }
    if (!c.half) continue;
    const time = R.t - c.lapStart;
    c.lapTimes.push(time);
    c.lapStart = R.t; c.half = false;
    R.events.push({ type: 'lap', car: c.id, lap: c.lap, time });
    c.lap++;
    if (c.lap > R.laps) {
      c.finished = true; c.finishTime = R.t;
      R.events.push({ type: 'finish', car: c.id, time: R.t });
    }
  }

  // Classement : arrivés par temps, puis par progression
  const prog = (c) => (c.finished ? 1e9 - c.finishTime : (c.lap - (c.s > T.length * 0.8 && c.lap <= 1 && !c.half ? 1 : 0)) * T.length + c.s);
  [...R.cars].sort((a, b) => prog(b) - prog(a)).forEach((c, i) => { c.place = i + 1; });
}
