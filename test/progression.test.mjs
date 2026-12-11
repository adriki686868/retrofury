import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, xpForLevel, isUnlocked, raceRewards, rewardsForRace } from '../src/shared/progression.js';
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { carCfg } from '../src/shared/cars.js';

test('niveaux et déblocages', () => {
  assert.equal(levelOf(0), 1); assert.equal(levelOf(xpForLevel(2)), 2); assert.equal(levelOf(xpForLevel(6) - 1), 5);
  const p = { xp: 0, credits: 0, owned: { car: [], track: [] } };
  assert.ok(isUnlocked(p, 'car', 'solstice')); assert.ok(!isUnlocked(p, 'car', 'tempete')); assert.ok(!isUnlocked(p, 'track', 'neon'));
  p.owned.track.push('neon'); assert.ok(isUnlocked(p, 'track', 'neon'));
  assert.ok(isUnlocked({ ...p, xp: xpForLevel(6) }, 'track', 'cristal'));
});

test('gains : le premier gagne plus que le dernier, le drift rapporte', () => {
  const a = raceRewards('race', { place: 1, total: 6, finished: true, laps: 3 });
  const b = raceRewards('race', { place: 6, total: 6, finished: true, laps: 3 });
  const c = raceRewards('race', { place: 6, total: 6, finished: true, laps: 3, driftTime: 20 });
  assert.ok(a.xp > b.xp && a.cr > b.cr); assert.ok(c.xp > b.xp);
  assert.ok(a.xp > 300 && a.xp < 700, 'une victoire ≈ un niveau au début : ' + a.xp);
});

test('gains calculés pour une vraie course IA', () => {
  const T = buildTrack(TRACKS.corniche);
  const R = createRace(T, 'race', [0, 1, 2].map((i) => ({ id: 'a' + i, name: 'IA' + i, cfg: carCfg('solstice', i), ai: true, skill: 0.9 })));
  R.laps = 1;
  for (let k = 0; k < 60 * 120 && !R.cars.every((c) => c.finished); k++) stepRace(R, new Map());
  const g = rewardsForRace(R);
  assert.equal(Object.keys(g).length, 3);
  const first = R.cars.find((c) => c.place === 1);
  assert.ok(g[first.id].lines.some((l) => l.label === 'Victoire'));
});
