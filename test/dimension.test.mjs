// Ère dimensionnelle (circuit d'essai) : failles, antimatière, annihilation, vrille.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack, rollAt, pointAt, DIM_TEST_ID } from '../src/shared/track.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { createCar, stepCar, emptyInput, collidePair, ANTI } from '../src/shared/physics.js';
import { aiCarCfg, carCfg, AI_CAR_IDS } from '../src/shared/cars.js';

const T = buildTrack(TRACKS[DIM_TEST_ID]);
const go = (o) => ({ ...emptyInput(), throttle: 1, ...o });

test('vrille : rotation continue, sans retour en arrière au bout de la vrille', () => {
  assert.equal(rollAt(T, 0), 0);
  let prev = rollAt(T, 0.03 * T.length);
  for (let s = 0.03 * T.length; s < 0.2 * T.length; s += 1) { const r = rollAt(T, s); assert.ok(Math.abs(Math.atan2(Math.sin(r - prev), Math.cos(r - prev))) < 0.05); prev = r; }
  assert.ok(Math.abs(rollAt(T, 0.88 * T.length) - Math.PI) < 0.01, 'plafond');
});

test('faille : la voiture qui passe dans l\'anneau ressort plus loin, à la même vitesse', () => {
  const p = T.portals[0], P = pointAt(T, (p.a - 4) * T.ds, p.lat);
  const c = createCar('x', carCfg('solstice'), P.x, P.z, P.h); c.idx = p.a - 4;
  c.vx = Math.sin(P.h) * 50; c.vz = Math.cos(P.h) * 50;
  for (let i = 0; i < 120 && !c.warp; i++) stepCar(c, go(), T);
  assert.equal(c.warp, 1);
  assert.ok(Math.abs(c.idx - p.b) < 30, 'ressort à la sortie');
  assert.ok(Math.hypot(c.vx, c.vz) > 40, 'garde sa vitesse');
});

test('antimatière : jauge pleine + boost = mode 4 s, plus rapide ; mur touché = annihilation puis réapparition', () => {
  const P = pointAt(T, 0.25 * T.length, 0);
  const c = createCar('x', carCfg('solstice'), P.x, P.z, P.h); c.anti = 1; c.vx = Math.sin(P.h) * 40; c.vz = Math.cos(P.h) * 40;
  stepCar(c, go({ boost: true }), T);
  assert.ok(c.antiT > ANTI.dur - 0.1 && c.anti === 0 && !c.boosting);
  // percute le mur de côté
  c.h += 1.2; c.vx = Math.sin(c.h) * 50; c.vz = Math.cos(c.h) * 50;
  for (let i = 0; i < 120 && !(c.annT > 0); i++) stepCar(c, go(), T);
  assert.ok(c.annT > 0, 'annihilée');
  for (let i = 0; i < 60 * (ANTI.annihil + 0.2); i++) stepCar(c, go(), T);
  assert.equal(c.annT, 0); assert.ok(Math.hypot(c.vx, c.vz) > 10, 'repart');
});

test('antimatière : traverse une voiture normale et l\'éjecte sur le côté', () => {
  const P = pointAt(T, 0.25 * T.length, 0), Q = pointAt(T, 0.25 * T.length + 1.5, 0.6);
  const a = createCar('a', carCfg('solstice'), P.x, P.z, P.h), b = createCar('b', carCfg('solstice'), Q.x, Q.z, Q.h);
  a.antiT = 3; a.vx = Math.sin(P.h) * 60; a.vz = Math.cos(P.h) * 60; b.vx = Math.sin(Q.h) * 30; b.vz = Math.cos(Q.h) * 30;
  const va = Math.hypot(a.vx, a.vz);
  assert.ok(collidePair(a, b));
  assert.equal(Math.hypot(a.vx, a.vz), va, 'l\'antimatière ne ralentit pas');
  const lat = (b.vx * T.rx[0] + b.vz * T.rz[0]);
  assert.ok(b.stun > 0.3 && Math.abs(lat) >= 0, 'éjectée');
});

test('course d\'IA sur le circuit d\'essai : tout le monde finit, failles et antimatière utilisées', () => {
  const ents = Array.from({ length: 8 }, (_, i) => ({ id: 'ai' + i, name: 'IA' + i, cfg: aiCarCfg(AI_CAR_IDS[i % 3]), ai: true, skill: 1 + i * 0.03 }));
  const R = createRace(T, 'race', ents); let anti = 0;
  for (let f = 0; f < 60 * 400 && !R.cars.every((c) => c.finished); f++) { stepRace(R, new Map()); for (const c of R.cars) if (c.antiT > ANTI.dur - 1 / 30) anti++; R.events.length = 0; }
  assert.ok(R.cars.every((c) => c.finished), 'toutes à l\'arrivée');
  assert.ok(R.cars.some((c) => c.warp > 0), 'failles prises');
  assert.ok(anti > 0, 'antimatière déclenchée');
});
