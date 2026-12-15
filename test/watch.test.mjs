import test from 'node:test';
import assert from 'node:assert/strict';
import { WatchHub, WATCH_KEY_RE, MAX_VIEWERS } from '../server/watch.js';

test('relais « regarder un ami » : seul le diffuseur parle, départ rejoué aux retardataires, fin annoncée', () => {
  const h = new WatchHub(), log = [];
  const mk = (id) => [(s) => log.push([id, JSON.parse(s)]), () => log.push([id, 'closed'])];
  h.addViewer('v1', ...mk('v1'));
  h.addStreamer('s', ...mk('s'));
  h.onMessage('s', JSON.stringify({ t: 'start', track: 'corniche' }));
  h.onMessage('v1', JSON.stringify({ t: 'snap', f: 9 })); // un spectateur ne peut rien diffuser
  h.onMessage('s', JSON.stringify({ t: 'lobby' }));        // type non relayé
  h.onMessage('s', JSON.stringify({ t: 'snap', f: 1 }));
  h.addViewer('v2', ...mk('v2'));
  h.remove('s');
  const of = (id) => log.filter((x) => x[0] === id).map((x) => x[1].t);
  assert.deepEqual(of('v1'), ['wwait', 'start', 'snap', 'wend']);
  assert.deepEqual(of('v2'), ['wwait', 'start', 'wend']);
  assert.deepEqual(log.filter((x) => x[0] === 's').map((x) => x[1].n), [1, 2]); // nombre de spectateurs
  assert.ok(WATCH_KEY_RE.test('0123456789abcdef0123') && !WATCH_KEY_RE.test('../x'));
  const full = new WatchHub(); let refused = 0;
  for (let i = 0; i <= MAX_VIEWERS; i++) full.addViewer('v' + i, () => {}, () => refused++);
  assert.equal(refused, 1);
});

test('salon : un ami qui arrive pendant la course est spectateur, les pilotes reçoivent « X vous regarde »', async () => {
  const { Room } = await import('../server/room.js');
  const { PROTOCOL_VERSION } = await import('../src/shared/protocol.js');
  const sent = [];
  const room = new Room('ABCDE', { send: (id, m) => sent.push([id, JSON.parse(m)]), close: () => {} }, { loadWait: false });
  room.join('h1', 'Hote', PROTOCOL_VERSION);
  room.onMessage('h1', JSON.stringify({ t: 'start' }));
  assert.equal(room.state, 'racing');
  room.join('v1', 'Leo', PROTOCOL_VERSION);
  assert.deepEqual(sent.filter(([, m]) => m.t === 'watcher').map(([id, m]) => [id, m.name]), [['h1', 'Leo']]);
  assert.ok(sent.some(([id, m]) => id === 'v1' && m.t === 'start'));
});
