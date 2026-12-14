import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { PROTOCOL_VERSION, packInput } from '../src/shared/protocol.js';
import { TRACKS, TRACK_IDS, buildTrack, queryTrack } from '../src/shared/track.js';
import { RUN_TIME, INTRO_TIME, autoNote, runTotal } from '../src/shared/drift.js';

const msg = (room, id, m) => room.onMessage(id, JSON.stringify(m));
function setup(n, settings) {
  const sent = [];
  const room = new Room('DRIFT', { send: (id, s) => sent.push({ to: id, m: JSON.parse(s) }), close() {} }, { loadWait: false });
  room.allow = () => true; // test en temps accéléré : pas de limiteur de débit
  for (let i = 1; i <= n; i++) room.join('p' + i, 'Pilote' + i, PROTOCOL_VERSION);
  msg(room, 'p1', { t: 'settings', mode: 'drift', ...settings });
  return { room, sent };
}
// Le pilote en piste envoie « gaz + drift + braquage » à chaque pas (comme un vrai PC)
function drive(room) {
  const D = room.race.drift, id = D.order[D.turn], p = room.players.get(id);
  if (!p) return;
  const s = p.seq + 1;
  msg(room, id, { t: 'in', s, i: [packInput({ throttle: 1, brake: 0, steer: 0.9, drift: true, boost: false, autoDrift: false })] });
}

test('parking du concours : tout l’intérieur est roulable, absent des listes de circuits', () => {
  const T = buildTrack(TRACKS.toit_drift);
  assert.ok(!TRACK_IDS.includes('toit_drift'));
  for (let x = -60; x <= 60; x += 5) for (let z = -35; z <= 35; z += 5) {
    const q = queryTrack(T, x, z, 3); // même avec un indice éloigné : recherche complète
    assert.ok(Math.abs(q.lat) <= T.limit, `(${x}, ${z}) est hors de la dalle`);
  }
});

test('notes : moitié vote des joueurs, moitié score auto', () => {
  assert.equal(runTotal(6, 8), 7);
  assert.equal(runTotal(6, null), 6);
  assert.equal(autoNote(1e9), 10);
});

test('concours en ligne : passages de 15 s à tour de rôle, votes, classement à la meilleure manche', () => {
  const { room, sent } = setup(3, { rounds: 2, ai: 5 });
  msg(room, 'p1', { t: 'start' });
  const R = room.race;
  assert.equal(R.mode, 'drift'); assert.equal(R.trackId, 'toit_drift');
  assert.equal(R.cars.length, 3, 'pas d’IA dans un concours de drift');
  assert.equal(R.drift.rounds, 2);
  let votesRefused = 0;
  for (let i = 0; i < 60 * 400 && room.state === 'racing'; i++) {
    const D = R.drift;
    if (D.phase === 'run') drive(room);
    if (D.phase === 'vote') {
      const driver = D.order[D.turn];
      // le pilote ne peut pas se noter, une note hors barème est refusée
      msg(room, driver, { t: 'vote', v: 10 });
      msg(room, 'p1' === driver ? 'p2' : 'p1', { t: 'vote', v: 42 });
      if (!(driver in D.votes)) votesRefused++;
      for (const j of ['p1', 'p2', 'p3']) if (j !== driver) msg(room, j, { t: 'vote', v: 8 });
    }
    room.tick();
  }
  assert.equal(room.state, 'results');
  assert.ok(votesRefused >= 6);
  const res = [...sent].reverse().find((x) => x.m.t === 'results').m.res;
  assert.equal(res.length, 3);
  for (const r of res) {
    assert.equal(r.drift.runs.length, 2, 'deux manches chacun');
    for (const run of r.drift.runs) { assert.equal(run.vote, 8); assert.ok(run.pts > 300, 'le drift rapporte des points'); assert.equal(run.total, runTotal(run.auto, 8)); }
    assert.equal(r.drift.best.total, Math.max(...r.drift.runs.map((x) => x.total)));
  }
  assert.deepEqual(res.map((r) => r.place), [1, 2, 3]);
  assert.ok(res[0].drift.best.total >= res[1].drift.best.total);
  // durée d'un passage ≈ décompte + 15 s + vote (fini dès que tout le monde a voté) + affichage
  assert.ok(R.t < 6 * (INTRO_TIME + RUN_TIME + 1 + 4) + 3);
});

test('concours en ligne : un pilote qui part passe ses tours, sans bloquer le vote', () => {
  const { room } = setup(2, { rounds: 1 });
  msg(room, 'p1', { t: 'start' });
  room.leave('p2');
  for (let i = 0; i < 60 * 200 && room.state === 'racing'; i++) { if (room.race.drift.phase === 'run') drive(room); room.tick(); }
  assert.equal(room.state, 'results');
});
