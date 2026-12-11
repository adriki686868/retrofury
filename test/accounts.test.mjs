import test from 'node:test';
import assert from 'node:assert/strict';
import { Accounts } from '../server/accounts.js';

const mk = () => { const m = new Map(); return new Accounts({ get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); } }); };
const call = (A, method, path, body, auth = '', ip = '1.1.1.1') => A.handle(method, path, body, auth, ip);

test('compte : création, connexion par pseudo ou e-mail, mauvais mot de passe', async () => {
  const A = mk();
  const r = await call(A, 'POST', '/api/register', { name: 'Adri', email: 'A@ex.fr', password: 'secret123' });
  assert.equal(r.status, 200); assert.equal(r.body.token.length, 64);
  assert.equal((await call(A, 'POST', '/api/register', { name: 'adri', password: 'secret123' })).status, 409);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'ADRI', password: 'secret123' })).status, 200);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'a@ex.fr', password: 'secret123' })).status, 200);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'adri', password: 'faux' })).status, 401);
  const me = await call(A, 'GET', '/api/me', {}, r.body.token);
  assert.equal(me.body.user.name, 'Adri'); assert.equal(me.body.user.hash, undefined);
  await call(A, 'POST', '/api/logout', {}, r.body.token);
  assert.equal((await call(A, 'GET', '/api/me', {}, r.body.token)).status, 401);
});

test('amis en ligne et classements du jour', async () => {
  const A = mk();
  const a = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123' })).body.token;
  const b = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123' })).body.token;
  const add = await call(A, 'POST', '/api/friends/add', { name: 'bob' }, a);
  assert.equal(add.body.pending, true); // demande envoyée, pas encore amis
  assert.equal((await call(A, 'POST', '/api/friends/add', { name: 'nobody' }, a)).status, 404);
  assert.equal((await call(A, 'POST', '/api/invite', { name: 'bob', code: 'ABCDE' }, a)).status, 400); // pas encore amis
  assert.deepEqual((await call(A, 'GET', '/api/notify', {}, b)).body.requests, ['Adri']);
  assert.equal((await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b)).body.added, true);
  assert.equal((await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b)).status, 400); // plus de demande
  const na = (await call(A, 'GET', '/api/notify', {}, a)).body;
  assert.deepEqual(na.notes.map((n) => [n.k, n.name]), [['friend', 'Bob']]);
  assert.equal((await call(A, 'POST', '/api/invite', { name: 'bob', code: 'ABCDE' }, a)).status, 200);
  const nb = (await call(A, 'GET', '/api/notify', {}, b)).body;
  assert.deepEqual(nb.notes.map((n) => [n.k, n.name, n.code]), [['invite', 'Adri', 'ABCDE']]);
  assert.equal(nb.online, 1);
  const fr = await call(A, 'GET', '/api/friends', {}, a);
  assert.deepEqual(fr.body.friends.map((f) => [f.name, f.online]), [['Bob', true]]);
  await call(A, 'POST', '/api/laptime', { track: 'corniche', time: 66.2 }, a);
  await call(A, 'POST', '/api/laptime', { track: 'corniche', time: 64.9 }, b);
  assert.equal((await call(A, 'POST', '/api/laptime', { track: 'corniche', time: 65.5 }, a)).status, 429); // envoyé trop vite
  assert.equal((await call(A, 'POST', '/api/laptime', { track: 'corniche', time: 3 }, a)).status, 400);
  const lb = (await call(A, 'GET', '/api/leaderboard', { track: 'corniche' }, a)).body;
  assert.equal(lb.me.best, 66.2); assert.equal(lb.me.dayRank, 2);
  assert.deepEqual(lb.friends.map((f) => f.name), ['Bob', 'Adri']);
  assert.deepEqual(lb.daily.map((e) => e.name), ['Bob', 'Adri']);
});

test('trop d’essais de connexion : blocage temporaire', async () => {
  const A = mk();
  for (let i = 0; i < 10; i++) await call(A, 'POST', '/api/login', { login: 'x', password: 'y' }, '', '9.9.9.9');
  assert.equal((await call(A, 'POST', '/api/login', { login: 'x', password: 'y' }, '', '9.9.9.9')).status, 429);
});

test('code de secours : nouveau mot de passe', async () => {
  const A = mk();
  const r = await call(A, 'POST', '/api/register', { name: 'Zoe', password: 'motdepasse1' });
  const code = r.body.recovery; assert.ok(code && code.length >= 8);
  assert.equal((await call(A, 'POST', '/api/recover', { login: 'Zoe', code: 'FAUX-CODE', password: 'nouveau123' })).status, 401);
  const ok = await call(A, 'POST', '/api/recover', { login: 'Zoe', code, password: 'nouveau123' });
  assert.equal(ok.status, 200); assert.ok(ok.body.recovery && ok.body.recovery !== code);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'Zoe', password: 'nouveau123' })).status, 200);
  assert.notEqual((await call(A, 'POST', '/api/recover', { login: 'Zoe', code, password: 'encore123' })).status, 200);
});
