import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, collideCars, emptyInput } from '../src/shared/physics.js';
import { CARS } from '../src/shared/cars.js';
import { TRACKS, buildTrack } from '../src/shared/track.js';
const T = buildTrack(TRACKS.corniche);
const at = (i, lat, ahead = 0) => { const h = T.heading[i]; return [T.px[i] + T.rx[i] * lat + Math.sin(h) * ahead, T.pz[i] + T.rz[i] * lat + Math.cos(h) * ahead, h]; };

test('deux voitures côte à côte à 2,2 m ne se touchent pas', () => {
  const a = createCar('a', CARS.solstice, ...at(300, -1.1)), b = createCar('b', CARS.solstice, ...at(300, 1.1));
  const ax = a.x; collideCars([a, b]); assert.equal(a.x, ax);
});
test('on ne traverse pas une voiture arrêtée, même à pleine vitesse', () => {
  const [x, z, h] = at(300, 0);
  const a = createCar('a', CARS.phenix, x, z, h), b = createCar('b', CARS.solstice, ...at(300, 0.5, 12));
  a.vx = Math.sin(h) * 64; a.vz = Math.cos(h) * 64; a.idx = b.idx = 300;
  const inp = { ...emptyInput(), throttle: 1 };
  for (let k = 0; k < 60; k++) { stepCar(a, inp, T); stepCar(b, emptyInput(), T); collideCars([a, b]); }
  const fx = Math.sin(h), fz = Math.cos(h);
  const along = (c) => (c.x - x) * fx + (c.z - z) * fz;
  assert.ok(along(a) < along(b), `a devant b : ${along(a).toFixed(1)} / ${along(b).toFixed(1)}`);
});
test('un choc décentré fait pivoter', () => {
  const [x, z, h] = at(300, 0);
  const a = createCar('a', CARS.solstice, x, z, h), b = createCar('b', CARS.solstice, ...at(300, 1.4, 4.4));
  a.vx = Math.sin(h) * 20; a.vz = Math.cos(h) * 20;
  collideCars([a, b]);
  assert.ok(Math.abs(a.spin) > 0.05 || Math.abs(b.spin) > 0.05);
});
