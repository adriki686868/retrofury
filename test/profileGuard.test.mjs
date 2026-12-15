import test from 'node:test';
import assert from 'node:assert/strict';
import { Accounts } from '../server/accounts.js';
import { guardProfile, refill, CAP } from '../server/profileGuard.js';
import { UNLOCKS } from '../src/shared/progression.js';

const mk = () => { const m = new Map(); return { A: new Accounts({ get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); } }), m }; };
const call = (A, method, path, body, auth = '') => A.handle(method, path, body, auth, '1.1.1.1');
const base = () => ({ xp: 5000, credits: 1000, owned: { car: [], track: [], part: [] }, tour: {}, tourL: { debutant: {}, intermediaire: {}, expert: {}, allstar: {} }, stats: {}, done: { 'mig:shop1': 1 }, ach: {}, custom: {} });
const T0 = 1_800_000_000_000;

test('progression serveur : une course normale passe telle quelle', () => {
  const prev = base(), next = { ...base(), xp: 5700, credits: 1170, done: { ...prev.done, 'cev:race:debutant:1': 1 } };
  const g = guardProfile(prev, next, { ...CAP, t: T0 }, T0 + 120e3);
  assert.deepEqual(g.fixed, []);
  assert.equal(g.profile.xp, 5700); assert.equal(g.profile.credits, 1170);
  assert.ok(g.profile.done['cev:race:debutant:1']);
});

test('progression serveur : crédits et XP tapés dans la console sont plafonnés', () => {
  const prev = base(), meta = { xp: 600, cr: 200, done: 5, stars: 5, t: T0 };
  const g = guardProfile(prev, { ...base(), xp: 9e6, credits: 9e6 }, meta, T0);
  assert.equal(g.profile.xp, 5600); assert.equal(g.profile.credits, 1200);
  // la réserve est vide après ça, puis se remplit avec le temps (3 crédits/s)
  assert.equal(g.meta.cr, 0);
  assert.equal(Math.round(refill(g.meta, T0 + 100e3).cr), 300);
  assert.ok(refill(g.meta, T0 + 1e9).cr <= CAP.cr);
});

test('progression serveur : achats payés, voitures gagnées refusées dans « owned »', () => {
  const prev = { ...base(), credits: 5000 };
  const shop = Object.entries(UNLOCKS.car).find(([, u]) => u.price > 0 && u.price <= 5000)[0];
  const earned = Object.entries(UNLOCKS.car).find(([, u]) => !u.price && u.done)[0];
  const g = guardProfile(prev, { ...prev, credits: 5000, owned: { car: [shop, earned], track: [], part: ['paint_bleu', 'paint_faux'] } }, { ...CAP, cr: 0, t: T0 }, T0);
  assert.deepEqual(g.profile.owned.car, [shop]);
  assert.deepEqual(g.profile.owned.part, ['paint_bleu']);
  assert.equal(g.profile.credits, 5000 - UNLOCKS.car[shop].price - 800); // réserve vide : le prix est retiré même si le client ne l'a pas fait
  assert.ok(g.fixed.includes(`owned:car:${earned}`));
  // trop cher pour les crédits disponibles : refusé
  const big = Object.entries(UNLOCKS.car).filter(([, u]) => u.price > 0).sort((a, b) => b[1].price - a[1].price)[0][0];
  const g2 = guardProfile({ ...base(), credits: 100 }, { ...base(), credits: 100, owned: { car: [big], track: [], part: [] } }, { xp: 0, cr: 0, done: 0, stars: 0, t: T0 }, T0);
  assert.deepEqual(g2.profile.owned.car, []);
});

test('progression serveur : succès seulement si la condition est remplie, étoiles et épreuves au rythme du jeu', () => {
  const prev = base();
  const g = guardProfile(prev, { ...base(), ach: { full_tour_allstar: 1 } }, { ...CAP, t: T0 }, T0);
  assert.equal(g.profile.ach.full_tour_allstar, undefined);
  const stars = { debutant: {}, intermediaire: {}, expert: {}, allstar: {} };
  for (let i = 0; i < 400; i++) stars.allstar['x' + i + '.1'] = 3;
  const g2 = guardProfile(prev, { ...base(), tourL: stars }, { xp: 0, cr: 0, done: 0, stars: 9, t: T0 }, T0);
  assert.deepEqual(g2.profile.tourL, prev.tourL);
  const done = { ...prev.done }; for (let i = 0; i < 50; i++) done['free:race:d' + i] = 1;
  const g3 = guardProfile(prev, { ...base(), done }, { xp: 0, cr: 0, done: 10, stars: 0, t: T0 }, T0);
  assert.equal(Object.keys(g3.profile.done).length, 11); // mig:shop1 + 10
});

test('progression serveur : nouveau compte et synchro passent par la vérification', async () => {
  const { A, m } = mk();
  const r = await call(A, 'POST', '/api/register', { name: 'Triche', password: 'secret123', profile: { ...base(), xp: 1e8, credits: 1e8 } });
  const me = (await call(A, 'GET', '/api/me', {}, r.body.token)).body.user.profile;
  assert.ok(me.credits <= CAP.cr + 1); assert.ok(me.xp <= CAP.xp);
  const put = await call(A, 'PUT', '/api/profile', { profile: { ...me, credits: 1e8 } }, r.body.token);
  assert.ok(put.body.profile.credits < 1e8);
  const u = [...m.values()].find((v) => v && v.name === 'Triche');
  assert.ok(u.pmeta && u.pmeta.t > 0);
});
