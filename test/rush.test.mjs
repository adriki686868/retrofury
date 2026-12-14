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
