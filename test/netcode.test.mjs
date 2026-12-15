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
    room.players.get('p1').bucket = 240; // le test tourne bien plus vite que le temps réel : sans ça, l'anti-rafale jetait les derniers paquets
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

test('PC figé un instant : la voiture continue sur sa lancée au lieu de s\'arrêter net', () => {
  const room = new Room('ABCDF', { send() {}, close() {} });
  room.join('p1', 'A', PROTOCOL_VERSION);
  room.onMessage('p1', JSON.stringify({ t: 'settings', ai: 0, track: 'corniche' }));
  room.onMessage('p1', JSON.stringify({ t: 'start' }));
  room.onMessage('p1', JSON.stringify({ t: 'loaded' }));
  room.tick();
  const p = room.players.get('p1'), car = () => room.race.cars.find((c) => c.id === 'p1');
  let tick = 0;
  const send = () => { p.bucket = 240; const i = packInput({ ...emptyInput(), throttle: 1 }); tick += 2; room.onMessage('p1', JSON.stringify({ t: 'in', s: tick, i: [i, i] })); };
  while (room.race.frame < room.race.goFrame + 240) { if (room.race.frame % 2 === 0) send(); room.tick(); }
  const v0 = Math.hypot(car().vx, car().vz);
  assert.ok(v0 > 10, 'lancée : ' + v0);
  // 0,4 s sans aucune commande (PC figé)
  const x0 = car().x, z0 = car().z;
  for (let f = 0; f < 24; f++) room.tick();
  const moved = Math.hypot(car().x - x0, car().z - z0);
  assert.ok(moved > v0 * 0.15, 'la voiture a continué : ' + moved.toFixed(2) + ' m');
  assert.ok(p.owed > 0 && p.owed <= 30);
  // le PC repart au même rythme : une commande sur deux est sautée le temps de rattraper les pas joués en roue libre
  for (let f = 0; f < 120; f++) { if (f % 2 === 0) send(); room.tick(); }
  assert.equal(p.owed, 0);
  assert.ok(p.q.length < 10, 'file : ' + p.q.length);
});

test('coupure réseau en course : l\'IA garde la voiture, le joueur la reprend avec son jeton', () => {
  const sent = [];
  const room = new Room('ABCDG', { send: (id, s) => sent.push([id, JSON.parse(s)]), close() {} });
  room.join('p1', 'A', PROTOCOL_VERSION); room.join('p2', 'B', PROTOCOL_VERSION);
  const rj = sent.find(([id, m]) => id === 'p2' && m.t === 'welcome')[1].rj;
  assert.match(rj, /^[0-9a-f]{24}$/);
  room.onMessage('p1', JSON.stringify({ t: 'settings', ai: 0, track: 'corniche' }));
  room.onMessage('p1', JSON.stringify({ t: 'start' }));
  room.onMessage('p1', JSON.stringify({ t: 'loaded' })); room.onMessage('p2', JSON.stringify({ t: 'loaded' }));
  room.tick();
  const car = () => room.race.cars.find((c) => c.id === 'p2');
  while (room.race.frame < room.race.goFrame + 30) room.tick();
  room.detach('p2');
  assert.ok(room.players.has('p2') && car().isAI, 'place gardée, IA au volant');
  const x0 = car().x, z0 = car().z;
  for (let f = 0; f < 120; f++) room.tick();
  assert.ok(Math.hypot(car().x - x0, car().z - z0) > 5, 'la voiture a roulé sans lui');
  assert.equal(room.rejoin('mauvais', PROTOCOL_VERSION), null);
  sent.length = 0;
  assert.equal(room.rejoin(rj, PROTOCOL_VERSION), 'p2');
  const w = sent.find(([id, m]) => id === 'p2' && m.t === 'welcome')[1];
  assert.equal(w.re, true); assert.notEqual(w.rj, rj, 'nouveau jeton à chaque retour');
  assert.ok(!car().isAI && !car().name.includes('IA'));
  // le PC a continué de compter ses pas pendant la coupure : le serveur repart de là
  const p = room.players.get('p2'), i = packInput({ ...emptyInput(), throttle: 1 });
  room.onMessage('p2', JSON.stringify({ t: 'in', s: 5000, i: [i, i] }));
  room.tick();
  assert.equal(p.ack, 4999);
  // nouvelle coupure, jamais revenu : départ définitif après le délai, l'IA finit la course
  room.detach('p2');
  p.away -= 21000;
  for (let f = 0; f < 31; f++) room.tick();
  assert.ok(!room.players.has('p2') && car().isAI && car().name.endsWith('(IA)'));
});

test('coupure au salon : départ immédiat (pas de place gardée)', () => {
  const room = new Room('ABCDH', { send() {}, close() {} });
  room.join('p1', 'A', PROTOCOL_VERSION); room.join('p2', 'B', PROTOCOL_VERSION);
  room.detach('p2');
  assert.ok(!room.players.has('p2'));
});
