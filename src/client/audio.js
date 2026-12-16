// Son du jeu.
// Moteur : synthétisé cylindre par cylindre (engineWorklet.js, réglages dans engineSounds.js), mêlé à de vraies
// boucles enregistrées (assets/sfx, CC0 / CC-BY) ; crissements, chocs et tôle à partir d'enregistrements libres ;
// boost, vent, roulement, ambiances et musique synthétisés ; morceaux libres en fichiers (src/shared/music.js).
import { MUSIC_FILES, MENU_MUSIC, RACE_MUSIC, MAP_MUSIC, COMPOSED_RACE, radioTracks, availableRadios } from '../shared/music.js';
import { ENGINE_SOUNDS, engineCfg, realRpm } from './engineSounds.js';
let ctx = null, warpLp = null, master, mainBus, musicBus, sfxBus, synBus, engBus;
let eng = null, skidG, grassG, boostG, boostBus, windG, rollG;
let noiseBuf;

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Fichiers de sons (assets/sfx) ----------
const SFX_FILES = ['six_idle', 'six_load', 'v6_idle', 'v6_load', 'v8_idle', 'v8_load', 'skid', 'scrape_grains',
  ...[0, 1, 2, 3].flatMap((i) => [`crash_heavy${i}`, `crash_med${i}`, `crash_light${i}`])];
const bufs = {};
let sfxLoading = null;
function loadSfx() {
  if (sfxLoading) return sfxLoading;
  const base = new URL('../../assets/sfx/', import.meta.url);
  sfxLoading = Promise.all(SFX_FILES.map((n) => fetch(new URL(n + '.wav', base)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n))))
    .then((a) => ctx.decodeAudioData(a)).then((b) => { bufs[n] = b; }).catch(() => { /* son absent : la synthèse prend le relais */ })))
    .then(() => { startRec(); startSkid(); });
  return sfxLoading;
}
function loopSrc(buf, dest) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(ctx.currentTime, Math.random() * buf.duration); return s;
}

export function initAudio(vol) {
  if (vol?.radio && !ctx) radioId = vol.radio; // radio choisie (Réglages > Son)
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -14; master.ratio.value = 4;
  master.connect(ctx.destination);
  warpLp = ctx.createBiquadFilter(); warpLp.type = 'lowpass'; warpLp.frequency.value = 20000; warpLp.Q.value = 0.7; warpLp.connect(master); // temps tordu : son étouffé
  mainBus = ctx.createGain(); mainBus.connect(warpLp); // volume global (Réglages > Son), avant le compresseur
  musicBus = ctx.createGain(); sfxBus = ctx.createGain();
  engBus = ctx.createGain(); // bruit du moteur : réglage à part (Réglages > Son)
  musicBus.connect(mainBus); sfxBus.connect(mainBus); engBus.connect(mainBus);
  synBus = ctx.createGain(); synBus.connect(musicBus); // morceaux synthétisés (fondu séparé des fichiers)
  setVolumes(vol.music, vol.sfx, vol.engine, vol.volume);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Sortie moteur commune (synthèse + enregistrements), légèrement baissée pendant le boost
  const engOut = ctx.createGain(); engOut.connect(engBus);
  // Moteur de secours (navigateur sans AudioWorklet) : 3 oscillateurs + saturation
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
  shaper.connect(lp).connect(g).connect(engOut);
  eng = { oscs, lp, g, out: engOut, node: null, rec: null, recLp: ctx.createBiquadFilter(), free: 0, lastR: 0, lastBoost: false };
  eng.recLp.type = 'lowpass'; eng.recLp.frequency.value = 5000; eng.recLp.connect(engOut);
  if (ctx.audioWorklet && window.AudioWorkletNode) {
    ctx.audioWorklet.addModule(new URL('./engineWorklet.js', import.meta.url)).then(() => {
      const n = new AudioWorkletNode(ctx, 'rf-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { cfg, reset: true } });
      n.connect(engOut); eng.node = n; g.gain.value = 0; oscs.forEach((o) => o.stop());
      setEngine(engId, engPitch);
    }).catch(() => { /* on garde le moteur de secours */ });
  }
  setEngine(engId, engPitch);

  const loop = (type, f, q, dest = sfxBus) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gg = ctx.createGain(); gg.gain.value = 0;
    src.connect(fl).connect(gg).connect(dest); src.start();
    gg.filter = fl;
    return gg;
  };
  skidG = loop('bandpass', 1500, 1.4);
  grassG = loop('lowpass', 380, 0.7);
  windG = loop('bandpass', 700, 0.45); // vent de la vitesse
  rollG = loop('lowpass', 220, 0.7);   // roulement des pneus sur l'asphalte
  // Boost : grondement de réacteur (souffle grave + chuintement aigu qui palpite) et sifflement de turbine
  boostBus = ctx.createGain(); boostBus.gain.value = 0; boostBus.connect(sfxBus);
  const roar = loop('lowpass', 700, 0.8, boostBus), hiss = loop('bandpass', 2600, 0.9, boostBus);
  roar.gain.value = 0.55; hiss.gain.value = 0.22;
  const flut = ctx.createOscillator(), fd = ctx.createGain(); flut.frequency.value = 11; fd.gain.value = 0.12; flut.connect(fd).connect(hiss.gain); flut.start();
  const tur = ctx.createOscillator(), tg = ctx.createGain(); tur.type = 'sawtooth'; tur.frequency.value = 1400;
  const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 2200; tf.Q.value = 3; tg.gain.value = 0.05;
  tur.connect(tf).connect(tg).connect(boostBus); tur.start();
  boostG = { bus: boostBus, tur };
  // Ambiances de carte : pluie, vent (rafales), mer, ville ; volumes réglés par setAmbience()
  const lfo = (g, rate, depth) => { const o = ctx.createOscillator(), d = ctx.createGain(); o.frequency.value = rate; d.gain.value = depth; o.connect(d).connect(g.gain); o.start(); };
  amb = { rain: loop('highpass', 1800, 0.4), rainLow: loop('lowpass', 260, 0.6), wind: loop('bandpass', 420, 1.8), sea: loop('lowpass', 520, 0.5), city: loop('lowpass', 160, 0.8) };
  const wf = amb.wind; // le vent siffle plus ou moins fort
  amb.windDrive = ctx.createGain(); amb.windDrive.gain.value = 0; amb.windDrive.connect(wf.gain);
  lfo(amb.windDrive, 0.13, 0.5);
  amb.seaDrive = ctx.createGain(); amb.seaDrive.gain.value = 0; amb.seaDrive.connect(amb.sea.gain);
  lfo(amb.seaDrive, 0.09, 0.6);
  loadSfx();
}
let amb = null, ambTarget = {};
const AMB_VOL = { rain: 0.16, rainLow: 0.12, wind: 0.14, sea: 0.1, city: 0.08 };
/** Ambiance sonore de la carte : { rain, wind, sea, city } entre 0 et 1. */
export function setAmbience(levels) { ambTarget = levels || {}; }

// Moteur de secours (sans AudioWorklet) : type et rapport de chaque oscillateur
const LEGACY = {
  v8: [42, 170, [['sawtooth', 1, 0.25], ['square', 0.5, 0.35], ['sawtooth', 1.007, 0.25]]], v6: [58, 200, [['sawtooth', 1, 0.28], ['square', 1.5, 0.18], ['sawtooth', 0.5, 0.22]]],
  turbo4: [75, 240, [['square', 1, 0.22], ['triangle', 2, 0.2], ['sawtooth', 4.02, 0.06]]], v12: [62, 260, [['sawtooth', 1, 0.2], ['sawtooth', 1.5, 0.16], ['sawtooth', 2.003, 0.14]]],
  flat6: [66, 250, [['sawtooth', 1, 0.24], ['square', 1.5, 0.14], ['sawtooth', 3.01, 0.08]]], v10: [70, 300, [['sawtooth', 1, 0.22], ['sawtooth', 2.5, 0.12], ['square', 1.25, 0.12]]],
  diesel: [34, 120, [['square', 1, 0.3], ['sawtooth', 0.5, 0.34], ['square', 2.02, 0.08]]], f1: [110, 420, [['sawtooth', 1, 0.2], ['sawtooth', 2, 0.14], ['square', 3.003, 0.07]]],
  electrique: [140, 520, [['sine', 1, 0.5], ['sine', 2.01, 0.25], ['triangle', 3, 0.08]]],
};
let engId = 'v8', engPitch = 1, cfg = engineCfg('v8');
export function setEngine(id, pitch = 1) {
  engId = ENGINE_SOUNDS[id] ? id : 'v8'; engPitch = pitch; cfg = engineCfg(engId, pitch);
  if (!eng) return;
  if (eng.node) eng.node.port.postMessage({ cfg, reset: true });
  else { const L = LEGACY[engId]; eng.oscs.forEach((o, i) => { const [type, mul, gain] = L[2][i]; o.type = type; o.mul = mul; o.og.gain.value = gain; }); }
  startRec();
}
/** Couche enregistrée : une boucle au ralenti et une en charge, accélérées selon le régime. */
function startRec() {
  if (!eng) return;
  if (eng.rec) { const old = eng.rec, t = ctx.currentTime; for (const v of [old.i, old.l]) { v.g.gain.setTargetAtTime(0, t, 0.05); v.s.stop(t + 0.3); } eng.rec = null; }
  const R = cfg.rec; if (!R || !bufs[R.idle] || !bufs[R.load]) return;
  const voice = (name) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(eng.recLp); return { g, s: loopSrc(bufs[name], g) }; };
  eng.rec = { i: voice(R.idle), l: voice(R.load) };
}
function startSkid() {
  if (!bufs.skid || skidG.rec) return;
  const g = ctx.createGain(); g.gain.value = 0; g.connect(sfxBus);
  skidG.rec = { g, s: loopSrc(bufs.skid, g) };
}
/** Pilote le moteur : régime réel (tr/min), charge 0-1, volume 0-1. */
function driveEngine(rpmR, load, vol, t) {
  if (eng.node) eng.node.port.postMessage({ rpm: rpmR, load, gain: vol * 0.8 });
  else {
    const L = LEGACY[engId], x = clamp((rpmR - cfg.idle) / (cfg.red - cfg.idle), 0, 1), f = (L[0] + x * L[1]) * engPitch;
    for (const o of eng.oscs) o.frequency.setTargetAtTime(f * o.mul, t, 0.03);
    eng.lp.frequency.setTargetAtTime(500 + x * 2400 + load * 900, t, 0.05);
    eng.g.gain.setTargetAtTime(vol * (0.1 + load * 0.09), t, 0.08);
  }
  if (eng.rec) {
    const R = cfg.rec, ri = rpmR / (R.ri * engPitch), rl = rpmR / (R.rl * engPitch);
    const fade = (r) => clamp(1.4 - 0.42 * r, 0.12, 1); // trop accélérée, la boucle sonne faux : la synthèse prend le dessus
    eng.rec.i.s.playbackRate.setTargetAtTime(clamp(ri, 0.5, 4), t, 0.03); eng.rec.l.s.playbackRate.setTargetAtTime(clamp(rl, 0.5, 4), t, 0.03);
    eng.rec.i.g.gain.setTargetAtTime(vol * R.mix * 0.28 * (1 - load) * fade(ri), t, 0.06);
    eng.rec.l.g.gain.setTargetAtTime(vol * R.mix * 0.5 * load * fade(rl), t, 0.06);
    eng.recLp.frequency.setTargetAtTime(2200 + load * 3500, t, 0.08);
  }
}
let preview = 0;
/** Aperçu du moteur au garage : ralenti, coup de gaz, montée haute, lever de pied (pétarades), retour au ralenti. */
export function previewEngine(id, pitch = 1) {
  if (!ctx || !eng) return;
  setEngine(id, pitch);
  clearInterval(preview);
  const t0 = performance.now(), c = cfg;
  preview = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    let r = c.idle, l = 0, v = 1;
    if (t < 0.5) r = c.idle;
    else if (t < 0.75) { l = 1; r = c.idle + (c.red * 0.55 - c.idle) * (t - 0.5) / 0.25; }
    else if (t < 1.1) { r = c.red * 0.55 - (c.red * 0.55 - c.idle * 1.3) * (t - 0.75) / 0.35; }
    else if (t < 1.65) { l = 1; r = c.idle * 1.3 + (c.red * 0.96 - c.idle * 1.3) * (t - 1.1) / 0.55; }
    else if (t < 1.9) { const cutNow = Math.floor(t * 24) % 2 === 1; l = cutNow ? 0 : 1; r = c.red * (cutNow ? 0.94 : 0.97); } // rupteur
    else if (t < 3.0) { r = c.red * 0.95 - (c.red * 0.95 - c.idle) * Math.min(1, (t - 1.9) / 1.0); }
    else { r = c.idle; v = Math.max(0, 1 - (t - 3.0) / 0.4); }
    driveEngine(r, l, v, ctx.currentTime);
    if (t > 3.5) { clearInterval(preview); preview = 0; driveEngine(c.idle, 0, 0, ctx.currentTime); }
  }, 16);
}

export function setVolumes(music, sfx, engine = 0.15, volume = 1) {
  if (!ctx) return;
  mainBus.gain.value = volume; // multiplie tous les autres volumes
  musicBus.gain.value = music * 0.55;
  sfxBus.gain.value = sfx;
  engBus.gain.value = engine;
}

/** Appelé à chaque image avec l'état de la voiture du joueur. */
export function updateCarAudio({ rpm, throttle, slip, offroad, boosting, speed, active }) {
  if (!ctx) return;
  if (preview && !active) return; // l'aperçu du garage joue
  if (preview) { clearInterval(preview); preview = 0; }
  const t = ctx.currentTime, sp = Math.abs(speed || 0);
  // régime réel : à l'arrêt on fait monter le moteur « dans le vide », sinon il suit la boîte de vitesses
  let rpmR;
  if (sp < 1.2) { const tgt = throttle > 0.05 ? 0.15 + throttle * 0.6 : 0; eng.free += (tgt - eng.free) * (tgt > eng.free ? 0.09 : 0.05); rpmR = cfg.idle + (cfg.red - cfg.idle) * eng.free; }
  else { rpmR = realRpm(cfg, rpm); eng.free = clamp((rpmR - cfg.idle) / (cfg.red - cfg.idle), 0, 1); }
  // passage de rapport : le régime chute d'un coup -> coupure d'allumage brève (et parfois une pétarade)
  if (active && sp > 3 && eng.lastR - rpm > 0.2 && eng.node) eng.node.port.postMessage({ shift: true });
  eng.lastR = rpm;
  const load = active ? (boosting ? 1 : clamp(throttle, 0, 1)) : 0;
  driveEngine(rpmR, load, active ? 1 : 0, t);
  // crissements : vraie boucle enregistrée (plus aiguë quand ça glisse fort) + un peu de souffle filtré
  const sk = active && !offroad ? clamp((slip - 3.5) / 7, 0, 1) : 0;
  skidG.gain.setTargetAtTime(sk * (skidG.rec ? 0.07 : 0.22), t, 0.05);
  if (skidG.rec) { skidG.rec.g.gain.setTargetAtTime(sk * 0.42 * clamp(sp / 18, 0.3, 1), t, 0.05); skidG.rec.s.playbackRate.setTargetAtTime(0.88 + sk * 0.22 + clamp(sp / 90, 0, 0.12), t, 0.1); }
  grassG.gain.setTargetAtTime(active && offroad ? Math.min(1, sp / 25) * 0.5 : 0, t, 0.08);
  // vent et roulement : on sent la vitesse
  const v = clamp(sp / 75, 0, 1.2);
  windG.gain.setTargetAtTime(active ? v * v * 0.07 : 0, t, 0.2); windG.filter.frequency.setTargetAtTime(500 + v * 900, t, 0.3);
  rollG.gain.setTargetAtTime(active && !offroad ? Math.min(1, sp / 30) * 0.05 : 0, t, 0.15); rollG.filter.frequency.setTargetAtTime(150 + v * 200, t, 0.3);
  // boost : grondement + turbine qui monte avec la vitesse ; le moteur passe un peu derrière
  const on = active && boosting;
  boostG.bus.gain.setTargetAtTime(on ? 0.32 : 0, t, on ? 0.05 : 0.18);
  boostG.tur.frequency.setTargetAtTime(1100 + v * 1400, t, 0.2);
  eng.out.gain.setTargetAtTime(on ? 0.82 : 1, t, 0.1);
  if (eng.lastBoost && !on && active) boostEnd();
  eng.lastBoost = on;
  if (amb) {
    const L = { rain: ambTarget.rain, rainLow: ambTarget.rain, wind: ambTarget.wind, sea: ambTarget.sea, city: ambTarget.city };
    for (const k in AMB_VOL) amb[k].gain.setTargetAtTime(active ? (L[k] || 0) * AMB_VOL[k] : 0, t, 0.6);
    amb.windDrive.gain.setTargetAtTime(active ? (ambTarget.wind || 0) * AMB_VOL.wind : 0, t, 0.6);
  }
}

// ---------- Moteurs des adversaires proches (3 au plus) : distance, côté gauche/droite, effet Doppler ----------
const OPP_MAX = 3, OPP_RANGE = 85, SOUND_SPEED = 343, DOPPLER = 1.5; // effet un peu exagéré, plus lisible en jeu
const opp = [];
function oppVoice() {
  if (!eng?.node || opp.length >= OPP_MAX) return null;
  const n = new AudioWorkletNode(ctx, 'rf-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { cfg, reset: true } });
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 6000;
  n.connect(lp).connect(g); if (pan) g.connect(pan).connect(engBus); else g.connect(engBus);
  const v = { n, g, lp, pan, key: null, dop: 1, load: 0, lastSp: 0, lastD: 1e9, closing: false };
  opp.push(v); return v;
}
/**
 * Appelé à chaque image. list : [{ key, eng: { id, pitch }, rpm (régime du jeu), dx, dz (position relative),
 * rvx, rvz (vitesse relative), speed, boosting }], hx/hz = direction de l'auditeur, dt en secondes.
 */
export function updateOpponents(list, hx, hz, dt, active) {
  if (!ctx || !eng?.node) return;
  const t = ctx.currentTime;
  const near = active ? list.map((o) => ({ ...o, d: Math.hypot(o.dx, o.dz) })).filter((o) => o.d < OPP_RANGE).sort((a, b) => a.d - b.d).slice(0, OPP_MAX) : [];
  // on garde la même voix pour la même voiture (pas de saut de son)
  for (const v of opp) if (!near.some((o) => o.key === v.key)) { v.key = null; v.g.gain.setTargetAtTime(0, t, 0.15); v.n.port.postMessage({ gain: 0 }); }
  for (const o of near) {
    let v = opp.find((x) => x.key === o.key);
    if (!v) {
      v = opp.find((x) => x.key == null) || oppVoice(); if (!v) continue;
      v.key = o.key; v.c = engineCfg(o.eng.id, o.eng.pitch); v.lastSp = o.speed; v.lastD = o.d; v.dop = 1;
      v.n.port.postMessage({ cfg: v.c, reset: true });
    }
    const d = Math.max(0.5, o.d), ux = o.dx / d, uz = o.dz / d;
    // Doppler : la voiture qui arrive sonne plus aigu, celle qui s'éloigne plus grave
    const vr = o.rvx * ux + o.rvz * uz; // > 0 : elle s'éloigne
    const dop = clamp(SOUND_SPEED / (SOUND_SPEED + vr * DOPPLER), 0.78, 1.28);
    v.dop += (dop - v.dop) * Math.min(1, dt * 12);
    // charge estimée : elle accélère ou elle boost
    const acc = (o.speed - v.lastSp) / Math.max(dt, 1e-3); v.lastSp = o.speed;
    v.load += ((o.boosting || acc > 1.5 ? 1 : acc > -1 ? 0.55 : 0.05) - v.load) * Math.min(1, dt * 6);
    const rpmR = o.speed < 1.2 ? v.c.idle * 1.15 : realRpm(v.c, o.rpm);
    const vol = 1 / (1 + (d / 7) ** 1.6);
    v.n.port.postMessage({ rpm: rpmR * v.dop, load: v.load, gain: 0.8 });
    v.g.gain.setTargetAtTime(vol * 0.85, t, 0.05);
    v.lp.frequency.setTargetAtTime(Math.max(900, 16000 / (1 + d / 10)), t, 0.08);
    if (v.pan) v.pan.pan.setTargetAtTime(clamp(ux * -hz + uz * hx, -1, 1) * 0.8 * Math.min(1, d / 4), t, 0.05); // droite = (-cos h, sin h) (braquer + = à gauche)
    // souffle du dépassement : la voiture passe tout près puis s'éloigne
    if (v.closing && o.d > v.lastD && v.lastD < 7 && Math.hypot(o.rvx, o.rvz) > 6) noiseHit(t, 0.5, 900, 0.1 * Math.min(1, Math.hypot(o.rvx, o.rvz) / 25), sfxBus, 'bandpass', 280);
    v.closing = o.d < v.lastD; v.lastD = o.d;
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
function noiseHit(start, dur, freq, vol, bus = sfxBus, type = 'bandpass', toFreq = 0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, start);
  if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(bus); s.start(start, Math.random()); s.stop(start + dur + 0.05);
}
/** Joue un son enregistré (variation de hauteur légère pour ne jamais entendre deux fois le même). */
function play(name, vol, rate = 1, offset = 0, dur) {
  const b = bufs[name]; if (!b) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  g.gain.value = vol; s.connect(g).connect(sfxBus); s.start(ctx.currentTime, offset, dur);
  return true;
}
const pick = (n) => Math.floor(Math.random() * n);
/** Fin du boost : la flamme retombe (souffle descendant) et l'échappement claque deux ou trois fois. */
function boostEnd() {
  const t = ctx.currentTime;
  noiseHit(t, 0.55, 3200, 0.16, sfxBus, 'bandpass', 500);
  if (eng.node) [0.05, 0.16, 0.24].slice(0, 2 + pick(2)).forEach((d) => setTimeout(() => eng.node && eng.node.port.postMessage({ pop: 0.9 + Math.random() * 0.5 }), d * 1000));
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
/** Effets ponctuels. Pour 'hit', k = force du choc (0 léger à 1 violent ; absent = moyen). */
export function sfx(name, k) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (name === 'count') tone(440, t, 0.25, 'square', 0.18);
  if (name === 'go') tone(880, t, 0.6, 'square', 0.2);
  if (name === 'pickup') [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.045, 0.14, 'triangle', 0.2));
  // Ère dimensionnelle : cristal d'antimatière (arpège descendant cristallin), allumage, annihilation, faille
  if (name === 'warpOut') { noiseHit(t, 0.5, 300, 0.22, sfxBus, 'bandpass', 6000); tone(mtof(43), t, 0.4, 'sine', 0.3, sfxBus, 3); } // sortie du puits : tout repart d'un coup
  if (name === 'mirror') { noiseHit(t, 0.9, 600, 0.18, sfxBus, 'bandpass', 5000); [91, 86, 79, 74].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.3, 'sine', 0.07)); } // bascule dans l'univers miroir
  if (name === 'pulse') { tone(50, t, 0.3, 'sine', 0.3); tone(mtof(93), t, 0.08, 'sine', 0.05); } // battement du pulsar
  if (name === 'pulseOn') { tone(50, t, 0.35, 'sine', 0.36); [79, 86, 91].forEach((m, i) => tone(mtof(m), t + i * 0.04, 0.18, 'triangle', 0.12)); } // sur le faisceau : plein de boost
  if (name === 'anti') [88, 83, 79, 76].forEach((m, i) => tone(mtof(m), t + i * 0.05, 0.22, 'sine', 0.18));
  if (name === 'antiOn') { tone(55, t, 0.7, 'sawtooth', 0.22, sfxBus, 0.3); [48, 55, 60, 67, 72].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.5, 'triangle', 0.14)); }
  if (name === 'annihil') { noiseHit(t, 0.9, 200, 0.7, sfxBus, 'lowpass', 900); tone(40, t, 1.2, 'sine', 0.5, sfxBus, 0.6); [84, 77, 70, 63, 56].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.3, 'square', 0.08)); }
  if (name === 'warp') { tone(220, t, 0.35, 'sine', 0.25, sfxBus, 0.4); tone(880, t + 0.05, 0.3, 'triangle', 0.12); }
  if (name === 'hit') {
    const f = k == null ? 0.5 : clamp(k, 0, 1), tier = f < 0.34 ? 'light' : f < 0.7 ? 'med' : 'heavy';
    if (play(`crash_${tier}${pick(4)}`, 0.45 + f * 0.5, tier === 'heavy' ? 0.95 : 1)) {
      tone(70, t, 0.18 + f * 0.2, 'sine', 0.2 + f * 0.35, sfxBus, 0.45); // le coup sourd qu'on sent dans le volant
      if (tier === 'heavy') setTimeout(() => play(`crash_light${pick(4)}`, 0.25, 1.15), 70 + pick(80)); // débris
    } else { noiseHit(t, 0.18, 300, 0.5, sfxBus, 'lowpass'); tone(90, t, 0.15, 'sine', 0.4, sfxBus, 0.5); }
  }
  if (name === 'lap') [67, 72, 76].forEach((m, i) => tone(mtof(m), t + i * 0.09, 0.3, 'square', 0.12));
  if (name === 'best') [72, 76, 79, 84, 88].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.35, 'square', 0.12));
  if (name === 'finish') [60, 64, 67, 72, 67, 72, 76].forEach((m, i) => tone(mtof(m), t + i * 0.11, 0.4, 'square', 0.13));
  if (name === 'boostStart') {
    // allumage : « vouf » grave, langue de flamme qui claque, turbine qui monte
    tone(75, t, 0.4, 'sine', 0.38, sfxBus, 0.5);
    noiseHit(t, 0.32, 400, 0.4, sfxBus, 'lowpass', 2200);
    noiseHit(t + 0.02, 0.16, 5000, 0.12, sfxBus, 'highpass');
    tone(500, t, 0.6, 'sawtooth', 0.035, sfxBus, 3.2);
    if (eng?.node) eng.node.port.postMessage({ pop: 1.1 });
  }
  if (name === 'scrape') { // tôle qui frotte : grains de métal enregistrés tirés au hasard + chuintement
    if (bufs.scrape_grains) play('scrape_grains', 0.22, 0.8 + Math.random() * 0.5, pick(8) * 0.15, 0.13);
    noiseHit(t, 0.12, 2600 + Math.random() * 1200, bufs.scrape_grains ? 0.07 : 0.16, sfxBus, 'bandpass');
  }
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
let seq = null, step = 0, nextT = 0, intensity = 0, stepDir = 1; // stepDir -1 : univers miroir, le synthé joue à rebours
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
    const S = song, st = ((step % 64) + 64) % 64, bar = Math.floor(st / 16), s = st % 16, t = nextT;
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
    nextT += STEP; step += stepDir;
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
  const v = { id, el, src, g, vol: m.gain ?? 1, endFade: false, radio: loop === 'radio' };
  // Fin du morceau (Adrien 13/12) : fondu progressif sur les 10 dernières secondes, puis il reprend en fondu d'entrée
  el.addEventListener('timeupdate', () => {
    if (v.endFade || fileCur !== v || !(el.duration > 20)) return;
    const left = el.duration - el.currentTime;
    if (left > END_FADE) return;
    v.endFade = true;
    const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.3, left));
  });
  el.addEventListener('ended', () => {
    if (fileCur !== v) return;
    if (loop === 'radio') { radioNext(0.3); return; } // radio : morceau suivant au hasard dans la playlist
    if (!loop) return;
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
  if (mirSrc) { const m = mirSrc; mirSrc = null; m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(m.g.gain.value, t); m.g.gain.linearRampToValueAtTime(0, t + Math.min(sec, 0.4)); try { m.src.stop(t + 0.5); } catch { /* ignoré */ } }
  mirOn = false; stepDir = 1;
  if (fileCur) { const v = fileCur; fileCur = null; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + sec); setTimeout(() => killVoice(v), sec * 1000 + 150); }
  if (seq) { synBus.gain.cancelScheduledValues(t); synBus.gain.setValueAtTime(synBus.gain.value, t); synBus.gain.linearRampToValueAtTime(0, t + sec); }
  fading = true;
  fadeTimer = setTimeout(() => { fading = false; stopMusic(); next(); }, sec * 1000 + 50);
}
function synthNow(name, level) { song = SONGS[name] || SONGS.nuit; pendingSong = null; STEP = 60 / song.bpm / 4; startMusic(level); }

// ---------- Radio : la playlist choisie, tirée au hasard sans répétition, dans les menus comme en course ----------
// Adrien 16/12 : la radio joue partout (lecteur en haut des menus, Réglages > Son, pause) et continue d'un écran à l'autre.
let radioId = 'outrun', bag = [], onTrack = null, radioPaused = false, nowPlaying = null;
const listeners = new Set();
const emit = () => { for (const fn of listeners) fn(radioState()); };
/** État du lecteur : radio, morceau en cours, pause. */
export function radioState() { return { radio: radioId, paused: radioPaused, track: nowPlaying }; }
/** Prévenu à chaque changement (morceau, radio, pause) : sert au lecteur des menus. */
export function onRadioChange(fn) { listeners.add(fn); fn(radioState()); return () => listeners.delete(fn); }
/** Radio choisie par le joueur ; si elle est vide, retombe sur la première radio jouable. */
export function setRadio(id) { if (id === radioId) return; radioId = id; bag = []; emit(); if (ctx && !radioPaused && radioPool().length) radioNext(1.2); }
/** Appelé à chaque nouveau morceau de radio : (titre, auteur, nom de la radio) pour l'affichage en course. */
export function onRadioTrack(fn) { onTrack = fn; }
function radioPool() {
  let ids = radioTracks(radioId);
  if (!ids.length) ids = radioTracks(availableRadios()[0]?.id);
  return ids.length ? ids : RACE_MUSIC.filter((id) => MUSIC_FILES[id]);
}
function radioPick() {
  const pool = radioPool();
  if (!pool.length) return null;
  // tout premier morceau de la séance sur Néon FM : le thème du menu (Neon Owl), comme avant
  if (!lastRace && MENU_MUSIC && pool.includes(MENU_MUSIC)) { bag = bag.filter((id) => id !== MENU_MUSIC); return MENU_MUSIC; }
  bag = bag.filter((id) => pool.includes(id));
  if (!bag.length) { bag = pool.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag.length > 1 && bag[0] === lastRace) bag.push(bag.shift()); }
  return bag.shift();
}
function radioPlay(id, fadeIn) {
  lastRace = id;
  playFile(id, 'radio', fadeIn, () => { nowPlaying = null; emit(); synthNow(where === 'race' ? 'nuit' : 'menu', where === 'race' ? 2 : 1); });
  const m = MUSIC_FILES[id], r = availableRadios().find((x) => x.id === radioId) || availableRadios()[0];
  nowPlaying = { id, title: m.title, author: m.author, radioName: r?.name || '' };
  emit();
  onTrack?.(m.title, m.author, r?.name || '');
}
const radioOn = () => !!(fileCur && fileCur.radio);
/** Morceau suivant de la radio (bouton ⏭, « Morceau suivant » en pause, fin d'un morceau). */
export function radioNext(fade = 1.2) {
  if (!ctx) return;
  where ||= 'menu';
  radioPaused = false;
  const id = radioPick();
  if (!id) return;
  const go = () => { if (where && !radioPaused) radioPlay(id, 0.4); };
  if (fileCur || seq) fadeAll(fade, go); else { clearTimeout(fadeTimer); fading = false; go(); }
}
/** Lecture / pause du lecteur (la pause dure jusqu'à ce que le joueur relance). */
export function radioToggle() {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (!radioPaused && !fileCur && !seq && !fading) { where ||= 'menu'; radioNext(0.1); return; } // rien ne joue encore : on lance
  if (!radioPaused) {
    radioPaused = true;
    if (fileCur) { const v = fileCur; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.35); setTimeout(() => { if (radioPaused && fileCur === v) v.el.pause(); }, 400); }
    if (seq) { stopMusic(); }
  } else {
    radioPaused = false;
    const v = fileCur;
    if (v && v.radio) v.el.play().then(() => { const t2 = ctx.currentTime; v.g.gain.cancelScheduledValues(t2); v.g.gain.setValueAtTime(0, t2); v.g.gain.linearRampToValueAtTime(v.vol, t2 + 0.6); }).catch(() => {});
    else radioNext(0.2);
  }
  emit();
}
/** Musique des menus : la radio continue si elle joue déjà, sinon elle démarre. */
export function menuMusic() {
  if (!ctx) return;
  where = 'menu';
  if (seq) intensity = 1;
  if (radioPaused || radioOn() || fading) return;
  radioNext(0.8);
}
/** Départ d'une course : la radio continue (même morceau) ; elle démarre si rien ne joue. */
export function raceMusic(trackId, onlyIfIdle = false) {
  if (!ctx) return;
  if (onlyIfIdle && where === 'race') return;
  where = 'race';
  if (MAP_MUSIC[trackId]?.length || COMPOSED_RACE.length) { // cartes à musique imposée, morceaux composés (vides pour l'instant)
    const pool = MAP_MUSIC[trackId]?.length ? MAP_MUSIC[trackId].map((id) => ({ id })) :
      [...radioPool().map((id) => ({ id })), ...COMPOSED_RACE.map((s) => ({ syn: s }))];
    const choices = pool.length > 1 ? pool.filter((p) => (p.id || p.syn) !== lastRace) : pool;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    lastRace = pick.id || pick.syn;
    const go = () => { if (where !== 'race') return; if (pick.id) radioPlay(pick.id, 0.4); else synthNow(pick.syn, 2); };
    if (fileCur || seq) fadeAll(FADE_OUT, go); else go();
    return;
  }
  if (radioPaused || radioOn() || fading) return;
  radioNext(FADE_OUT);
}
// ---------- Univers miroir (Ère dimensionnelle, Horizon Noir) : la musique joue à rebours ----------
// Le morceau en cours est décodé une fois (seulement sur ces circuits) ; à l'entrée du miroir on joue à l'envers
// les 40 dernières secondes entendues, à la sortie le morceau reprend là où le rebours l'a ramené.
let mirBuf = null, mirId = null, mirLoading = false, mirOn = false, mirSrc = null;
/** Prépare le décodage du morceau en cours (sans effet s'il est déjà prêt). */
export function mirrorPrep() {
  if (!ctx || !fileCur || mirLoading || (mirId === fileCur.id && mirBuf)) return;
  const id = fileCur.id; mirId = id; mirBuf = null; mirLoading = true;
  fetch(MUSIC_FILES[id].file).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a))
    .then((b) => { if (mirId === id) mirBuf = b; }).catch(() => {}).finally(() => { mirLoading = false; });
}
/** Libère le morceau décodé (fin des circuits miroir). */
export function mirrorDrop() { mirrorMusic(false); mirBuf = null; mirId = null; }
export function mirrorMusic(on) {
  if (!ctx || on === mirOn) return;
  mirOn = on; stepDir = on ? -1 : 1; // synthé : les pas défilent à l'envers
  const t = ctx.currentTime;
  if (on) {
    const v = fileCur;
    if (!v || !mirBuf || mirId !== v.id) return;
    const t0 = v.el.currentTime, len = Math.min(t0, 40);
    if (len < 2) return;
    const sr = mirBuf.sampleRate, n = Math.floor(len * sr), end = Math.min(mirBuf.length, Math.floor(t0 * sr));
    const rb = ctx.createBuffer(mirBuf.numberOfChannels, n, sr);
    for (let ch = 0; ch < mirBuf.numberOfChannels; ch++) {
      const a = mirBuf.getChannelData(ch), b = rb.getChannelData(ch);
      for (let i = 0; i < n; i++) b[i] = a[Math.max(0, end - 1 - i)];
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = rb; src.connect(g).connect(musicBus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v.vol, t + 0.15); src.start(t);
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.15);
    setTimeout(() => { if (mirSrc?.v === v) v.el.pause(); }, 200);
    mirSrc = { src, g, v, t0, start: t, len };
  } else if (mirSrc) {
    const { src, g, v, t0, start, len } = mirSrc; mirSrc = null;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.2);
    try { src.stop(t + 0.25); } catch { /* déjà arrêtée */ }
    if (fileCur === v) {
      v.el.currentTime = Math.max(0, t0 - Math.min(len, t - start));
      v.el.play().then(() => { const t2 = ctx.currentTime; v.g.gain.cancelScheduledValues(t2); v.g.gain.setValueAtTime(0, t2); v.g.gain.linearRampToValueAtTime(v.vol, t2 + 0.4); }).catch(() => {});
    }
  }
}

// ---------- Temps tordu (Horizon Noir) : tout s'étouffe et la musique ralentit, puis repart d'un coup ----------
let warpW = 0;
/** w = profondeur du ralenti (0 normal → 1 au plus profond du puits). */
export function setWarp(w) {
  if (!ctx || Math.abs(w - warpW) < 0.005) return;
  const t = ctx.currentTime, out = w < warpW - 0.3; // sortie du puits : retour immédiat
  warpW = w;
  warpLp.frequency.cancelScheduledValues(t);
  warpLp.frequency.setTargetAtTime(20000 * Math.pow(0.045, w), t, out ? 0.01 : 0.08);
  const v = fileCur;
  if (v) { v.el.preservesPitch = false; v.el.playbackRate = 1 - 0.35 * w; }
}

/** Relance la musique si rien ne joue (premier clic : le navigateur n'autorise le son qu'après une action). */
export function ensureMusic() { if (ctx && !radioPaused && !fileCur && !seq && !fading) { where ||= 'menu'; radioNext(0.1); } }
