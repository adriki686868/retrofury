// Son du jeu : effets 100 % synthétisés ;
// moteur selon le régime, crissements, herbe, boost, effets, boucles synthwave originales, et morceaux libres en fichiers (src/shared/music.js).
import { MUSIC_FILES, MENU_MUSIC, RACE_MUSIC, MAP_MUSIC, COMPOSED_RACE } from '../shared/music.js';
let ctx = null, master, musicBus, sfxBus, synBus;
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
  synBus = ctx.createGain(); synBus.connect(musicBus); // morceaux synthétisés (fondu séparé des fichiers)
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
  // Ambiances de carte : pluie, vent (rafales), mer, ville ; volumes réglés par setAmbience()
  const lfo = (g, rate, depth) => { const o = ctx.createOscillator(), d = ctx.createGain(); o.frequency.value = rate; d.gain.value = depth; o.connect(d).connect(g.gain); o.start(); };
  amb = { rain: loop('highpass', 1800, 0.4), rainLow: loop('lowpass', 260, 0.6), wind: loop('bandpass', 420, 1.8), sea: loop('lowpass', 520, 0.5), city: loop('lowpass', 160, 0.8) };
  const wf = amb.wind; // le vent siffle plus ou moins fort
  amb.windDrive = ctx.createGain(); amb.windDrive.gain.value = 0; amb.windDrive.connect(wf.gain);
  lfo(amb.windDrive, 0.13, 0.5);
  amb.seaDrive = ctx.createGain(); amb.seaDrive.gain.value = 0; amb.seaDrive.connect(amb.sea.gain);
  lfo(amb.seaDrive, 0.09, 0.6);
}
let amb = null, ambTarget = {};
const AMB_VOL = { rain: 0.16, rainLow: 0.12, wind: 0.14, sea: 0.1, city: 0.08 };
/** Ambiance sonore de la carte : { rain, wind, sea, city } entre 0 et 1. */
export function setAmbience(levels) { ambTarget = levels || {}; }

// Sons de moteur au choix (garage) : type et rapport de chaque oscillateur, régime de base et plage.
const ENGINE_SOUNDS = {
  v8: { base: 42, span: 170, oscs: [['sawtooth', 1, 0.25], ['square', 0.5, 0.35], ['sawtooth', 1.007, 0.25]], vol: 1 },
  v6: { base: 58, span: 200, oscs: [['sawtooth', 1, 0.28], ['square', 1.5, 0.18], ['sawtooth', 0.5, 0.22]], vol: 0.95 },
  turbo4: { base: 75, span: 240, oscs: [['square', 1, 0.22], ['triangle', 2, 0.2], ['sawtooth', 4.02, 0.06]], vol: 0.9 },
  v12: { base: 62, span: 260, oscs: [['sawtooth', 1, 0.2], ['sawtooth', 1.5, 0.16], ['sawtooth', 2.003, 0.14]], vol: 0.9 },
  flat6: { base: 66, span: 250, oscs: [['sawtooth', 1, 0.24], ['square', 1.5, 0.14], ['sawtooth', 3.01, 0.08]], vol: 0.92 },
  v10: { base: 70, span: 300, oscs: [['sawtooth', 1, 0.22], ['sawtooth', 2.5, 0.12], ['square', 1.25, 0.12]], vol: 0.88 },
  diesel: { base: 34, span: 120, oscs: [['square', 1, 0.3], ['sawtooth', 0.5, 0.34], ['square', 2.02, 0.08]], vol: 1 },
  f1: { base: 110, span: 420, oscs: [['sawtooth', 1, 0.2], ['sawtooth', 2, 0.14], ['square', 3.003, 0.07]], vol: 0.85 },
  electrique: { base: 140, span: 520, oscs: [['sine', 1, 0.5], ['sine', 2.01, 0.25], ['triangle', 3, 0.08]], vol: 0.75 },
};
let engId = 'v8', engCfg = ENGINE_SOUNDS.v8, engPitch = 1;
export function setEngine(id, pitch = 1) {
  engId = ENGINE_SOUNDS[id] ? id : 'v8'; engPitch = pitch;
  const b = ENGINE_SOUNDS[engId]; engCfg = { ...b, base: b.base * pitch, span: b.span * pitch };
  if (!eng) return;
  eng.oscs.forEach((o, i) => { const [type, mul, gain] = engCfg.oscs[i]; o.type = type; o.mul = mul; o.og.gain.value = gain; });
}
/** Petit aperçu du moteur au garage : montée en régime d'une seconde et demie. */
export function previewEngine(id, pitch = 1) {
  if (!ctx || !eng) return;
  setEngine(id, pitch);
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
  if (amb) {
    const L = { rain: ambTarget.rain, rainLow: ambTarget.rain, wind: ambTarget.wind, sea: ambTarget.sea, city: ambTarget.city };
    for (const k in AMB_VOL) amb[k].gain.setTargetAtTime(active ? (L[k] || 0) * AMB_VOL[k] : 0, t, 0.6);
    amb.windDrive.gain.setTargetAtTime(active ? (ambTarget.wind || 0) * AMB_VOL.wind : 0, t, 0.6);
  }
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

// Klaxon propre à chaque voiture : accord et durée selon le type de moteur, hauteur propre au modèle
const HORNS = {
  turbo4: { f: [560, 700], d: 0.28, w: 'square' }, electrique: { f: [640, 800], d: 0.22, w: 'triangle' },
  flat6: { f: [470, 590], d: 0.34, w: 'square' }, v6: { f: [440, 554], d: 0.36, w: 'square' },
  v8: { f: [350, 440], d: 0.45, w: 'sawtooth' }, v10: { f: [415, 523], d: 0.38, w: 'sawtooth' }, v12: { f: [392, 494, 587], d: 0.42, w: 'sawtooth' },
  diesel: { f: [220, 277, 330], d: 0.7, w: 'sawtooth' }, f1: { f: [880], d: 0.18, w: 'square' },
};
export function horn(type, pitch = 1) {
  if (!ctx) return;
  const h = HORNS[type] || HORNS.v8, t = ctx.currentTime;
  for (const f of h.f) { tone(f * pitch, t, h.d, h.w, 0.14 / h.f.length * 2); tone(f * pitch * 1.004, t, h.d, 'square', 0.05); }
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
  if (name === 'scrape') noiseHit(t, 0.12, 2600 + Math.random() * 1200, 0.16, sfxBus, 'bandpass'); // tôle qui frotte
  if (name === 'click') tone(1200, t, 0.05, 'square', 0.08);
}

// ---------- Musique : boucles synthwave originales (composées pour le jeu) ----------
// intensité 1 = menus (sans mélodie), 2 = course, 3 = dernier tour (mélodie doublée, charleston serré).
const SONGS = {
  menu: { bpm: 122, bass: '8th', drum: 'four', lead: 'triangle', arp: 'sine', menuLead: true,
    chords: [[65, 69, 72, 76], [64, 67, 71, 74], [62, 65, 69, 72], [60, 64, 67, 71]], roots: [41, 40, 38, 36],
    melody: [[72, 0, 76, 0, 79, 0, 76, 0, 72, 0, 0, 0, 76, 0, 77, 0], [76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 0, 0, 79, 0, 0, 0],
      [77, 0, 74, 0, 69, 0, 74, 0, 77, 0, 0, 0, 81, 0, 79, 0], [76, 0, 0, 0, 72, 0, 71, 0, 67, 0, 0, 0, 0, 0, 0, 0]] },
  rivage: { bpm: 132, bass: '8th', drum: 'four', lead: 'square', arp: 'triangle',
    chords: [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]], roots: [45, 41, 48, 43],
    melody: [[76, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0], [77, 0, 77, 0, 76, 0, 72, 0, 69, 0, 72, 0, 74, 0, 0, 0],
      [76, 0, 76, 0, 79, 0, 76, 0, 81, 0, 79, 0, 76, 0, 74, 0], [74, 0, 74, 0, 71, 0, 67, 0, 71, 0, 74, 0, 79, 0, 0, 0]] },
  soleil: { bpm: 138, bass: '8th', drum: 'four', lead: 'square', arp: 'triangle',
    chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], roots: [48, 43, 45, 41],
    melody: [[79, 0, 79, 76, 0, 76, 72, 0, 74, 0, 76, 0, 79, 0, 0, 0], [79, 0, 79, 74, 0, 74, 71, 0, 74, 0, 76, 0, 74, 0, 0, 0],
      [81, 0, 81, 76, 0, 76, 72, 0, 76, 0, 79, 0, 81, 0, 0, 0], [77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 72, 0, 67, 0, 0, 0]] },
  nuit: { bpm: 142, bass: '16th', drum: 'four', lead: 'sawtooth', arp: 'square',
    chords: [[62, 65, 69], [58, 62, 65], [60, 64, 67], [57, 60, 64]], roots: [38, 34, 36, 33],
    melody: [[74, 0, 77, 0, 81, 0, 77, 0, 74, 0, 77, 0, 81, 0, 82, 0], [82, 0, 81, 0, 77, 0, 74, 0, 70, 0, 74, 0, 77, 0, 0, 0],
      [79, 0, 76, 0, 72, 0, 76, 0, 79, 0, 84, 0, 79, 0, 76, 0], [76, 0, 72, 0, 69, 0, 72, 0, 76, 0, 0, 0, 74, 0, 72, 0]] },
  givre: { bpm: 130, bass: '8th', drum: 'four', lead: 'sine', arp: 'sine',
    chords: [[64, 67, 71], [60, 64, 67], [67, 71, 74], [62, 66, 69]], roots: [40, 36, 43, 38],
    melody: [[83, 0, 79, 0, 76, 0, 79, 0, 83, 0, 86, 0, 83, 0, 79, 0], [84, 0, 79, 0, 76, 0, 79, 0, 84, 0, 0, 0, 83, 0, 79, 0],
      [79, 0, 74, 0, 71, 0, 74, 0, 79, 0, 83, 0, 86, 0, 0, 0], [81, 0, 78, 0, 74, 0, 78, 0, 81, 0, 0, 0, 78, 0, 74, 0]] },
  mirage: { bpm: 134, bass: '8th', drum: 'four', lead: 'sawtooth', arp: 'triangle',
    chords: [[64, 68, 71], [65, 69, 72], [64, 68, 71], [62, 65, 69]], roots: [40, 41, 40, 38],
    melody: [[76, 0, 77, 0, 80, 0, 81, 0, 80, 0, 77, 0, 76, 0, 0, 0], [77, 0, 81, 0, 84, 0, 81, 0, 77, 0, 81, 0, 80, 0, 77, 0],
      [76, 0, 77, 0, 80, 0, 81, 0, 83, 0, 81, 0, 80, 0, 77, 0], [74, 0, 77, 0, 81, 0, 77, 0, 74, 0, 72, 0, 71, 0, 68, 0]] },
  // Morceaux de course plus outrun / darksynth (Adrien 13/12 : « plus rapide »), 148 à 160 bpm
  fureur: { bpm: 150, bass: '16th', drum: 'four', lead: 'sawtooth', arp: 'square',
    chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], roots: [45, 41, 43, 40],
    melody: [[81, 0, 0, 79, 0, 76, 0, 0, 74, 0, 76, 0, 79, 0, 81, 0], [77, 0, 0, 76, 0, 72, 0, 0, 69, 0, 72, 0, 77, 0, 76, 0],
      [79, 0, 0, 81, 0, 83, 0, 0, 86, 0, 83, 0, 79, 0, 76, 0], [76, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0, 0, 0, 0, 0]] },
  nocturne: { bpm: 156, bass: '16th', drum: 'four', lead: 'sawtooth', arp: 'square',
    chords: [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]], roots: [38, 34, 31, 33],
    melody: [[74, 0, 74, 0, 77, 0, 74, 0, 81, 0, 0, 0, 79, 0, 77, 0], [74, 0, 74, 0, 77, 0, 74, 0, 70, 0, 0, 0, 69, 0, 70, 0],
      [67, 0, 70, 0, 74, 0, 79, 0, 77, 0, 74, 0, 70, 0, 74, 0], [73, 0, 0, 0, 76, 0, 0, 0, 81, 0, 79, 0, 76, 0, 73, 0]] },
  vitesse: { bpm: 148, bass: '16th', drum: 'four', lead: 'square', arp: 'triangle',
    chords: [[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 63, 66]], roots: [40, 36, 38, 35],
    melody: [[79, 0, 78, 0, 76, 0, 71, 0, 76, 0, 78, 0, 79, 0, 83, 0], [84, 0, 83, 0, 79, 0, 76, 0, 79, 0, 0, 0, 76, 0, 72, 0],
      [74, 0, 78, 0, 81, 0, 78, 0, 86, 0, 0, 0, 81, 0, 78, 0], [78, 0, 0, 0, 75, 0, 0, 0, 71, 0, 75, 0, 78, 0, 0, 0]] },
  chrome: { bpm: 160, bass: '16th', drum: 'four', lead: 'sawtooth', arp: 'square',
    chords: [[60, 63, 67], [56, 60, 63], [55, 58, 63], [58, 62, 65]], roots: [36, 32, 39, 34],
    melody: [[84, 0, 0, 0, 82, 0, 79, 0, 75, 0, 79, 0, 82, 0, 0, 0], [80, 0, 0, 0, 79, 0, 75, 0, 72, 0, 75, 0, 79, 0, 0, 0],
      [79, 0, 82, 0, 87, 0, 82, 0, 79, 0, 75, 0, 79, 0, 82, 0], [82, 0, 0, 0, 77, 0, 0, 0, 74, 0, 77, 0, 82, 0, 0, 0]] },
};
let song = SONGS.menu, pendingSong = null, STEP = 60 / song.bpm / 4;
let seq = null, step = 0, nextT = 0, intensity = 0;
let delay;

/** Morceau à jouer : 'menu', 'rivage', 'soleil', 'nuit', 'givre', 'mirage' (changé à la mesure suivante). */
export function setSong(name) { const s2 = SONGS[name] || SONGS.rivage; if (s2 !== song) pendingSong = s2; }
export function startMusic(level = 1) {
  if (!ctx || fileCur || fading) return; // un fichier joue (ou un fondu est en cours) : pas de synthé par-dessus
  intensity = level;
  if (seq) return;
  synBus.gain.cancelScheduledValues(ctx.currentTime); synBus.gain.setValueAtTime(1, ctx.currentTime);
  if (pendingSong) { song = pendingSong; pendingSong = null; STEP = 60 / song.bpm / 4; }
  delay = ctx.createDelay(1); delay.delayTime.value = STEP * 3;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const dl = ctx.createGain(); dl.gain.value = 0.35;
  delay.connect(fb).connect(delay); delay.connect(dl).connect(synBus);
  step = 0; nextT = ctx.currentTime + 0.1;
  seq = setInterval(schedule, 25);
}
export function setMusicIntensity(level) { intensity = level; }
export function stopMusic() { if (seq) { clearInterval(seq); seq = null; } }

function schedule() {
  while (nextT < ctx.currentTime + 0.12) {
    if (pendingSong && step % 16 === 0) { song = pendingSong; pendingSong = null; STEP = 60 / song.bpm / 4; delay.delayTime.setValueAtTime(STEP * 3, nextT); step = 0; }
    const S = song, bar = Math.floor(step / 16) % 4, s = step % 16, t = nextT;
    const chord = S.chords[bar], hot = intensity > 2;
    // Basse
    const bassHit = S.bass === '16th' ? true : S.bass === 'half' ? s % 8 === 0 : s % 2 === 0;
    if (bassHit) {
      const len = S.bass === 'half' ? STEP * 7.5 : S.bass === '16th' ? STEP * 0.95 : STEP * 1.9;
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(S.roots[bar] + (S.bass !== 'half' && s % 8 === 6 ? 12 : 0));
      f.type = 'lowpass'; f.frequency.setValueAtTime(hot ? 1300 : 900, t); f.frequency.exponentialRampToValueAtTime(180, t + len * 0.95);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(S.bass === '16th' ? 0.16 : 0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f).connect(g).connect(synBus); o.start(t); o.stop(t + len + 0.05);
    }
    // Nappe au début de chaque mesure
    if (s === 0) for (const m of chord) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      f.type = 'lowpass'; f.frequency.value = S === SONGS.givre ? 900 : 1300;
      const L = STEP * 16, v = 0.075 / chord.length;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.25); g.gain.setValueAtTime(v, t + L - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + L);
      o.connect(f).connect(g).connect(synBus); o.start(t); o.stop(t + L + 0.05);
    }
    // Arpège
    if (intensity > 0 && (S.drum !== 'soft' || s % 2 === 0)) tone(mtof(chord[s % chord.length] + 12 + (s % 8 >= 4 ? 12 : 0)), t, STEP * 0.9, S.arp, S.arp === 'sine' ? 0.05 : 0.03, delay);
    // Mélodie (en course), doublée à l'octave au dernier tour
    const n = S.melody[bar][s];
    if ((intensity > 1 || (S.menuLead && intensity > 0)) && n) {
      let gap = 1; while (gap < 4 && !S.melody[(bar + Math.floor((s + gap) / 16)) % 4][(s + gap) % 16]) gap++; // note tenue jusqu'à la suivante
      const lv = (S.lead === 'sawtooth' ? 0.06 : S.lead === 'sine' ? 0.11 : 0.08) * (S.menuLead ? 0.7 : 1), d = STEP * (gap - 0.1);
      tone(mtof(n), t, d, S.lead, lv, synBus); tone(mtof(n), t, d, S.lead, lv * 0.45, delay);
      if (hot) tone(mtof(n + 12), t, d, 'triangle', lv * 0.5, synBus);
    }
    // Batterie
    if (intensity > 0) {
      const soft = S.drum === 'soft';
      const kick = S.drum === 'half' ? s === 0 || s === 10 : s % 4 === 0;
      if (kick) tone(120, t, 0.22, 'sine', soft ? 0.3 : 0.55, synBus, 0.3);
      const snare = S.drum === 'half' ? s === 8 : s === 4 || s === 12;
      if (snare && !soft) { noiseHit(t, 0.16, 1900, 0.28, synBus); tone(190, t, 0.1, 'triangle', 0.12, synBus, 0.7); }
      if (hot ? true : s % 2 === 1) noiseHit(t, 0.04, 8000, soft ? 0.04 : hot && s % 2 === 0 ? 0.05 : 0.07, synBus, 'highpass');
      if (hot && bar === 3 && s >= 12) noiseHit(t, 0.08, 1700, 0.12 + (s - 12) * 0.04, synBus); // roulement avant la boucle
    }
    nextT += STEP; step++;
  }
}

// ---------- Musique en fichiers + enchaînements (menu en boucle, fondu au départ, morceau au hasard par course) ----------
let fileCur = null, fading = false, where = null, lastRace = null, fadeTimer = 0;
const FADE_OUT = 1.8, END_FADE = 10;

function fileVoice(id, loop) {
  const m = MUSIC_FILES[id], el = new Audio();
  el.src = m.file; el.loop = false; el.preload = 'auto';
  const src = ctx.createMediaElementSource(el), g = ctx.createGain();
  g.gain.value = 0; src.connect(g).connect(musicBus);
  const v = { id, el, src, g, vol: m.gain ?? 1, endFade: false };
  // Fin du morceau (Adrien 13/12) : fondu progressif sur les 10 dernières secondes, puis il reprend en fondu d'entrée
  el.addEventListener('timeupdate', () => {
    if (v.endFade || fileCur !== v || !(el.duration > 20)) return;
    const left = el.duration - el.currentTime;
    if (left > END_FADE) return;
    v.endFade = true;
    const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.3, left));
  });
  el.addEventListener('ended', () => {
    if (fileCur !== v || !loop) return;
    v.endFade = false; el.currentTime = 0;
    el.play().then(() => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v.vol, t + 2); }).catch(() => {});
  });
  return v;
}
function killVoice(v) { try { v.el.pause(); v.src.disconnect(); v.el.removeAttribute('src'); v.el.load(); } catch { /* ignoré */ } }
function playFile(id, loop, fadeIn, onFail) {
  const v = fileVoice(id, loop); fileCur = v;
  v.el.onerror = () => { if (fileCur === v) { fileCur = null; killVoice(v); onFail(); } };
  v.el.play().then(() => { const t = ctx.currentTime; v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.vol, t + fadeIn); })
    .catch(() => { if (fileCur === v) { fileCur = null; killVoice(v); onFail(); } });
}
/** Coupe en fondu tout ce qui joue (fichier et synthé), puis appelle next. */
function fadeAll(sec, next) {
  clearTimeout(fadeTimer);
  const t = ctx.currentTime;
  if (fileCur) { const v = fileCur; fileCur = null; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + sec); setTimeout(() => killVoice(v), sec * 1000 + 150); }
  if (seq) { synBus.gain.cancelScheduledValues(t); synBus.gain.setValueAtTime(synBus.gain.value, t); synBus.gain.linearRampToValueAtTime(0, t + sec); }
  fading = true;
  fadeTimer = setTimeout(() => { fading = false; stopMusic(); next(); }, sec * 1000 + 50);
}
function synthNow(name, level) { song = SONGS[name] || SONGS.nuit; pendingSong = null; STEP = 60 / song.bpm / 4; startMusic(level); }

/** Musique des menus : en boucle, ne redémarre pas si elle joue déjà. */
export function menuMusic() {
  if (!ctx) return;
  if (where === 'menu' && (fileCur || seq || fading)) { if (seq) intensity = 1; return; }
  where = 'menu';
  const go = () => { if (where !== 'menu') return; if (MENU_MUSIC && MUSIC_FILES[MENU_MUSIC]) playFile(MENU_MUSIC, true, 1.2, () => synthNow('menu', 1)); else synthNow('menu', 1); };
  if (fileCur || seq) fadeAll(0.8, go); else { clearTimeout(fadeTimer); fading = false; go(); }
}
/** Départ d'une course : la musique du menu part en fondu, puis un morceau tiré au hasard démarre. */
export function raceMusic(trackId, onlyIfIdle = false) {
  if (!ctx) return;
  if (onlyIfIdle && where === 'race') return;
  where = 'race';
  const pool = MAP_MUSIC[trackId]?.length ? MAP_MUSIC[trackId].map((id) => ({ id })) :
    [...RACE_MUSIC.filter((id) => MUSIC_FILES[id]).map((id) => ({ id })), ...COMPOSED_RACE.map((s) => ({ syn: s }))];
  const choices = pool.length > 1 ? pool.filter((p) => (p.id || p.syn) !== lastRace) : pool;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  lastRace = pick.id || pick.syn;
  const go = () => { if (where !== 'race') return; if (pick.id) playFile(pick.id, true, 0.4, () => synthNow('nuit', 2)); else synthNow(pick.syn, 2); };
  if (fileCur || seq) fadeAll(FADE_OUT, go); else go();
}
/** Relance la musique si rien ne joue (premier clic : le navigateur n'autorise le son qu'après une action). */
export function ensureMusic() { if (ctx && !fileCur && !seq && !fading) { if (where === 'race') synthNow(lastRace && SONGS[lastRace] ? lastRace : 'nuit', 2); else { where = null; menuMusic(); } } }
