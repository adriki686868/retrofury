// Réseau : le serveur applique les commandes du joueur une par une, dans l'ordre, même si les paquets
// arrivent par rafales ou en retard. La prédiction du PC (mêmes commandes, même physique) tombe donc juste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { PROTOCOL_VERSION, packInput, unpackInput } from '../src/shared/protocol.js';
import { createRace } from '../src/shared/race.js';
import { stepCar, emptyInput } from '../src/shared/physics.js';
import { carCfg } from '../src/shared/cars.js';
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { applyState } from '../src/client/net.js';

test('commandes rejouées exactement malgré la gigue (pas de recalage)', () => {
  const sent = [];
  const room = new Room('ABCDE', { send: (id, s) => sent.push([id, JSON.parse(s)]), close() {} });
  room.join('p1', 'A', PROTOCOL_VERSION);
  room.onMessage('p1', JSON.stringify({ t: 'settings', ai: 0, track: 'corniche' }));
  room.onMessage('p1', JSON.stringify({ t: 'start' }));
  for (let i = 0; i < 30; i++) room.tick();
  assert.equal(room.race.frame, 0, 'départ en attente du chargement');
  room.onMessage('p1', JSON.stringify({ t: 'loaded' }));
  room.tick();
  assert.ok(sent.some(([, m]) => m.t === 'go'));
  // client : même course en local, une commande par pas (volant qui varie sans cesse, comme au stick)
  const T = buildTrack(TRACKS.corniche);
  const st = sent.find(([, m]) => m.t === 'start')[1];
  const R = createRace(T, 'race', st.entrants.map((e) => ({ id: e.id, name: e.name, cfg: carCfg(e.car, e.color), ai: false })));
  const me = R.cars[0];
  const hist = [];
  let tick = 0, pend = [];
  const out = []; // paquets en vol : livrés en retard / par rafales
  let rnd = 7; const r = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let f = 0; f < 600; f++) {
    tick++;
    const inp = { ...emptyInput(), throttle: 1, steer: Math.sin(f / 23) * 0.8, drift: f % 200 > 150 };
    const p = packInput(inp); pend.push(p);
    // avant le départ le serveur ignore les gaz : le client fait pareil (trame serveur connue grâce aux acks)
    const snap = [...sent].reverse().find(([, m]) => m.t === 'snap')?.[1];
    const ack = snap?.acks.p1;
    const fr = snap && ack != null ? snap.f + (tick - ack) : room.race.frame + 1 + out.length * 2;
    hist.push({ tick, inp: fr < R.goFrame ? emptyInput() : unpackInput(p) });
    if (pend.length === 2) { out.push({ s: tick, i: pend, at: f + 1 + Math.floor(r() * 6) }); pend = []; }
    while (out.length && out[0].at <= f) { const o = out.shift(); room.onMessage('p1', JSON.stringify({ t: 'in', s: o.s, i: o.i })); }
    room.tick();
  }
  // on recale le client sur le dernier état serveur et on compare avec la simulation locale au même pas
  const snap = [...sent].reverse().find(([, m]) => m.t === 'snap')[1];
  const ack = snap.acks.p1;
  assert.ok(ack > 400, 'les commandes avancent : ' + ack);
  for (const h of hist) { if (h.tick > ack) break; stepCar(me, h.inp, T); }
  const s = snap.c.find((c) => c[0] === 'p1');
  const err = Math.hypot(me.x - s[1], me.z - s[2]);
  assert.ok(err < 0.05, 'prédiction exacte (écart ' + err.toFixed(3) + ' m)');
  const ghost = { ...me }; applyState(ghost, s);
  assert.ok(Math.abs(ghost.h - me.h) < 0.01);
});
