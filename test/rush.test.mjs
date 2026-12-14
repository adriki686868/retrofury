import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack, queryTrack } from '../src/shared/track.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { carCfg } from '../src/shared/cars.js';
import { emptyInput } from '../src/shared/physics.js';
import { RUSH_PERIOD, RUSH_CAREER, rushVmin } from '../src/shared/rush.js';

const T = buildTrack(TRACKS.pointe);
const race = () => createRace(T, 'rush', [{ id: 'p1', name: 'Toi', cfg: carCfg('solstice', 0xff0000), ai: false }], { rushL: 'debutant' });
const gas = new Map([['p1', { ...emptyInput(), throttle: 1 }]]);

test('Heure de pointe : autoroute droite sans fin', () => {
  const q = queryTrack(T, 3, RUSH_PERIOD * 5 + 12);
  assert.equal(Math.round(q.s), 12); assert.equal(q.lat, -3);
});

test('Heure de pointe : frôlement puis accident = fin de partie', () => {
  const R = race(), me = R.cars[0];
  R.traffic.length = 0;
  for (let i = 0; i < 60 * 8; i++) stepRace(R, gas);
  assert.ok(me.dist > 100 && !me.crashed);
  assert.ok(rushVmin(me) > 0, 'vitesse mini active après le départ');
  // véhicule lent sur la voie voisine, à 0,5 m de la carrosserie : frôlement
  const z = ((me.z % RUSH_PERIOD) + RUSH_PERIOD) % RUSH_PERIOD;
  R.traffic.push({ i: 9001, kind: 0, hw: 0.92, hl: 2.2, s: z + 40, lane: 2, tl: 2, lat: me.lat + 0.92 + (me.cfg.hw || 0.95) + 0.5, v: 20, vd: 20, blink: 0, chg: 0, wreck: 0, x: 0, z: 0, h: 0 });
  for (let i = 0; i < 60 * 2; i++) stepRace(R, gas);
  assert.equal(me.near, 1); assert.ok(me.score > Math.floor(me.dist));
  // véhicule arrêté droit devant : accident
  const z2 = ((me.z % RUSH_PERIOD) + RUSH_PERIOD) % RUSH_PERIOD;
  R.traffic.push({ i: 9002, kind: 2, hw: 1.25, hl: 7.2, s: z2 + 60, lane: 2, tl: 2, lat: me.lat, v: 0, vd: 0, blink: 0, chg: 0, wreck: 0, x: 0, z: 0, h: 0 });
  for (let i = 0; i < 60 * 3; i++) stepRace(R, gas);
  assert.ok(me.crashed && me.finished && R.over);
});

test('Heure de pointe : 20 épreuves par niveau', () => {
  for (const L of ['debutant', 'intermediaire', 'expert']) assert.equal(RUSH_CAREER[L].length, 20);
});

const zOf = (me) => ((me.z % RUSH_PERIOD) + RUSH_PERIOD) % RUSH_PERIOD;
const veh = (i, s, lat, v, kind = 0) => ({ i, kind, hw: kind >= 2 ? 1.25 : 0.92, hl: kind >= 2 ? 7.2 : 2.2, s, lane: 2, tl: 2, lat, v, vd: v, blink: 0, chg: 0, wreck: 0, x: 0, z: 0, h: Math.PI });

test('Heure de pointe : toute la circulation vient en face', () => {
  const R = race();
  for (let i = 0; i < 60 * 5; i++) stepRace(R, gas);
  assert.ok(R.traffic.length > 30);
  for (const o of R.traffic) {
    if (o.wreck > 0) continue;
    assert.ok(Math.cos(o.h) < -0.9, 'face à -z');
    if (o.kind >= 2) assert.ok(o.lane >= 3 && o.tl >= 3, 'camions sur leur droite');
  }
  const s0 = R.traffic.map((o) => o.s);
  stepRace(R, gas);
  const moved = R.traffic.filter((o, k) => !(o.wreck > 0) && o.v > 1).map((o) => ((s0[R.traffic.indexOf(o)] - o.s + RUSH_PERIOD) % RUSH_PERIOD));
  assert.ok(moved.every((d) => d > 0 && d < 1), 'avance vers -z');
});

test('Heure de pointe : choc frontal = fin, accrochage latéral = rebond', () => {
  // frontal : véhicule en face sur ma ligne
  let R = race(), me = R.cars[0];
  R.traffic.length = 0;
  for (let i = 0; i < 60 * 4; i++) stepRace(R, gas);
  R.traffic.push(veh(9100, zOf(me) + 80, me.lat, 22));
  for (let i = 0; i < 60 * 3 && !me.crashed; i++) stepRace(R, gas);
  assert.ok(me.crashed, 'choc frontal mortel');
  // légèrement décalé (0,6 m de recouvrement) : encore frontal
  R = race(); me = R.cars[0]; R.traffic.length = 0;
  for (let i = 0; i < 60 * 4; i++) stepRace(R, gas);
  R.traffic.push(veh(9101, zOf(me) + 80, me.lat + 0.92 + (me.cfg.hw || 0.95) - 0.6, 22));
  for (let i = 0; i < 60 * 3 && !me.crashed; i++) stepRace(R, gas);
  assert.ok(me.crashed, 'choc frontal décalé mortel');
  // latéral : véhicule juste à côté, je braque dedans
  R = race(); me = R.cars[0]; R.traffic.length = 0;
  for (let i = 0; i < 60 * 4; i++) stepRace(R, gas);
  const ev = []; const lat0 = me.lat;
  R.traffic.push(veh(9102, zOf(me) + 60, lat0 - (0.92 + (me.cfg.hw || 0.95) + 0.25), 22, 2));
  const steer = new Map([['p1', { ...emptyInput(), throttle: 1, steer: 0 }]]);
  for (let i = 0; i < 60 * 3 && !me.crashed; i++) {
    const o = R.traffic.find((t) => t.i === 9102), dz = ((o.s - zOf(me)) + RUSH_PERIOD * 1.5) % RUSH_PERIOD - RUSH_PERIOD / 2;
    steer.get('p1').steer = Math.abs(dz) < 7 ? -0.6 : 0; // braque vers le camion quand il est à ma hauteur
    stepRace(R, steer); ev.push(...R.events.filter((e) => e.type === 'bump'));
    R.events.length = 0;
  }
  assert.ok(!me.crashed, 'accrochage latéral non mortel');
  assert.ok(ev.length >= 1, 'rebond signalé');
});
