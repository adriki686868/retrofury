// Tour du monde (Adrien 15/12) : Course à 20 voitures, Élimination à 8 voitures, 2 éliminées par tour, puis duel final.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { CARS, AI_NAMES, RACE_AI } from '../src/shared/cars.js';
import { createRace, stepRace, elimLaps } from '../src/shared/race.js';
import { REGIONS, EVENTS } from '../src/shared/tour.js';

test('épreuves du Tour : course 20 voitures, élimination 8 voitures à 2 par tour', () => {
  assert.equal(AI_NAMES.length, 19); assert.equal(RACE_AI, 19);
  for (const r of REGIONS) for (const e of r.events) {
    if (e.mode === 'race') assert.equal(e.cars, 20, e.id);
    if (e.mode === 'elim') { assert.equal(e.cars, 8, e.id); assert.equal(e.elimPer, 2, e.id); }
  }
  assert.deepEqual([elimLaps(8, 2), elimLaps(7, 2), elimLaps(2, 2), elimLaps(6)], [4, 4, 1, 5]);
});

test('élimination à 2 par tour : 8 → 6 → 4 → 2, puis duel, places cohérentes', () => {
  const ev = EVENTS['allemagne.2'], T = buildTrack(TRACKS[ev.track]);
  const ent = AI_NAMES.slice(0, 8).map((n, i) => ({ id: 'ai' + i, name: n, cfg: CARS.solstice, ai: true, skill: 1 - i * 0.01 }));
  const R = createRace(T, 'elim', ent, { elimPer: ev.elimPer });
  assert.equal(R.laps, 4);
  const elims = [];
  for (let f = 0; f < 60 * 900 && !R.over; f++) { stepRace(R, new Map()); for (const e of R.events) if (e.type === 'elim') elims.push(e); R.events.length = 0; }
  assert.ok(R.over, 'la course se termine');
  const perLap = [1, 2, 3, 4].map((l) => elims.filter((e) => e.lap === l).length);
  assert.deepEqual(perLap, [2, 2, 2, 1]);
  for (const e of elims) assert.equal(R.cars.find((c) => c.id === e.car).place, e.place, `place annoncée de ${e.car}`);
  assert.equal(R.cars.filter((c) => !c.out).length, 1);
  assert.equal(R.cars.find((c) => !c.out).place, 1);
});
