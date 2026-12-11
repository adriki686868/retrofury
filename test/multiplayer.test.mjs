// Test de bout en bout : vrai serveur, vrais WebSocket, plusieurs clients.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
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
  const ready = new Promise((r) => ws.on('open', () => { send({ t: 'hello', name, v: 1, code }); r(); }));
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

  // b triche en envoyant une position : ignorée ; il accélère à fond
  let seq = 0;
  const iv = setInterval(() => { b.send({ t: 'in', s: ++seq, i: [1, 0, 100, 0], x: 999, z: 999 }); }, 33);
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
  assert.ok(lastSnap.acks[bId] >= seq);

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

test('salon complet à 10', async () => {
  const h = client('H'); await h.ready;
  const { code } = await h.wait((m) => m.t === 'welcome');
  const others = [];
  for (let i = 0; i < 9; i++) { const c = client('J' + i, code); await c.ready; await c.wait((m) => m.t === 'welcome'); others.push(c); }
  const extra = client('Trop', code); await extra.ready;
  const e = await extra.wait((m) => m.t === 'err');
  assert.match(e.msg, /complet/);
  for (const c of [h, extra, ...others]) c.ws.close();
});
