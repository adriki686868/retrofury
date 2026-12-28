// Rend des extraits des moteurs du jeu hors navigateur (pour écouter / vérifier les niveaux).
// node tools/sfx/render_engine.mjs <dossier de sortie> [moteur] [--synthese : sans les banques]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const SR = 48000;
globalThis.sampleRate = SR;
let Proc = null;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
globalThis.registerProcessor = (_n, c) => { Proc = c; };
await import('../../src/client/engineWorklet.js');
const { ENGINE_SOUNDS, engineCfg, realRpm } = await import('../../src/client/engineSounds.js');
const { ENGINE_BANKS } = await import('../../src/client/engineBanks.js');
const synth = process.argv.includes('--synthese'), args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
function bank(id) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', fileURLToPath(new URL(`../../assets/sfx/engines/${id}.flac`, import.meta.url)), '-f', 'f32le', '-'], { maxBuffer: 1e8 });
  return { id, meta: ENGINE_BANKS[id], data: new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)) };
}
const out = args[0] || '/tmp/eng'; fs.mkdirSync(out, { recursive: true });
const only = args[1];
function wav(path, f32) {
  const b = Buffer.alloc(44 + f32.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(f32.length * 2, 40);
  for (let i = 0; i < f32.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(f32[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(path, b);
}
// scénario : ralenti, coup de gaz, accélération en passant les rapports, lever de pied, ralenti
function scenario(t) {
  if (t < 1.2) return { r: 0.05, l: 0 };
  if (t < 1.5) return { r: 0.05 + (t - 1.2) / 0.3 * 0.55, l: 1 };
  if (t < 2.2) return { r: Math.max(0.05, 0.6 - (t - 1.5) * 1.1), l: 0 };
  const gears = [[2.2, 4.0], [4.0, 5.9], [5.9, 7.9]];
  for (const [a, b] of gears) if (t < b) return { r: 0.3 + 0.7 * (t - a) / (b - a), l: 1, g: a };
  if (t < 9.6) return { r: Math.max(0.3, 1 - (t - 7.9) * 0.35), l: 0 };
  return { r: Math.max(0.05, 0.4 - (t - 9.6) * 0.5), l: 0 };
}
for (const id of Object.keys(ENGINE_SOUNDS)) {
  if (only && id !== only) continue;
  const p = new Proc(); const cfg = engineCfg(id, 1);
  if (!synth && cfg.bankId) p.msg({ bank: bank(cfg.bankId) });
  p.msg({ cfg, reset: true, gain: 1 });
  const dur = 11, N = SR * dur, buf = new Float32Array(N), blk = 128, t0 = performance.now(); let lastG = null; const trace = [];
  for (let i = 0; i < N; i += blk) {
    const t = i / SR, s = scenario(t);
    if (s.g != null && s.g !== lastG) { if (lastG != null) p.msg({ shift: true }); lastG = s.g; }
    p.msg({ rpm: realRpm(cfg, s.r), load: s.l }); trace.push([realRpm(cfg, s.r), s.l]);
    const o = [[new Float32Array(blk)]]; p.process([], o); buf.set(o[0][0].subarray(0, Math.min(blk, N - i)), i);
  }
  let pk = 0, ss = 0; for (const v of buf) { pk = Math.max(pk, Math.abs(v)); ss += v * v; }
  const rmsFull = Math.sqrt(ss / N);
  console.log(id.padEnd(11), 'peak', (20 * Math.log10(pk)).toFixed(1), 'dB  rms', (20 * Math.log10(rmsFull)).toFixed(1), 'dB  calcul', ((performance.now() - t0) / dur / 10).toFixed(1) + ' % d’un cœur', Number.isFinite(pk) ? '' : 'NaN!');
  wav(`${out}/${id}.wav`, buf);
  fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ blk, trace }));
}
