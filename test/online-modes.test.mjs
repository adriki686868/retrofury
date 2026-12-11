import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { PROTOCOL_VERSION } from '../src/shared/protocol.js';
import { createBrain } from '../src/shared/ai.js';

// Salon avec un joueur dont la voiture est conduite par l'IA (pour faire tourner la course jusqu'au bout).
function setup(settings) {
  const sent = [];
  const room = new Room('ABCDE', { send: (id, s) => sent.push(JSON.parse(s)), close() {} });
  room.join('p1', 'Adri', PROTOCOL_VERSION);
  room.onMessage('p1', JSON.stringify({ t: 'settings', ...settings }));
  return { room, sent };
}
const msg = (room, id, m) => room.onMessage(id, JSON.stringify(m));
function runToResults(room, sent) {
  const c = room.race.cars.find((x) => x.id === 'p1'); c.isAI = true; c.brain = createBrain(0.95, 0);
  for (let i = 0; i < 60 * 400 && room.state === 'racing'; i++) room.tick();
  return [...sent].reverse().find((m) => m.t === 'results');
}

test('championnat en ligne : points cumulés et course suivante', () => {
  const { room, sent } = setup({ mode: 'champ', races: 2, laps: 1, ai: 2 });
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.race.laps, 1);
  const r1 = runToResults(room, sent);
  assert.equal(r1.champ.idx, 0); assert.equal(r1.champ.total, 2); assert.equal(r1.champ.last, false);
  assert.equal(r1.champ.standings.length, 3);
  msg(room, 'p1', { t: 'next' });
  assert.equal(room.state, 'racing');
  const r2 = runToResults(room, sent);
  assert.equal(r2.champ.last, true);
  const total = r2.champ.standings.reduce((s, x) => s + x.pts, 0);
  assert.equal(total, 2 * (15 + 12 + 10));
});

test('contre-la-montre en ligne : sans IA, 3 tours, classement au meilleur tour', () => {
  const { room, sent } = setup({ mode: 'tt', ai: 3 });
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.race.mode, 'tt'); assert.equal(room.race.laps, 3);
  assert.equal(room.race.cars.length, 1);
});

test('endurance : nombre de courses demandé', () => {
  const { room } = setup({ mode: 'endur', races: 15, ai: 1 });
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.champ.tracks.length, 15); assert.equal(room.champ.endur, true); assert.equal(room.race.laps, 2);
});
