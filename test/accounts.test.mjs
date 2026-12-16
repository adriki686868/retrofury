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

test('changer de pseudo : unicité, validation, délai, mise à jour partout', async () => {
  const A = mk();
  const a = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123' })).body.token;
  const b = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123' })).body.token;
  await call(A, 'POST', '/api/friends/add', { name: 'bob' }, a);
  await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b);
  const track = Object.keys((await import('../src/shared/track.js')).TRACKS)[0];
  await call(A, 'POST', '/api/laptime', { track, time: 200 }, a);
  const sv = (await call(A, 'POST', '/api/saves', { name: 'Tour potes' }, a)).body.save;
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'ab' }, a)).status, 400);
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'pas<ok>' }, a)).status, 400);
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'BOB' }, a)).status, 409);
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'Adri' }, a)).status, 400);
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'Turbo' })).status, 401);
  const r = await call(A, 'POST', '/api/rename', { name: 'Turbo' }, a);
  assert.equal(r.status, 200); assert.equal(r.body.user.name, 'Turbo');
  // l'ancien pseudo est libéré, le nouveau sert à se connecter
  assert.equal((await call(A, 'POST', '/api/login', { login: 'adri', password: 'secret123' })).status, 401);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'turbo', password: 'secret123' })).status, 200);
  assert.deepEqual((await call(A, 'GET', '/api/friends', {}, b)).body.friends.map((f) => f.name), ['Turbo']);
  assert.equal((await call(A, 'GET', '/api/leaderboard', { track }, b)).body.daily[0].name, 'Turbo');
  assert.equal(A.publicSave(await A.intGetSave(sv.id)).members[0].name, 'Turbo');
  // un seul vrai changement par 24 h, mais la casse peut toujours changer
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'Fusee' }, a)).status, 429);
  assert.equal((await call(A, 'POST', '/api/rename', { name: 'TURBO' }, a)).status, 200);
  assert.equal((await call(A, 'POST', '/api/login', { login: 'turbo', password: 'secret123' })).status, 200);
  // l'ancien pseudo peut être repris par un autre
  const c = await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123' });
  assert.equal(c.status, 200);
});

test('profil : les succès « full_… » (niveaux à 100 %) sont gardés par le serveur', async () => {
  const A = mk();
  const r = await call(A, 'POST', '/api/register', { name: 'Succes', password: 'secret123' });
  const profile = { xp: 10, credits: 5, owned: { car: [], track: [] }, done: { 'full:tour:debutant': 1 }, ach: { full_tour_debutant: 1, full_endur_intermediaire: 1, win1: 1 } };
  const m = await call(A, 'PUT', '/api/profile', { profile }, r.body.token);
  assert.equal(m.status, 200);
  for (const k of ['full_tour_debutant', 'full_endur_intermediaire', 'win1']) assert.equal(m.body.profile.ach[k], 1, k);
});

test('classements permanents par mode et par carte (général à points, amis, scores, Tour)', async () => {
  const A = mk();
  const reg = async (n) => (await call(A, 'POST', '/api/register', { name: n, password: 'secret123' })).body.token;
  const a = await reg('Adri'), b = await reg('Bob'), c = await reg('Cleo');
  await call(A, 'POST', '/api/friends/add', { name: 'bob' }, a); await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b);
  const lap = async (tok, track, time, mode) => { const r = await call(A, 'POST', '/api/laptime', { track, time, mode }, tok); return r.body; };
  assert.equal((await lap(a, 'corniche', 40, 'race')).rank, 1);
  // anti-rafale par compte : on remet l'horloge du dernier tour à zéro entre deux envois
  const reset = async () => { for (const k of ['Adri', 'Bob', 'Cleo']) { const uid = await A.store.get('name:' + k.toLowerCase()), u = await A.store.get('user:' + uid); u.lastLap = 0; u.lastScore = 0; await A.store.put('user:' + uid, u); } };
  await reset(); assert.equal((await lap(b, 'corniche', 38, 'race')).rank, 1);
  await reset(); await lap(c, 'corniche', 45, 'race');
  await reset(); await lap(a, 'oktoberfest', 50, 'race');
  await reset(); await lap(a, 'corniche', 41, 'elim'); // autre mode : classement séparé
  const map = (await call(A, 'GET', '/api/ranks', { mode: 'race', sub: 'corniche' }, a)).body;
  assert.deepEqual(map.top.map((e) => [e.rank, e.name, e.v]), [[1, 'Bob', 38], [2, 'Adri', 40], [3, 'Cleo', 45]]);
  assert.deepEqual(map.friends.map((e) => e.name), ['Bob', 'Adri']);
  assert.equal(map.me.rank, 2);
  const gen = (await call(A, 'GET', '/api/ranks', { mode: 'race' }, a)).body;
  assert.equal(gen.kind, 'pts');
  assert.deepEqual(gen.top.map((e) => [e.name, e.v, e.w]), [['Adri', 43, 1], ['Bob', 25, 1], ['Cleo', 15, 0]]); // 18 + 25
  assert.deepEqual(gen.subs.map((s) => s.id).sort(), ['corniche', 'oktoberfest']);
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'elim', sub: 'corniche' }, a)).body.top.length, 1);
  // un temps moins bon ne remplace pas le record
  await reset(); await lap(b, 'corniche', 39, 'race');
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'race', sub: 'corniche' }, a)).body.top[0].v, 38);
  // Scores : Heure de pointe par niveau, drift ; bornes
  assert.equal((await call(A, 'POST', '/api/score', { mode: 'rush', sub: 'expert', v: 12345 }, a)).body.rank, 1);
  assert.equal((await call(A, 'POST', '/api/score', { mode: 'rush', sub: 'expert', v: 100 }, a)).status, 429);
  await reset(); assert.equal((await call(A, 'POST', '/api/score', { mode: 'rush', sub: 'lune', v: 100 }, a)).status, 400);
  assert.equal((await call(A, 'POST', '/api/score', { mode: 'drift', sub: 'toit_drift', v: 1e9 }, a)).status, 400);
  assert.equal((await call(A, 'POST', '/api/score', { mode: 'race', sub: 'corniche', v: 10 }, a)).status, 400);
  // Tour du monde : étoiles du profil
  await call(A, 'PUT', '/api/profile', { profile: { xp: 0, credits: 0, owned: { car: [], track: [] }, tourL: { debutant: { ambre: 0, 'ambre.0': 3, 'ambre.1': 2, 'ambre.3': 3 } } } }, b);
  const tour = (await call(A, 'GET', '/api/ranks', { mode: 'tour' }, a)).body;
  assert.deepEqual(tour.top.map((e) => [e.name, e.v]), [['Bob', 5]]);
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'tour', sub: 'debutant' }, a)).body.top[0].v, 5);
  // vue Amis du Tour : total des 4 niveaux, lu dans le profil (même sans nouvelle sauvegarde), numéroté entre amis, sans Cleo
  { const uid = await A.store.get('name:bob'), u = await A.store.get('user:' + uid); u.profile.tourL.intermediaire = { 'ambre.0': 2 }; await A.store.put('user:' + uid, u); }
  for (const sub of ['', 'debutant']) {
    const fr = (await call(A, 'GET', '/api/ranks', { mode: 'tour', sub }, a)).body.friends;
    assert.deepEqual(fr.map((e) => [e.rank, e.name, e.v, !!e.me]), [[1, 'Bob', 7, false], [2, 'Adri', 0, true]]);
  }
  // le pseudo suit partout
  await call(A, 'POST', '/api/rename', { name: 'Bobby' }, b);
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'race', sub: 'corniche' }, a)).body.top[0].name, 'Bobby');
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'race' }, a)).body.top[1].name, 'Bobby');
  assert.equal((await call(A, 'GET', '/api/ranks', { mode: 'nope' }, a)).status, 400);
});

test('défi de la semaine : meilleur tour gardé, bandeau public, trophée unique + crédits au gagnant', async () => {
  const { weeklyChallenge, weekOf, prevWeek, WEEK_CREDITS } = await import('../src/shared/daily.js');
  const { partOpen } = await import('../src/shared/custom.js');
  const A = mk(), ch = weeklyChallenge(), lap = 200;
  const ra = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123', profile: { xp: 0, credits: 100 } })).body;
  const rb = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123', profile: { xp: 0, credits: 50 } })).body;
  const pw = prevWeek(); // semaine passée : Bob était premier -> trophée + crédits, une seule fois
  await A.store.put('defiw:' + pw, [{ uid: rb.user.id, name: 'Bob', t: 100 }, { uid: ra.user.id, name: 'Adri', t: 101 }]);
  assert.equal((await call(A, 'POST', '/api/defi', { time: lap, date: '2026-12-15' }, ra.token)).status, 400, 'ancien client (défi du jour) refusé');
  assert.equal((await call(A, 'POST', '/api/defi', { time: lap, week: ch.week, track: ch.track }, ra.token)).body.lead, true);
  const u = await A.store.get('user:' + ra.user.id); u.lastDefi = 0; await A.store.put('user:' + u.id, u);
  assert.equal((await call(A, 'POST', '/api/defi', { time: lap + 5, week: ch.week, track: ch.track }, ra.token)).body.best, false, 'un tour plus lent ne remplace pas le meilleur');
  assert.equal((await call(A, 'POST', '/api/defi', { time: lap - 3, week: ch.week, track: ch.track }, rb.token)).body.lead, true);
  const top = (await call(A, 'GET', '/api/defi/top', {})).body; // sans compte
  assert.equal(top.leader.name, 'Bob'); assert.equal(top.count, 2); assert.equal(top.week, weekOf());
  assert.ok((await call(A, 'GET', '/api/notify', {}, ra.token)).body.notes.some((n) => n.k === 'defiBeat' && n.name === 'Bob'), 'Adri prévenu qu’il a été battu');
  const me = (await call(A, 'GET', '/api/me', {}, rb.token)).body.user;
  assert.deepEqual(me.profile.trophies, [pw]);
  assert.equal((await call(A, 'GET', '/api/defi/top', {})).body.champion.name, 'Bob');
  const put = (await call(A, 'PUT', '/api/profile', { profile: { ...me.profile, credits: 50 } }, rb.token)).body.profile;
  assert.equal(put.credits, 50 + WEEK_CREDITS); assert.deepEqual(put.trophies, [pw]);
  assert.equal((await call(A, 'PUT', '/api/profile', { profile: put }, rb.token)).body.profile.credits, 50 + WEEK_CREDITS, 'crédits donnés une seule fois');
  assert.ok(partOpen(put, 'sticker', 'sem' + pw.replace('-', '_')), 'sticker trophée débloqué');
  assert.ok(!partOpen((await call(A, 'GET', '/api/me', {}, ra.token)).body.user.profile, 'sticker', 'sem' + pw.replace('-', '_')), 'pas pour le 2e');
  A.defiDone = null; await call(A, 'GET', '/api/defi', {}, rb.token);
  assert.deepEqual((await A.store.get('user:' + rb.user.id)).trophies, [pw], 'pas de 2e trophée');
});

test('amis : activité en cours (mode et carte) visible seulement des amis réciproques', async () => {
  const A = mk();
  const a = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123' })).body.token;
  const b = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123' })).body.token;
  await call(A, 'POST', '/api/friends/add', { name: 'bob' }, a);
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'race', m: 'elim', t: 'corniche', k: 'career', l: 'expert' }) }, b);
  await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b);
  let f = (await call(A, 'GET', '/api/friends', {}, a)).body.friends[0];
  assert.deepEqual(JSON.parse(JSON.stringify(f.act)), { s: 'race', m: 'elim', t: 'corniche', k: 'career', l: 'expert' });
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'race', m: 'pirate', t: '<b>' }) }, b); // refusé : mode inconnu
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'menu', w: 'garage' }) }, b);
  f = (await call(A, 'GET', '/api/friends', {}, a)).body.friends[0];
  assert.deepEqual(JSON.parse(JSON.stringify(f.act)), { s: 'menu', w: 'garage' });
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'race', m: 'race', t: 'nexiste_pas', k: 'x' }) }, b);
  f = (await call(A, 'GET', '/api/friends', {}, a)).body.friends[0];
  assert.deepEqual(JSON.parse(JSON.stringify(f.act)), { s: 'race', m: 'race', t: null, k: null, l: null });
});

test('défi de la semaine : le fantôme est le tour du meilleur, remplacé quand il est battu', async () => {
  const { weeklyChallenge } = await import('../src/shared/daily.js');
  const A = mk(), ch = weeklyChallenge(), lap = 120;
  const pts = (n, x) => Array.from({ length: n * 3 }, (_, i) => x + i * 0.1234567);
  const ra = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123', profile: { xp: 0 } })).body;
  const rb = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123', profile: { xp: 0 } })).body;
  assert.equal((await call(A, 'GET', '/api/defi/ghost', {})).body.none, true, 'pas encore de fantôme');
  await call(A, 'POST', '/api/defi', { time: lap, week: ch.week, track: ch.track, pts: pts(lap * 20, 1) }, ra.token);
  let g = (await call(A, 'GET', '/api/defi/ghost', {})).body; // sans compte
  assert.equal(g.name, 'Adri'); assert.equal(g.t, lap); assert.equal(g.pts.length, lap * 60); assert.equal(g.pts[1], 1.123);
  // Bob plus lent : le fantôme reste celui d'Adri ; trajectoire invalide refusée
  await call(A, 'POST', '/api/defi', { time: lap + 1, week: ch.week, track: ch.track, pts: pts(10, 5) }, rb.token);
  assert.equal((await call(A, 'GET', '/api/defi/ghost', {})).body.name, 'Adri');
  const u = await A.store.get('user:' + rb.user.id); u.lastDefi = 0; await A.store.put('user:' + u.id, u);
  await call(A, 'POST', '/api/defi', { time: lap - 2, week: ch.week, track: ch.track, pts: pts(lap * 20, 2) }, rb.token);
  g = (await call(A, 'GET', '/api/defi/ghost', {})).body;
  assert.equal(g.name, 'Bob'); assert.equal(g.t, lap - 2);
  // meilleur sans trajectoire (ancien client) : l'ancien fantôme n'est plus servi
  const v = await A.store.get('user:' + ra.user.id); v.lastDefi = 0; await A.store.put('user:' + v.id, v);
  await call(A, 'POST', '/api/defi', { time: lap - 3, week: ch.week, track: ch.track }, ra.token);
  assert.equal((await call(A, 'GET', '/api/defi/ghost', {})).body.none, true);
});

test('regarder un ami en course : clé de diffusion, notification « te regarde », refus hors course', async () => {
  const A = mk();
  const a = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123' })).body.token;
  const b = (await call(A, 'POST', '/api/register', { name: 'Bob', password: 'secret123' })).body.token;
  const c = (await call(A, 'POST', '/api/register', { name: 'Cleo', password: 'secret123' })).body.token;
  await call(A, 'POST', '/api/friends/add', { name: 'bob' }, a);
  await call(A, 'POST', '/api/friends/accept', { name: 'adri' }, b);
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'menu', w: 'garage' }) }, b);
  assert.equal((await call(A, 'POST', '/api/watch', { name: 'bob' }, a)).status, 409); // au garage : rien à regarder
  assert.equal((await call(A, 'POST', '/api/watch', { name: 'bob' }, c)).status, 403); // pas ami
  await call(A, 'GET', '/api/notify', { a: JSON.stringify({ s: 'race', m: 'race', t: 'corniche' }) }, b);
  const w = (await call(A, 'POST', '/api/watch', { name: 'bob' }, a)).body;
  assert.match(w.key, /^[a-z0-9]{20}$/);
  assert.equal((await call(A, 'POST', '/api/watch', { name: 'bob' }, a)).body.key, w.key); // même clé, pas de 2e notification
  const nb = (await call(A, 'GET', '/api/notify', {}, b)).body;
  assert.deepEqual(nb.notes.filter((n) => n.k === 'watch').map((n) => [n.name, n.key]), [['Adri', w.key]]);
});

test('compte de test Adrien : jeu à 100 % puis progression remise', async () => {
  const A = mk();
  const t = (await call(A, 'POST', '/api/register', { name: 'Adrien', password: 'secret123', profile: { xp: 5000, credits: 1234, owned: { car: [], track: [] }, done: { 'cev:race:debutant:w_patagonie': 1 } } })).body.token;
  const o = (await call(A, 'POST', '/api/register', { name: 'Autre', password: 'secret123' })).body.token;
  assert.equal((await call(A, 'POST', '/api/dev/full', {}, o)).status, 403);
  assert.equal((await call(A, 'POST', '/api/dev/restore', {}, t)).status, 400);
  const before = (await call(A, 'GET', '/api/me', {}, t)).body.user;
  assert.equal(before.dev, true); assert.equal(before.devFull, false);
  const full = (await call(A, 'POST', '/api/dev/full', {}, t)).body;
  assert.equal(full.full, true); assert.ok(full.profile.owned.car.includes('fulgur'));
  assert.equal(full.profile.tourL.allstar['horizon.2'], 3);
  // une 2e demande ne remplace pas la sauvegarde par le profil 100 %
  await call(A, 'POST', '/api/dev/full', {}, t);
  const put = (await call(A, 'PUT', '/api/profile', { profile: full.profile }, t)).body.profile;
  assert.equal(put.tourL.allstar['horizon.2'], 3);
  const back = (await call(A, 'POST', '/api/dev/restore', {}, t)).body;
  assert.equal(back.full, false); assert.equal(back.profile.xp, before.profile.xp); assert.equal(back.profile.credits, before.profile.credits);
  assert.deepEqual(back.profile.done, before.profile.done);
  // un autre navigateur resté à 100 % ne remet pas le profil de test
  const again = (await call(A, 'PUT', '/api/profile', { profile: full.profile }, t)).body.profile;
  assert.equal((again.tourL?.allstar || {})['horizon.2'] || 0, 0); assert.equal(again.xp, before.profile.xp);
});

test('défi de la semaine : circuit figé, temps d’un autre circuit refusés, anciens temps de la semaine 51 gardés', async () => {
  const { weeklyChallenge } = await import('../src/shared/daily.js');
  assert.equal(weeklyChallenge('2026-51').track, 'c_favela_express', 'circuit d’origine de la semaine 51');
  assert.equal(weeklyChallenge('2026-51').car, 'fairheaven');
  const A = mk(), ch = weeklyChallenge();
  const ra = (await call(A, 'POST', '/api/register', { name: 'Adri', password: 'secret123', profile: { xp: 0 } })).body;
  assert.equal((await call(A, 'POST', '/api/defi', { time: 120, week: ch.week }, ra.token)).status, 400, 'page sans circuit (ancienne version) refusée');
  assert.equal((await call(A, 'POST', '/api/defi', { time: 120, week: ch.week, track: 'autobahn' === ch.track ? 'corniche' : 'autobahn' }, ra.token)).status, 400, 'autre circuit refusé');
  await A.store.put('defiw:2026-51', [{ uid: 'x', name: 'Ancien', t: 50 }, { uid: 'y', name: 'Bon', t: 60, k: 'c_favela_express' }, { uid: 'z', name: 'Forêt', t: 40, k: 'c_foret_sans_fin' }]);
  const e = await A.defiEntries('2026-51');
  assert.deepEqual(e.list.map((x) => x.name), ['Ancien', 'Bon'], 'anciens temps gardés (choix d’Adrien)'); assert.equal(e.rest.length, 1, 'autre circuit écarté mais gardé');
});
