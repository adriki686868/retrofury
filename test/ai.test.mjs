import test from 'node:test';
import assert from 'node:assert/strict';
import { aiSkills, AI_SPREAD, rubberBand, createBrain } from '../src/shared/ai.js';

test('peloton éparpillé : la plus forte IA est en haut de l\'étalement, les autres s\'étalent dessous', () => {
  const s = aiSkills(1, 9).sort((a, b) => b - a);
  assert.equal(s[0], 1 + AI_SPREAD.top);
  assert.ok(Math.abs(s[8] - (1 + AI_SPREAD.bottom)) < 1e-9);
  assert.equal(new Set(s).size, 9);
});

test('rattrapage : rien sans joueur humain, poussée pour l\'IA à la traîne, frein léger loin devant', () => {
  const T = { length: 1000 };
  const mk = (id, ai, lap, s) => ({ id, isAI: ai, lap, s, brain: ai ? createBrain(1, 0, true) : null });
  const solo = { T, t: 10, cars: [mk('a', true, 1, 0), mk('b', true, 2, 0)] };
  for (let i = 0; i < 50; i++) rubberBand(solo);
  assert.ok(solo.cars.every((c) => c.brain.rb === 0));
  const R = { T, t: 10, cars: [mk('p', false, 2, 0), mk('behind', true, 1, 400), mk('ahead', true, 2, 900)] };
  for (let i = 0; i < 60; i++) rubberBand(R);
  assert.ok(R.cars[1].brain.rb > 0.05);
  assert.ok(R.cars[2].brain.rb < -0.02);
});
