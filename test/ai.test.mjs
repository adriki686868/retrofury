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

test('drift : plus le niveau est haut, plus les IA driftent (plus souvent, dès des virages plus doux)', async () => {
  const { driftStyle, driftLevel } = await import('../src/shared/ai.js');
  const { AI_LEVELS } = await import('../src/shared/cars.js');
  const st = Object.values(AI_LEVELS).map((l) => driftStyle(driftLevel(l.skill)));
  for (let i = 1; i < st.length; i++) {
    assert.ok(st[i].prob > st[i - 1].prob);
    assert.ok(st[i].bend < st[i - 1].bend);
  }
});

test('niveau dynamique : course trop facile -> les IA montent peu à peu ; joueur distancé -> elles redescendent', async () => {
  const { DYN } = await import('../src/shared/ai.js');
  const T = { length: 1000 };
  const mk = (id, ai, lap, s) => ({ id, isAI: ai, lap, s, brain: ai ? createBrain(1, 0, true) : null });
  const R = { T, t: 10, cars: [mk('p', false, 2, 300), mk('a', true, 2, 0), mk('b', true, 1, 900)] };
  for (let i = 0; i < 10; i++) rubberBand(R);
  assert.ok(R.dyn > 0 && R.dyn < DYN.max);
  for (let i = 0; i < 200; i++) rubberBand(R);
  assert.equal(R.dyn, DYN.max);
  assert.ok(R.cars[1].brain.rb > DYN.max * 0.9 && R.cars[1].aiTop > 1);
  R.cars[0].s = 0; R.cars[0].lap = 1; // le joueur se fait distancer
  for (let i = 0; i < 400; i++) rubberBand(R);
  assert.equal(R.dyn, 0);
});
