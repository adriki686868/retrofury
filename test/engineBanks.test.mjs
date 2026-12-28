import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.sampleRate = 48000;
let Proc; globalThis.registerProcessor = (_n, c) => { Proc = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } };
await import('../src/client/engineWorklet.js');
const { ENGINE_SOUNDS, engineCfg } = await import('../src/client/engineSounds.js');
const { ENGINE_BANKS } = await import('../src/client/engineBanks.js');
/** Fréquence et nombre d'échantillons lus dans l'en-tête FLAC. */
function flacInfo(id) { const b = readFileSync(new URL(`../assets/sfx/engines/${id}.flac`, import.meta.url)).subarray(18); return { sr: b.readUIntBE(0, 3) >> 4, n: (b[3] & 15) * 2 ** 32 + b.readUInt32BE(4) }; }

test('banques de moteurs : les tables correspondent aux fichiers (sinon relancer tools/sfx/pack_banks.sh)', () => {
  for (const [id, c] of Object.entries(ENGINE_SOUNDS)) {
    if (c.elec) continue;
    const B = ENGINE_BANKS[c.bankId]; assert.ok(B, id); assert.equal(B.idle, c.idle, id); assert.equal(B.red, c.red, id);
    const [o, len] = B.pops.at(-1), f = flacInfo(c.bankId);
    assert.equal(f.sr, 32000, id); assert.equal(o + len, f.n, id);
  }
});

test('lecture des banques : jamais hors des tables, silence total quand le moteur est coupé', () => {
  for (const id of Object.keys(ENGINE_BANKS)) {
    const B = ENGINE_BANKS[id], [o, len] = B.pops.at(-1), p = new Proc(), cfg = engineCfg(id, 1.1);
    p.msg({ bank: { id, meta: B, data: new Float32Array(o + len).fill(0.5) } }); p.msg({ cfg, reset: true, gain: 1 });
    const run = () => { const out = new Float32Array(128); p.process([], [[out]]); return out; };
    for (let i = 0; i < 1500; i++) {
      p.msg({ rpm: cfg.red * (0.02 + 1.4 * Math.abs(Math.sin(i / 90))), load: i % 200 < 100 ? 1 : 0, shift: i % 150 === 0, pop: i % 40 === 0 ? 1 : 0 });
      assert.ok(run().every(Number.isFinite), `${id} bloc ${i}`);
    }
    p.msg({ gain: 0 }); for (let i = 0; i < 600; i++) run();
    assert.ok(run().every((v) => v === 0), id);
  }
});
