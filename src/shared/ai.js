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

  // Trafic : doubler par le côté le plus libre, garder ses distances sur les côtés,
  // et lever le pied si on ne peut pas passer (au lieu de percuter).
  brain.laneTarget = brain.lane + Math.sin(t * 0.3 + brain.wobble) * 1.5;
  const gap = 10 + vf * 0.45; // distance de détection devant (m)
  let capV = Infinity;
  for (const o of cars) {
    if (o === car || o.out) continue;
    let ds = o.s - car.s;
    if (ds < -T.length / 2) ds += T.length; else if (ds > T.length / 2) ds -= T.length;
    const dl = o.lat - car.lat;
    const ovf = Math.max(0, o.vx * Math.sin(car.h) + o.vz * Math.cos(car.h));
    if (ds > 0 && ds < (o.isTraffic ? gap * 3.2 : gap) && Math.abs(dl) < (o.isTraffic ? 3.8 : 3)) {
      // côté le plus libre (en tenant compte des bords)
      const left = o.lat - 3.4, right = o.lat + 3.4;
      const roomL = left > -T.half + 1.5, roomR = right < T.half - 1.5;
      const goL = roomL && (!roomR || Math.abs(left - car.lat) <= Math.abs(right - car.lat));
      brain.laneTarget = goL ? left : roomR ? right : car.lat;
      // trop près et plus rapide que lui : on règle sa vitesse sur la sienne
      if (!o.isTraffic && ds < 7 + vf * 0.15 && vf > ovf) capV = Math.min(capV, ovf + ds * 0.35);
    } else if (Math.abs(ds) < 5.5 && Math.abs(dl) < 2.6) {
      // voiture à côté : on s'écarte au lieu de frotter
      brain.laneTarget = car.lat + (dl > 0 ? -1 : 1) * (2.8 - Math.abs(dl)) * 1.6;
    }
  }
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
  // boost : décidé sur la courbure proche (les 30 prochains mètres), pas sur tout l'horizon de freinage
  let near = 0; for (let i = 0, n = Math.round(30 / T.ds); i < n; i++) near = Math.max(near, Math.abs(T.curv[(car.idx + i) % N]));
  const boostOn = car.boost > 0.08 && near < 0.02;
  const vTarget = Math.min(k.maxSpeed * Math.min(1, brain.skill) * (boostOn ? k.boostMax : 1), base * Math.min(brain.skill, 1.3) * (boostOn ? k.boostMax : 1) / (1 + bend * 10 * Math.pow(2.15 / k.turnRate, 0.7)) * (k.maxSpeed / (k.aiPace || 1) / base) ** 0.3);
  const vT = vTarget * (ice ? 0.7 : 1) * (T.def.surface === 'snow' ? 0.86 : 1); // prudence sur neige et glace
  const vT2 = Math.min(vT, capV);
  if (vf < vT2) inp.throttle = 1;
  else if (capV < vT && vf > capV + 1.5) inp.brake = Math.min(1, (vf - capV) / 8);
  else if (vf > vT + 5 && capV === Infinity) inp.brake = Math.min(1, (vf - vT) / 12);
  // Les IA ne dérapent pas comme un joueur : on leur donne l'équivalent de la recharge de boost d'un drift
  // dans les virages (plus le niveau est haut, plus elles « driftent » bien), et elles l'utilisent en sortie de virage.
  const q = Math.min(1.6, Math.max(0.15, (brain.skill - 0.8) * 2.4));
  if (vf > 12 && !car.offroad && bend > 0.003) car.boost = Math.min(1, car.boost + (k.driftCharge || 0.5) * 1.2 * q * (1 / 60));
  inp.boost = boostOn && vf > k.maxSpeed * 0.5;
  return inp;
}
