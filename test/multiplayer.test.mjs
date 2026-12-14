// Test de bout en bout : vrai serveur, vrais WebSocket, plusieurs clients.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { PROTOCOL_VERSION } from '../src/shared/protocol.js';
import { Room } from '../server/room.js';
process.env.PORT = '18555';
const { server } = await import('../server/node-server.mjs');
after(() => { server.closeAllConnections?.(); server.close(); });

const URL_ = 'ws://localhost:18555/ws';
function client(name, code) {
  const ws = new WebSocket(URL_);
  const msgs = [];
  const waiters = [];
  ws.on('message', (d) => { const m = JSON.parse(d.toString()); msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } });
  const wait = (pred, ms = 4000) => new Promise((res, rej) => { const f = msgs.find(pred); if (f) return res(f); waiters.push({ pred, res }); setTimeout(() => rej(new Error('timeout ' + name)), ms); });
  const send = (m) => ws.send(JSON.stringify(m));
  const ready = new Promise((r) => ws.on('open', () => { send({ t: 'hello', name, v: PROTOCOL_VERSION, code }); r(); }));
  return { ws, msgs, wait, send, ready };
}

test('créer, rejoindre, courir à 2', async () => {
  const a = client('Adrien'); await a.ready;
  const w = await a.wait((m) => m.t === 'welcome');
  assert.equal(w.code.length, 5);
  const b = client('Pote<script>', w.code); await b.ready;
  await b.wait((m) => m.t === 'welcome');
  const lobby = await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
  assert.equal(lobby.players[1].name, 'Potescript', 'pseudo nettoyé');
  assert.ok(lobby.players[0].host && !lobby.players[1].host);

  b.send({ t: 'start' }); // pas hôte : ignoré
  await new Promise((r) => setTimeout(r, 150));
  assert.ok(!b.msgs.some((m) => m.t === 'start'));

  a.send({ t: 'settings', ai: 2, laps: 1 });
  a.send({ t: 'start' });
  const st = await b.wait((m) => m.t === 'start');
  assert.equal(st.entrants.length, 4);

  // départ synchronisé : rien ne bouge tant que tout le monde n'a pas chargé
  const w0 = await b.wait((m) => m.t === 'wait');
  assert.equal(w0.of, 2); assert.equal(w0.n, 0);
  a.send({ t: 'loaded' });
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(!b.msgs.some((m) => m.t === 'go' || m.t === 'snap'), 'on attend b');
  b.send({ t: 'loaded' });
  await b.wait((m) => m.t === 'go');

  // b triche en envoyant une position : ignorée ; il accélère à fond (2 pas par paquet)
  let seq = 0;
  const iv = setInterval(() => { seq += 2; b.send({ t: 'in', s: seq, i: [[1, 0, 100, 0], [1, 0, 100, 0]], x: 999, z: 999 }); }, 33);
  await new Promise((r) => setTimeout(r, 5000)); // 3 s de décompte + 2 s de course
  clearInterval(iv);
  const snaps = b.msgs.filter((m) => m.t === 'snap');
  assert.ok(snaps.length > 100, 'au moins ~30 états par seconde');
  const lastSnap = snaps.at(-1);
  const bId = b.msgs.find((m) => m.t === 'welcome').id;
  const car = lastSnap.c.find((c) => c[0] === bId);
  const speed = Math.hypot(car[4], car[5]);
  assert.ok(speed > 20, 'la voiture de b roule : ' + speed);
  assert.ok(Math.abs(car[1]) < 500, 'position calculée par le serveur');
  assert.ok(lastSnap.acks[bId] > 100 && lastSnap.acks[bId] <= seq, 'pas confirmé = pas réellement appliqué');

  // b se déconnecte : sa voiture passe en IA, la course continue
  b.ws.close();
  await new Promise((r) => setTimeout(r, 300));
  const s2 = a.msgs.filter((m) => m.t === 'snap').at(-1);
  assert.ok(s2.c.find((c) => c[0] === bId)[8] & 32, 'reprise par l’IA');
  a.ws.close();
});

test('code invalide refusé', async () => {
  const c = client('X', 'ZZZZZ'); await c.ready;
  const e = await c.wait((m) => m.t === 'err');
  assert.match(e.msg, /introuvable/);
  c.ws.close();
});

test('salon complet à 20', async () => {
  const h = client('H'); await h.ready;
  const { code } = await h.wait((m) => m.t === 'welcome');
  const others = [];
  for (let i = 0; i < 19; i++) { const c = client('J' + i, code); await c.ready; await c.wait((m) => m.t === 'welcome'); others.push(c); }
  const extra = client('Trop', code); await extra.ready;
  const e = await extra.wait((m) => m.t === 'err');
  assert.match(e.msg, /complet/);
  for (const c of [h, extra, ...others]) c.ws.close();
});

test('élimination : choix voiture/circuit validés, le dernier sort, un vainqueur', () => {
  const sent = [];
  const room = new Room('ABCDE', { send: (id, m) => sent.push([id, JSON.parse(m)]), close: () => {} }, { loadWait: false });
  room.join('h1', 'Hote', PROTOCOL_VERSION);
  room.onMessage('h1', JSON.stringify({ t: 'car', v: 'lynx' }));
  room.onMessage('h1', JSON.stringify({ t: 'car', v: 'fusee-pirate' })); // id inconnu : ignoré
  room.onMessage('h1', JSON.stringify({ t: 'settings', ai: 2, track: 'neon', mode: 'elim' }));
  room.onMessage('h1', JSON.stringify({ t: 'settings', track: '../../etc' })); // ignoré
  assert.equal(room.players.get('h1').car, 'lynx');
  assert.equal(room.settings.track, 'neon');
  room.onMessage('h1', JSON.stringify({ t: 'start' }));
  assert.equal(room.race.mode, 'elim');
  assert.equal(room.race.cars.find((c) => c.id === 'h1').cfg.id, 'lynx');
  let elims = 0;
  for (let i = 0; i < 60 * 400 && room.state === 'racing'; i++) room.tick();
  for (const [, m] of sent) if (m.t === 'ev') elims += m.l.filter((e) => e.type === 'elim').length;
  assert.equal(room.state, 'results');
  assert.equal(elims, 2);
  const res = sent.filter(([, m]) => m.t === 'results').pop()[1].res;
  assert.equal(res[2].id, 'h1'); // le joueur immobile est éliminé en premier
  assert.ok(res[0].finished && !res[0].out);
});

test('apparence en ligne : sticker, peinture et jantes envoyés aux autres (valeurs nettoyées)', async () => {
  const a = client('Hôte'); await a.ready;
  const w = await a.wait((m) => m.t === 'welcome');
  const b = client('Pote', w.code); await b.ready;
  const wb = await b.wait((m) => m.t === 'welcome');
  b.send({ t: 'car', v: 'tempete', look: { paint: 'rouge', finish: 'mat', rim: 'mesh', sticker: 'vague', paint2: 'noir', hex: 0x123456, engine: 'v12', evil: '<script>' } });
  a.send({ t: 'car', v: 'solstice', look: { sticker: 'pas_un_sticker', paint: 42 } });
  await new Promise((r) => setTimeout(r, 150));
  a.send({ t: 'settings', ai: 0, laps: 1 });
  a.send({ t: 'start' });
  const st = await a.wait((m) => m.t === 'start');
  const eb = st.entrants.find((e) => e.id === wb.id), ea = st.entrants.find((e) => e.id === w.id);
  assert.deepEqual(eb.look, { paint: 'rouge', finish: 'mat', rim: 'mesh', sticker: 'vague', hex: 0x123456, paint2: 'noir' }, 'pas de son moteur ni de champ inconnu');
  assert.equal(eb.car, 'tempete');
  assert.equal(ea.look, undefined, 'apparence invalide ignorée');
  a.ws.close(); b.ws.close();
});
