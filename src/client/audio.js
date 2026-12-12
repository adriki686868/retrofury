// Son 100 % synthétisé (aucun fichier, aucune musique existante) :
// moteur selon le régime, crissements, herbe, boost, effets, et une boucle synthwave originale.
let ctx = null, master, musicBus, sfxBus;
let eng = null, skid, skidG, grass, grassG, boostN, boostG;
let noiseBuf;

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export function initAudio(vol) {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -14; master.ratio.value = 4;
  master.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain();
  musicBus.connect(master); sfxBus.connect(master);
  setVolumes(vol.music, vol.sfx);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Moteur : 3 oscillateurs + saturation + filtre qui s'ouvre avec les gaz
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2); }
  shaper.curve = curve;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
  const g = ctx.createGain(); g.gain.value = 0;
  const oscs = [0, 1, 2].map(() => {
    const o = ctx.createOscillator(); o.og = ctx.createGain();
    o.connect(o.og).connect(shaper); o.start();
    return o;
  });
  shaper.connect(lp).connect(g).connect(sfxBus);
  eng = { oscs, lp, g };
  setEngine(engId);

  const loop = (type, f, q) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gg = ctx.createGain(); gg.gain.value = 0;
    src.connect(fl).connect(gg).connect(sfxBus); src.start();
    return gg;
  };
  skidG = loop('bandpass', 1500, 1.4);
  grassG = loop('lowpass', 380, 0.7);
  boostG = loop('highpass', 2200, 0.5);
}

// Sons de moteur au choix (garage) : type et rapport de chaque oscillateur, régime de base et plage.
const ENGINE_SOUNDS = {
  v8: { base: 42, span: 170, oscs: [['sawtooth', 1, 0.25], ['square', 0.5, 0.35], ['sawtooth', 1.007, 0.25]], vol: 1 },
  v6: { base: 58, span: 200, oscs: [['sawtooth', 1, 0.28], ['square', 1.5, 0.18], ['sawtooth', 0.5, 0.22]], vol: 0.95 },
  turbo4: { base: 75, span: 240, oscs: [['square', 1, 0.22], ['triangle', 2, 0.2], ['sawtooth', 4.02, 0.06]], vol: 0.9 },
  v12: { base: 62, span: 260, oscs: [['sawtooth', 1, 0.2], ['sawtooth', 1.5, 0.16], ['sawtooth', 2.003, 0.14]], vol: 0.9 },
  electrique: { base: 140, span: 520, oscs: [['sine', 1, 0.5], ['sine', 2.01, 0.25], ['triangle', 3, 0.08]], vol: 0.75 },
};
let engId = 'v8', engCfg = ENGINE_SOUNDS.v8;
export function setEngine(id) {
  engId = ENGINE_SOUNDS[id] ? id : 'v8'; engCfg = ENGINE_SOUNDS[engId];
  if (!eng) return;
  eng.oscs.forEach((o, i) => { const [type, mul, gain] = engCfg.oscs[i]; o.type = type; o.mul = mul; o.og.gain.value = gain; });
}
/** Petit aperçu du moteur au garage : montée en régime d'une seconde et demie. */
export function previewEngine(id) {
  if (!ctx || !eng) return;
  setEngine(id);
  const t = ctx.currentTime, c = engCfg;
  for (const o of eng.oscs) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime((c.base + 0.15 * c.span) * o.mul, t); o.frequency.linearRampToValueAtTime((c.base + 0.95 * c.span) * o.mul, t + 1.2); }
  eng.lp.frequency.setTargetAtTime(2800, t, 0.1);
  eng.g.gain.cancelScheduledValues(t); eng.g.gain.setValueAtTime(0.0, t); eng.g.gain.linearRampToValueAtTime(0.17 * c.vol, t + 0.15); eng.g.gain.setValueAtTime(0.17 * c.vol, t + 1.2); eng.g.gain.linearRampToValueAtTime(0, t + 1.6);
}

export function setVolumes(music, sfx) {
  if (!ctx) return;
  musicBus.gain.value = music * 0.55;
  sfxBus.gain.value = sfx;
}

/** Appelé à chaque image avec l'état de la voiture du joueur. */
export function updateCarAudio({ rpm, throttle, slip, offroad, boosting, speed, active }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const f = engCfg.base + rpm * engCfg.span;
  for (const o of eng.oscs) o.frequency.setTargetAtTime(f * o.mul, t, 0.03);
  eng.lp.frequency.setTargetAtTime(500 + rpm * 2400 + throttle * 900, t, 0.05);
  eng.g.gain.setTargetAtTime(active ? (0.1 + throttle * 0.09) * engCfg.vol : 0, t, 0.08);
  const sk = active && !offroad ? Math.max(0, Math.min(1, (slip - 3.5) / 7)) : 0;
  skidG.gain.setTargetAtTime(sk * 0.22, t, 0.05);
  grassG.gain.setTargetAtTime(active && offroad ? Math.min(1, speed / 25) * 0.5 : 0, t, 0.08);
  boostG.gain.setTargetAtTime(active && boosting ? 0.16 : 0, t, 0.06);
}

function tone(freq, start, dur, type = 'square', vol = 0.2, bus = sfxBus, slide = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(bus); o.start(start); o.stop(start + dur + 0.05);
}
function noiseHit(start, dur, freq, vol, bus = sfxBus, type = 'bandpass') {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(bus); s.start(start, Math.random()); s.stop(start + dur + 0.05);
}

export function sfx(name) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (name === 'count') tone(440, t, 0.25, 'square', 0.18);
  if (name === 'go') tone(880, t, 0.6, 'square', 0.2);
  if (name === 'pickup') [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.045, 0.14, 'triangle', 0.2));
  if (name === 'hit') { noiseHit(t, 0.18, 300, 0.5, sfxBus, 'lowpass'); tone(90, t, 0.15, 'sine', 0.4, sfxBus, 0.5); }
  if (name === 'lap') [67, 72, 76].forEach((m, i) => tone(mtof(m), t + i * 0.09, 0.3, 'square', 0.12));
  if (name === 'best') [72, 76, 79, 84, 88].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.35, 'square', 0.12));
  if (name === 'finish') [60, 64, 67, 72, 67, 72, 76].forEach((m, i) => tone(mtof(m), t + i * 0.11, 0.4, 'square', 0.13));
  if (name === 'boostStart') noiseHit(t, 0.4, 900, 0.35, sfxBus, 'bandpass');
  if (name === 'click') tone(1200, t, 0.05, 'square', 0.08);
}

// ---------- Musique : boucle synthwave originale (Am – F – C – G) ----------
const BPM = 112, STEP = 60 / BPM / 4;
const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
const ROOTS = [45, 41, 48, 43];
const LEAD = [ // 4 mesures x 16 doubles-croches, 0 = silence
  [76, 0, 0, 0, 74, 0, 72, 0, 0, 0, 69, 0, 72, 0, 0, 0],
  [72, 0, 0, 0, 69, 0, 0, 0, 65, 0, 67, 0, 69, 0, 0, 0],
  [67, 0, 0, 0, 72, 0, 0, 0, 76, 0, 79, 0, 76, 0, 0, 0],
  [74, 0, 0, 0, 0, 0, 71, 0, 74, 0, 0, 0, 79, 0, 0, 0],
];
let seq = null, step = 0, nextT = 0, intensity = 0;
let delay;

export function startMusic(level = 1) {
  if (!ctx) return;
  intensity = level;
  if (seq) return;
  delay = ctx.createDelay(); delay.delayTime.value = STEP * 3;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const dl = ctx.createGain(); dl.gain.value = 0.35;
  delay.connect(fb).connect(delay); delay.connect(dl).connect(musicBus);
  step = 0; nextT = ctx.currentTime + 0.1;
  seq = setInterval(schedule, 25);
}
export function setMusicIntensity(level) { intensity = level; }
export function stopMusic() { if (seq) { clearInterval(seq); seq = null; } }

function schedule() {
  while (nextT < ctx.currentTime + 0.12) {
    const bar = Math.floor(step / 16) % 4, s = step % 16, t = nextT;
    const chord = CHORDS[bar];
    // Basse en croches
    if (s % 2 === 0) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(ROOTS[bar] + (s % 8 === 6 ? 12 : 0));
      f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + STEP * 1.8);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + STEP * 1.9);
      o.connect(f).connect(g).connect(musicBus); o.start(t); o.stop(t + STEP * 2);
    }
    // Nappe au début de chaque mesure
    if (s === 0) for (const m of chord) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      f.type = 'lowpass'; f.frequency.value = 1300;
      const L = STEP * 16;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.025, t + 0.25); g.gain.setValueAtTime(0.025, t + L - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + L);
      o.connect(f).connect(g).connect(musicBus); o.start(t); o.stop(t + L + 0.05);
    }
    // Arpège
    if (intensity > 0) tone(mtof(chord[s % 3] + 12 + (s % 8 >= 4 ? 12 : 0)), t, STEP * 0.9, 'square', 0.03, delay);
    // Mélodie (en course)
    if (intensity > 1 && LEAD[bar][s]) tone(mtof(LEAD[bar][s]), t, STEP * 3.5, 'triangle', 0.09, musicBus), tone(mtof(LEAD[bar][s]), t, STEP * 3.5, 'triangle', 0.04, delay);
    // Batterie
    if (intensity > 0) {
      if (s % 4 === 0) tone(120, t, 0.22, 'sine', 0.55, musicBus, 0.3);
      if (s === 4 || s === 12) { noiseHit(t, 0.16, 1900, 0.28, musicBus); tone(190, t, 0.1, 'triangle', 0.12, musicBus, 0.7); }
      if (s % 2 === 1) noiseHit(t, 0.04, 8000, 0.07, musicBus, 'highpass');
    }
    nextT += STEP; step++;
  }
}
