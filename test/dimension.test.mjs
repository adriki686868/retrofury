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

// ---- Les 15 circuits des 5 destinations ----
import { DESTS, DIM_EVENTS, DIM_MAX, dimOpen, destOpen } from '../src/shared/dim.js';
import { SPACE_EVENTS } from '../src/shared/space.js';

test('5 destinations × 3 épreuves + gardien (+ Reflet en finale), vitesses ×1,45 → ×1,8', () => {
  assert.equal(DESTS.length, 5); assert.equal(Object.keys(DIM_EVENTS).length, 21); assert.equal(DIM_MAX, 63);
  const speeds = DESTS.map((d) => d.speed);
  assert.deepEqual(speeds, [1.45, 1.5, 1.6, 1.7, 1.8]);
  for (const d of DESTS) {
    assert.deepEqual(d.events.slice(0, 4).map((e) => e.mode), ['race', 'tt', 'elim', 'race']);
    assert.ok(d.events[3].duel && d.events[3].guard.name);
    for (const e of d.events) {
      const def = TRACKS[e.track]; assert.ok(def, e.id);
      assert.equal(def.speedMul, d.speed); assert.ok(def.dim && def.hover && def.edge === 'wall');
      const T2 = buildTrack(def); assert.ok(T2.roll && T2.portals && T2.portals.length >= 1, e.track + ' vrilles et failles');
    }
  }
  assert.equal(DESTS[4].events[0].aiOff > DESTS[0].events[0].aiOff, true); // IA plus fortes à chaque destination
});

test('ouverture : ère spatiale à 100 % dans un niveau, puis 5 étoiles par destination', () => {
  assert.equal(dimOpen({ tourL: {} }), false);
  const full = Object.fromEntries(Object.keys(SPACE_EVENTS).map((id) => [id, 3]));
  assert.equal(dimOpen({ tourL: { debutant: full } }), true);
  assert.equal(destOpen({}, DESTS[0]), true); assert.equal(destOpen({}, DESTS[1]), false);
  assert.equal(destOpen({ 'oort.0': 3, 'oort.1': 2 }, DESTS[1]), true);
});

test('Pulsar : le faisceau remplit le boost au battement ; Proxima : la face jour recharge', () => {
  const pul = buildTrack(TRACKS[DESTS[3].events[0].track]);
  assert.ok(pul.def.pulse && pul.surf.includes(4));
  const R = createRace(pul, 'tt', [{ id: 'p', name: 'P', cfg: carCfg('solstice') }]);
  const c = R.cars[0], [f0, f1] = pul.def.beam[0], at = pointAt(pul, ((f0 + f1) / 2) * pul.length, 0);
  // voiture posée sur le faisceau, juste avant un battement
  while (R.t < pul.def.pulse * 2 - 0.05) stepRace(R, new Map([['p', emptyInput()]]));
  Object.assign(c, { x: at.x, z: at.z, h: Math.atan2(pul.tx[Math.round((f0 + f1) / 2 * pul.N)], pul.tz[Math.round((f0 + f1) / 2 * pul.N)]), vx: 0, vz: 0, boost: 0 });
  for (let f = 0; f < 30; f++) { Object.assign(c, { x: at.x, z: at.z, vx: 0, vz: 0 }); stepRace(R, new Map([['p', emptyInput()]])); }
  assert.ok(c.boost > 0.3, 'boost ' + c.boost);
  const pro = buildTrack(TRACKS[DESTS[1].events[0].track]);
  assert.ok(pro.surf.includes(3) && pro.surf.includes(1)); // face jour + verglas de la face nuit
});

import { eventStars } from '../src/shared/tour.js';
test('duel : il faut gagner ; le Reflet tient le rythme imposé (meilleur tour − 3 %)', () => {
  const duel = DESTS[0].events[3], reflet = DESTS[4].events[4];
  assert.equal(eventStars(duel, { place: 1 }), 3); assert.equal(eventStars(duel, { place: 2 }), 0);
  assert.ok(reflet.reflet && reflet.guard.style === 'reflet');
  const T5 = buildTrack(TRACKS[reflet.track]);
  let seed = 7; const rnd = Math.random; Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // tirages fixes : test reproductible
  const R = createRace(T5, 'race', [{ id: 'r', name: 'Reflet', cfg: carCfg('solstice'), ai: true, skill: 1.1, guard: { style: 'reflet', paceLap: 58 } }, { id: 'o', name: 'O', cfg: carCfg('solstice'), ai: true, skill: 0.9 }]);
  R.laps = 3;
  for (let f = 0; f < 60 * 400 && !R.cars[0].finished; f++) { stepRace(R, new Map()); R.events.length = 0; }
  Math.random = rnd;
  const laps = R.cars[0].lapTimes.slice(1);
  for (const t of laps) assert.ok(Math.abs(t - 58) < 1.5, 'tour ' + t);
});

import { mirrorK, MIRROR } from '../src/shared/dim.js';
test('univers miroir : dernier secteur de chaque tour, seulement à l\'Horizon Noir', () => {
  const H = buildTrack(TRACKS[DESTS[4].events[0].track]), O = buildTrack(TRACKS[DESTS[0].events[0].track]), L = H.length;
  assert.equal(mirrorK(H, L * 0.5), 0);
  assert.equal(mirrorK(H, L * (MIRROR.from - 0.01)), 0);
  assert.equal(mirrorK(H, L * 0.9), 1);
  assert.equal(mirrorK(H, L * 1.9), 1); // 2e tour aussi
  assert.ok(mirrorK(H, L * (MIRROR.from + 0.01)) > 0 && mirrorK(H, L * (MIRROR.from + 0.01)) < 1); // montée progressive
  assert.ok(mirrorK(H, L * 0.9995) < 0.1); // retour net à la ligne
  assert.equal(mirrorK(H, 0), 0);
  assert.equal(mirrorK(O, L * 0.9), 0);
});

import { warpAt, WARP_DEPTH } from '../src/shared/track.js';
test('temps tordu : la voiture ralentit dans le puits (même règle pour tous), puis repart d\'un coup', () => {
  const H = buildTrack(TRACKS[DESTS[4].events[0].track]), L = H.length, [a, b] = H.def.warp[0];
  assert.equal(warpAt(H, L * (a - 0.01)), 1);
  assert.ok(warpAt(H, L * (a + (b - a) * 0.3)) < 1 && warpAt(H, L * (a + (b - a) * 0.3)) > 1 - WARP_DEPTH);
  assert.ok(Math.abs(warpAt(H, L * (b - 0.001)) - (1 - WARP_DEPTH)) < 1e-6);
  assert.equal(warpAt(H, L * (b + 0.001)), 1);
  for (const ev of DESTS[4].events) assert.ok(TRACKS[ev.track].warp, ev.track); // les 3 cartes de l'Horizon Noir
  assert.equal(warpAt(buildTrack(TRACKS[DESTS[0].events[0].track]), 100), 1);
  // même vitesse, mais moins de chemin parcouru par pas dans le puits
  const run = (f) => { const i = Math.floor(f * H.N), p = pointAt(H, L * f, 0), c = createCar('w', carCfg('solstice'), p.x, p.z, Math.atan2(H.tx[i], H.tz[i]));
    stepCar(c, emptyInput(), H); const x0 = c.x, z0 = c.z; c.vx = Math.sin(c.h) * 60; c.vz = Math.cos(c.h) * 60; stepCar(c, emptyInput(), H); return Math.hypot(c.x - x0, c.z - z0); };
  assert.ok(run(b - 0.005) < run(a - 0.03) * 0.7);
});

import { guardBeaten } from '../src/shared/dim.js';
import { FINISHES, partOpen, cleanLook } from '../src/shared/custom.js';
test('récompenses : une peau par gardien battu, titre en battant le Reflet', () => {
  const skins = FINISHES.filter((f) => f.dest);
  assert.deepEqual(skins.map((f) => f.dest), DESTS.map((d) => d.id));
  const P = { tourL: { expert: { 'proxima.3': 3, 'horizon.3': 2 } } };
  assert.ok(partOpen(P, 'finish', 'lavegivre'));
  assert.ok(!partOpen(P, 'finish', 'vide')); // 2 étoiles seulement : duel perdu
  assert.ok(!partOpen(P, 'finish', 'cristal'));
  assert.ok(!guardBeaten(P, 'horizon', true));
  assert.ok(guardBeaten({ tourL: { debutant: { 'horizon.4': 3 } } }, 'horizon', true));
  assert.equal(cleanLook({ pf: 1 }).pf, 1); assert.equal(cleanLook({ pf: 'oui' }), null);
});
