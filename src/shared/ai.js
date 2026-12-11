// Pilotes IA : ils produisent des entrées comme un joueur (même physique => équitable,
// et réutilisable sur le serveur pour remplir les salons).
import { emptyInput } from './physics.js';

export function createBrain(skill, laneBias) {
  return { skill, lane: laneBias, laneTarget: laneBias, wobble: Math.random() * 6.28 };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function think(brain, car, T, cars, t) {
  const inp = emptyInput();
  const k = car.cfg;
  const N = T.N;
  const vf = Math.max(0, car.vx * Math.sin(car.h) + car.vz * Math.cos(car.h));

  // Éviter la voiture juste devant en changeant de trajectoire
  brain.laneTarget = brain.lane + Math.sin(t * 0.3 + brain.wobble) * 1.5;
  for (const o of cars) {
    if (o === car) continue;
    let ds = o.s - car.s;
    if (ds < -T.length / 2) ds += T.length;
    if (ds > 0 && ds < 14 && Math.abs(o.lat - car.lat) < 3.2) {
      brain.laneTarget = o.lat > 0 ? o.lat - 4 : o.lat + 4;
    }
  }
  brain.laneTarget = Math.max(-T.half + 2, Math.min(T.half - 2, brain.laneTarget));

  // Point visé devant
  const look = 9 + vf * 0.55;
  const j = (car.idx + Math.round(look / T.ds)) % N;
  const tx = T.px[j] + T.rx[j] * brain.laneTarget;
  const tz = T.pz[j] + T.rz[j] * brain.laneTarget;
  const want = Math.atan2(tx - car.x, tz - car.z);
  const diff = wrap(want - car.h);
  inp.steer = Math.max(-1, Math.min(1, diff * 2.6));

  // Vitesse cible selon la courbure à venir
  let bend = 0;
  const span = Math.round((25 + vf * 1.4) / T.ds);
  let ice = false;
  for (let i = 0; i < span; i++) { const j = (car.idx + i) % N; bend = Math.max(bend, Math.abs(T.curv[j])); if (T.surf && T.surf[j] === 1) ice = true; }
  // vitesse de passage : dépend de la vitesse max et de la maniabilité de la voiture
  const base = 60 * (k.speedMul || 1); // circuits rapides : la référence de vitesse suit le multiplicateur
  const vTarget = Math.min(k.maxSpeed * brain.skill, base * brain.skill / (1 + bend * 26 * Math.pow(2.15 / k.turnRate, 0.7)) * (k.maxSpeed / base) ** 0.3);
  const vT = vTarget * (ice ? 0.7 : 1) * (T.def.surface === 'snow' ? 0.86 : 1); // prudence sur neige et glace
  if (vf < vT) inp.throttle = 1;
  else if (vf > vT + 5) inp.brake = Math.min(1, (vf - vT) / 12);
  inp.boost = car.boost > 0.3 && bend < 0.006 && vf > k.maxSpeed * 0.7;
  return inp;
}
