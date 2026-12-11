// Client Retrofury : rendu, caméra, HUD, menus. La simulation (shared/) tourne à pas fixe
// de 60 Hz et le rendu interpole entre deux pas : fluide à 60, 120 ou 144 Hz.
import * as THREE from 'three';
import { TRACKS, buildTrack, queryTrack } from '../shared/track.js';
import { CARS, AI_LIVERIES, AI_NAMES } from '../shared/cars.js';
import { DT, engineInfo } from '../shared/physics.js';
import { createRace, stepRace } from '../shared/race.js';
import { buildWorld, buildPickups, SUN_DIR } from './scene.js';
import { createCarModel, animateCar } from './carModel.js';
import { createSkids, createSmoke } from './effects.js';
import { readInput, consumePress, clearPresses, readMenuPad, pollInputs, isCapturing, startCapture, cancelCapture, ACTIONS, resetBindings, keyName, padName } from './input.js';
import * as inputMod from './input.js';
import { settings, saveSettings, loadJSON, saveJSON } from './settings.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const track = buildTrack(TRACKS.corniche);
const GHOST_KEY = `retrofury.ghost.${track.def.id}.v1`;

// ---------- Rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 4000);

const QUALITY = {
  low: { ratio: 0.85, shadow: 0 },
  med: { ratio: 1.0, shadow: 1024 },
  high: { ratio: 1.5, shadow: 2048 },
};
let pixelRatio = 1;
const qualityName = () => (settings.quality === 'auto' ? 'high' : settings.quality);
const world = buildWorld(scene, track, qualityName());
function applyQuality() {
  const q = QUALITY[qualityName()];
  pixelRatio = Math.min(window.devicePixelRatio || 1, q.ratio);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = q.shadow > 0;
  world.sun.castShadow = q.shadow > 0;
  if (q.shadow) {
    const s = world.sun.shadow;
    if (s.map) { s.map.dispose(); s.map = null; }
    s.mapSize.set(q.shadow, q.shadow);
    const e = q.shadow > 1024 ? 70 : 55;
    Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 420 });
    s.camera.updateProjectionMatrix();
    s.bias = -0.0005; s.normalBias = 0.4; s.radius = 3;
  }
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const pickupMeshes = buildPickups(scene, createRace(track, 'tt', []).pickups);
const skids = createSkids(scene);
const smoke = createSmoke(scene);

// ---------- État du jeu ----------
let state = 'menu', mode = 'race', R = null, me = null, models = [], prev = new Map();
let ghostBest = loadJSON(GHOST_KEY, null), ghostRec = [], ghostModel = null;
let finishShownAt = 0, camYaw = 0, fov = 62, shake = 0, acc = 0, lastBoosting = false;
let lastBanner = '';

function startRace(m) {
  mode = m;
  const player = { id: 'p1', name: 'Toi', cfg: CARS.solstice, ai: false };
  const entrants = [];
  if (m === 'race') {
    AI_NAMES.forEach((n, i) => entrants.push({ id: 'ai' + i, name: n, cfg: { ...CARS.solstice, color: AI_LIVERIES[i] }, ai: true, skill: 0.9 + i * 0.018 }));
    entrants.push(player); // le joueur part en dernière ligne
  } else entrants.push(player);
  R = createRace(track, m, entrants);
  me = R.cars.find((c) => c.id === 'p1');
  for (const md of models) scene.remove(md.root);
  models = R.cars.map((c) => { const md = createCarModel(c.cfg.color); scene.add(md.root); return md; });
  if (ghostModel) scene.remove(ghostModel.root);
  ghostModel = createCarModel(0, { ghost: true }); ghostModel.root.visible = false; scene.add(ghostModel.root);
  ghostRec = [];
  prev.clear();
  skids.clear();
  camYaw = me.h; finishShownAt = 0; acc = 0;
  $('lap').textContent = m === 'race' ? `0/${R.laps}` : '1';
  $('delta').textContent = '';
  setState('race');
  audio.setMusicIntensity(2);
}

function setState(s) {
  state = s;
  for (const id of ['menu', 'pause', 'results', 'opts', 'binds']) $(id).classList.remove('show');
  if (s === 'menu') $('menu').classList.add('show');
  if (s === 'paused') $('pause').classList.add('show');
  if (s === 'results') $('results').classList.add('show');
  const hud = s === 'race' || s === 'paused' || s === 'results';
  for (const id of ['hudTL', 'hudTR', 'hudBR', 'hudBL']) $(id).style.display = hud ? '' : 'none';
  $('hudTL').style.visibility = mode === 'race' ? 'visible' : 'hidden';
  if (s === 'menu') audio.setMusicIntensity(1);
  if (s === 'race') canvas.focus();
  clearPresses();
}

// ---------- Menus ----------
let optsFrom = 'menu';
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  audio.initAudio(settings); audio.startMusic(1); audio.sfx('click');
  const a = b.dataset.act;
  if (a === 'race') startRace('race');
  if (a === 'tt') startRace('tt');
  if (a === 'resume') setState('race');
  if (a === 'restart') startRace(mode);
  if (a === 'quit') { setState('menu'); clearRaceModels(); }
  if (a === 'opts') { optsFrom = state; for (const id of ['menu', 'pause']) $(id).classList.remove('show'); $('opts').classList.add('show'); syncOpts(); }
  if (a === 'binds') { $('opts').classList.remove('show'); $('binds').classList.add('show'); renderBinds(); }
  if (a === 'bindReset') { cancelCapture(); resetBindings(); renderBinds(); renderCtrl(); }
  if (a === 'bindBack') { cancelCapture(); $('binds').classList.remove('show'); $('opts').classList.add('show'); }
  if (a === 'back') { $('opts').classList.remove('show'); $(optsFrom === 'paused' ? 'pause' : 'menu').classList.add('show'); }
});
function clearRaceModels() { for (const md of models) scene.remove(md.root); models = []; if (ghostModel) ghostModel.root.visible = false; R = null; }
function syncOpts() {
  $('oAuto').textContent = settings.autoDrift ? 'Activé' : 'Désactivé';
  $('oAuto').classList.toggle('sel', settings.autoDrift);
  $('oCam').value = settings.camera; $('oQual').value = settings.quality;
  $('oMus').value = settings.music; $('oSfx').value = settings.sfx;
}
$('oAuto').addEventListener('click', () => { settings.autoDrift = !settings.autoDrift; saveSettings(); syncOpts(); });
$('oCam').addEventListener('change', (e) => { settings.camera = +e.target.value; saveSettings(); });
$('oQual').addEventListener('change', (e) => { settings.quality = e.target.value; saveSettings(); applyQuality(); });
for (const [id, key] of [['oMus', 'music'], ['oSfx', 'sfx']]) $(id).addEventListener('input', (e) => { settings[key] = +e.target.value; saveSettings(); audio.setVolumes(settings.music, settings.sfx); });

// Fiche de la voiture
$('carstat').innerHTML = `<b style="grid-column:1/-1">${CARS.solstice.name} · ${CARS.solstice.style}</b>` +
  Object.entries(CARS.solstice.stats).map(([k, v]) => `<span>${{ vitesse: 'Vitesse', acceleration: 'Accélération', maniabilite: 'Maniabilité', drift: 'Drift' }[k] || k}</span><span class="bar"><i style="width:${v * 20}%"></i></span>`).join('');

// Tableau des commandes (menu principal et pause), construit depuis les associations actuelles
function renderCtrl() {
  const B = inputMod.bindings;
  const both = (list, f) => list.filter((v) => v != null).map(f).join(' / ') || '—';
  const rows = [
    ['Accélérer', 'up'], ['Freiner, marche arrière', 'down'], ['Drift', 'drift'], ['Boost (cristaux ramassés)', 'boost'],
    ['Changer de caméra', 'camera'], ['Se replacer sur la piste', 'reset'], ['Pause', 'pause'],
  ].map(([label, a]) => [label, both(B.kb[a], keyName), both(B.pad[a], padName)]);
  rows.splice(2, 0, ['Tourner', `${both(B.kb.left, keyName)} · ${both(B.kb.right, keyName)}`, `Stick gauche, ${both(B.pad.left, padName)} · ${both(B.pad.right, padName)}`]);
  rows.push(['Menus', 'Souris', 'Croix/stick, A valider, B retour']);
  const html = '<tr><th>Action</th><th>Clavier</th><th>Manette</th></tr>' + rows.map(([a, k, p]) => `<tr><td>${a}</td><td><kbd>${k}</kbd></td><td><kbd>${p}</kbd></td></tr>`).join('');
  $('ctrlMenu').innerHTML = html; $('ctrlPause').innerHTML = html;
}
renderCtrl();

// Écran de modification des commandes
function renderBinds(waiting) {
  const B = inputMod.bindings;
  const cell = (dev, a, i) => {
    const w = waiting && waiting.dev === dev && waiting.a === a && waiting.i === i;
    const v = B[dev][a][i];
    return `<td><button class="${w ? 'wait' : ''}" data-bind="${dev}:${a}:${i}">${w ? 'Appuie…' : dev === 'kb' ? keyName(v) : padName(v)}</button></td>`;
  };
  $('bindTable').innerHTML = '<tr><th>Action</th><th>Clavier</th><th>Clavier 2</th><th>Manette</th><th>Manette 2</th></tr>' +
    ACTIONS.map(([a, label]) => `<tr><td>${label}</td>${cell('kb', a, 0)}${cell('kb', a, 1)}${cell('pad', a, 0)}${cell('pad', a, 1)}</tr>`).join('');
}
$('bindTable').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-bind]');
  if (!b || isCapturing()) return;
  const [dev, a, i] = b.dataset.bind.split(':');
  const slot = +i;
  renderBinds({ dev, a, i: slot });
  $('bindHint').textContent = dev === 'kb' ? 'Appuie sur une touche du clavier (Échap pour annuler).' : 'Appuie sur un bouton ou une gâchette de la manette.';
  startCapture(dev, a, slot, () => {
    renderBinds(); renderCtrl();
    $('bindHint').textContent = 'Clique sur une case (ou sélectionne-la avec A), puis appuie sur la nouvelle touche ou le nouveau bouton. Échap annule.';
    const again = $('bindTable').querySelector(`[data-bind="${dev}:${a}:${slot}"]`);
    again && again.focus();
  });
});

// ---------- Utilitaires HUD ----------
const fmt = (t) => { if (!isFinite(t) || t < 0) t = 0; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; };
const ord = (n) => (n === 1 ? '1<sup>er</sup>' : `${n}<sup>e</sup>`);
const hudCache = {};
const setHUD = (id, v, html = false) => { if (hudCache[id] === v) return; hudCache[id] = v; html ? ($(id).innerHTML = v) : ($(id).textContent = v); };
let toastTimer = 0;
function toast(msg, cls = '') { const t = $('toast'); t.textContent = msg; t.className = 'hud num show ' + cls; toastTimer = 2.2; }

// Mini-carte
const mini = $('mini'), mctx = mini.getContext('2d');
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let i = 0; i < track.N; i++) { minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]); minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]); }
const mScale = 300 / Math.max(maxX - minX, maxZ - minZ);
const mp = (x, z) => [170 - (x - (minX + maxX) / 2) * mScale, 170 + (z - (minZ + maxZ) / 2) * mScale];
const trackPath = new Path2D();
for (let i = 0; i <= track.N; i++) { const [x, y] = mp(track.px[i % track.N], track.pz[i % track.N]); i ? trackPath.lineTo(x, y) : trackPath.moveTo(x, y); }
function drawMini() {
  mctx.clearRect(0, 0, 340, 340);
  mctx.lineJoin = 'round';
  mctx.strokeStyle = 'rgba(42,20,51,.6)'; mctx.lineWidth = 16; mctx.stroke(trackPath);
  mctx.strokeStyle = '#fff3e0'; mctx.lineWidth = 7; mctx.stroke(trackPath);
  const [sx, sy] = mp(track.px[0], track.pz[0]);
  mctx.fillStyle = '#2a1433'; mctx.fillRect(sx - 6, sy - 6, 12, 12);
  if (!R) return;
  const dot = (x, z, col, r) => { const [a, b] = mp(x, z); mctx.beginPath(); mctx.arc(a, b, r, 0, 7); mctx.fillStyle = col; mctx.fill(); mctx.lineWidth = 3; mctx.strokeStyle = '#2a1433'; mctx.stroke(); };
  if (ghostModel && ghostModel.root.visible) dot(ghostModel.root.position.x, ghostModel.root.position.z, '#9ff7ff', 7);
  for (const c of R.cars) if (c !== me) dot(c.x, c.z, '#' + c.cfg.color.toString(16).padStart(6, '0'), 8);
  dot(me.x, me.z, '#ff5a3c', 11);
}

// ---------- Boucle ----------
const clock = new THREE.Clock();
let frameTimes = [], qualityTimer = 0, time = 0;
const tmpV = new THREE.Vector3();

function simulate(inp) {
  for (const c of R.cars) prev.set(c.id, [c.x, c.z, c.h]);
  stepRace(R, new Map([['p1', inp]]));
  me.braking = inp.brake > 0;
  // Fantôme : enregistrement à 20 Hz du tour en cours
  if (R.t >= 0 && me.lap >= 1 && R.frame % 3 === 0) ghostRec.push(+me.x.toFixed(2), +me.z.toFixed(2), +me.h.toFixed(3));
  for (const ev of R.events) handleEvent(ev);
  R.events.length = 0;
}

function handleEvent(ev) {
  if (ev.type === 'go') { audio.sfx('go'); }
  if (ev.car !== 'p1') return;
  if (ev.type === 'pickup') { audio.sfx('pickup'); }
  if (ev.type === 'lap') {
    const isBest = !ghostBest || ev.time < ghostBest.time;
    if (ghostBest) {
      const d = ev.time - ghostBest.time;
      $('delta').textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3);
      $('delta').className = 'num ' + (d < 0 ? 'good' : 'bad');
    }
    if (isBest) {
      ghostBest = { time: ev.time, pts: ghostRec };
      saveJSON(GHOST_KEY, ghostBest);
      audio.sfx('best'); toast('Meilleur tour ! ' + fmt(ev.time));
    } else { audio.sfx('lap'); toast('Tour ' + fmt(ev.time)); }
    ghostRec = [];
    if (mode === 'race' && ev.lap + 1 === R.laps) setTimeout(() => toast('Dernier tour !'), 1400);
  }
  if (ev.type === 'finish') { audio.sfx('finish'); finishShownAt = R.t; }
}

function frame() {
  requestAnimationFrame(frame);
  let dt = clock.getDelta();
  pollInputs();
  if (dt > 0.1) dt = 0.1;
  time += dt;
  world.seaUniforms.uTime.value = time;
  for (const p of pickupMeshes) { p.m.rotation.y = time * 2; p.m.position.y = 1.5 + Math.sin(time * 3) * 0.25; }

  if (state === 'race' || state === 'paused' || state === 'results') {
    if (consumePress('pause')) setState(state === 'paused' ? 'race' : state === 'race' ? 'paused' : state);
    if (consumePress('camera')) { settings.camera = (settings.camera + 1) % 3; saveSettings(); }
    if (state !== 'paused') {
      const inp = readInput(settings.autoDrift);
      if (consumePress('reset') && R.t > 0) resetCar(me);
      acc += dt;
      while (acc >= DT) { simulate(inp); acc -= DT; }
      if (me.hit > 0.25 && shake < 0.1) { audio.sfx('hit'); shake = 0.35; }
      if (me.boosting && !lastBoosting) audio.sfx('boostStart');
      lastBoosting = me.boosting;
      const info = engineInfo(me);
      audio.updateCarAudio({ rpm: R.t < 0 ? 0.25 + inp.throttle * 0.6 : info.rpm, throttle: inp.throttle, slip: me.slip, offroad: me.offroad, boosting: me.boosting, speed: info.speed, active: state === 'race' });
      if (finishShownAt && R.t - finishShownAt > 2.5 && state === 'race' && mode === 'race') showResults();
    } else audio.updateCarAudio({ rpm: 0, throttle: 0, slip: 0, offroad: false, boosting: false, speed: 0, active: false });
    renderRace(dt);
  } else {
    readInput(false);
    const a = time * 0.05;
    camera.position.set(world.center[0] + Math.cos(a) * 360, 110, world.center[1] + Math.sin(a) * 360);
    camera.lookAt(world.center[0], 0, world.center[1]);
    camera.fov = 55; camera.updateProjectionMatrix();
    world.sun.position.copy(SUN_DIR).multiplyScalar(300).add(tmpV.set(world.center[0], 0, world.center[1]));
    world.sun.target.position.set(world.center[0], 0, world.center[1]);
  }
  menuPad(dt);
  smoke.update(dt);
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').classList.remove('show');
  renderer.render(scene, camera);
  autoQuality(dt);
}

// Menus pilotables à la manette (le panneau visible reçoit le focus)
function menuPad(dt) {
  if (isCapturing()) return;
  const panel = ['binds', 'opts', 'results', 'pause', 'menu'].map($).find((el) => el.classList.contains('show'));
  const m = readMenuPad(dt);
  if (!panel) return;
  const items = [...panel.querySelectorAll('button, select, input')];
  let i = items.indexOf(document.activeElement);
  if ((m.up || m.down) && items.length) {
    i = i < 0 ? 0 : (i + (m.down ? 1 : -1) + items.length) % items.length;
    items[i].focus();
  }
  if (m.ok && i >= 0) {
    const el = items[i];
    if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change')); }
    else if (el.tagName === 'INPUT') { el.value = (+el.value + 0.25 > 1.001 ? 0 : +el.value + 0.25); el.dispatchEvent(new Event('input')); }
    else el.click();
  } else if (m.ok && items.length) items[0].focus();
  if (m.back) {
    const back = panel.querySelector('[data-act=bindBack],[data-act=back],[data-act=resume]');
    if (back) back.click();
  }
}

function resetCar(c) {
  const q = queryTrack(track, c.x, c.z, c.idx);
  c.x = track.px[q.idx]; c.z = track.pz[q.idx]; c.h = track.heading[q.idx];
  c.vx = c.vz = 0; c.drifting = false;
  prev.set(c.id, [c.x, c.z, c.h]);
}

function renderRace(dt) {
  const alpha = acc / DT;
  R.cars.forEach((c, i) => {
    const md = models[i], p = prev.get(c.id) || [c.x, c.z, c.h];
    let dh = c.h - p[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    md.root.position.set(p[0] + (c.x - p[0]) * alpha, 0, p[1] + (c.z - p[1]) * alpha);
    md.root.rotation.y = p[2] + dh * alpha;
    const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
    animateCar(md, c, vf, dt, time);
    // Traces et fumée quand ça glisse
    const sliding = (c.slip > 4.5 || (c.braking && vf > 20)) && !c.offroad;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const s of [-1, 1]) {
      const wx = c.x - fx * 1.38 + fz * -0.86 * s, wz = c.z - fz * 1.38 - fx * -0.86 * s;
      skids.add(c.id + s, wx, wz, fx, fz, sliding);
      if ((sliding || (c.offroad && vf > 12)) && Math.random() < (c === me ? 0.6 : 0.25)) smoke.emit(wx, 0.4, wz, c.vx, c.vz, c.offroad ? 1.6 : 2.2);
    }
  });
  // Pickups visibles selon MON cooldown
  R.pickups.forEach((p, i) => { pickupMeshes[i].g.visible = !((me.pickupCd[p.i] || 0) > R.t); });

  // Fantôme (contre-la-montre)
  if (mode === 'tt' && ghostBest && me.lap >= 1 && ghostBest.pts.length) {
    const lt = R.t - me.lapStart, f = lt * 20, i = Math.floor(f) * 3, P = ghostBest.pts;
    if (i + 5 < P.length) {
      const t = f - Math.floor(f);
      let dh = P[i + 5] - P[i + 2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      ghostModel.root.visible = true;
      ghostModel.root.position.set(P[i] + (P[i + 3] - P[i]) * t, 0, P[i + 1] + (P[i + 4] - P[i + 1]) * t);
      ghostModel.root.rotation.y = P[i + 2] + dh * t;
    } else ghostModel.root.visible = false;
  } else if (ghostModel) ghostModel.root.visible = false;

  // Caméra
  const md = models[R.cars.indexOf(me)];
  const pos = md.root.position, h = md.root.rotation.y;
  const info = engineInfo(me);
  const vAng = Math.atan2(me.vx, me.vz);
  let target = h;
  if (info.speed > 6) { let d = vAng - h; d = Math.atan2(Math.sin(d), Math.cos(d)); target = h + d * 0.35; }
  let dy = target - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  camYaw += dy * Math.min(1, dt * (settings.camera === 2 ? 14 : 6));
  const cams = [[8.6, 3.4, 1.3, 5], [6.2, 1.55, 1.0, 6], [-0.5, 1.28, 1.1, 20]];
  const [dist, hgt, lookH, ahead] = cams[settings.camera];
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const speedK = Math.min(1, info.speed / me.cfg.maxSpeed);
  const back = settings.camera === 2 ? dist : dist + speedK * 1.4;
  const cx = pos.x - fx * back, cz = pos.z - fz * back;
  if (settings.camera === 2) camera.position.set(cx, hgt, cz);
  else camera.position.lerp(tmpV.set(cx, hgt, cz), Math.min(1, dt * 12));
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake * 0.6; }
  if (me.boosting) camera.position.y += (Math.random() - 0.5) * 0.05;
  camera.lookAt(pos.x + fx * ahead, lookH, pos.z + fz * ahead);
  const fovT = 60 + speedK * 14 + (me.boosting ? 8 : 0) + (settings.camera === 2 ? 6 : 0);
  fov += (fovT - fov) * Math.min(1, dt * 4);
  camera.fov = fov; camera.updateProjectionMatrix();
  models[R.cars.indexOf(me)].root.visible = settings.camera !== 2;

  // Ombres centrées sur le joueur
  world.sun.position.copy(SUN_DIR).multiplyScalar(200).add(pos);
  world.sun.target.position.copy(pos);

  // HUD
  const count = Math.ceil(-R.t);
  const banner = R.t < 0 ? String(count) : R.t < 1 ? 'GO !' : '';
  if (banner !== lastBanner) {
    if (banner && banner !== 'GO !') audio.sfx('count');
    $('banner').textContent = banner; $('banner').classList.toggle('show', !!banner); lastBanner = banner;
  }
  setHUD('speed', String(Math.round(info.speed * 3.6)));
  setHUD('gear', R.t < 0 ? 'N' : String(info.gear));
  setHUD('time', fmt(Math.max(0, me.finished ? me.finishTime : R.t)));
  setHUD('laptime', fmt(me.lap >= 1 && !me.finished ? R.t - me.lapStart : 0));
  setHUD('best', ghostBest ? fmt(ghostBest.time) : '--');
  if (mode === 'race') {
    setHUD('place', ord(me.place) + `<span class="lbl"> / ${R.cars.length}</span>`, true);
    setHUD('lap', `${Math.min(Math.max(me.lap, 1), R.laps)}/${R.laps}`);
  } else setHUD('lap', String(Math.max(1, me.lap)));
  $('boostG').firstElementChild.style.width = (me.boost * 100).toFixed(1) + '%';
  $('boostG').classList.toggle('on', me.boosting);
  drawMini();
}

function showResults() {
  const rows = [...R.cars].sort((a, b) => a.place - b.place).map((c) => {
    const best = c.lapTimes.length ? Math.min(...c.lapTimes) : 0;
    const t = c.finished ? fmt(c.finishTime) : 'en course';
    return `<tr class="${c === me ? 'me' : ''}"><td class="num">${c.place}</td><td>${c.name}</td><td class="num">${best ? fmt(best) : ''}</td><td class="num">${t}</td></tr>`;
  }).join('');
  $('resTable').innerHTML = `<tr><td class="lbl">#</td><td class="lbl">Pilote</td><td class="lbl">Meilleur tour</td><td class="lbl">Temps</td></tr>${rows}`;
  $('resTitle').textContent = me.place === 1 ? 'Victoire !' : `Arrivée : ${me.place}e`;
  setState('results');
}

// Qualité automatique : baisse la résolution si l'image ralentit, la remonte sinon.
function autoQuality(dt) {
  if (settings.quality !== 'auto') return;
  frameTimes.push(dt);
  if (frameTimes.length < 120) return;
  const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
  frameTimes = [];
  const cap = Math.min(window.devicePixelRatio || 1, 1.5);
  if (avg > 1 / 50 && pixelRatio > 0.6) pixelRatio = Math.max(0.6, pixelRatio - 0.15);
  else if (avg < 1 / 58 && pixelRatio < cap && (qualityTimer += 1) > 3) { pixelRatio = Math.min(cap, pixelRatio + 0.1); qualityTimer = 0; }
  else return;
  renderer.setPixelRatio(pixelRatio); resize();
}

applyQuality();
setState('menu');
$('loading').remove();
frame();
