import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { PROTOCOL_VERSION } from '../src/shared/protocol.js';
import { createBrain } from '../src/shared/ai.js';

// Salon avec un joueur dont la voiture est conduite par l'IA (pour faire tourner la course jusqu'au bout).
function setup(settings) {
  const sent = [];
  const room = new Room('ABCDE', { send: (id, s) => sent.push(JSON.parse(s)), close() {} }, { loadWait: false });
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

test('endurance : circuits fixes selon le niveau, IA qui montent par paliers, reprise de l’hôte', async () => {
  const { ENDUR_ORDER } = await import('../src/shared/courseCareer.js');
  let { room, sent } = setup({ mode: 'endur', endurL: 'debutant', ai: 1 });
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.champ.tracks.length, 6); assert.deepEqual(room.champ.tracks, ENDUR_ORDER.slice(0, 6));
  assert.equal(room.champ.endur, true); assert.equal(room.race.laps, 2); assert.equal(room.race.aiLvl, 'debutant');
  room.champ.idx = 2; msg(room, 'p1', { t: 'lobby' }); // (simulé) : 3e circuit en Intermédiaire
  ({ room, sent } = setup({ mode: 'endur', endurL: 'intermediaire', ai: 1 }));
  assert.equal(room.settings.endurL, 'intermediaire');
  ({ room, sent } = setup({ mode: 'endur', endurL: 'debutant', ai: 1, endurRes: { idx: 4, table: [{ name: 'Adri', pts: 40 }, { name: 'Nova', pts: 30 }] } }));
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.champ.idx, 4); assert.equal(room.champ.pts.p1, 40); assert.equal(room.race.aiLvl, 'intermediaire'); // palier Inter+ (nom et gains du niveau Intermédiaire)
  const r = runToResults(room, sent);
  assert.equal(r.champ.L, 'debutant'); assert.equal(r.champ.idx, 4); assert.equal(r.champ.last, false);
  ({ room, sent } = setup({ mode: 'endur', endurL: 'allstar', ai: 1 }));
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.champ.tracks.length, ENDUR_ORDER.length); assert.equal(room.race.aiLvl, 'intermediaire'); // All Star commence en Inter+
});

test('Tour du monde en ligne : l’épreuve fixe mode, circuits et IA', async () => {
  const { REGIONS } = await import('../src/shared/tour.js');
  const R0 = REGIONS[2];
  // Élimination du 3e pays : complétée par des IA jusqu'au nombre de voitures de l'épreuve
  let { room, sent } = setup({ mode: 'tour', tourEv: R0.events[2].id, ai: 0 });
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.race.mode, 'elim'); assert.equal(room.race.trackId, R0.events[2].track);
  assert.equal(room.race.cars.length, R0.events[2].cars);
  const st = [...sent].reverse().find((m) => m.t === 'start');
  assert.equal(st.tourEv, R0.events[2].id);
  // Contre-la-montre : sans IA, 3 tours
  ({ room, sent } = setup({ mode: 'tour', tourEv: R0.events[1].id, ai: 3 }));
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.race.mode, 'tt'); assert.equal(room.race.cars.length, 1); assert.equal(room.race.laps, 3);
  // Plus d'épreuve Championnat dans le Tour (Adrien 15/12) : la course longue garde son identifiant .4
  assert.ok(REGIONS.every((r) => r.events.every((e) => e.mode !== 'champ')));
  const long = R0.events.find((e) => e.long);
  assert.equal(long.id, `${R0.id}.4`);
  ({ room, sent } = setup({ mode: 'tour', tourEv: long.id, ai: 1 }));
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.race.mode, 'race'); assert.equal(room.race.trackId, long.track); assert.equal(room.race.laps, 2); assert.equal(room.champ, null);
  // Ancienne épreuve Championnat (.3) : refusée, retour à la 1re épreuve
  ({ room, sent } = setup({ mode: 'tour', tourEv: `${R0.id}.3` }));
  assert.equal(room.settings.tourEv, REGIONS[0].events[0].id);
  // Épreuve inconnue refusée
  msg(room, 'p1', { t: 'lobby' });
  ({ room, sent } = setup({ mode: 'tour', tourEv: 'zzz.9' }));
  assert.equal(room.settings.tourEv, REGIONS[0].events[0].id);
});

test('sauvegarde de groupe : membres fixés, tous présents requis, étoiles communes', async () => {
  const { Accounts } = await import('../server/accounts.js');
  const { REGIONS } = await import('../src/shared/tour.js');
  const kv = new Map();
  const acc = new Accounts({ get: async (k) => kv.get(k), put: async (k, v) => { kv.set(k, structuredClone(v)); }, delete: async (k) => { kv.delete(k); } });
  const reg = async (n) => (await acc.handle('POST', '/api/register', { name: n, password: 'motdepasse1' }, '', 'ip' + n)).body.token;
  const tA = await reg('Adri'), tB = await reg('Lulu');
  const sv = (await acc.handle('POST', '/api/saves', { name: 'Les potes' }, tA, 'x')).body.save;
  assert.equal(sv.name, 'Les potes');
  const sent = [];
  const room = new Room('ABCDE', { send: (id, s) => sent.push([id, JSON.parse(s)]), close() {} }, { saves: { call: (m) => acc.internal(m) }, loadWait: false });
  room.join('p1', 'Adri', PROTOCOL_VERSION); room.join('p2', 'Lulu', PROTOCOL_VERSION);
  msg(room, 'p1', { t: 'auth', tok: tA }); msg(room, 'p2', { t: 'auth', tok: tB });
  msg(room, 'p1', { t: 'saveLoad', id: sv.id });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(room.save.id, sv.id); assert.equal(room.settings.mode, 'tour');
  // pays pas encore ouvert : refusé
  msg(room, 'p1', { t: 'settings', tourEv: REGIONS[3].events[0].id }); msg(room, 'p1', { t: 'start' });
  assert.equal(room.state, 'lobby');
  // 1re course : Adri et Lulu deviennent membres ; étoiles = meilleur des deux
  msg(room, 'p1', { t: 'settings', tourEv: REGIONS[0].events[0].id, ai: 1 }); msg(room, 'p1', { t: 'start' });
  assert.equal(room.state, 'racing');
  for (const id of ['p1', 'p2']) { const c = room.race.cars.find((x) => x.id === id); c.isAI = true; c.brain = createBrain(0.97, 0); }
  for (let i = 0; i < 60 * 400 && room.state === 'racing'; i++) room.tick();
  const res = [...sent].reverse().find(([, m]) => m.t === 'results')[1];
  assert.ok(res.group); assert.equal(res.group.ev, REGIONS[0].events[0].id);
  await new Promise((r) => setTimeout(r, 20));
  const stored = await acc.internal({ op: 'get', id: sv.id });
  assert.equal(stored.members.length, 2); assert.equal(stored.tour[REGIONS[0].events[0].id] || 0, res.group.n);
  const listB = (await acc.handle('GET', '/api/saves', {}, tB, 'x')).body.saves;
  assert.equal(listB.length, 1); assert.deepEqual(listB[0].members.map((m) => m.name).sort(), ['Adri', 'Lulu']);
  // Lulu absente : départ refusé
  msg(room, 'p1', { t: 'lobby' }); room.leave('p2');
  sent.length = 0; msg(room, 'p1', { t: 'start' });
  assert.equal(room.state, 'lobby');
  assert.match(sent.find(([, m]) => m.t === 'note')[1].msg, /Lulu/);
});

test('championnat en ligne : pause au salon entre deux courses (classement gardé, voiture changeable, prêt)', () => {
  const { room, sent } = setup({ mode: 'champ', races: 3, laps: 1, ai: 2 });
  msg(room, 'p1', { t: 'start' });
  runToResults(room, sent);
  msg(room, 'p1', { t: 'champLobby' });
  assert.equal(room.state, 'lobby');
  const lob = [...sent].reverse().find((m) => m.t === 'lobby');
  assert.equal(lob.champ.idx, 0); assert.equal(lob.champ.total, 3); assert.equal(lob.champ.table.length, 3);
  msg(room, 'p1', { t: 'car', v: 'tempete' }); msg(room, 'p1', { t: 'ready', v: true });
  const lob2 = [...sent].reverse().find((m) => m.t === 'lobby');
  assert.equal(lob2.players[0].car, 'tempete'); assert.equal(lob2.players[0].ready, true);
  msg(room, 'p1', { t: 'settings', mode: 'race' }); // figé pendant le championnat
  assert.equal(room.settings.mode, 'champ');
  msg(room, 'p1', { t: 'start' });
  assert.equal(room.state, 'racing'); assert.equal(room.champ.idx, 1);
  const r2 = runToResults(room, sent);
  assert.equal(r2.champ.idx, 1);
  assert.equal(r2.champ.standings.reduce((s, x) => s + x.pts, 0), 2 * (15 + 12 + 10));
});

test('endurance de groupe : sauvegarde après chaque circuit, reprise', async () => {
  const { Accounts } = await import('../server/accounts.js');
  const kv = new Map();
  const acc = new Accounts({ get: async (k) => kv.get(k), put: async (k, v) => { kv.set(k, structuredClone(v)); }, delete: async (k) => { kv.delete(k); } });
  const tA = (await acc.handle('POST', '/api/register', { name: 'Adri', password: 'motdepasse1' }, '', 'ipA')).body.token;
  const sv = (await acc.handle('POST', '/api/saves', { name: 'Potes' }, tA, 'x')).body.save;
  const sent = [];
  const mk = () => new Room('ABCDE', { send: (id, s) => sent.push(JSON.parse(s)), close() {} }, { saves: { call: (m) => acc.internal(m) }, loadWait: false });
  let room = mk();
  room.join('p1', 'Adri', PROTOCOL_VERSION); msg(room, 'p1', { t: 'auth', tok: tA });
  msg(room, 'p1', { t: 'saveLoad', id: sv.id }); await new Promise((r) => setTimeout(r, 20));
  msg(room, 'p1', { t: 'settings', mode: 'endur', endurL: 'debutant', endurFresh: true, ai: 1 }); msg(room, 'p1', { t: 'start' });
  assert.equal(room.state, 'racing'); assert.equal(room.champ.tracks.length, 6);
  runToResults(room, sent); await new Promise((r) => setTimeout(r, 20));
  let stored = await acc.internal({ op: 'get', id: sv.id });
  assert.equal(stored.endur.debutant.idx, 1); assert.equal(stored.endur.debutant.table.length, 2);
  // nouveau salon, même sauvegarde : reprise au 2e circuit
  room = mk(); room.join('p1', 'Adri', PROTOCOL_VERSION); msg(room, 'p1', { t: 'auth', tok: tA });
  msg(room, 'p1', { t: 'saveLoad', id: sv.id }); await new Promise((r) => setTimeout(r, 20));
  msg(room, 'p1', { t: 'settings', mode: 'endur', endurL: 'debutant', endurFresh: false, ai: 1 }); msg(room, 'p1', { t: 'start' });
  assert.equal(room.champ.idx, 1); assert.ok(room.champ.pts.p1 > 0);
});

test('salon : réglage Voitures (réalistes par défaut, arcade choisi par l’hôte seulement)', () => {
  const { room, sent } = setup({});
  assert.equal(room.settings.cars, 'real');
  room.join('p2', 'Pote', PROTOCOL_VERSION);
  msg(room, 'p2', { t: 'settings', cars: 'arcade' }); // pas l'hôte : ignoré
  assert.equal(room.settings.cars, 'real');
  msg(room, 'p1', { t: 'settings', cars: 'nimporte' });
  assert.equal(room.settings.cars, 'real');
  msg(room, 'p1', { t: 'settings', cars: 'arcade' });
  assert.equal(room.settings.cars, 'arcade');
  assert.equal([...sent].reverse().find((m) => m.t === 'lobby').settings.cars, 'arcade');
});
