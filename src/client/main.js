// Client Retrofury : rendu, caméra, HUD, menus. La simulation (shared/) tourne à pas fixe
// de 60 Hz et le rendu interpole entre deux pas : fluide à 60, 120 ou 144 Hz.
import { weatherFor } from '../shared/weather.js';
import { createBrain, aiSkills } from '../shared/ai.js';
import * as THREE from 'three';
import { TRACKS, TRACK_IDS, tracksFor as tracksForAll, buildTrack, queryTrack, MP_TRACK_IDS, mpTracksFor, TRACK_FAMILIES, trackFamily, trackCountry, DIM_TEST_ID, warpAt, WARP_DEPTH } from '../shared/track.js';
// Ère dimensionnelle : circuit d'essai caché, proposé en course / CLM / élimination avec #debug ou localStorage retrofury.dim = 1
const dimTest = () => location.hash === '#debug' || localStorage.getItem('retrofury.dim') === '1';
const tracksFor = (m) => [...tracksForAll(m), ...(dimTest() && ['race', 'tt', 'elim', undefined].includes(m) ? [DIM_TEST_ID] : [])];
import { CAR_PERF, perfRank, PERF_COUNT } from '../shared/carPerf.js';
import { AI_LEVELS, CARS, CAR_IDS, AI_CAR_IDS, carCfg, aiCarCfg, AI_LIVERIES, AI_NAMES, RACE_AI, OTHER_AI, spaceAiLook, aiLooks, aiCfgLook, levelOfSkill } from '../shared/cars.js';
import { DT, engineInfo, emptyInput } from '../shared/physics.js';
import { wreckSlide } from '../shared/fracas.js';
import { NetClient, applyState } from './net.js';
import { WatchNet, Streamer } from './watch.js';
import { cleanName } from '../shared/protocol.js';
import { createRace, stepRace } from '../shared/race.js';
import { DRIFT_TRACK, setupDrift, castVote, driftView, activeCar, bestOf } from '../shared/drift.js';
import { updateDriftHud, hideDriftHud, driftVoteNav } from './driftUI.js';
import { buildWorld, buildPickups, SUN_DIR } from './scene.js';
import { buildHighway, createTrafficView } from './sceneHighway.js';
import { RUSH_CAREER, rushGoalText, rushGoalMet, rushKey, rushCount, rushGain, rushVmin, RUSH_LIDS, COMBO_TIME, rushApplyNet, rushProject } from '../shared/rush.js';
import { skyEnvironment, ROAD_GLARE, updateRoadLights } from './da.js';
// Globe 3D (et sa carte du monde, ~90 ko) chargé seulement quand on en a besoin, ou en tâche de fond après le démarrage
let createGlobe = null, globeP = null, createSpaceMap = null, spaceP = null;
const loadSpace = () => (spaceP ||= import('./spaceMap.js').then((m) => { createSpaceMap = m.createSpaceMap; }));
const loadGlobe = () => (globeP ||= import('./globe.js').then((m) => { createGlobe = m.createGlobe; }));
import { createCarModel, animateCar, joltCar, disposeCarModel, carLod, carFileUrl, BOOST_PAL, demoBoost, garageFx, setAntimatter } from './carModel.js';
import { FIN_T } from './finishes.js';
import { rollFrame, rollObject } from './roll.js';
import { buildDimFx } from './dimFx.js';
import { THUMB_FILES } from './thumbFiles.js';
import { wrapShadowPass } from './lod.js';
import { stickerThumb } from './stickers.js';
import { createSkids, createSmoke, createSparks, createBoostTrails } from './effects.js';
import { readInput, isHeld, padJustPressed, consumePress, clearPresses, readMenuPad, pollInputs, padDiag, isCapturing, startCapture, cancelCapture, ACTIONS, resetBindings, keyName, padName } from './input.js';
import * as inputMod from './input.js';
import { readInputDev, listPads, devPressed, endDevFrame, endCodeFrame, setLobbyKeys, drainLobbyKeys, KB_HELP } from './input.js';
import { settings, saveSettings, loadJSON, saveJSON } from './settings.js';
import { MOBILE } from './device.js';
import { ECO, setEco } from './eco.js';
import { GPU, cheapSampling } from './gpu.js';
import * as touchUI from './touch.js';
import * as audio from './audio.js';
import * as prof from './profile.js';
import { perfOf } from '../shared/carStats.js';
import { CUSTOM_PARTS, customOf, partOpen, totalWins, paintColor, partKey, engineFor, partHow, PAINT2, paint2Color, cleanLook, DEFAULT_CUSTOM, TUNING, TUNING_LABEL, PERSO_KINDS, PERSO_ZONES, tuneOf, LOCKED_PARTS, FINISHES } from '../shared/custom.js';
// Nom d'une voiture pour l'affichage HTML : version S = « S » rose gras collé au nom
const carNameHTML = (id) => (CARS[id]?.name || '') + (CARS[id]?.sVer ? `<b class="sTag">${CARS[id].sVer === 'SX' ? 'SX' : 'S'}</b>` : '');
import { ACHIEVEMENTS, achProgress, modeProgress, tourLevelProgress } from '../shared/achievements.js';
import { UNLOCKS, isUnlocked, rewardsForRace, lapRewards, champBonus, unlockHint, LEVEL_IDS, LEVEL_NAMES, RUSH_CARS, tourLevelFull } from '../shared/progression.js';
import { ENDUR_ORDER } from '../shared/courseCareer.js';
import { ENDUR_LEVELS, endurCount, endurTracks, endurAiLevel, endurAiSkill, endurLevelOpen } from '../shared/endurance.js';
// Niveau du Tour terminé (Adrien 13/12) = toutes les étoiles de toutes les épreuves à ce niveau
import { CAREER_MODES, careerMaps, cevKey, cupsOf, mapDone, careerCount, careerLevelDone, careerLevelOpen, careerLevels, careerEvMode, COURSE_STEPS, isStepMode } from '../shared/career.js';
import * as Acc from './account.js';
import { TREE_MODELS, LANDMARK_MODELS, OTHER_CREDITS, CAR_CREDITS, SFX_CREDITS } from '../shared/credits.js';
import { musicCredits, availableRadios } from '../shared/music.js';
import { weeklyChallenge, weekOf, weekEnd, weekLabel, WEEK_CREDITS } from '../shared/daily.js';
import { ASTRES, SPACE_EVENTS, SPACE_MAX, spaceStars, astreStars, astreOpen, spaceOpen } from '../shared/space.js';
import { DESTS, DIM_EVENTS, DIM_MAX, dimStars, destStars, destOpen, dimOpen, REFLET_GAP, mirrorK, guardBeaten, PF_TITLE, ERA_L } from '../shared/dim.js';
import { champTracks, TT_LAPS, ttTargets, REGIONS, EVENTS, MODE_NAMES, CHAMP_POINTS, TOUR_CARS, starsOf, totalStars, modeStars, regionOpen, eventStars, tourLevelOpen, TOUR_LEVELS, TOUR_MAX, TT_LEVEL_K } from '../shared/tour.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
if (!TRACKS[settings.track]) settings.track = 'corniche';
// Adrien 14/12 : dans tous les modes, chacun n'a que les voitures qu'il a débloquées (aussi après un changement de compte)
let locPhase = 0, locCars = []; // salon local : étape (0 mode, 1 garage) et voitures 3D du garage scindé
const okCar = (id) => (CARS[id] && prof.unlocked('car', id) ? id : 'solstice');
// Salon en ligne, réglage « Voitures » de l'hôte (Adrien 15/12) : 'real' = chacun ses voitures débloquées, 'arcade' = toutes les voitures du jeu
const arcadeCars = () => !!(net && lobby && lobby.settings && lobby.settings.cars === 'arcade');
const canDrive = (id) => !!CARS[id] && (arcadeCars() || prof.unlocked('car', id));
settings.car = okCar(settings.car);
if (!prof.unlocked('track', settings.track)) settings.track = 'corniche';
let track = buildTrack(TRACKS[settings.track]);
let lastOpts = {};
// Logo du défi de la semaine (Adrien 15/12 : plus joli que la couronne emoji) : coupe néon entre deux lauriers, même dessin que le trophée
const DEFI_ICO = '<svg class="defiIco" viewBox="0 0 64 64" aria-hidden="true">'
  + '<g fill="none" stroke="#3ff4ff" stroke-width="2.6" stroke-linecap="round"><path d="M15 50C6 43 5 29 11 19"/><path d="M49 50C58 43 59 29 53 19"/></g>'
  + '<g fill="#3ff4ff">' + [[9, 42, -50], [7, 34, -20], [9, 26, 10], [55, 42, 50], [57, 34, 20], [55, 26, -10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="1.9" transform="rotate(${r} ${x} ${y})"/>`).join('') + '</g>'
  + '<path fill="#ffc93c" d="M19 10h26c0 14-5 20-10 22v8l7 6H22l7-6v-8c-5-2-10-8-10-22z"/><path fill="#fff3c2" d="M22 12h5c0 9 1.5 14 4 17-5-2-9-7-9-17z"/>'
  + '<path fill="none" stroke="#ffc93c" stroke-width="3.4" d="M19 15c-7 0-7 10 2 11M45 15c7 0 7 10-2 11"/>'
  + '<path fill="#2a1433" d="M32 14l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z"/><rect x="20" y="49" width="24" height="4" rx="1" fill="#ff4fd8"/></svg>';
let defiTopCache = null, defiTopAt = 0; // bandeau du défi de la semaine (menu)
const ghostKey = () => lastOpts?.daily ? `retrofury.ghost.defiw.${lastOpts.daily}.${track.def.id}.v2` : `retrofury.ghost.${track.def.id}.${settings.car}.v2`;

// ---------- Rendu ----------
// Démarrage de secours : certains Mac refusent le contexte WebGL avec l'anticrénelage ou la carte graphique « haute performance »
function makeRenderer() {
  const tries = [
    { antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true },
    { antialias: false, powerPreference: 'default', preserveDrawingBuffer: true },
    { antialias: false, powerPreference: 'low-power', depth: true, stencil: false, failIfMajorPerformanceCaveat: false },
  ];
  let err;
  if (GPU.soft) { // sans accélération graphique : pas d'anticrénelage (4 fois plus de travail pour le processeur), textures sans filtrage coûteux
    try {
      const o = { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }, gl = canvas.getContext('webgl2', o);
      if (gl) { cheapSampling(gl); const r = new THREE.WebGLRenderer({ canvas, context: gl, ...o }); r.userData = { safe: true }; return r; }
    } catch (e) { err = e; }
  }
  for (const o of tries) { try { const r = new THREE.WebGLRenderer({ canvas, ...o }); r.userData = { safe: o !== tries[0] }; return r; } catch (e) { err = e; } }
  throw new Error('WebGL indisponible : active « Utiliser l\'accélération graphique » dans les réglages de Chrome, puis relance Chrome (' + (err?.message || err) + ')');
}
const renderer = makeRenderer();
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
wrapShadowPass(renderer); // ombres portées calculées sur les versions allégées (src/client/lod.js)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 4000);
// décor chargé après coup : shaders compilés en tâche de fond avant son apparition (src/client/assets.js warm)
import('./assets.js').then((A) => { A.setGpu(renderer); A.setPrewarm((g) => (renderer.compileAsync ? renderer.compileAsync(g, camera, scene) : Promise.resolve())); }).catch(() => {});

// budget : nombre max de pixels rendus (millions). Sur très grand écran (ex. 5120×1440 = 7,4 Mpx),
// on rend moins de pixels que l'écran et le navigateur agrandit l'image : fluidité d'abord.
const QUALITY = {
  low: { ratio: 0.85, shadow: 0, budget: 1.6 },
  med: { ratio: 1.0, shadow: 1024, budget: 2.6 },
  high: { ratio: 1.5, shadow: 2048, budget: 4.2 },
  // téléphone en qualité auto : ombres moyennes, peu de pixels au départ (la résolution remonte si c'est fluide)
  mob: { ratio: 1.0, shadow: 1024, budget: 1.5 },
  // ultra léger : shaders simplifiés (eco.js), décor lointain allégé, aucun effet. Choisi seul sans accélération graphique.
  eco: { ratio: 1.0, shadow: 0, budget: GPU.soft ? 0.5 : 1.3 },
};
// Rapport de pixels maximal permis par la qualité, l'écran et le budget de pixels
let menuSharp = false; // menus sans décor 3D (fond néon, aperçu de voiture) : image ×1,5 (voir frame)
const ratioCap = () => {
  const q = QUALITY[qualityName()], dpr = window.devicePixelRatio || 1;
  // Suréchantillonnage (au-delà de l'écran) seulement en qualité auto, et seulement si la machine a de la marge :
  // la résolution démarre à celle de l'écran et ne monte que si les images restent rapides.
  const top = settings.quality === 'auto' ? Math.max(dpr, q.ratio) : Math.min(dpr, q.ratio);
  // aperçu des voitures (garage, boutique, choix) : image suréchantillonnée ×1,5 pour une voiture bien nette (seule la voiture est dessinée)
  // (plafond ~12 Mpx : écrans très larges)
  if (menuSharp && GPU.soft) return Math.min(dpr, Math.sqrt(0.7e6 / Math.max(1, innerWidth * innerHeight)));
  if (menuSharp) return Math.max(Math.min(dpr, 1), Math.min(2, dpr * 1.5, Math.sqrt(12e6 / Math.max(1, innerWidth * innerHeight))));
  return Math.min(top, Math.sqrt((q.budget * 1e6) / Math.max(1, innerWidth * innerHeight)));
};
// Champ de vision : sur écran ultra-large, on limite l'angle horizontal (sinon image déformée
// sur les bords et beaucoup plus d'objets à dessiner).
function setFov(v) {
  const t = Math.tan((v * Math.PI) / 360), maxAspect = 2.4;
  camera.fov = camera.aspect > maxAspect ? (Math.atan((t * maxAspect) / camera.aspect) * 360) / Math.PI : v;
  camera.updateProjectionMatrix();
}
let pixelRatio = 1;
// Qualité « Auto » : paliers du plus beau au plus léger. Un appareil trop lent descend d'un cran (autoQuality) et on s'en
// souvient ; au bout de 5 jours on retente le palier au-dessus (pilote mis à jour, PC occupé ce jour-là…).
const LADDER = MOBILE ? ['mob', 'low', 'eco'] : ['high', 'med', 'low', 'eco'];
let tier = Math.max(0, Math.min(LADDER.length - 1, settings.autoTier | 0)), tierNext = 0;
if (tier && Date.now() - (settings.autoTierAt || 0) > 5 * 864e5) { settings.autoTier = --tier; settings.autoTierAt = Date.now(); saveSettings(); }
const qualityName = () => (GPU.soft ? 'eco' : settings.quality === 'auto' ? LADDER[tier] : settings.quality);
function dropTier(n, now) {
  const t = Math.min(LADDER.length - 1, Math.max(tier, tierNext) + n); if (t === tier) return;
  settings.autoTier = t; settings.autoTierAt = Date.now(); saveSettings();
  if (!now) { tierNext = t; return; }
  tier = t; tierNext = 0; ratioCeil = Infinity; freezeTag('qualité');
  syncEco(); applyQuality(); setupPost(); toast('Graphismes allégés pour plus de fluidité');
}
/** Passe les shaders en version ultra légère (ou l'inverse) selon la qualité voulue. true si quelque chose a changé. */
function syncEco() {
  if (!setEco(qualityName() === 'eco')) return false;
  const redo = (o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; };
  scene.traverse(redo); globe?.scene.traverse(redo); spaceMap?.scene.traverse(redo);
  import('./assets.js').then((A) => A.resetProps());
  setEnv(); return true;
}
setEco(qualityName() === 'eco');
let worldEco = ECO.on; // version du décor construit : il est refait au départ suivant si elle ne correspond plus
let world = buildWorld(scene, track, qualityName());
// Soleil réglable (Paramètres) : halo du ciel et intensité de la lumière du soleil
function applySun() {
  const k = settings.sun ?? 0.6;
  ROAD_GLARE.value = 0.45 + 0.7 * k;
  world.root.traverse((o) => { if (o.material?.uniforms?.sunK) o.material.uniforms.sunK.value = k; });
  if (world.sun) { world.sun.userData.base ??= world.sun.intensity; world.sun.intensity = world.sun.userData.base * (0.6 + 0.5 * k); }
}
applySun();
// Reflets : carte d'environnement tirée du ciel du circuit (route mouillée, carrosseries)
let envRT = null;
function setEnv() { if (envRT) envRT.dispose(); envRT = ECO.on ? null : skyEnvironment(renderer, world.root); // ultra léger : pas de reflets
  scene.environment = envRT ? envRT.texture : null; }
setEnv();
let appliedShadow = null, appliedSun = null;
function applyQuality() {
  const q = QUALITY[qualityName()];
  pixelRatio = Math.min(ratioCap(), window.devicePixelRatio || 1);
  renderer.setPixelRatio(pixelRatio);
  // Ombres : ne recompiler les matériaux et recréer la carte d'ombre que si le réglage change
  const shadowChanged = q.shadow !== appliedShadow, newSun = world.sun !== appliedSun; appliedShadow = q.shadow; appliedSun = world.sun;
  renderer.shadowMap.enabled = q.shadow > 0;
  world.sun.castShadow = q.shadow > 0;
  if (q.shadow && (shadowChanged || newSun)) {
    const s = world.sun.shadow;
    if (s.map) { s.map.dispose(); s.map = null; }
    s.mapSize.set(q.shadow, q.shadow);
    const e = q.shadow > 1024 ? 70 : 55;
    Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 420 });
    s.camera.updateProjectionMatrix();
    s.bias = -0.0005; s.normalBias = 0.4; s.radius = 3;
  }
  if (shadowChanged) scene.traverse((o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  pixelRatio = Math.min(pixelRatio, ratioCap());
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (globe) globe.resize(w, h);
  if (spaceMap) spaceMap.resize(w, h);
  if (post) post.resize(w, h, pixelRatio);
}
// Lueur néon (post-traitement) : module chargé seulement quand l'option est active
let post = null;
function setupPost() {
  if (!settings.bloom || ['low', 'mob', 'eco'].includes(qualityName()) || (settings.quality === 'auto' && tier > 0)) { if (post) { post.dispose(); post = null; } return; }
  if (post) return;
  import('./post.js').then((m) => { if (!settings.bloom || post) return; post = m.createPost(renderer, scene, camera); resize(); });
}
addEventListener('resize', resize);

let pickupFx = buildPickups(scene, createRace(track, 'tt', []).pickups), dimFx = null;
const rollF = { c: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0 }, camFlat = new THREE.Vector3(); let camRolled = false;
// Changement de circuit : on remplace le décor, les bonus, la mini-carte et le fantôme
function loadTrack(id, weather) {
  if (!TRACKS[id]) id = 'corniche';
  const want = weather || TRACKS[id].weather || null;
  if (tierNext) { tier = tierNext; tierNext = 0; syncEco(); applyQuality(); setupPost(); }
  if (worldEco === ECO.on && track.def.id === id && (track.def.weather || null) === want) return;
  worldEco = ECO.on;
  world.dispose();
  pickupFx.dispose();
  track = buildTrack(weather ? { ...TRACKS[id], weather } : TRACKS[id]);
  world = track.def.straight ? buildHighway(scene, track, qualityName()) : buildWorld(scene, track, qualityName()); applySun();
  setEnv();
  pickupFx = buildPickups(scene, createRace(track, 'tt', []).pickups);
  if (dimFx) { dimFx.dispose(); dimFx = null; }
  if (TRACKS[id]?.dest !== 'horizon') audio.mirrorDrop(); // morceau décodé pour le rebours : libéré hors Horizon Noir
  if (track.def.dim) dimFx = buildDimFx(scene, track, createRace(track, 'tt', []).antis);
  camRolled = false;
  liftPickups();
  skids.heightAt = hAt;
  ghostBest = loadJSON(ghostKey(), null);
  buildMinimap();
  applyQuality();
}
const skids = createSkids(scene);
// Hauteur du sol (relief) et inclinaison d'une voiture selon la pente sous elle
function hAt(x, z) { return world.heightAt ? world.heightAt(x, z) : 0; }
function liftPickups() { pickupFx.lift(hAt); }
function seat(root, x, z, h) {
  root.rotation.order = 'YXZ';
  const fx = Math.sin(h) * 2.2, fz = Math.cos(h) * 2.2;
  // la route est posée 3 cm au-dessus du relief : sans ce décalage les pneus s'enfonçaient dans l'asphalte (effet de glisse, Adrien 13/12)
  root.position.set(x, hAt(x, z) + 0.03, z);
  root.rotation.x = -Math.atan((hAt(x + fx, z + fz) - hAt(x - fx, z - fz)) / 4.4);
}
liftPickups(); skids.heightAt = hAt;
const smoke = createSmoke(scene);
const sparks = createSparks(scene);
const trails = createBoostTrails(scene, 1600, BOOST_PAL);
const _ex = new THREE.Vector3();

// ---------- État du jeu ----------
let friendsFrom = 'menu', notif = { requests: [], online: 0 }, inviteToastEl = null;
let fx = null; // { traffic: [models], barrels: [meshes], booms: [] }
let state = 'menu', mode = 'race', R = null, me = null, models = [], prev = new Map();
let howtoReady = false; // pas pendant le démarrage (l'écran de connexion peut encore s'afficher)
let ghostBest = loadJSON(ghostKey(), null), ghostRec = [], ghostModel = null;
let wasLookBack = false;
let camAcc = 0, camLastSpeed = 0, camPrevCar = null, camPrevKey = '';
const CAM_NAMES = ['Caméra : derrière', 'Caméra : vue basse', 'Caméra : capot', 'Caméra : immersive', 'Caméra : personnalisée'];
// Traînées de vitesse (caméra immersive) : traits qui filent depuis le centre de l'écran
const SL = [];
const SL_COL = ['255,255,255', '120,250,255', '255,70,215', '170,110,255'];
// Lueur du boost sur les bords de l'écran : un calque CSS (composé par la carte graphique, aucun dessin par image)
let bsLast = -1, bsFlash = -1;
function boostScreen(k, kick) {
  const el = $('boostFx'); if (!el) return;
  const v = Math.round(k * 50) / 50, f = Math.round(kick * 20) / 20;
  if (v !== bsLast) { bsLast = v; el.style.opacity = v; el.style.display = v > 0 ? 'block' : 'none'; } // calque retiré hors boost (pas de couche plein écran permanente)
  if (f !== bsFlash) { bsFlash = f; el.style.setProperty('--flash', f); }
}
function drawSpeedLines(k, dt, boost = 0) {
  const cv = $('speedLines');
  if (k <= 0.01) { if (cv.style.display !== 'none') { cv.style.display = 'none'; SL.length = 0; } return; }
  cv.style.display = 'block';
  const W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext('2d'); x.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.46, R0 = Math.hypot(W, H) / 2;
  while (SL.length < 70 * Math.min(1.5, k)) SL.push({ a: Math.random() * Math.PI * 2, r: 0.25 + Math.random() * 0.5, v: 0.9 + Math.random() * 1.4 });
  if (SL.length > 70 * Math.min(1.5, k) + 5) SL.length = Math.floor(70 * Math.min(1.5, k));
  x.lineCap = 'round';
  for (const s of SL) {
    s.r += s.v * dt * (1.4 + k * 1.6);
    if (s.r > 1.05) { s.a = Math.random() * Math.PI * 2; s.r = 0.25 + Math.random() * 0.2; }
    const r1 = s.r * R0, r2 = (s.r + 0.08 + k * 0.1) * R0, ca = Math.cos(s.a), sa = Math.sin(s.a);
    const col = boost > 0.05 ? SL_COL[s.c ??= Math.floor(Math.random() * 4)] : SL_COL[0];
    x.strokeStyle = `rgba(${col},${(Math.min(1, k) * (0.32 + boost * 0.25) * Math.min(1, (s.r - 0.25) * 4)).toFixed(3)})`; x.lineWidth = 1 + s.r * (2.2 + boost * 1.6);
    x.beginPath(); x.moveTo(cx + ca * r1, cy + sa * r1 * 0.75); x.lineTo(cx + ca * r2, cy + sa * r2 * 0.75); x.stroke();
  }
}
let finishShownAt = 0, camYaw = 0, fov = 62, shake = 0, acc = 0, lastBoosting = false, boostKick = 0, boostCamOn = false;
let lastBanner = '';
let net = null, myId = 'p1', spectating = false, lobby = null, specIdx = 0;
let crLast = ''; // dernière carte / épreuve choisie dans la carrière : le focus y revient au retour (manette)
let careerRun = null; // carrière hors ligne : { mode, L, tracks } de l'épreuve en cours
let resumeT = 0, resumeGo = 0; // décompte à la reprise après une pause (hors ligne)
let introT = 0; // présentation du mode et du circuit avant le compte à rebours (hors ligne)
let local = null, localInps = [], localCams = []; // partie locale en écran scindé : { n, devs, ids }

// opts (Tour du monde / championnat) : track, laps, ai (niveau des IA), cars (nombre de voitures en élimination)
// L'écran de chargement s'affiche d'abord (2 images), puis on prépare la course : sinon le navigateur restait figé
// sur l'écran précédent pendant la création des voitures et du décor, et l'animation n'apparaissait qu'à la fin.
let startTok = 0;
function startRace(m, opts = {}) {
  const tok = ++startTok, d = TRACKS[opts.track || settings.track];
  fillRaceLoad(MODE_LABEL[m] || 'Course', d, opts.weather);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (tok === startTok) startRaceNow(m, opts); }));
}
function startRaceNow(m, opts = {}) {
  mode = m; lastOpts = opts; local = opts.local || null;
  loadTrack(opts.track || settings.track, opts.weather);
  ghostBest = loadJSON(ghostKey(), null);
  if (!opts.daily) settings.car = okCar(settings.car);
  if (local) local.cars = local.cars.map((c, i) => (i ? (CARS[c] ? c : 'solstice') : okCar(c))); // joueurs 2 à 4 : leurs voitures (vérifiées au salon)
  const pc = opts.daily ? opts.car : okCar(opts.car || settings.car), pcu = customOf(prof.profile, pc);
  const player = { id: 'p1', name: local ? local.names?.[0] || 'Joueur 1' : 'Toi', cfg: carCfg(pc, paintColor(pcu.paint, pcu)), ai: false };
  const entrants = [];
  if (m === 'race' || m === 'elim' || m === 'fracas') {
    const nAI = local ? local.ai : opts.cars ? Math.min(AI_NAMES.length, opts.cars - 1) : m === 'race' ? RACE_AI : OTHER_AI, // Adrien 15/12 : course contre les IA = 20 voitures
      base = opts.ai || (AI_LEVELS[settings.aiLevel] || AI_LEVELS.intermediaire).skill;
    const sk = aiSkills(base, nAI), looks = aiLooks(opts.ai ? levelOfSkill(opts.ai) : settings.aiLevel, sk); // peloton éparpillé, voitures variées selon le niveau
    if (opts.guard) { // Ère dimensionnelle : duel contre un gardien ou contre le Reflet (ton double en antimatière, dans ta voiture)
      const g = opts.guard, gc = CARS[g.car] || {};
      const cfg = g.style === 'reflet' ? carCfg(pc) : { ...aiCfgLook(AI_CAR_IDS[1], looks[0], AI_LIVERIES[0]), ...spaceAiLook(track.def, 0), id: g.car, hover: !!gc.hover, ...(gc.hw != null ? { hw: gc.hw } : {}), ...(gc.hl != null ? { hl: gc.hl } : {}) };
      entrants.push({ id: 'ai0', name: g.name, cfg, ai: true, skill: base + (g.skill || 0), guard: g });
    } else
    AI_NAMES.slice(0, nAI).forEach((n, i) => entrants.push({ id: 'ai' + i, name: n, cfg: { ...aiCfgLook(AI_CAR_IDS[(i + 1) % AI_CAR_IDS.length], looks[i], AI_LIVERIES[i]), ...spaceAiLook(track.def, i) }, ai: true, skill: sk[i] }));
    entrants.push(player); // le joueur part en dernière ligne
  } else entrants.push(player);
  if (local) { local.ids = ['p1']; local.cars.slice(1, local.n).forEach((car, i) => { const id = 'p' + (i + 2); local.ids.push(id); entrants.push({ id, name: local.names?.[i + 1] || 'Joueur ' + (i + 2), cfg: carCfg(car, LOCAL_COLORS[i + 1]), ai: false }); }); }
  R = createRace(track, m, entrants, { rushL: opts.rushL, elimPer: opts.elimPer });
  if (m === 'drift') { setupDrift(R, opts.rounds || 3); R.drift.judges = R.cars.length > 1; } // solo : note auto seule ; écran partagé : les autres notent
  else if (opts.laps && m !== 'elim' && m !== 'rush') R.laps = opts.laps;
  if (m === 'tt') R.laps = opts.laps || TT_LAPS;
  if (entrants.length > 1) R.aiLevel = AI_LEVELS[settings.aiLevel] || AI_LEVELS.intermediaire;
  if (opts.guard?.style === 'reflet') { const rc = R.cars.find((c) => c.id === 'ai0'); if (rc) rc.reflet = true; }
  R.lvl = settings.aiLevel || 'intermediaire'; R.nAI = entrants.filter((e) => e.ai).length; // niveau et IA réels de la course (récompenses)
  myId = 'p1'; spectating = false;
  setupRace();
}

// Pseudo au-dessus des voitures (joueurs en ligne surlignés, IA plus discrètes)
function nameTag(root, name, human, title) {
  const c = document.createElement('canvas'); c.width = 256; c.height = title ? 96 : 64;
  const g = c.getContext('2d'); g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(250, g.measureText(name).width + 28);
  g.fillStyle = human ? 'rgba(255,60,140,.85)' : 'rgba(20,12,36,.7)'; g.beginPath(); if (g.roundRect) g.roundRect((256 - w) / 2, 8, w, 48, 22); else g.rect((256 - w) / 2, 8, w, 48); g.fill();
  g.fillStyle = '#fff'; g.fillText(name, 128, 33);
  if (title) { g.font = 'bold 22px sans-serif'; g.fillStyle = '#ffc861'; g.fillText('✦ ' + title, 128, 78); } // titre sous le pseudo (Passeur de Faille)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.material.userData.ownMap = true;
  s.scale.set(3.2, title ? 1.2 : 0.8, 1); s.position.y = title ? 2.5 : 2.3; s.renderOrder = 10; root.add(s);
  return s;
}
function setupRace() {
  ratioCeil = Infinity; freezes.length = 0;
  const m = mode;
  me = R.cars.find((c) => c.id === myId) || R.cars[0];
  for (const md of models) { scene.remove(md.root); disposeCarModel(md); }
  const myC = customOf(prof.profile, me.cfg.id); { const e = engineFor(me.cfg.id, myC.engine); audio.setEngine(e.id, e.pitch); }
  { const d = track.def, th0 = d.theme || 'coast'; let h = 0; for (const ch of d.id || '') h = (h * 31 + ch.charCodeAt(0)) | 0;
    void th0; void h; audio.raceMusic(d.id); } // musique du menu en fondu, puis un morceau au hasard (src/shared/music.js)
  { const w = weatherFor(track.def), th = track.def.theme || 'coast';
    audio.setAmbience({ rain: w === 'rain' ? 0.7 : w === 'storm' ? 1 : 0, wind: w === 'storm' ? 0.8 : w === 'blizzard' ? 1 : th === 'snow' ? 0.35 : 0.12,
      sea: th === 'coast' && w !== 'blizzard' ? 0.8 : 0, city: th === 'city' ? 0.9 : 0 }); }
  models = R.cars.map((c) => { const mine = c === me, oc = !mine && c.cfg.look ? { ...DEFAULT_CUSTOM, ...c.cfg.look } : null, cu = mine ? myC : oc; const md = createCarModel(cu ? paintColor(cu.paint, cu) ?? c.cfg.color : c.cfg.color, { id: c.cfg.id, custom: cu }); scene.add(md.root); if (!mine && R.cars.length > 1) md.tag = nameTag(md.root, c.name, !c.isAI, c.cfg.look?.pf ? PF_TITLE : null); return md; });
  import('./carModel.js').then((M) => { for (const md of models) M.setCarNight(md, world.roadNight === 1); });
  if (ghostModel) { scene.remove(ghostModel.root); disposeCarModel(ghostModel); }
  ghostModel = createCarModel(0, { ghost: true, id: me.cfg.id }); ghostModel.root.visible = false; scene.add(ghostModel.root);
  ghostRec = [];
  prev.clear();
  skids.clear(); trails.clear();
  setupFracasView();
  camYaw = me.h; finishShownAt = 0; acc = 0; specIdx = 0;
  $('lap').textContent = `0/${R.laps}`;
  const dOpts = lastOpts, isDefi = !!(m === 'tt' && dOpts?.daily);
  $('ttRef').classList.toggle('defi', isDefi);
  if (isDefi) { // Défi de la semaine (Adrien 15/12) : pas d'étoiles, un seul chrono à battre = le record de la semaine
    ttGain = { xp: 0, cr: 0, laps: 0 }; setDefiTarget();
    Acc.defiTop().then((r) => { if (r && !r.err) { defiTopCache = r; defiTopAt = Date.now(); } if (lastOpts === dOpts && !me.finished) setDefiTarget(); });
    // Fantôme = le tour du meilleur de la semaine (Adrien 15/12), sinon ton propre meilleur tour
    Acc.defiGhost().then((g) => { if (g && g.pts?.length && g.week === dOpts.daily && (!g.k || g.k === track.def.id) && lastOpts === dOpts && !me.finished && (!ghostBest || g.t <= ghostBest.time)) { ghostBest = { time: g.t, pts: g.pts, name: g.name }; setHUD('best', fmt(g.t)); } });
  } else if (m === 'tt') { // chronos de référence bronze / argent / or
    $('ttLbl').textContent = 'Chronos de référence · meilleur tour';
    ttT = ((tourEv && tourEv.targets) || ttTargets(track.def.id)).map((t) => +(t * TT_LEVEL_K[settings.aiLevel || 'intermediaire']).toFixed(2)); ttGain = { xp: 0, cr: 0, laps: 0 };
    for (const row of document.querySelectorAll('#ttRef .tr')) row.querySelector('.t').textContent = fmt(ttT[+row.dataset.k]);
    ['b', 's', 'g'].forEach((c, k) => { document.querySelector(`#ttRef .mk.${c}`).style.left = (ttBar(ttT[k]) * 100).toFixed(1) + '%'; });
  }
  $('delta').textContent = '';
  showRaceInfo();
  setState('race');
  audio.setMusicIntensity(2);
  // Compile tous les shaders avant le départ : évite les à-coups quand une voiture ou un décor apparaît
  // (en tâche de fond : le navigateur compile en parallèle, sans geler l’image)
  raceReady = Promise.allSettled([import('./assets.js').then((A) => A.allLoaded()), ...models.map((md) => md.ready).filter(Boolean), renderer.compileAsync?.(scene, camera)]);
  showRaceLoad();
}

// ---------- Écran de chargement d'une partie (15/12) ----------
// Affiché pendant que le décor, les voitures et les shaders se préparent (6 s au plus) : le départ hors ligne
// (présentation puis 3, 2, 1) attend la fin du chargement ; en ligne, l'attente des autres pilotes prend le relais.
let raceReady = Promise.resolve(), raceLoading = false, raceLoadTok = 0;
const LOAD_TIPS = ['Le dérapage remplit la jauge de boost : plus il est long, plus elle monte.', 'Les bonus néon sur la piste donnent aussi du boost.', 'Garde ton boost pour la sortie des virages.', 'Chaque course rapporte de l’XP et des crédits pour le garage.', 'Le fantôme de ton meilleur tour t’attend en contre-la-montre.', 'Change de caméra en course pour trouver ta vue préférée.', 'Une sortie de piste ralentit beaucoup : mieux vaut lever le pied avant un virage serré.', 'Le Tour du monde débloque des voitures propres à chaque pays.'];
function fillRaceLoad(modeTxt, d, weather) {
  const el = $('raceLoad'), fresh = !el.classList.contains('show');
  if (d) {
    const wx = { rain: 'Pluie', storm: 'Orage', blizzard: 'Tempête de neige', snow: 'Neige' }[weatherFor(weather ? { ...d, weather } : d)];
    const reg = d.region && d.region !== d.name && d.region !== 'Heure de pointe' ? d.region[0].toUpperCase() + d.region.slice(1) : '';
    { const sp = document.createElement('b'); sp.textContent = d.name || ''; el.querySelector('.rlName').replaceChildren(sp); } // un dégradé par ligne (nom sur 2 lignes)
    el.querySelector('.rlSub').textContent = [reg, wx].filter(Boolean).join(' · ');
  }
  el.querySelector('.rlMode').textContent = modeTxt;
  if (fresh) el.querySelector('.rlTip').innerHTML = '<b>Astuce</b>' + escapeHtml(LOAD_TIPS[Math.floor(Math.random() * LOAD_TIPS.length)]);
  raceLoadTok++; el.classList.remove('out'); el.classList.add('show'); raceLoading = true;
}
function showRaceLoad() {
  fillRaceLoad(raceSteps().slice(0, 2).join(' · '), track.def);
  const el = $('raceLoad'), tok = raceLoadTok, race = R;
  Promise.race([raceReady, new Promise((r) => setTimeout(r, 6000))])
    .then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    .then(() => {
      if (tok !== raceLoadTok) return;
      raceLoading = false; el.classList.remove('show'); el.classList.add('out');
      setTimeout(() => { if (tok === raceLoadTok) el.classList.remove('out'); }, 400);
      if (R === race && mode !== 'online') showRaceInfo(); // la présentation du circuit démarre quand on le voit
    });
}
function hideRaceLoad() { if (!raceLoading) return; raceLoadTok++; raceLoading = false; $('raceLoad').classList.remove('show', 'out'); }

// En ligne : on envoie sa voiture ET son apparence (peinture, finition, jantes, sticker) pour que les autres la voient
function sendMyCar() {
  if (!net) return;
  if (!canDrive(settings.car)) settings.car = okCar(settings.car);
  const cu = customOf(prof.profile, settings.car), look = {};
  for (const k of ['paint', 'finish', 'rim', 'sticker', 'paint2', 'hex', ...Object.keys(TUNING), 'pzone', 'psize']) look[k] = cu[k];
  if (cu.pstk && Acc.account.user) { look.pstk = cu.pstk; look.powner = Acc.account.user.name; } // sticker perso : seuls mes amis pourront le charger
  if (guardBeaten(prof.profile, 'horizon', true)) look.pf = 1; // titre « Passeur de Faille » affiché sous mon pseudo chez les autres
  net.send({ t: 'car', v: settings.car, look });
}
function setState(s) {
  if (s === 'dim') { spaceDeepWant = true; s = 'space'; } // l'ère dimensionnelle = la carte de l'espace dézoomée
  else if (s === 'space' && state !== 'space' && !tourEv?.dim) spaceDeepWant = false;
  if (camera.view?.enabled) { camera.clearViewOffset(); } // décalage de l’aperçu du salon : jamais en course
  if (s !== 'race' && s !== 'paused') hideRaceLoad();
  if (s !== 'garage') $('carSecret')?.classList.remove('show'); // on quitte la course pendant son chargement
  if (s === 'menu' && howtoReady && !howtoSeen()) s = 'howto'; // 1re arrivée au menu (après connexion ou invité) : « Comment jouer »
  if (s === 'lobby' && state !== 'lobby') sendMyCar(); // retour au salon (garage, fin de course) : apparence à jour
  $('results').classList.remove('underLb'); $('lb').classList.remove('show');
  if (s !== 'race') { const sl = $('speedLines'); if (sl) sl.style.display = 'none'; boostScreen(0, 0); }
  if (s === 'race' && state === 'paused' && mode !== 'online' && R && R.t > 0) { resumeT = 3; resumeGo = 0; acc = 0; } // reprise : décompte 3, 2, 1
  if (s !== 'race') resumeT = 0;
  if (s === 'menu' || s === 'play' || s === 'offline' || s === 'tour' || s === 'lobby') careerRun = null; // on quitte la carrière
  state = s;
  document.body.classList.toggle('racing', s === 'race' || s === 'paused');
  document.body.classList.toggle('drifting', !!(R && R.drift) && (s === 'race' || s === 'paused'));
  if (!(R && R.drift) || (s !== 'race' && s !== 'paused')) hideDriftHud();
  touchUI.showControls(s === 'race' && !local, { online: mode === 'online' }); // téléphone : boutons de conduite
  document.body.classList.toggle('resState', s === 'results');
  if (s !== 'results' && peekId) closePeek(true);
  document.body.classList.toggle('local', !!local && (s === 'race' || s === 'paused'));
  // hors course, le compte à rebours ne doit jamais rester affiché (ex. on quitte pendant le départ)
  if (s !== 'race' && s !== 'paused') { $('banner').classList.remove('show'); $('banner').textContent = ''; lastBanner = ''; }
  for (const id of ['daily', 'shop', 'local', 'menu', 'pause', 'results', 'opts', 'binds', 'mp', 'lobby', 'selTrack', 'selCar', 'tour', 'play', 'offline', 'garage', 'welcome', 'friends', 'ranks', 'stats', 'lb', 'lvl', 'ach', 'endLen', 'recov', 'myAcc', 'saves', 'career', 'space', 'dim', 'howto']) $(id).classList.remove('show');
  if (s === 'play' || s === 'offline' || s === 'welcome' || s === 'friends' || s === 'stats' || s === 'lvl' || s === 'ach' || s === 'endLen' || s === 'recov' || s === 'myAcc' || s === 'saves' || s === 'howto') $(s).classList.add('show');
  if (s === 'saves') renderSaves();
  if (s === 'howto') { renderHowto(); try { localStorage.setItem('retrofury.howto', '1'); } catch {} }
  if (s === 'career') { $('career').classList.add('show'); renderCareer(); }
  if (s === 'shop') { $('shop').classList.add('show'); renderShop(); }
  if (s === 'daily') { $('daily').classList.add('show'); renderDaily(); }
  if (s === 'local') { $('local').classList.add('show'); locUnready(); renderLocal(); }
  if (s !== 'local' && locCars.length) syncLocalCars(); // voitures 3D du garage scindé libérées
  setLobbyKeys(s === 'local');
  if (s !== 'tour' && s !== 'results') onlineGlobe = false;
  if (s === 'friends') renderFriends();
  if (s === 'ranks') { $('ranks').classList.add('show'); openRanks(); }
  if (s === 'mp') pollFriendRooms(true); // salons des amis à droite
  if (s === 'stats') renderStats();
  if (s === 'ach') renderAch();
  if (s === 'offline') { renderModeBars(); renderEraBtn(); }
  if (s === 'menu') { for (const a of prof.claimAchievements()) notify(`🏆 Succès : <b>${a.name}</b> · +${a.xp} XP · +${a.cr} crédits`, 'ok'); renderProfile(); }
  if (s === 'menu') { renderAcct(); renderDefiBanner(); }
  updateFrBtn();
  if (s === 'garage') { $('garage').classList.add('show'); renderGarageScreen(); }
  if (s === 'space') { $('space').classList.add('show'); renderSpace(); }
  if (s !== 'tour') $('tour').classList.remove('leaving');
  if (s === 'tour') { if (!onlineGlobe) useTourLevel(); $('tour').classList.add('show'); renderTour(); const cur = REGIONS.find((r) => regionState(tourStars(), r) === 'current') || REGIONS[0]; if (!tourCountry && globe) globe.focus(cur.country, false); globeSel = Math.max(0, REGIONS.filter((r) => regionState(tourStars(), r) !== 'locked').indexOf(cur)); }
  if (s === 'selTrack') { tourEv = null; if (!tracksFor(pendingMode).includes(settings.track)) { settings.track = tracksFor(pendingMode)[0]; saveSettings(); } loadTrack(settings.track); $('selTrack').classList.add('show'); renderGarage(); }
  if (s === 'selCar') { $('selCar').classList.add('show'); renderGarage(); showPreview(true); } else if (s === 'garage') showPreview(true); else showPreview(false);
  if (s !== 'shop' && shopParsed.size) dropShopParsed();
  if (s === 'lobby') showLobbyStep();
  if (s === 'menu') $('menu').classList.add('show');
  if (s === 'paused') { renderCtrl(); $('pause').classList.add('show'); }
  $('raceInfo').style.visibility = s === 'paused' ? 'hidden' : ''; // l'intro (« Tempête de neige »…) passait par-dessus le menu pause
  if (s === 'results') $('results').classList.add('show');
  if (s === 'mp') { $('mp').classList.add('show'); $('mpName').value = settings.name || ''; }
  if (s === 'lobby') { $('lobby').classList.add('show'); renderLobby(); }
  const isOnline = mode === 'online';
  $('pRestart').style.display = isOnline ? 'none' : '';
  const hud = s === 'race' || s === 'paused' || s === 'results';
  for (const id of ['hudTL', 'hudTR', 'hudBR', 'hudBL']) $(id).style.display = hud ? '' : 'none';
  $('hudTL').style.visibility = mode !== 'tt' ? 'visible' : 'hidden';
  $('ttRef').style.display = hud && mode === 'tt' ? 'block' : 'none';
  document.body.classList.toggle('rushMode', hud && R?.mode === 'rush');
  if (s === 'menu' || s === 'howto' || s === 'welcome' || s === 'friends' || s === 'ranks' || s === 'stats' || s === 'play' || s === 'offline' || s === 'garage' || s === 'tour' || s === 'lobby' || s === 'mp' || s === 'selTrack' || s === 'selCar' || s === 'shop' || s === 'daily') audio.menuMusic();
  if (s === 'race') canvas.focus();
  if (s !== 'race' && s !== 'results') hidePlace();
  if (s !== 'results') stopMiniCar();
  updateBackFab();
  clearPresses();
}

// Bouton Retour toujours visible en haut à gauche : il déclenche le Retour du panneau affiché
function visibleBack() { const pnl = [...document.querySelectorAll('.panel.show')].pop(); return pnl && [...pnl.querySelectorAll('.backBtn')].find((b) => !b.closest('.hidden')); }
function updateBackFab() { $('backFab').style.display = visibleBack() ? 'block' : 'none'; updateFrBtn(); }
$('backFab').addEventListener('click', () => { const b = visibleBack(); if (b) b.click(); });
new MutationObserver(updateBackFab).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

// Arrivée : la place apparaît en grand, or / argent / bronze puis du bronze vers le noir
function placeColor(p, n) {
  if (p === 1) return '#ffd23f';
  if (p === 2) return '#dfe4ea';
  const t = n > 3 ? (p - 3) / (n - 3) : 0, a = [205, 127, 50], b = [26, 20, 18];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}
let placeTimer = 0;
function showPlace(p, n) {
  const el = $('placeBanner');
  el.innerHTML = `${p}<small>${p === 1 ? 'er' : 'e'}</small>`; el.style.fontSize = '';
  el.style.color = placeColor(p, n);
  el.classList.remove('show'); el.style.opacity = ''; void el.offsetWidth; el.classList.add('show');
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => { el.classList.remove('show'); el.style.opacity = '0'; }, 2300);
}
function showBanner(text, color) {
  const el = $('placeBanner');
  el.textContent = text; el.style.color = color; el.style.fontSize = 'min(13vh,120px)';
  el.classList.remove('show'); el.style.opacity = ''; void el.offsetWidth; el.classList.add('show');
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => { el.classList.remove('show'); el.style.opacity = '0'; }, 2300);
}
function hidePlace() { clearTimeout(placeTimer); const el = $('placeBanner'); el.classList.remove('show'); el.style.opacity = '0'; }

// ---------- Menus ----------
let optsFrom = 'menu';
// Modes hors ligne : on choisit d'abord le niveau (force des adversaires, sans le dire).
const MODE_ACTS = ['race', 'tt', 'elim', 'tour', 'champ', 'endur', 'fracas', 'rush', 'ere', 'dim'];
let lvlFor = 'race';
const MODE_CAR_OF = { race: 'race', elim: 'elim', tt: 'tt', champ: 'champ', tour: 'tour', endur: 'endur' };
const LEVEL_DESC = {
  debutant: 'Pour découvrir, adversaires accessibles', intermediaire: 'Ça se bat, il faut des trajectoires propres',
  expert: 'Peu d’erreurs permises', allstar: 'Le plus haut niveau, chaque dixième compte',
};
// Jauge « batterie » d'un niveau (même style que celles des modes), plafonnée à 100 %
function lvlBat(f) {
  f = Math.max(0, Math.min(1, f || 0)); const pc = Math.floor(f * 100), col = `hsl(${Math.round(f * 120)},80%,52%)`;
  return `<span class="bat lvlBat"><span class="cell"><i style="width:${Math.max(3, pc)}%;background:${col}"></i></span><span>${pc} %</span></span>`;
}
function openLevel(a) {
  lvlFor = a;
  if (a === 'rush') { openRushLevel(); return; }
  $('lvlMode').textContent = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', champ: 'Championnat', tour: 'Tour du monde', endur: 'Endurance', fracas: 'Fracas', ere: 'Ère spatiale', dim: 'Ère dimensionnelle' }[a];
  $('lvlList').innerHTML = (CAREER_MODES.includes(a) ? careerLevels(a) : LEVEL_IDS).map((l) => {
    const car = Object.keys(UNLOCKS.car).find((id) => UNLOCKS.car[id].done === `${MODE_CAR_OF[a]}:${l}`);
    const got = car && prof.unlocked('car', car);
    let prize = car ? (got ? `✓ ${carNameHTML(car)} gagnée` : `🔒 À gagner : ${carNameHTML(car)}`) : '';
    if (isStepMode(a)) { const cars = Object.keys(UNLOCKS.car).filter((id) => (UNLOCKS.car[id].done || '').startsWith(`${a}:${l}:`)); prize = cars.length ? cars.map((id) => (prof.unlocked('car', id) ? '✓ ' : '🔒 ') + carNameHTML(id)).join(' · ') : ''; }
    if (CAREER_MODES.includes(a)) {
      const LV = careerLevels(a), open = careerLevelOpen(prof.profile, a, l), n = careerCount(prof.profile, a, l), prev = LV[LV.indexOf(l) - 1], tot = careerMaps(a, l).length, unit = isStepMode(a) ? 'épreuves' : 'cartes';
      if (!open) return `<button disabled class="locked">🔒 ${LEVEL_NAMES[l]}<small>Réussis d’abord les ${careerMaps(a, prev).length} ${unit} du niveau ${LEVEL_NAMES[prev]}</small></button>`;
      return `<button data-act="lvl" data-l="${l}" class="${l === (settings.aiLevel || 'intermediaire') ? 'primary' : ''}">${LEVEL_NAMES[l]} <small class="prize">${n}/${tot} ${unit}</small><small>${LEVEL_DESC[l]}</small><small class="prize">${prize}</small></button>`;
    }
    if (a === 'endur') { // Endurance : un nombre de circuits par niveau, niveau suivant ouvert en gagnant le précédent
      const i = LEVEL_IDS.indexOf(l), prev = LEVEL_IDS[i - 1], open = true, n = endurCount(l), sv = (prof.profile.endur || {})[l];
      if (!open) return `<button disabled class="locked">🔒 ${LEVEL_NAMES[l]} <small class="prize">${n} circuits</small><small>Gagne d’abord l’endurance ${LEVEL_NAMES[prev]}</small></button>`;
      return `<button data-act="lvl" data-l="${l}" class="${l === (settings.aiLevel || 'intermediaire') ? 'primary' : ''}">${LEVEL_NAMES[l]} <small class="prize">${n} circuits · ${endDur(n)}${sv ? ` · en cours : circuit ${sv.idx + 1}/${n}` : ''}</small><small>${LEVEL_DESC[l]}</small><small class="prize">${prize}</small></button>`;
    }
    if (a === 'tour' && !tourLevelOpen(prof.profile.tourL, l)) return `<button disabled class="locked">🔒 ${LEVEL_NAMES[l]}${l === 'expert' ? '<em class="sNote">débloque les versions <b class="sTag">S</b> des voitures de pays</em>' : l === 'allstar' ? '<em class="sNote">débloque les versions <b class="sTag">SX</b> des voitures de pays</em>' : ''}<small>Termine d’abord le Tour du monde en ${LEVEL_NAMES[TOUR_LEVELS[TOUR_LEVELS.indexOf(l) - 1]]}</small></button>`;
    return `<button data-act="lvl" data-l="${l}" class="${l === (settings.aiLevel || 'intermediaire') ? 'primary' : ''}">${LEVEL_NAMES[l]}${a === 'tour' && l === 'expert' ? '<em class="sNote">débloque les versions <b class="sTag">S</b> des voitures de pays</em>' : a === 'tour' && l === 'allstar' ? '<em class="sNote">débloque les versions <b class="sTag">SX</b> des voitures de pays</em>' : ''}${a === 'tour' ? lvlBat(tourLevelProgress(prof.profile, l)) : a === 'ere' ? lvlBat(spaceStars(prof.profile.tourL?.[l]) / SPACE_MAX) : `<small>${LEVEL_DESC[l]}${a === 'tt' ? ' · chronos plus serrés' : ''}</small>`}<small class="prize">${prize}</small></button>`;
  }).join('');
  setState('lvl');
}
// ---------- Carrière hors ligne : 6 cartes par mode et par niveau ----------
function trackSvg(id) {
  const d = TRACKS[id]; if (!d) return '';
  const P = d.points; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const k = 90 / Math.max(x1 - x0, z1 - z0, 1), ox = (100 - (x1 - x0) * k) / 2, oz = (100 - (z1 - z0) * k) / 2;
  const pts = P.filter((_, i) => i % 2 === 0).map(([x, z]) => `${(ox + (x - x0) * k).toFixed(1)},${(oz + (z - z0) * k).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 100 100"><polygon points="${pts}" fill="none" stroke="#ffd23f" stroke-width="3.2" stroke-linejoin="round"/></svg>`;
}
const MODE_NAME = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', champ: 'Championnat', endur: 'Endurance', fracas: 'Fracas' };
const CAREER_GOAL = { race: 'Réussis chaque épreuve (gagne la course ou l’élimination, décroche l’argent en contre-la-montre)', elim: 'Sois le dernier survivant sur chaque carte', tt: 'Décroche l’argent sur chaque carte', champ: 'Sois champion des 2 coupes', endur: 'Gagne l’endurance sur les 6 cartes enchaînées', fracas: 'Gagne la course sur chaque carte' };
function renderCareer() {
  if (lvlFor === 'rush') { renderRushCareer(); return; }
  $('crGrid').classList.remove('rushGrid'); $('crGrid').classList.toggle('fewGrid', lvlFor === 'champ' || lvlFor === 'endur'); $('career').querySelector('h2').textContent = 'Choisis la carte';
  const m = lvlFor, L = settings.aiLevel || 'debutant', maps = careerMaps(m, L), P = prof.profile, n = careerCount(P, m, L);
  $('crMode').textContent = `${MODE_NAME[m]} · ${LEVEL_NAMES[L]}`;
  const LVs = careerLevels(m), nextL = LVs[LVs.indexOf(L) + 1];
  const carsTxt = isStepMode(m) ? ` Voitures à ${COURSE_STEPS.join(', ')} épreuves.` : '';
  $('crProg').innerHTML = `<b>${n}/${maps.length}</b> · ${CAREER_GOAL[m]}${nextL ? ` pour ouvrir le niveau ${LEVEL_NAMES[nextL]}` : ''}.${carsTxt}`;
  const card = (id, act, k) => { const d = TRACKS[id], ok = mapDone(P, m, L, id), em = false ? `<em class="evMode">${k + 1}. ${MODE_NAME[careerEvMode(m, L, id)]}</em>` : ''; return `<button class="cmap${ok ? ' done' : ''}${act ? '' : ' static'}" ${act ? `data-act="cmap" data-id="${id}"` : 'tabindex="-1"'}>${ok ? '<span class="ok">✓</span>' : ''}${act ? `<span class="cnum">${k + 1}</span>` : ''}${em}${trackSvg(id)}<b>${escapeHtml(d?.name || id)}</b><small>${escapeHtml(d?.region || '')}</small></button>`; };
  let html = '';
  if (m === 'champ') cupsOf(m, L).forEach((cup, i) => { const ok = cup.every((id) => mapDone(P, m, L, id)); html += `<div class="cup"><b>Coupe ${i + 1}${ok ? ' ✓' : ''}</b><button class="${ok ? '' : 'primary'}" data-act="ccup" data-i="${i}">Lancer la coupe ${i + 1} (3 courses)</button></div>` + cup.map((id) => card(id, false)).join(''); });
  else if (m === 'endur') html = maps.map((id) => card(id, false)).join('');
  else html = maps.map((id, k) => card(id, true, k)).join('');
  $('crGrid').innerHTML = html;
  $('crFoot').innerHTML = m === 'endur' ? `<button class="primary" data-act="cendur">Lancer l’endurance (6 circuits enchaînés)</button>` : (m === 'champ' ? '' : `<button data-act="crFree">Course libre (autres circuits)</button>`);
  const first = (crLast && $('crGrid').querySelector(`[data-act=cmap][data-id="${crLast}"]`)) || $('crGrid').querySelector('button[data-act]') || $('crFoot').querySelector('button'); if (first) padFocus(first);
}
function startMode(a) {
  if (a === 'race' || a === 'tt' || a === 'elim' || a === 'fracas') { pendingMode = a; champ = null; setState('selTrack'); }
  if (a === 'fullscreen') { toggleFullscreen(); return; }
  if (a === 'tour') { champ = null; tourEv = null; tourCountry = null; if (R) clearRaceModels(); setState('tour'); }
  // Ère spatiale (Adrien 15/12) : bouton au-dessus du Tour, le globe recule puis on arrive sur le système solaire
  if (a === 'ere' && !spaceUnlocked()) return;
  if (a === 'ere') { champ = null; tourEv = null; tourCountry = null; if (R) clearRaceModels(); setState('tour'); setTimeout(() => { if (state === 'tour') goToSpace(); }, 450); }
  if (a === 'dim' && dimUnlocked()) { champ = null; tourEv = null; if (R) clearRaceModels(); setState('dim'); }
  if (a === 'champ') { pendingMode = 'champ'; tourEv = null; champ = null; setState('selCar'); }
  if (a === 'endur') { tourEv = null; champ = null; renderEndLen(); setState('endLen'); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  audio.initAudio(settings); audio.ensureMusic(); audio.sfx('click');
  const a = b.dataset.act;
  if (a === 'fullscreen') { toggleFullscreen(); return; } // bouton ⛶ (il ne faisait plus rien : l'action n'était traitée que pour les modes)
  // Menu en 3 étapes : mode -> circuit -> voiture
  if (MODE_ACTS.includes(a)) { if (b.closest('#offline')) openLevel(a); else startMode(a); }
  if (a === 'lvl') { crLast = ''; settings.aiLevel = b.dataset.l; saveSettings(); prof.setTourLevel(settings.aiLevel); if (CAREER_MODES.includes(lvlFor) || lvlFor === 'rush') { careerRun = null; setState('career'); } else startMode(lvlFor); }
  if (a === 'crBack') setState('lvl');
  if (a === 'cmap') { const id = b.dataset.id; crLast = id; careerRun = { mode: lvlFor, L: settings.aiLevel, tracks: [id] }; pendingMode = careerEvMode(lvlFor, settings.aiLevel, id); champ = null; tourEv = null; settings.track = id; saveSettings(); loadTrack(id); setState('selCar'); }
  if (a === 'ccup') { const cup = cupsOf('champ', settings.aiLevel)[+b.dataset.i]; careerRun = { mode: 'champ', L: settings.aiLevel, tracks: cup }; pendingMode = 'champ'; champ = null; tourEv = null; loadTrack(cup[0]); setState('selCar'); }
  if (a === 'cendur') { const six = careerMaps('endur', settings.aiLevel); careerRun = { mode: 'endur', L: settings.aiLevel, tracks: six }; pendingMode = 'endur'; champ = null; tourEv = null; loadTrack(six[0]); setState('selCar'); }
  if (a === 'crFree') { careerRun = null; startMode(lvlFor); }
  if (a === 'rushEv') { crLast = b.dataset.n; careerRun = { mode: 'rush', L: settings.aiLevel, n: +b.dataset.n, tracks: ['pointe'] }; pendingMode = 'rush'; champ = null; tourEv = null; loadTrack('pointe', rushEvOf(careerRun.L, careerRun.n).w); setState('selCar'); }
  if (a === 'rushFree') { careerRun = { mode: 'rush', L: settings.aiLevel, n: 0, tracks: ['pointe'] }; pendingMode = 'rush'; champ = null; tourEv = null; loadTrack('pointe', 'couchant'); setState('selCar'); }
  if (a === 'rushNext' && careerRun) { careerRun = { ...careerRun, n: +b.dataset.id }; clearRaceModels(); startRush(careerRun.L, careerRun.n); return; }
  if (a === 'lvlBack') setState('offline');
  if (onlineGlobe && ['country', 'globeBack', 'ev', 'toOffline'].includes(a)) { globeAct(a, b); return; }
  if (a === 'country') openCountry(b.dataset.c);
  if (a === 'globeBack') closeCountry();
  if (a === 'spEv') { careerRun = null; const ev = SPACE_EVENTS[b.dataset.id]; if (ev && spaceUnlocked() && astreOpen(prof.profile.tour, ASTRES.find((x) => x.id === ev.region))) { tourEv = ev; pendingMode = ev.mode; loadTrack(ev.track || ev.tracks[0]); setState('selCar'); } }
  if (a === 'toSpace') goToSpace();
  if (a === 'era') openEra();
  if (a === 'dimEv') { careerRun = null; const ev = DIM_EVENTS[b.dataset.id]; if (ev && dimUnlocked() && destOpen(prof.profile.tour, DESTS.find((x) => x.id === ev.region))) { tourEv = ev; pendingMode = ev.mode; loadTrack(ev.track); setState('selCar'); } }
  if (a === 'dimBack') setState('offline');
  if (a === 'toGlobe') { spaceAstre = null; setState('tour'); }
  if (a === 'toDeep') setSpaceDeep(true);
  if (a === 'toSystem') setSpaceDeep(false);
  if (a === 'tourLvl') setTourLvl(b.dataset.l);
  if (a === 'astre') openAstre(b.dataset.a);
  if (a === 'spaceBack') closeAstre();
  if (a === 'ev') { careerRun = null; const ev = EVENTS[b.dataset.id]; if (ev && regionOpen(prof.profile.tour, REGIONS.find((r) => r.id === ev.region))) { tourEv = ev; pendingMode = ev.mode; loadTrack(ev.track || ev.tracks[0]); setState('selCar'); } }
  if (a === 'nextRace' && champ && champ.idx + 1 < champ.tracks.length) { champ.idx++; startRace('race', { track: champ.tracks[champ.idx], laps: champ.laps, ai: champAi(), local: champ.def.local }); }
  if (a === 'toCar' && prof.unlocked('track', settings.track)) setState('selCar');
  if (a === 'toTrack') { if (careerRun) setState('career'); else if (tourEv?.dim) { setState('dim'); openAstre(tourEv.region); } else if (tourEv?.space) { setState('space'); openAstre(tourEv.region); } else if (tourEv) setState('tour'); else if (pendingMode === 'endur') setState('endLen'); else if (pendingMode === 'champ' || pendingMode === 'drift') setState('offline'); else setState('selTrack'); }
  // aperçu ouvert depuis la vitrine : Retour ramène au même endroit de la vitrine, sur la même voiture (Adrien 13/12)
  if (a === 'toMenu' && state === 'garage' && garView === 'det' && garFromGrid) {
    const back = garFromGrid; garFromGrid = null; garView = 'vit'; renderGarageScreen();
    $('garGrid').scrollTop = back.scroll;
    const c = document.querySelector(`#garGrid .garCard[data-id="${garageCar}"]`); if (c) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest' }); }
    return;
  }
  if (a === 'toMenu' && state === 'garage' && garReturn) { const r = garReturn; garReturn = null; setState(r === 'lobby' && net ? 'lobby' : 'selCar'); if (r === 'lobby') lobbyCarChanged(); return; }
  if (a === 'toMenu') setState('menu');
  if (a === 'garFromSel') { garReturn = 'selCar'; garageCar = settings.car; garCust = null; garView = 'vit'; setState('garage'); }
  // ---- compte, amis, statistiques, classements ----
  if (a === 'wLogin' || a === 'wRegister') { welcomeView(a === 'wLogin' ? 'login' : 'register'); }
  if (a === 'wBack') welcomeView('choice');
  if (a === 'wForgot') welcomeView('forgot');
  if (a === 'recOk') setState('menu');
  if (a === 'myAcc') { const du = Acc.account.user; $('devBox').style.display = du?.dev ? '' : 'none'; if (du?.dev) { $('devBox').querySelector('[data-act=devFull]').disabled = !!du.devFull; $('devBox').querySelector('[data-act=devRestore]').disabled = !du.devFull; } $('myAccMsg').textContent = ''; $('myAccMsg').classList.remove('good'); $('nameNew').value = Acc.account.user?.name || ''; setState('myAcc'); }
  if (a === 'devFull' || a === 'devRestore') Acc.devProfile(a === 'devFull').then((r) => { if (r.err) { $('myAccMsg').textContent = r.err; return; } $('myAccMsg').textContent = a === 'devFull' ? 'Jeu à 100 % : rechargement…' : 'Progression remise : rechargement…'; $('myAccMsg').classList.add('good'); setTimeout(() => location.reload(), 600); });
  if (a === 'newRecov') Acc.newRecovery().then((r) => { if (r.recovery) { $('recCode').textContent = r.recovery; setState('recov'); } else $('myAccMsg').textContent = r.err || 'Échec.'; });
  if (a === 'wGuest') { try { localStorage.setItem('retrofury.guest', '1'); } catch {} setState('menu'); }
  if (a === 'signin') { welcomeView('choice'); setState('welcome'); }
  if (a === 'logout') { Acc.logout().then(() => { welcomeView('choice'); setState('welcome'); }); }
  if (a === 'friends') { friendsFrom = state === 'lobby' ? 'lobby' : state === 'friends' ? friendsFrom : 'menu'; setState('friends'); }
  if (a === 'ach') setState('ach');
  if (a === 'endGo') { const L = settings.aiLevel || 'debutant'; pendingMode = 'endur'; endurN = endurCount(L); endurResume = b.dataset.r ? (prof.profile.endur || {})[L] : null; if (!b.dataset.r) prof.saveEndur(L, null); loadTrack(endurTracks(L)[endurResume ? endurResume.idx : 0]); setState('selCar'); }
  if (a === 'mpNext' && net) net.send({ t: 'next' });
  if (a === 'mpRematch' && net) net.send({ t: 'start' });
  if (a === 'lInvite') { friendsFrom = 'lobby'; setState('friends'); }
  if (a === 'frBack') setState(friendsFrom === 'lobby' && net ? 'lobby' : 'menu');
  if (a === 'ranks') { ranksFrom = state === 'lobby' ? 'lobby' : state === 'ranks' ? ranksFrom : 'menu'; setState('ranks'); }
  if (a === 'rkMode') { rk.mode = b.dataset.m; rk.sub = ''; loadRanks(); }
  if (a === 'rkView') { rk.view = b.dataset.v; if (rk.mode === 'tour' && rk.view === 'friends' && rk.sub) { rk.sub = ''; loadRanks(); } else drawRanks(); }
  if (a === 'rkBack') setState(ranksFrom === 'lobby' && net ? 'lobby' : 'menu');
  if (a === 'frAcc') answerRequest(b.dataset.n, true);
  if (a === 'frDec') answerRequest(b.dataset.n, false);
  if (a === 'frInv') sendInvite(b.dataset.n, b);
  if (a === 'stats') setState('stats');
  if (a === 'frAdd') addFriendFromInput();
  if (a === 'frDel') Acc.removeFriend(b.dataset.n).then(renderFriends);
  if (a === 'lbOpen') openLeaderboard();
  if (a === 'lbClose') { $('lb').classList.remove('show'); $('results').classList.remove('underLb'); updateBackFab(); setTimeout(() => { const b = $('resBtns').querySelector('button.primary') || $('resBtns').querySelector('button'); if (b) padFocus(b); }, 30); }
  if (a === 'lbTab') { lbTab = b.dataset.t; drawLeaderboard(); }
  if (a === 'go' && prof.unlocked('car', settings.car)) {
    if (tourEv) startEvent(tourEv);
    else if (careerRun && (careerRun.mode === 'champ' || careerRun.mode === 'endur')) startChamp({ tracks: careerRun.tracks, laps: 2, ai: 0, endur: careerRun.mode === 'endur' });
    else if (careerRun && careerRun.mode === 'rush') startRush(careerRun.L, careerRun.n);
    else if (careerRun) startRace(pendingMode);
    else if (pendingMode === 'champ') startChamp({ tracks: tracksFor('champ').filter((id) => prof.unlocked('track', id)).slice(0, 5), laps: 2, ai: 0 }); // 5 courses (les circuits du championnat)
    else if (pendingMode === 'endur') { const L = settings.aiLevel || 'debutant'; startChamp({ tracks: endurTracks(L), laps: 2, ai: 0, endur: true, L }, null, endurResume); endurResume = null; }
    else if (prof.unlocked('track', settings.track)) startRace(pendingMode);
  }
  if (a === 'buyTrack' || a === 'buyCar') {
    const kind = a === 'buyTrack' ? 'track' : 'car', id = kind === 'car' ? settings.car : settings.track;
    if (prof.buy(kind, id)) { audio.sfx('best'); renderGarage(); renderProfile(); }
  }
  if (a === 'carPrev' || a === 'carNext') { do settings.car = CAR_IDS[(CAR_IDS.indexOf(settings.car) + (a === 'carNext' ? 1 : CAR_IDS.length - 1)) % CAR_IDS.length]; while (net && !canDrive(settings.car)); saveSettings(); renderGarage(); sendMyCar(); }
  if ((a === 'carPrev' || a === 'carNext') && state === 'lobby') lobbyCarChanged();
  if (a === 'trkPrev' || a === 'trkNext') { const L = tracksFor(pendingMode); settings.track = L[(Math.max(0, L.indexOf(settings.track)) + (a === 'trkNext' ? 1 : L.length - 1)) % L.length]; saveSettings(); loadTrack(settings.track); renderGarage(); }
  if (a === 'resume') setState('race');
  if (a === 'radioNext') { audio.radioNext(); return; }
  // En pause pendant un championnat : on recommence seulement la course en cours (les points déjà gagnés restent)
  if (a === 'restart' && champ && (state === 'paused' || b.id === 'pRestart')) { startRace('race', { track: champ.tracks[champ.idx], laps: champ.laps, ai: champAi(), local: champ.def.local }); return; }
  if (a === 'restart') { if (champ) startChamp(champ.def, champ.ev); else startRace(mode === 'online' ? 'race' : mode, lastOpts); }
  if (a === 'quit') { if (mode === 'online') leaveOnline(); else { clearRaceModels(); champ = null; if (tourEv?.dim) { setState('dim'); openAstre(tourEv.region); } else if (tourEv?.space) { setState('space'); openAstre(tourEv.region); } else if (tourEv) { const r = REGIONS.find((x) => x.id === tourEv.region); setState('tour'); if (r) openCountry(r.country); } else setState('menu'); } }
  if (a === 'mp') { setState('mp'); $('mpErr').textContent = ''; }
  if (a === 'mpBack') setState('play');
  if (a === 'lToCar') { lobbyStep = 3; showLobbyStep(); renderLobbyGarage(); }
  if (a === 'lBack') { lobbyStep = 0; showLobbyStep(); }
  if (a === 'lGo') lobbyGoPress();
  if (a === 'lModeStep' && isHost()) stepValue($('lMode'), +b.dataset.d);
  if (a === 'lTrkOpen' && isHost()) { lobbyStep = 2; showLobbyStep(); setTimeout(() => $('lTrackList').querySelector('.sel')?.scrollIntoView({ block: 'center' }), 0); setTimeout(() => padFocus($('lTrackList').querySelector('.sel') || $('lTrackList').querySelector('button')), 30); }
  if (a === 'lTrkClose') { lobbyStep = 0; showLobbyStep(); setTimeout(() => padFocus($('lTrkBtn')), 30); }
  if (a === 'lTrkSort') { lobbyTrkSort = b.dataset.v; try { localStorage.setItem('retrofury.trkSort', lobbyTrkSort); } catch {} renderLobbyTracks(); setTimeout(() => padFocus(b), 20); }
  if (a === 'lTrk' && net) { const L = lobbyTrkList(), id = b.dataset.id === 'random' ? L[Math.floor(Math.random() * L.length)] : b.dataset.id; $('lTrack').value = id; sendLobbySettings(); lobbyStep = 0; showLobbyStep(); setTimeout(() => padFocus($('lTrkBtn')), 30); }
  if (a === 'lPickCar' && canDrive(b.dataset.id)) { settings.car = b.dataset.id; saveSettings(); renderGarage(); lobbyCarChanged(); }
  if (a === 'lGarage' && net) { garageCar = settings.car; garCust = null; garReturn = 'lobby'; garView = 'det'; setState('garage'); }
  if (a === 'frJoin' && b.dataset.code) joinFriendRoom(b.dataset.code);
  if (a === 'frWatch' && b.dataset.n) watchFriend(b.dataset.n, b);
  if (a === 'saves') setState('saves');
  if (a === 'savesBack') setState('mp');
  if (a === 'savePlay') { pendingSave = b.dataset.id; goOnline(''); }
  if (a === 'lGlobe' && net) openOnlineGlobe();
  if (a === 'lEndSv' && net) { // endurance de groupe : niveau choisi puis départ
    const [L, r] = b.dataset.v.split(':'); lobbyEndRes = r === 'r';
    net.send({ t: 'settings', mode: 'endur', endurL: L, endurFresh: !lobbyEndRes, endurRes: null, ai: lobby.settings.ai, aiLevel: lobby.settings.aiLevel, laps: lobby.settings.laps, track: lobby.settings.track, races: 0 });
    net.send({ t: 'start' });
  }
  if (a === 'mpGlobe' && net) { if (isHost()) net.send({ t: 'lobby' }); openOnlineGlobe(); }
  if (a === 'play') setState('play');
  if (a === 'offline' || a === 'toOffline') { tourEv = null; champ = null; setState('offline'); }
  if (a === 'daily') { tourEv = null; champ = null; setState('daily'); }
  if (a === 'dailyGo') { const ch = weeklyChallenge(); tourEv = null; champ = null; startRace('tt', { track: ch.track, car: ch.car, weather: ch.weather, laps: ch.laps, daily: ch.week }); }
  if (a === 'toPlay') setState('play');
  if (a === 'local') { if (state === 'play') { localSlots = []; locCur = -1; } locPhase = 0; locPrev.clear(); setState('local'); }
  if (a === 'shop') setState('shop');
  if (a === 'shopTab') { shopKind = b.dataset.k; shopSel = null; renderShop(); }
  if (a === 'shopPick') shopPick(b.dataset.k, b.dataset.id);
  if (a === 'shopBuy') { if (shopSel) shopBuy(shopSel.k, shopSel.id); }
  if (a === 'locStep') locStepRow(b.dataset.r, +b.dataset.d);
  if (a === 'locLoginClose') closeLocLogin();
  if (a === 'locGo' && localSlots.length >= localSetup.n) locSetPhase(1);
  if (a === 'locCar') { const s = localSlots[+b.dataset.i]; if (s) localEvent(s.dev, +b.dataset.d > 0 ? 'right' : 'left'); }
  if (a === 'locReady') { const s = localSlots[+b.dataset.i]; if (s) localEvent(s.dev, 'ok'); }
  if (a === 'quickRoom') { setState('mp'); $('mpErr').textContent = ''; goOnline(''); }
  if (a === 'garage') { garageCar = settings.car; garCust = null; setState('garage'); }
  if (a === 'carPeek') { openPeek(b.dataset.id); return; }
  if (a === 'peekClose') { closePeek(); return; }
  if (a === 'garageFrom') { closePeek(true); garageCar = b.dataset.id || settings.car; garCust = null; clearRaceModels(); champ = null; tourEv = null; setState('garage'); }
  if (a === 'cust') stepCustom(b.dataset.k, +b.dataset.d);
  if (a === 'paintPick') pickPaint(b.dataset.id);
  if (a === 'stickerPick') pickSticker(b.dataset.id);
  if (a === 'paint2Pick') pickPaint2(b.dataset.id);
  if (a.startsWith('pstk')) { persoAct(a, b); return; }
  if (a === 'tunPick') { tunPick(b.dataset.k, b.dataset.id); return; }
  if (a === 'tunCat') { tunCat = b.dataset.c; renderCustom(true); $('garCustom').scrollTop = 0; return; }
  if (a === 'tunBuy') { tunBuy(b.dataset.k); return; }
  if (a === 'garView') { garView = b.dataset.v; garFromGrid = null; renderGarageScreen(); }
  if (a === 'optTab') showOptTab(b.dataset.k);
  if (a === 'garSort') { garSort = b.dataset.v; renderGarGrid(); padFocus(b); }
  if (a === 'garOwn') { garOwn = b.dataset.v; try { localStorage.setItem('retrofury.garOwn', garOwn); } catch {} $('garGrid').scrollTop = 0; renderGarGrid(); padFocus(document.querySelector(`#garGrid [data-act="garOwn"][data-v="${garOwn}"]`) || b); }
  if (a === 'garCard') { garFromGrid = { scroll: $('garGrid').scrollTop }; seeCar(b.dataset.id); garageCar = b.dataset.id; garCust = null; garView = 'det'; renderGarageScreen(); }
  if (a === 'garPrev' || a === 'garNext') { garageCar = CAR_IDS[(CAR_IDS.indexOf(garageCar) + (a === 'garNext' ? 1 : CAR_IDS.length - 1)) % CAR_IDS.length]; renderGarageScreen(); }
  if (a === 'garPick' && (prof.unlocked('car', garageCar) || (garReturn === 'lobby' && canDrive(garageCar)))) { settings.car = garageCar; saveSettings(); renderGarageScreen(); renderGarage(); audio.sfx('best'); if (garReturn) { const r = garReturn; garReturn = null; setState(r === 'lobby' && net ? 'lobby' : 'selCar'); if (r === 'lobby') lobbyCarChanged(); } }
  if (a === 'garBuy' && prof.buy('car', garageCar)) { settings.car = garageCar; saveSettings(); renderGarageScreen(); renderGarage(); renderProfile(); audio.sfx('best'); }
  if (a === 'trkRandom') { const ids = tracksFor(pendingMode).filter((id) => prof.unlocked('track', id)); settings.track = ids[Math.floor(Math.random() * ids.length)]; saveSettings(); loadTrack(settings.track); setState('selCar'); }
  if (a === 'mpCreate' || a === 'mpJoin') goOnline(a === 'mpJoin' ? $('mpCode').value.trim().toUpperCase() : '');
  if (a === 'mpStart' && net) { sendLobbySettings(); net.send({ t: 'start' }); }
  if (a === 'mpToLobby' && net) net.send({ t: 'lobby' });
  if (a === 'mpLeave') leaveOnline();
  if (a === 'champLobby' && net) { net.send({ t: 'champLobby' }); setState('lobby'); }
  if (a === 'toLobby') { if (isHost() && net) net.send({ t: 'lobby' }); setState('lobby'); }
  if (a === 'defiBoard') { clearRaceModels(); openDefi(); }
  if (a === 'quitMenu') { clearRaceModels(); champ = null; tourEv = null; setState('menu'); }
  if (a === 'tourRegion' && tourEv?.dim) { clearRaceModels(); champ = null; const r = tourEv.region; setState('dim'); openAstre(r); return; }
  if (a === 'tourRegion' && tourEv?.space) { const id = tourEv.region; clearRaceModels(); champ = null; setState('space'); openAstre(id); return; }
  if (a === 'tourRegion') { const r = tourEv && REGIONS.find((x) => x.id === tourEv.region); clearRaceModels(); champ = null; setState('tour'); if (r) openCountry(r.country); }
  if (a === 'nextEv') { const ev = EVENTS[b.dataset.id] || SPACE_EVENTS[b.dataset.id] || DIM_EVENTS[b.dataset.id]; if (ev) { tourEv = ev; pendingMode = ev.mode; champ = null; startEvent(ev); } }
  if (a === 'nextTrack' && TRACKS[b.dataset.id]) { settings.track = b.dataset.id; saveSettings(); startRace(mode); }
  if (a === 'careerMenu') { clearRaceModels(); champ = null; lvlFor = careerRun ? careerRun.mode : lvlFor; setState('career'); return; }
  if (a === 'cnext' && careerRun) { const id = b.dataset.id; careerRun = { ...careerRun, tracks: [id] }; pendingMode = careerEvMode(careerRun.mode, careerRun.L, id); settings.track = id; saveSettings(); clearRaceModels(); loadTrack(id); startRace(pendingMode); return; }
  if (a === 'modeMenu') { clearRaceModels(); pendingMode = mode; setState('selTrack'); }
  if (a === 'endurMenu') { clearRaceModels(); champ = null; openLevel('endur'); return; }
  if (a === 'champMenu') { clearRaceModels(); champ = null; pendingMode = 'champ'; setState('selCar'); }
  if (a === 'offlineMenu') { clearRaceModels(); champ = null; tourEv = null; setState('offline'); }
  if (a === 'mpCopy' && net) {
    const link = inviteLink();
    navigator.clipboard?.writeText(link).then(() => toastMenu('Lien copié, envoie-le à tes potes !'), () => toastMenu('Copie refusée : ' + link));
  }
  if (a === 'opts') { optsFrom = state; for (const id of ['menu', 'pause', 'lobby']) $(id).classList.remove('show'); $('opts').classList.add('show'); syncOpts(); }
  if (a === 'binds') { setState('opts'); showOptTab('ctl'); }
  if (a === 'howto') setState('howto');
  if (a === 'howDone') setState('menu');
  if (a === 'howOpts') { setState('menu'); optsFrom = 'menu'; $('menu').classList.remove('show'); $('opts').classList.add('show'); syncOpts(); showOptTab('ctl'); }
  if (a === 'bindReset') { cancelCapture(); resetBindings(); renderBinds(); renderCtrl(); }
  if (a === 'bindBack') { cancelCapture(); $('binds').classList.remove('show'); $('opts').classList.add('show'); }
  if (a === 'back') { $('opts').classList.remove('show'); if (optsFrom === 'lobby' && state === 'lobby') { $('lobby').classList.add('show'); renderLobby(); } else $(optsFrom === 'paused' ? 'pause' : 'menu').classList.add('show'); }
});
function clearRaceModels() { rankCol.clear(); rankKey = ''; document.body.classList.remove('showRank'); showWait(null); clearFracasView(); for (const md of models) { scene.remove(md.root); disposeCarModel(md); } models = []; if (ghostModel) ghostModel.root.visible = false; R = null; }
// Crédits : auteurs des modèles libres (licence CC-BY = citation obligatoire)
function renderCredits() {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const trees = Object.values(TREE_MODELS).filter((t) => !t.own).map((t) => `<li>« ${esc(t.name)} » par <b>${esc(t.author)}</b>, ${esc(t.lic)} (<a href="${esc(t.link)}" target="_blank" rel="noopener">Sketchfab</a>)</li>`).join('');
  const lms = LANDMARK_MODELS.map((t) => `<li>${esc(t.what)} : « ${esc(t.name)} » par <b>${esc(t.author)}</b>, ${esc(t.lic)} (<a href="${esc(t.link)}" target="_blank" rel="noopener">Sketchfab</a>)</li>`).join('');
  const cars = CAR_CREDITS.map((t) => `<li>« ${esc(t.name)} » par <b>${esc(t.author)}</b>, ${esc(t.lic)} (<a href="${esc(t.link)}" target="_blank" rel="noopener">Sketchfab</a>)</li>`).join('');
  const mus = musicCredits().map((t) => `<li>« ${esc(t.name)} » par <b>${esc(t.author)}</b>, ${esc(t.lic)} (<a href="${esc(t.link)}" target="_blank" rel="noopener">source</a>)</li>`).join('');
  const sfxc = SFX_CREDITS.map((t) => `<li>${esc(t.what)} : « ${esc(t.name)} » par <b>${esc(t.author)}</b>, ${esc(t.lic)} (<a href="${esc(t.link)}" target="_blank" rel="noopener">source</a>)</li>`).join('');
  const other = OTHER_CREDITS.map((c) => `<li>${esc(c.what)} : ${esc(c.who)} (${esc(c.lic)})</li>`).join('');
  $('credList').innerHTML = `<h3>Monuments</h3><ul>${lms}</ul><h3>Voitures de la Course</h3><ul>${cars}</ul><h3>Arbres des pays</h3><ul>${trees}</ul>${mus ? `<h3>Musique</h3><ul>${mus}</ul>` : ''}<h3>Sons</h3><ul>${sfxc}</ul><h3>Autres</h3><ul>${other}</ul><p class="lbl">CC-BY 4.0 : creativecommons.org/licenses/by/4.0. Modèles allégés pour le jeu.</p>`;
}
let optTab = 'drive';
function showOptTab(k) {
  if (optTab === 'ctl' && k !== 'ctl') cancelCapture();
  optTab = k;
  $('opts').querySelector('.card').classList.toggle('wide', k === 'ctl');
  if (k === 'ctl') { renderBinds(); requestAnimationFrame(syncBindBar); }
  if (k === 'cred') renderCredits();
  for (const b of document.querySelectorAll('#opts .garTabs button')) b.classList.toggle('on', b.dataset.k === k);
  for (const d of document.querySelectorAll('#opts .optSec')) d.classList.toggle('on', d.dataset.k === k);
}
showOptTab('drive');
function syncOpts() {
  $('oAuto').textContent = settings.autoDrift ? 'Activé' : 'Désactivé';
  $('oAuto').classList.toggle('sel', settings.autoDrift);
  $('oTSteer').value = settings.touchSteer || 'buttons'; $('oTilt').value = settings.tiltSens ?? 1; $('vTilt').textContent = Math.round((settings.tiltSens ?? 1) * 100) + ' %';
  $('oTInv').textContent = settings.tiltInvert ? 'Activé' : 'Désactivé'; $('oTInv').classList.toggle('sel', !!settings.tiltInvert);
  $('oTGas').textContent = settings.autoGas ? 'Activée' : 'Désactivée'; $('oTGas').classList.toggle('sel', !!settings.autoGas);
  for (const r of document.querySelectorAll('.tiltOnly')) r.hidden = settings.touchSteer !== 'tilt';
  $('oFps').textContent = settings.fps ? 'Activé' : 'Désactivé'; $('oFps').classList.toggle('sel', !!settings.fps);
  $('oRank').textContent = settings.liveRank ? 'Affiché' : 'Masqué'; $('oRank').classList.toggle('sel', !!settings.liveRank);
  $('oBloom').textContent = settings.bloom ? 'Activée' : 'Désactivée'; $('oBloom').classList.toggle('sel', !!settings.bloom);
  $('oFxLow').textContent = settings.fxLow ? 'Réduits' : 'Normaux'; $('oFxLow').classList.toggle('sel', !settings.fxLow);
  $('oCam').value = settings.camera; $('oQual').value = GPU.soft ? 'eco' : settings.quality; $('oQual').disabled = GPU.soft; $('oSoft').hidden = !GPU.soft;
  for (const r of document.querySelectorAll('.camCust')) r.hidden = settings.camera !== 4;
  $('oCamD').value = settings.camDist; $('oCamH').value = settings.camHeight; $('oCamF').value = settings.camFov;
  $('vCamD').textContent = (+settings.camDist).toFixed(1) + ' m'; $('vCamH').textContent = (+settings.camHeight).toFixed(1) + ' m'; $('vCamF').textContent = settings.camFov + '°';
  fillRadioSel($('oRadio'), true);
  $('oVol').value = settings.volume ?? 1; $('vVol').textContent = Math.round((settings.volume ?? 1) * 100) + ' %';
  $('oMus').value = settings.music; $('oSfx').value = settings.sfx; $('vMus').textContent = Math.round(settings.music * 100) + ' %'; $('vSfx').textContent = Math.round(settings.sfx * 100) + ' %'; $('oEng').value = settings.engine ?? 0.15; $('vEng').textContent = Math.round((settings.engine ?? 0.15) * 100) + ' %';
  $('oSun').value = settings.sun ?? 0.6; $('vSun').textContent = Math.round((settings.sun ?? 0.6) * 100) + ' %';
  $('oSteer').value = settings.steerSens; $('oDrift').value = settings.driftSens; $('oDz').value = settings.deadzone;
  $('vSteer').textContent = Math.round(settings.steerSens * 100) + ' %'; $('vDrift').textContent = Math.round(settings.driftSens * 100) + ' %'; $('vDz').textContent = Math.round(settings.deadzone * 100) + ' %';
}
$('oAuto').addEventListener('click', () => { settings.autoDrift = !settings.autoDrift; saveSettings(); syncOpts(); });
// Téléphone : direction aux boutons ou à l'inclinaison, gaz automatique (lignes visibles seulement en tactile)
$('oTSteer').addEventListener('change', async (e) => {
  settings.touchSteer = e.target.value;
  if (settings.touchSteer === 'tilt' && !(await touchUI.enableTilt())) { settings.touchSteer = 'buttons'; toast('Inclinaison refusée par le téléphone'); }
  saveSettings(); touchUI.applyLayout(); syncOpts();
});
$('oTInv').addEventListener('click', () => { settings.tiltInvert = !settings.tiltInvert; saveSettings(); syncOpts(); });
$('oTGas').addEventListener('click', () => { settings.autoGas = !settings.autoGas; saveSettings(); touchUI.applyLayout(); syncOpts(); });
$('oTilt').addEventListener('input', (e) => { settings.tiltSens = +e.target.value; saveSettings(); syncOpts(); });
$('oBloom').addEventListener('click', () => { settings.bloom = !settings.bloom; saveSettings(); syncOpts(); setupPost(); });
$('oFxLow').addEventListener('click', () => { settings.fxLow = !settings.fxLow; saveSettings(); syncOpts(); });
$('oRank').addEventListener('click', () => { settings.liveRank = !settings.liveRank; saveSettings(); syncOpts(); });
$('oFps').addEventListener('click', () => { settings.fps = !settings.fps; saveSettings(); syncOpts(); if (!settings.fps) $('fps').textContent = ''; });
$('oCam').addEventListener('change', (e) => { settings.camera = +e.target.value; saveSettings(); syncOpts(); });
for (const [id, key] of [['oCamD', 'camDist'], ['oCamH', 'camHeight'], ['oCamF', 'camFov']]) $(id).addEventListener('input', (e) => { settings[key] = +e.target.value; saveSettings(); syncOpts(); });
$('oQual').addEventListener('change', (e) => { settings.quality = e.target.value; saveSettings(); syncEco(); applyQuality(); setupPost();
  if (worldEco !== ECO.on) { if (state === 'race' || state === 'paused' || state === 'results') toast('Décor adapté à la prochaine course'); else loadTrack(track.def.id, track.def.weather || undefined); } });
for (const [id, key] of [['oSteer', 'steerSens'], ['oDrift', 'driftSens'], ['oDz', 'deadzone'], ['oSun', 'sun']]) $(id).addEventListener('input', (e) => { settings[key] = +e.target.value; saveSettings(); syncOpts(); if (key === 'sun') applySun(); });
// Radio (Adrien 16/12) : Réglages > Son et lecteur en haut au milieu de tous les menus
const escR = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); // (escapeHtml est défini plus bas)
function fillRadioSel(sel, long) {
  const rs = availableRadios(); // radios jouables (une radio sans morceau reste cachée)
  if (sel.options.length !== rs.length) sel.innerHTML = rs.map((r) => `<option value="${r.id}">${escR(r.name)}${long && r.style ? ' · ' + escR(r.style) : ''}</option>`).join('');
  sel.value = rs.some((r) => r.id === settings.radio) ? settings.radio : rs[0]?.id || '';
}
function pickRadio(id) { settings.radio = id; saveSettings(); audio.initAudio(settings); audio.setRadio(id); audio.ensureMusic(); fillRadioSel($('oRadio'), true); fillRadioSel($('rbSel')); }
$('oRadio').addEventListener('change', (e) => pickRadio(e.target.value));
$('rbSel').addEventListener('change', (e) => pickRadio(e.target.value));
$('rbPlay').addEventListener('click', () => { audio.initAudio(settings); audio.radioToggle(); });
$('rbNext').addEventListener('click', () => { audio.initAudio(settings); audio.radioNext(0.6); });
fillRadioSel($('rbSel'));
audio.onRadioChange((st) => {
  const bar = $('radioBar'), t = st.track;
  bar.classList.toggle('paused', st.paused);
  $('rbPlayIco').setAttribute('d', st.paused ? 'M7 4.5v15l12-7.5z' : 'M6 5h4v14H6zM14 5h4v14h-4z');
  $('rbPlay').setAttribute('aria-label', st.paused ? 'Lecture' : 'Pause');
  const now = $('rbNow');
  now.innerHTML = t ? `<b>${escR(t.title)}</b> · ${escR(t.author)}` : st.paused ? 'En pause' : 'Radio prête';
  if ($('rbSel').value !== st.radio && [...$('rbSel').options].some((o) => o.value === st.radio)) $('rbSel').value = st.radio;
  requestAnimationFrame(() => { const box = $('rbNowBox'), over = now.scrollWidth - box.clientWidth; box.classList.toggle('scroll', over > 4); box.style.setProperty('--rbShift', -Math.max(0, over + 24) + 'px'); });
});
// Radio : à chaque nouveau morceau en course, son titre s'affiche (et il est rappelé dans la pause)
let radioTimer = 0;
audio.onRadioTrack((title, author, radio) => {
  $('pRadioNow').textContent = radio ? `${radio} : ${title}` : title;
  const el = $('radioNow'); el.innerHTML = `<small>${escapeHtml(radio)}</small>♪ ${escapeHtml(title)} · ${escapeHtml(author)}`;
  el.classList.add('show'); clearTimeout(radioTimer); radioTimer = setTimeout(() => el.classList.remove('show'), 5000);
});
for (const [id, key] of [['oVol', 'volume'], ['oMus', 'music'], ['oSfx', 'sfx'], ['oEng', 'engine']]) $(id).addEventListener('input', (e) => { settings[key] = +e.target.value; saveSettings(); audio.setVolumes(settings.music, settings.sfx, settings.engine, settings.volume ?? 1); syncOpts(); });

// Garage : choix de la voiture et du circuit, avec la fiche de la voiture
const shopParsed = new Set(); // voitures de la boutique décodées au survol (voir shopHover)
let pendingMode = 'race', previewOn = false, previewModel = null, previewId = null, previewShown = null;
const levelSkill = () => (AI_LEVELS[settings.aiLevel] || AI_LEVELS.intermediaire).skill;
let endurN = 15, onlineChamp = null, onlineTour = null, onlineRankMode = 'race';
let ttT = [0, 0, 0], ttGain = { xp: 0, cr: 0, laps: 0 }; // gains du contre-la-montre, versés à la fin
// Barre zoomée sur la fin du tour : les trois repères sont bien séparés
const ttBar = (t) => { const lo = ttT[2] - (ttT[0] - ttT[2]) * 2, hi = ttT[0] + (ttT[0] - ttT[2]) * 0.25; return Math.max(0, Math.min(1, (t - lo) / (hi - lo))); };
// Défi de la semaine : chrono à battre = meilleur tour de la semaine (le tien si tu es devant ou hors ligne), 0 = personne n'a encore de temps
function setDefiTarget() {
  const L = defiTopCache?.leader, mine = dailyBest(), lt = L && L.t > 0 ? L.t : 0;
  const t = lt && (!mine || lt <= mine) ? lt : mine, who = t && t === lt ? L.name : t ? 'toi' : '';
  ttT = [0, 0, 0, t];
  $('ttLbl').innerHTML = t ? `Record de la semaine · <b>${escapeHtml(who)}</b>` : 'Défi · personne n’a encore de temps';
  $('ttRef').querySelector('.tr.defi .t').textContent = t ? fmt(t) : '—';
}
function updateTTRef() {
  const cur = me.lap >= 1 && !me.finished ? R.t - me.lapStart : 0; // tour en cours
  const best = me.lapTimes.length ? Math.min(...me.lapTimes) : Infinity;
  for (const row of document.querySelectorAll('#ttRef .tr')) {
    const t = ttT[+row.dataset.k]; if (!t) { row.querySelector('.d').textContent = ''; continue; }
    const got = best <= t, lost = !got && cur > t;
    row.classList.toggle('got', got); row.classList.toggle('lost', lost);
    row.querySelector('.d').textContent = cur > 0 && !lost ? `−${(t - cur).toFixed(1)}` : '';
  }
  $('ttRef').querySelector('.fill').style.width = (ttBar(cur) * 100).toFixed(1) + '%';
}
let tourEv = null, champ = null; // épreuve du Tour du monde en cours, championnat en cours

function startEvent(ev) {
  const ai = levelSkill() + (ev.dim ? ev.aiOff : 0); // même force d'IA que les autres modes ; Ère dimensionnelle : IA plus fortes
  if (ev.mode === 'champ') return startChamp({ tracks: ev.tracks, laps: ev.laps, ai }, ev);
  startRace(ev.mode, { track: ev.track, laps: ev.laps, ai, cars: ev.cars, elimPer: ev.elimPer, guard: ev.guard && (ev.reflet ? { ...ev.guard, paceLap: refletPace(ev) } : ev.guard) });
}
const ENDUR_MIN_AI = 3; // Endurance : la victoire ne débloque rien sans au moins 3 IA (sinon gagnée d'office entre amis)
function startChamp(def, ev = null, resume = null) {
  champ = { def, ev, tracks: def.tracks, laps: def.laps, ai: def.ai, idx: 0, pts: {}, names: {}, endur: !!def.endur, L: def.L };
  if (resume) Object.assign(champ, { idx: Math.min(resume.idx, def.tracks.length - 1), pts: { ...resume.pts }, names: { ...resume.names } }); // reprise d'une endurance sauvegardée
  startRace('race', { track: def.tracks[champ.idx], laps: def.laps, ai: champAi(), local: def.local });
}
function champAi() {
  if (!champ || !champ.endur || !champ.L) return champ ? champ.ai : 0;
  return endurAiSkill(endurAiLevel(champ.L, champ.idx, champ.tracks.length));
}
const starTxt = (n) => '★'.repeat(n) + `<span style="opacity:.42">${'★'.repeat(3 - n)}</span>`;
// ---- Tour du monde : globe 3D (rendu dans globe.js) + étiquettes et pop-up des pays ----
let globe = null, tourCountry = null;
const regionOf = (code) => REGIONS.find((r) => r.country === code);
function regionState(T, r) {
  if (!regionOpen(T, r)) return 'locked';
  if (r.events.every((e) => starsOf(T, e.id) === 3)) return 'done';
  const cur = REGIONS.find((x) => regionOpen(T, x) && x.events.some((e) => !starsOf(T, e.id)));
  return cur === r ? 'current' : 'open';
}
// Tour du monde : étoiles de la sauvegarde de groupe quand on est sur le globe partagé, sinon les miennes
let onlineGlobe = false, pendingSave = null;
const tourStars = () => (onlineGlobe && lobby && lobby.save ? lobby.save.tour : prof.profile.tour);
function openOnlineGlobe() {
  onlineGlobe = true; tourCountry = null; setState('tour'); closeCountry();
  if (isHost()) net.send({ t: 'view', c: null });
}
// Globe partagé : seul le chef agit ; les autres suivent sa vue
function globeAct(a, b) {
  if (!isHost()) { if (a === 'toOffline') { onlineGlobe = false; setState('lobby'); } else toast('Le chef du salon choisit l’épreuve'); return; }
  if (a === 'country') { openCountry(b.dataset.c); net.send({ t: 'view', c: b.dataset.c }); }
  if (a === 'globeBack') { closeCountry(); net.send({ t: 'view', c: null }); }
  if (a === 'toOffline') { net.send({ t: 'view', c: false }); onlineGlobe = false; setState('lobby'); }
  if (a === 'ev') { const ev = EVENTS[b.dataset.id]; if (ev) { net.send({ t: 'settings', mode: 'tour', tourEv: ev.id }); net.send({ t: 'start' }); } }
}
async function renderSaves() {
  $('saveErr').textContent = ''; $('saveForm').style.display = Acc.account.user ? '' : 'none';
  if (!Acc.account.user) { $('saveList').innerHTML = '<p class="sub">Connecte-toi à ton compte (menu principal) pour créer ou rejoindre une sauvegarde de groupe.</p>'; return; }
  $('saveList').innerHTML = '<p class="sub">Chargement…</p>';
  const r = await Acc.api('GET', '/api/saves');
  if (r.err) { $('saveList').innerHTML = ''; $('saveErr').textContent = r.err; return; }
  $('saveList').innerHTML = r.saves.length ? r.saves.map((sv) => `<button data-act="savePlay" data-id="${sv.id}"><b>${escapeHtml(sv.name)}</b> · ★ ${totalStars(sv.tour)} / ${TOUR_MAX}<small>${sv.members.map((m) => escapeHtml(m.name)).join(', ')}${sv.started ? '' : ' (pas encore commencée)'}</small></button>`).join('')
    : '<p class="sub">Aucune sauvegarde pour l’instant. Crée la première ci-dessous.</p>';
}
$('saveForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await Acc.api('POST', '/api/saves', { name: $('saveName').value });
  if (r.err) { $('saveErr').textContent = r.err; return; }
  $('saveName').value = ''; pendingSave = r.save.id; goOnline('');
});
function renderTour() {
  const T = tourStars();
  if (!createGlobe) { loadGlobe().then(() => { if (state !== 'tour') return; renderTour(); if (tourCountry) globe.focus(tourCountry, false); else globe.focus((REGIONS.find((r) => regionState(tourStars(), r) === 'current') || REGIONS[0]).country, false); }); }
  if (!globe && createGlobe) { globe = createGlobe(); globe.resize(innerWidth, innerHeight); globe.setRoute(REGIONS.map((r) => r.country), REGIONS.filter((r) => regionOpen(T, r)).length); }
  if (globe) globe.setRoute(REGIONS.map((r) => r.country), REGIONS.filter((r) => regionOpen(T, r)).length);
  if (globe) globe.setCountryStates(Object.fromEntries(REGIONS.map((r) => [r.country, regionState(T, r)])));
  $('tourSum').textContent = `${onlineGlobe ? '' : (LEVEL_NAMES[settings.aiLevel || 'intermediaire'] + ' · ')}★ ${totalStars(T)} étoiles sur ${TOUR_MAX}${!onlineGlobe && totalStars(T) >= TOUR_MAX ? ' · 100 % complété' : ''}`;
  { const ok = !onlineGlobe && spaceUnlocked(); $('bSpace').classList.toggle('hidden', !ok); if (ok) $('bSpaceSub').textContent = `Ère spatiale · ★ ${spaceStars(prof.profile.tourL?.[ERA_L])}/${SPACE_MAX}`; }
  // Niveau du Tour choisi à gauche du globe (Adrien 16/12)
  $('tourLvls').classList.toggle('hidden', !!onlineGlobe);
  if (!onlineGlobe) $('tourLvls').innerHTML = '<p class="lbl">Niveau <i class="padK">L2</i><i class="padK">R2</i></p>' + TOUR_LEVELS.map((l) => {
    const open = tourLevelOpen(prof.profile.tourL, l), on = l === (settings.aiLevel || 'intermediaire');
    return `<button data-act="tourLvl" data-l="${l}" class="${on ? 'primary' : ''}${open ? '' : ' locked'}" ${open ? '' : `disabled title="Termine d’abord le Tour du monde en ${LEVEL_NAMES[TOUR_LEVELS[TOUR_LEVELS.indexOf(l) - 1]]}"`}>${open ? '' : '🔒 '}${LEVEL_NAMES[l]}${lvlBat(tourLevelProgress(prof.profile, l))}</button>`;
  }).join('');
  $('tourLabels').innerHTML = REGIONS.map((r) => {
    const st = regionState(T, r), got = r.events.reduce((n, e) => n + starsOf(T, e.id), 0);
    // Pays verrouillés : simple cadenas (nom au survol) pour ne pas surcharger l'Europe.
    return st === 'locked' ? `<button class="clabel locked mini" data-act="country" data-c="${r.country}" title="${r.countryName} · ${r.need} ★ requises">🔒</button>`
      : `<button class="clabel ${st}" data-act="country" data-c="${r.country}">${r.countryName} <small>★ ${got}/${r.events.length * 3}</small></button>`;
  }).join('');
  renderTourPop();
}
function setTourLvl(L) {
  if (!TOUR_LEVELS.includes(L) || !tourLevelOpen(prof.profile.tourL, L)) return;
  settings.aiLevel = L; settings.tourLvl = L; saveSettings(); prof.setTourLevel(L);
  renderTour(); if (tourCountry) renderTourPop();
}
function renderTourPop() {
  const pop = $('tourPop'), r = tourCountry && regionOf(tourCountry);
  pop.classList.toggle('hidden', !r);
  if (!r) return;
  const T = tourStars(), open = regionOpen(T, r);
  $('tpRegion').textContent = `Pays ${REGIONS.indexOf(r) + 1} sur ${REGIONS.length}`;
  $('tpName').textContent = r.name;
  const got = r.events.reduce((n, e) => n + starsOf(T, e.id), 0);
  $('tpSum').textContent = open ? `★ ${got} étoiles sur ${r.events.length * 3} · adversaires de plus en plus forts d’un pays à l’autre` : `🔒 Il te faut ${r.need} étoiles pour ouvrir ce pays (tu en as ${totalStars(T)}).`;
  $('tpEvents').innerHTML = r.events.map((e) => {
    const where = e.track ? e.name || TRACKS[e.track].name : `${e.tracks.length} courses`;
    const temp = e.track && r.maps && r.maps.find((m) => m.track === e.track && m.name === e.name)?.temp;
    const extra = e.mode === 'tt' ? `Or : ${fmt(+(e.targets[2] * (TT_LEVEL_K[settings.aiLevel || 'intermediaire'] || 1)).toFixed(2))}` : e.mode === 'elim' ? elimLabel(e) : `${e.laps} tours${e.tracks ? ' chacune' : ''}${e.cars ? ` · ${e.cars} voitures` : ''}`;
    return `<button data-act="ev" data-id="${e.id}" ${open ? '' : 'disabled'}><b>${e.long ? 'Course longue' : MODE_NAMES[e.mode]}</b>${where}<br><small>${extra}${temp ? ' · tracé provisoire' : ''}</small><div class="st">${starTxt(starsOf(T, e.id))}</div></button>`;
  }).join('');
}
function openCountry(code) {
  tourCountry = code;
  if (globe) globe.focus(code, true);
  renderTourPop();
  $('tourLabels').classList.add('focus'); for (const el of $('tourLabels').children) el.classList.toggle('sel', el.dataset.c === code);
  const b = $('tpEvents').querySelector('button:not([disabled])'); if (b) setTimeout(() => b.focus(), 50);
}
function closeCountry() { tourCountry = null; renderTourPop(); $('tourLabels').classList.remove('focus'); if (globe) globe.unfocus(); }
function placeTourLabels() {
  const w = innerWidth, h = innerHeight;
  for (const el of $('tourLabels').children) {
    if (!globe) return;
    const p = globe.screenOf(el.dataset.c, w, h);
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.classList.toggle('away', !p.visible);
  }
}
// ---- Étape spatiale (Adrien 14/12) : après le Tour du monde à 100 % dans les 4 niveaux, le globe dézoome vers le système solaire ----
let spaceMap = null, spaceAstre = null, leavingT = 0, spaceSel = 0;
// Ouverte par le Tour à 100 % (4 niveaux) ; aperçu possible avec #debug ou localStorage retrofury.espace = 1 (tests)
const spaceUnlocked = () => spaceOpen(prof.profile) || location.hash === '#debug' || localStorage.getItem('retrofury.espace') === '1';
function astreState(T, a) {
  if (!astreOpen(T, a)) return 'locked';
  if (a.events.every((e) => starsOf(T, e.id) === 3)) return 'done';
  const cur = ASTRES.find((x) => astreOpen(T, x) && x.events.some((e) => !starsOf(T, e.id)));
  return cur === a ? 'current' : 'open';
}
function goToSpace() {
  if (!spaceUnlocked() || leavingT > 0) return;
  loadSpace();
  closeCountry();
  if (globe) globe.leave();
  $('tour').classList.add('leaving');
  leavingT = 1.5; // le globe recule dans l'espace, puis la carte du système solaire prend le relais
  setTimeout(() => { if (state === 'tour' && leavingT > 0) { leavingT = 0; setState('space'); } }, 2500); // sécurité si l'image est figée
}
// Les deux ères n'ont qu'un niveau (All Star, Adrien 16/12) ; le niveau du Tour est rendu en revenant sur le globe
let eraPrevL = null;
function useEraLevel() {
  if (settings.aiLevel !== ERA_L) { eraPrevL = settings.aiLevel || 'intermediaire'; settings.aiLevel = ERA_L; }
  prof.setTourLevel(ERA_L);
}
function useTourLevel() {
  const L = settings.tourLvl || eraPrevL; eraPrevL = null;
  if (L && TOUR_LEVELS.includes(L) && settings.aiLevel !== L) settings.aiLevel = L;
  prof.setTourLevel(settings.aiLevel || 'intermediaire');
}
var spaceDeepWant = false; // (var : lu par setState, déclaré plus bas) setState('dim') : la carte de l'espace en vue dézoomée
function renderSpace() {
  if (!createSpaceMap) { loadSpace().then(() => { if (state === 'space') renderSpace(); }); return; }
  useEraLevel();
  const fresh = !spaceMap;
  if (!spaceMap) { spaceMap = createSpaceMap(); spaceMap.resize(innerWidth, innerHeight); }
  const T = prof.profile.tour;
  if (spaceDeepWant && !dimUnlocked()) spaceDeepWant = false;
  if (spaceDeepWant !== spaceMap.deep) { spaceAstre = null; spaceMap.setDeep(spaceDeepWant, fresh); }
  else if (!spaceDeepWant && (fresh || !spaceAstre)) spaceMap.startIntro();
  $('space').classList.toggle('deep', spaceDeepWant);
  $('spaceTitle').textContent = spaceDeepWant ? 'Ère dimensionnelle' : 'Ère spatiale';
  if (spaceDeepWant) {
    spaceMap.setStates(Object.fromEntries(DESTS.map((d) => [d.id, destOpen(T, d) ? (DESTS.find((x) => destOpen(T, x) && x.events.some((e) => !starsOf(T, e.id))) === d ? 'current' : 'open') : 'locked'])));
    $('spaceSum').textContent = `${LEVEL_NAMES[ERA_L]} · ★ ${dimStars(T)} étoiles sur ${DIM_MAX}`;
    $('spaceLabels').innerHTML = DESTS.map((d, i) => {
      const open = destOpen(T, d), got = destStars(T, d), done = d.events.every((e) => starsOf(T, e.id) === 3);
      return `<button class="clabel ${open ? (done ? 'done' : '') : 'locked'}" style="--dc:${DEST_COL[d.id]};border-color:${open ? DEST_COL[d.id] : ''}" data-act="astre" data-a="${d.id}">${open ? '' : '🔒 '}${i + 1}. ${d.name} <small>${open ? `★ ${got}/${d.events.length * 3}` : `${d.need} ★`}</small></button>`;
    }).join('') + `<button class="clabel done" data-act="toSystem" data-a="systeme"><i class="padK">L1</i>Système solaire <small>Ère spatiale ★ ${spaceStars(T)}/${SPACE_MAX}</small></button>`;
  } else {
    spaceMap.setRoute(1 + ASTRES.filter((a) => astreOpen(T, a)).length);
    spaceMap.setStates(Object.fromEntries(ASTRES.map((a) => [a.id, astreState(T, a)])));
    $('spaceSum').textContent = `${LEVEL_NAMES[ERA_L]} · ★ ${spaceStars(T)} étoiles sur ${SPACE_MAX}`;
    $('spaceLabels').innerHTML = ASTRES.map((a, i) => {
      const st = astreState(T, a), got = astreStars(T, a);
      return `<button class="clabel ${st}" data-act="astre" data-a="${a.id}">${st === 'locked' ? '🔒 ' : ''}${i + 1}. ${a.name} <small>${st === 'locked' ? `${a.need} ★` : `★ ${got}/${a.events.length * 3}`}</small></button>`;
    }).join('') + `<button class="clabel done" data-act="toGlobe" data-a="terre"><i class="padK">L1</i>Terre <small>Tour du monde</small></button>`
      + (dimUnlocked() ? `<button class="clabel deepBtn" data-act="toDeep" data-a="deep" data-fixed="1"><i class="padK">R1</i>Ère dimensionnelle ↗ <small>dézoome pour aller plus loin · ★ ${dimStars(T)}/${DIM_MAX}</small></button>` : '');
  }
  if (spaceAstre) openAstre(spaceAstre); else { renderAstrePop(); padSpaceStart(); }
}
// Passage d'une ère à l'autre sur la même carte : dézoom vers l'ère dimensionnelle, zoom vers le système solaire
var eraSwitchT = 0;
// Manette : nœuds de la vue, dans l'ordre du voyage ; la sélection part de l'étape en cours
function spaceNodes() { return spaceMap?.deep ? ['systeme', ...DESTS.map((d) => d.id)] : ['terre', ...ASTRES.map((a) => a.id), ...(dimUnlocked() ? ['deep'] : [])]; }
function padSpaceStart() {
  const T = prof.profile.tour, nodes = spaceNodes();
  const cur = spaceMap?.deep ? DESTS.find((x) => destOpen(T, x) && x.events.some((e) => starsOf(T, e.id) < 3)) : ASTRES.find((x) => astreOpen(T, x) && x.events.some((e) => starsOf(T, e.id) < 3));
  spaceSel = Math.max(0, nodes.indexOf(cur ? cur.id : nodes[1]));
}
function padEra(d) { if (d > 0) { if (spaceMap?.deep) return; setSpaceDeep(true); } else if (spaceMap?.deep) setSpaceDeep(false); else { setState('tour'); return; } padSpaceStart(); }
function setSpaceDeep(on) { if (!!on === spaceDeepWant || (on && !dimUnlocked())) return; spaceDeepWant = !!on; eraSwitchT = performance.now() + 1500; spaceAstre = null; $('spaceLabels').classList.remove('focus'); renderSpace(); }
function renderAstrePop() {
  const pop = $('spacePop'), a = spaceAstre && ASTRES.find((x) => x.id === spaceAstre), d = spaceAstre && DESTS.find((x) => x.id === spaceAstre);
  pop.classList.toggle('hidden', !a && !d);
  $('spaceBackBtn').textContent = d ? 'Retour à la vue d’ensemble' : 'Retour au système solaire';
  if (d) { renderDestPop(d); return; }
  if (!a) return;
  const T = prof.profile.tour, open = astreOpen(T, a);
  $('spRegion').textContent = `Étape ${ASTRES.indexOf(a) + 1} sur ${ASTRES.length} · ${a.kind === 'vol' ? 'voitures volantes conseillées' : 'voitures à roues'}`;
  $('spName').textContent = a.name;
  const got = astreStars(T, a);
  $('spSum').textContent = open ? `★ ${got} étoiles sur ${a.events.length * 3}${a.id === 'soleil' ? ' · étape finale' : ''}` : `🔒 Il te faut ${a.need} étoiles de l’espace pour l’ouvrir (tu en as ${spaceStars(T)}).`;
  $('spEvents').innerHTML = a.events.map((e, k) => {
    const where = e.track ? e.name : `${e.tracks.length} courses`;
    const extra = e.mode === 'tt' ? `Or : ${fmt(+(e.targets[2] * (TT_LEVEL_K[settings.aiLevel || 'intermediaire'] || 1)).toFixed(2))}` : e.mode === 'elim' ? elimLabel(e) : `${e.laps} tours${e.tracks ? ' chacune' : ''}${e.cars ? ` · ${e.cars} voitures` : ''}`;
    return `<button data-act="spEv" data-id="${e.id}" ${open ? '' : 'disabled'}><b>${k === 4 ? 'Grande course' : MODE_NAMES[e.mode]}</b>${where}<br><small>${extra}</small><div class="st">${starTxt(starsOf(T, e.id))}</div></button>`;
  }).join('');
}
function openAstre(id) {
  spaceAstre = id;
  if (spaceMap) spaceMap.focus(id);
  renderAstrePop();
  $('spaceLabels').classList.add('focus'); for (const el of $('spaceLabels').children) el.classList.toggle('sel', el.dataset.a === id);
  const b = $('spEvents').querySelector('button:not([disabled])'); if (b) setTimeout(() => b.focus(), 50);
}
function closeAstre() { spaceAstre = null; renderAstrePop(); $('spaceLabels').classList.remove('focus'); if (spaceMap) spaceMap.unfocus(); }
function placeSpaceLabels() {
  const w = innerWidth, h = innerHeight;
  for (const el of $('spaceLabels').children) { if (el.dataset.fixed) continue; const p = spaceMap.screenOf(el.dataset.a, w, h); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.classList.toggle('away', !p.visible); }
}
{
  let down = null, moved = 0;
  const el = $('space');
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .card')) return; down = { x: e.clientX, y: e.clientY }; moved = 0; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
  el.addEventListener('pointermove', (e) => { if (!down || !spaceMap) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; moved += Math.abs(dx) + Math.abs(dy); spaceMap.drag(dx, dy); down = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    el.classList.remove('dragging');
    if (!down) return; down = null;
    if (moved < 6 && spaceMap) { const id = spaceMap.pick((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); if (id === 'terre') { spaceAstre = null; setState('tour'); } else if (id === 'systeme') setSpaceDeep(false); else if (id && (ASTRES.some((a) => a.id === id) || DESTS.some((d) => d.id === id))) openAstre(id); else if (spaceAstre) closeAstre(); }
  });
  let pushT = 0, push = 0; // pousser la molette au-delà de la borne : on change d'ère
  el.addEventListener('wheel', (e) => {
    if (!spaceMap || e.target.closest('.card')) return; e.preventDefault();
    const now = performance.now(); if (now < eraSwitchT) return; // juste après un changement d'ère : la molette ne replonge pas sur un astre
    const out = spaceAstre ? 0 : spaceMap.zoom(e.deltaY * 0.0015);
    if (!out) { push = 0; return; }
    if (now - pushT > 600) push = 0; pushT = now; push += out;
    if (push >= 3 && !spaceMap.deep && dimUnlocked()) { push = 0; setSpaceDeep(true); }
    if (push <= -3 && spaceMap.deep) { push = 0; setSpaceDeep(false); }
  }, { passive: false });
}
// Glisser pour tourner, molette pour zoomer, clic pour choisir un pays
{
  let down = null, moved = 0;
  const tourEl = $('tour');
  tourEl.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .card')) return; down = { x: e.clientX, y: e.clientY }; moved = 0; tourEl.setPointerCapture(e.pointerId); tourEl.classList.add('dragging'); });
  tourEl.addEventListener('pointermove', (e) => { if (!down || !globe) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; moved += Math.abs(dx) + Math.abs(dy); globe.drag(dx, dy); down = { x: e.clientX, y: e.clientY }; });
  tourEl.addEventListener('pointerup', (e) => {
    tourEl.classList.remove('dragging');
    if (!down) return; down = null;
    if (moved < 6 && globe) { const c = globe.pick((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); if (c && regionOf(c)) openCountry(c); else if (tourCountry) closeCountry(); }
  });
  tourEl.addEventListener('wheel', (e) => { if (globe && !e.target.closest('.card')) { e.preventDefault(); globe.zoom(e.deltaY * 0.0015); } }, { passive: false });
}
// Aperçu du tracé (étape circuit)
function drawTrackPreview() {
  const cv = $('trkPrev'), x = cv.getContext('2d');
  const T = track;
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (let i = 0; i < T.N; i++) { a = Math.min(a, T.px[i]); b = Math.max(b, T.px[i]); c = Math.min(c, T.pz[i]); d = Math.max(d, T.pz[i]); }
  const k = Math.min(280 / (b - a), 180 / (d - c));
  const P = (i) => [160 + (T.px[i] - (a + b) / 2) * k, 110 + (T.pz[i] - (c + d) / 2) * k];
  x.clearRect(0, 0, 320, 220); x.lineJoin = 'round';
  x.beginPath(); for (let i = 0; i <= T.N; i++) { const [u, v] = P(i % T.N); i ? x.lineTo(u, v) : x.moveTo(u, v); }
  x.strokeStyle = 'rgba(42,20,51,.8)'; x.lineWidth = 12; x.stroke();
  x.strokeStyle = '#ffc93c'; x.lineWidth = 5; x.stroke();
  const [u, v] = P(0); x.fillStyle = '#ff5a3c'; x.fillRect(u - 6, v - 6, 12, 12);
}
// Aperçu 3D de la voiture (étape voiture) : posée sur la ligne de départ, elle tourne sur elle-même
// Voiture verrouillée : silhouette sombre, sans couleur ni phares
const silhouetteMat = new THREE.MeshStandardMaterial({ color: 0x241b2c, roughness: 1, metalness: 0, flatShading: true }); silhouetteMat.userData.shared = true;
// Silhouette : seulement la carrosserie et les roues. Les faisceaux de phares, lueurs et ombres (matériaux transparents
// ou additifs, très grands) sont masqués : en sombre, ils couvraient tout l'écran (aperçu noir, retour d'Adrien 13/12).
function toSilhouette(root) {
  root.userData.silhouette = silhouetteMat;
  root.traverse((o) => {
    if (o.isLight || o.isPoints || o.isSprite) { o.visible = false; return; }
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (ms.some((m) => m && (m.transparent || m.blending === THREE.AdditiveBlending || m.depthWrite === false))) { o.visible = false; return; }
    o.material = silhouetteMat;
  });
}
let garageCar = 'solstice', garCust = null, garView = 'vit', garFromGrid = null;
// Vitrine du garage : grille de toutes les voitures (vignettes 3D rendues une fois), triée par mode ou non
let garSort = 'mode';
// Filtre de la vitrine (Adrien 14/12) : toutes / possédées / à débloquer, gardé d'une visite à l'autre
let garOwn = (() => { try { const v = localStorage.getItem('retrofury.garOwn'); return v === 'own' || v === 'not' ? v : 'all'; } catch { return 'all'; } })();
const CAR_GROUPS = [['level', 'Niveaux et achats'], ['race', 'Course'], ['elim', 'Élimination'], ['tt', 'Contre-la-montre'], ['fracas', 'Fracas'], ['rush', 'Heure de pointe'], ['champ', 'Championnat'], ['endur', 'Endurance'], ['tour', 'Tour du monde'], ['country', 'Pays du Tour du monde'], ['final', 'Grande finale'], ['space', 'Étape spatiale']];
function carGroup(id) { const u = UNLOCKS.car[id] || {}; if (u.astre) return 'space'; return u.done ? u.done.split(':')[0] : u.countryS || u.countrySX ? 'country' : u.country ? (u.country === 'final' ? 'final' : 'country') : u.final ? 'final' : 'level'; }
const thumbs = new Map(), thumbReady = [];
let thumbScene = null, thumbCam = null;
// Adrien 15/12 : la forme des voitures de l'étape spatiale reste secrète tant que le Tour du monde Expert n'est pas fini à 100 %
const secretCar = (id) => !!(UNLOCKS.car[id] || {}).astre && !prof.unlocked('car', id) && !tourLevelFull(prof.profile, 'expert') && location.hash !== '#debug';
function thumbKey(id) { return id + (prof.unlocked('car', id) ? '' : ':l'); }
// plain : couleurs d'origine, jamais en silhouette (voitures des autres joueurs, salons)
// Vignettes : gardées d'une session à l'autre dans le cache du navigateur (la vitrine s'affiche d'un coup), refaites
// seulement si la voiture, sa peinture ou son fichier changent. Sinon : 3 voitures chargées à la fois au plus
// (avant, ouvrir la vitrine lançait ~45 chargements d'un coup et bloquait l'aperçu et les menus).
const THUMB_VER = 2; // à monter si le rendu des vignettes change
const thumbQ = []; let thumbBusy = 0;
function requestThumb(id, plain = false) {
  const key = plain ? id + ':d' : thumbKey(id);
  if (thumbs.has(key)) return thumbs.get(key);
  if (GPU.soft && THUMB_FILES.has(id)) { const u = `assets/thumbs/${id}${key.endsWith(':l') ? '-l' : ''}.webp`; thumbs.set(key, u); return u; } // rendu logiciel : vignette toute faite, même personnalisée
  thumbs.set(key, null);
  // vignette déjà en cache : lue tout de suite (en parallèle) ; sinon, fabriquée dans la file
  thumbLookup(id, key, plain).then((job) => { if (job) { thumbQ.push(job); pumpThumbs(); } }, () => {});
  return thumbs.get(key); // vignette toute faite : déjà connue ici
}
async function thumbLookup(id, key, plain) {
  const locked = key.endsWith(':l'), cu = plain || locked ? null : customOf(prof.profile, id);
  // vignettes toutes faites du dépôt (assets/thumbs, tools/genthumbs.cjs) : voitures verrouillées et voitures non personnalisées.
  // Avant, la 1re ouverture de la vitrine téléchargeait les 130 voitures (~150 Mo) pour dessiner les vignettes.
  if (THUMB_FILES.has(id) && (locked || plain || JSON.stringify(cu) === JSON.stringify(customOf({}, id)))) { setThumb(key, `assets/thumbs/${id}${locked ? '-l' : ''}.webp`); return null; }
  const h = hashStr(`${THUMB_VER}|${await fileTag(carFileUrl(id))}|${JSON.stringify(cu || {})}`);
  const hit = await thumbGet(key, h).catch(() => null);
  if (hit) { setThumb(key, hit); return null; }
  return { id, key, locked, cu, h };
}
function setThumb(key, url) {
  thumbs.set(key, url);
  for (const img of document.querySelectorAll(`img[data-thumb="${key}"]`)) { img.src = url; img.classList.add('ok'); }
}
// aperçu de voiture en cours de chargement : priorité à lui (les vignettes attendent)
const previewBusy = () => !!(previewModel && previewModel !== previewShown && previewModel.root.parent);
let thumbWaitT = 0;
function pumpThumbs() {
  if (previewBusy()) { clearTimeout(thumbWaitT); thumbWaitT = setTimeout(pumpThumbs, 250); return; }
  while (thumbBusy < 3 && thumbQ.length) {
    const job = thumbQ.shift(); thumbBusy++;
    thumbJob(job).catch(() => {}).finally(() => { thumbBusy--; pumpThumbs(); });
  }
}
const fileTags = new Map();
function fileTag(url) { // version du fichier de la voiture (ETag) : la vignette est refaite si le modèle est mis à jour
  if (!url) return Promise.resolve('code');
  if (!fileTags.has(url)) fileTags.set(url, fetch(url, { method: 'HEAD' }).then((r) => r.headers.get('etag') || r.headers.get('last-modified') || r.headers.get('content-length') || '?').catch(() => '?'));
  return fileTags.get(url);
}
const hashStr = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const thumbCache = (() => { try { return window.caches && isSecureContext ? caches.open('retrofury-vignettes') : null; } catch { return null; } })();
const thumbReq = (key, h) => new Request(`${location.origin}/__vignette/${encodeURIComponent(key)}/${h}`);
async function thumbGet(key, h) {
  if (!thumbCache) return null;
  const c = await thumbCache.catch(() => null), r = c && (await c.match(thumbReq(key, h)).catch(() => null));
  return r ? URL.createObjectURL(await r.blob()) : null;
}
async function thumbPut(key, h, blob) {
  const c = thumbCache && (await thumbCache.catch(() => null)); if (!c) return;
  const pre = `${location.origin}/__vignette/${encodeURIComponent(key)}/`;
  for (const q of await c.keys().catch(() => [])) if (q.url.startsWith(pre) && !q.url.endsWith('/' + h)) c.delete(q); // anciennes versions
  c.put(thumbReq(key, h), new Response(blob, { headers: { 'Content-Type': blob.type } })).catch(() => {});
}
async function thumbJob({ id, key, locked, cu, h }) {
  const m = createCarModel((cu && paintColor(cu.paint, cu)) ?? CARS[id].color, { id, custom: cu }); m.noLod = true;
  if (locked) m.root.userData.silhouette = silhouetteMat;
  await Promise.resolve(m.ready).catch(() => {});
  if (locked) toSilhouette(m.root);
  await new Promise((done) => thumbReady.push({ key, m, h, done }));
}
const thumbCanvas = document.createElement('canvas'); thumbCanvas.width = 320; thumbCanvas.height = 190;
function renderOneThumb() {
  const job = thumbReady.shift(); if (!job) return;
  if (!thumbScene) {
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight(0xfff1e6, 0x3a2450, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(4, 6, 5); thumbScene.add(d);
    thumbCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  }
  thumbScene.environment = scene.environment;
  thumbScene.add(job.m.root); job.m.root.position.set(0, 0, 0); job.m.root.rotation.y = 0.75;
  const c = renderer.domElement, asp = c.width / c.height;
  thumbCam.aspect = asp; thumbCam.position.set(0, 2.4, 12.5); thumbCam.lookAt(0, 0.6, 0); thumbCam.updateProjectionMatrix();
  const bg = scene.background; renderer.setClearColor(0x000000, 0); thumbScene.background = null;
  renderer.render(thumbScene, thumbCam);
  // recadrage au centre (rapport 320×190)
  const hh = c.height * 0.5, ww = hh * 320 / 190;
  const g = thumbCanvas.getContext('2d'); g.clearRect(0, 0, 320, 190);
  g.drawImage(c, (c.width - ww) / 2, (c.height - hh) / 2 - c.height * 0.01, ww, hh, 0, 0, 320, 190);
  thumbScene.remove(job.m.root);
  releaseThumbCar(job.m);
  // encodage hors de l'image en cours (avant : toDataURL PNG, synchrone)
  thumbCanvas.toBlob((blob) => {
    if (job.gen) return job.done(blob); // outil de fabrication des vignettes du dépôt
    if (blob) { setThumb(job.key, URL.createObjectURL(blob)); thumbPut(job.key, job.h, blob); }
    else setThumb(job.key, thumbCanvas.toDataURL('image/png'));
    job.done();
  }, 'image/webp', 0.92);
}
function renderGarGrid() {
  const NEW = newCars();
  const card = (id) => {
    const open = prof.unlocked('car', id), car = CARS[id], secret = secretCar(id), key = thumbKey(id), url = secret ? null : requestThumb(id);
    const pic = secret ? '<span class="garMyst" title="Termine le Tour du monde en Expert pour la découvrir">?</span>' : `<img data-thumb="${key}" decoding="async" loading="lazy" ${url ? `src="${url}" class="ok"` : ''} alt="">`;
    const sb = car.sVer && !secret ? `<em class="garS${car.sVer === 'SX' ? ' sx' : ''}">${car.sVer === 'SX' ? 'SX' : 'S'}</em>` : '';
    return `<button class="garCard${id === garageCar ? ' sel' : ''}${NEW.has(id) ? ' isNew' : ''}" data-act="garCard" data-id="${id}">${NEW.has(id) ? '<em class="newTag">NOUVEAU</em>' : ''}<span class="garPic">${pic}${sb}</span><b>${open ? '' : '🔒 '}${carNameHTML(id)}${id === settings.car ? ' ✓' : ''}</b><small>${car.style.split(' · ')[0]}</small></button>`;
  };
  const owned = CAR_IDS.filter((id) => prof.unlocked('car', id)).length;
  const ob = (v, t) => `<button data-act="garOwn" data-v="${v}" class="${garOwn === v ? 'on' : ''}">${t}</button>`;
  const sortBtns = `<div class="garSort"><button data-act="garSort" data-v="mode" class="${garSort === 'mode' ? 'on' : ''}">Par mode</button><button data-act="garSort" data-v="all" class="${garSort === 'all' ? 'on' : ''}">Toutes</button><span class="garSep"></span>${ob('all', `Tout <small>${CAR_IDS.length}</small>`)}${ob('own', `Possédées <small>${owned}</small>`)}${ob('not', `À débloquer <small>${CAR_IDS.length - owned}</small>`)}</div>`;
  const keep = (id) => garOwn === 'all' || (garOwn === 'own') === prof.unlocked('car', id);
  const shown = CAR_IDS.filter(keep);
  let body;
  if (!shown.length) body = `<p class="garEmpty">${garOwn === 'own' ? 'Aucune voiture possédée.' : 'Toutes les voitures sont débloquées, bravo !'}</p>`;
  else if (garSort === 'all') body = `<div class="garGridIn">${shown.map(card).join('')}</div>`;
  else body = CAR_GROUPS.map(([g, label]) => { const all = CAR_IDS.filter((id) => carGroup(id) === g), ids = all.filter(keep); if (!ids.length) return ''; const n = all.filter((id) => prof.unlocked('car', id)).length; return `<h3>${label} <small>${n} / ${all.length}</small></h3><div class="garGridIn">${ids.map(card).join('')}</div>`; }).join('');
  $('garGrid').innerHTML = sortBtns + body;
}
// Aperçu de voiture (garage, boutique, choix, salon) en deux temps :
// 1) version 1024 (légère, souvent déjà en mémoire) affichée tout de suite ; 2) version nette 2048 une fois
// la sélection posée (~0,35 s sans changer), échangée sans saut. Avant (bug Adrien 15/12), l'ancienne voiture
// restait affichée 2-3 s pendant le chargement de la 2048 : le nom ne correspondait plus à la voiture.
// Si la nouvelle tarde quand même (1re visite, réseau lent), l'ancienne est masquée et « Chargement… » s'affiche.
let previewHdT = 0, previewWaitT = 0;
const SD_KEEP = []; // fichiers 1024 des dernières voitures vues : gardés (retour instantané), les plus anciens libérés
const SD_KEEP_N = MOBILE ? 3 : 8;
function previewKey() {
  const shopCar = state === 'shop' && shopSel?.k === 'car';
  const id = state === 'garage' ? garageCar : shopCar ? shopSel.id : settings.car;
  const locked = !shopCar && !prof.unlocked('car', id);
  const key = id + (locked ? ':l' : '') + (state === 'garage' ? ':g' + (garView === 'vit' ? 'v' : 'd') : '') + (state === 'shop' && shopSel ? ':s' + shopSel.k + shopSel.id : '');
  return { id, locked, key };
}
/** Voitures d'aperçu de la sélection actuelle (affichée + en chargement) : les réglages du garage s'appliquent aux deux. */
function previewCars() { return [...new Set([previewModel, previewShown])].filter((m) => m && !m.disposed && m.carKey === previewId); }
function setPreviewLoading(on) { const el = $('carLoading'); if (el) el.classList.toggle('show', on); }
function setPreviewCar() {
  const { id, locked, key } = previewKey();
  if (previewModel && previewId === key) return;
  if (previewModel && previewModel !== previewShown) scene.remove(previewModel.root); // abandonnée : libérée à la fin de son chargement
  previewId = key; clearTimeout(previewHdT); clearTimeout(previewWaitT);
  makePreview(id, locked, key, false);
  if (previewShown && previewModel !== previewShown) previewWaitT = setTimeout(() => {
    if (previewShown && previewShown.carKey !== previewId) previewShown.root.visible = false; // jamais une autre voiture que celle indiquée
    if (previewModel && previewModel !== previewShown) setPreviewLoading(true);
  }, 100);
}
function makePreview(id, locked, key, hd) {
  let cu = state === 'garage' && garCust && garCust.car === id ? garCust : customOf(prof.profile, id);
  if (state === 'shop' && shopSel && shopSel.k !== 'car') cu = { ...cu, [shopSel.k]: shopSel.id };
  const nm = createCarModel(paintColor(cu.paint, cu) ?? CARS[id].color, { id, custom: locked ? null : cu, hd });
  nm.carId = id; nm.carKey = key;
  if (locked) toSilhouette(nm.root);
  nm.root.position.set(track.px[0], hAt(track.px[0], track.pz[0]), track.pz[0]);
  nm.root.rotation.y = time * 0.6;
  previewModel = nm;
  scene.add(nm.root);
  if (previewShown) nm.root.visible = false;
  Promise.resolve(nm.ready).catch(() => {}).then(() => { if (locked) toSilhouette(nm.root); return previewModel === nm ? warmCar(nm) : null; }).then(() => {
    if (previewModel !== nm) { scene.remove(nm.root); releasePreview(nm); return; }
    nm.root.visible = true;
    if (previewShown && previewShown !== nm) { scene.remove(previewShown.root); releasePreview(previewShown); }
    previewShown = nm; clearTimeout(previewWaitT); setPreviewLoading(false);
    if (!hd) {
      // version nette seulement si la voiture a un fichier 2048 (pas sur téléphone : mémoire)
      if (!MOBILE && !GPU.soft && nm.geoKey && carFileUrl(id)) previewHdT = setTimeout(() => { if (previewModel === nm && previewId === key) makePreview(id, locked, key, true); }, 350);
      prefetchAround(id);
    }
  });
}
// Avant d'afficher : shaders compilés et textures envoyées à la carte graphique, une par image
// (sinon l'image qui montre la voiture se fige le temps de tout envoyer : à-coups en parcourant le garage).
async function warmCar(m) {
  for (const t of texturesOf(m.root)) {
    if (previewModel !== m) return;
    if (texReady(t)) continue; // déjà sur la carte graphique
    renderer.initTexture(t); await new Promise((r) => requestAnimationFrame(r));
  }
  if (!renderer.compileAsync || previewModel !== m) return;
  const v = m.root.visible; m.root.visible = true;
  const p = renderer.compileAsync(m.root, camera, scene).catch(() => {});
  m.root.visible = v;
  await Promise.race([p, new Promise((r) => setTimeout(r, 1500))]);
}
// Voitures voisines (◀ ▶ du garage, boutique) : fichiers téléchargés d'avance, sans rien envoyer à la carte graphique
function prefetchAround(id) {
  if (state !== 'garage' && state !== 'selCar') return;
  const list = CAR_IDS, i = list.indexOf(id);
  if (i < 0) return;
  import('./assets.js').then((A) => { for (const d of [1, -1, 2, -2]) A.prefetchCar(carFileUrl(list[(i + d + list.length) % list.length])); });
}
function releasePreview(m) {
  disposeCarModel(m);
  if (m.modelUrl) return releaseHd(m);
  const u = m.geoKey; if (!u) return;
  const i = SD_KEEP.indexOf(u); if (i >= 0) SD_KEEP.splice(i, 1); SD_KEEP.push(u);
  while (SD_KEEP.length > SD_KEEP_N) releaseIfUnused(SD_KEEP.shift(), null);
}
function releaseIfUnused(u, m) {
  const live = [...models, ghostModel, previewModel, previewShown, camPrevCar, ...locCars.filter(Boolean).map((x) => x.md), ...(fx?.traffic || [])];
  if (live.some((x) => x && x !== m && !x.disposed && (x.geoKey === u || x.modelUrl === u))) return;
  import('./assets.js').then((A) => A.release(u));
  import('./stickers.js').then((S) => S.dropStickers(u));
}
// Vignette dessinée : la voiture et son modèle (textures 1024) quittent la mémoire graphique, sauf s'ils servent ailleurs.
// Sans ça, parcourir le garage gardait les ~45 voitures en mémoire graphique jusqu'à la fermeture du jeu.
function releaseThumbCar(m) {
  disposeCarModel(m);
  const u = m.geoKey; if (!u || SD_KEEP.includes(u)) return;
  releaseIfUnused(u, m);
}
// Version nette d'une voiture d'aperçu : libérée dès qu'aucun aperçu ne l'utilise plus
function releaseHd(m) {
  disposeCarModel(m);
  const u = m && m.modelUrl; if (!u) return;
  if ([previewModel, previewShown].some((x) => x && x !== m && !x.disposed && x.modelUrl === u)) return;
  import('./assets.js').then((A) => A.release(u));
  import('./stickers.js').then((S) => S.dropStickers(u));
}
function showPreview(on) {
  previewOn = on;
  if (on) { previewId = null; setPreviewCar(); }
  else { clearTimeout(previewHdT); clearTimeout(previewWaitT); setPreviewLoading(false); const old = [previewModel, previewShown]; if (previewModel) scene.remove(previewModel.root); if (previewShown) scene.remove(previewShown.root); previewModel = null; previewShown = null; previewId = null; for (const m of [...new Set(old)]) if (m) releasePreview(m); }
}
function renderGarage() {
  const car = CARS[settings.car], T = TRACKS[settings.track];
  const carLocked = !prof.unlocked('car', settings.car);
  $('carName').innerHTML = `<b>${carLocked ? '🔒 ' : ''}${carNameHTML(car.id)}</b><small>${car.style.split(' · ')[0]}</small>`;
  $('lCar').innerHTML = `<b>${carNameHTML(car.id)}</b><small>${car.style.split(' · ')[0]}</small>`;
  $('trkName').innerHTML = `<b>${T.name}</b><small>${T.region}</small>`;
  const len = (track.def.id === settings.track ? track.length : buildTrack(T).length) / 1000;
  const SPECIAL = { oktoberfest: 'Le tracé dessine une chope de bière : anse à droite, mousse en haut', pyramides: 'Grand triangle autour des pyramides, chicane dans la ligne droite', carnaval: 'Serpentins entre les blocs de la ville, murs', fjord: 'Route sinueuse et enneigée le long d’un fjord, épingles' };
  const desc = SPECIAL[T.id] || (T.id === 'autobahn' ? 'Autoroute : vitesses ×1,5, longues courbes et lignes droites à fond' : { wall: 'Ville, murs, courbes plus ou moins serrées et épingle', snow: T.id === 'cristal' ? 'Lac gelé : un tiers du tour sur la glace vive' : 'Montagne enneigée, route glissante et traversée d’un lac gelé', grass: 'Bord de mer, grandes courbes, herbe qui ralentit' }[T.edge]);
  $('trkInfo').textContent = `${desc} · ${len.toFixed(1)} km`;
  const MODES = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', fracas: 'Fracas', drift: 'Concours de drift' };
  $('stMode').textContent = MODES[pendingMode] || '';
  $('scSum').textContent = tourEv ? `${tourEv.dim ? 'Ère dimensionnelle' : tourEv.space ? 'Étape spatiale' : 'Tour du monde'} · ${MODE_NAMES[tourEv.mode]} · ${tourEv.track ? tourEv.name || TRACKS[tourEv.track].name : tourEv.tracks.length + ' courses'}`
    : pendingMode === 'drift' ? `Concours de drift · ${TRACKS[DRIFT_TRACK].name} · 3 passages de 15 s`
    : pendingMode === 'endur' ? `Endurance · ${endurN || 'tous les'} ${endurN ? 'courses' : 'circuits'}` : pendingMode === 'champ' ? `Championnat · ${tracksFor('champ').filter((id) => prof.unlocked('track', id)).length} courses` : `${MODES[pendingMode] || ''} · ${T.name}`;
  if (pendingMode === 'rush') { const ev = careerRun && careerRun.n ? rushEvOf(careerRun.L, careerRun.n) : null; $('stMode').textContent = 'Heure de pointe'; $('scSum').textContent = `Heure de pointe · ${LEVEL_NAMES[careerRun?.L || settings.aiLevel] || ''} · ${ev ? `épreuve ${ev.n} : ${rushGoalText(ev)}` : 'partie libre'}`; }
  drawTrackPreview();
  if (previewOn) setPreviewCar();
  $('diffRow').style.display = 'none'; // le niveau se choisit dans la pop-up du mode
  lockUI('track', settings.track, 'trkLock', 'bBuyTrk', 'bToCar');
  lockUI('car', settings.car, 'carLock', 'bBuyCar', 'bGo');
  const statHTML = (lk) => perfLine(settings.car, lk) + Object.entries(car.stats).map(([k, v]) => `<span>${{ vitesse: 'Vitesse', acceleration: 'Accélération', maniabilite: 'Maniabilité', drift: 'Drift', nitro: 'Nitro' }[k] || k}</span><span class="bar">${lk ? '<em style="font-size:12px;opacity:.6;padding-left:6px">?</em>' : `<i style="width:${v * 20}%"></i>`}</span>`).join('');
  $('carstat').innerHTML = statHTML(carLocked); $('lCarStat').innerHTML = statHTML(!canDrive(settings.car)); // salon Arcade : vraies stats de toutes les voitures
}
function lockUI(kind, id, lockEl, buyEl, goEl) {
  const open = prof.unlocked(kind, id), u = UNLOCKS[kind][id];
  if (!u) { $(goEl).style.display = ''; $(buyEl).style.display = 'none'; $(lockEl).textContent = ''; return; } // circuit sans condition (carrière)
  if (u && u.price == null) { // voiture gagnée par un succès, pas achetable
    $(goEl).style.display = open ? '' : 'none'; $(buyEl).style.display = 'none';
    $(lockEl).textContent = open ? '' : `À débloquer : ${unlockHint(kind, id)}`;
    return;
  }
  $(goEl).style.display = open ? '' : 'none';
  $(buyEl).style.display = open ? 'none' : '';
  $(lockEl).textContent = open ? '' : u.level == null ? `En vente à la boutique : ${u.price.toLocaleString('fr-FR')} crédits (tu en as ${prof.profile.credits.toLocaleString('fr-FR')}).` : `À débloquer au niveau ${u.level}, ou tout de suite pour ${u.price} crédits (tu en as ${prof.profile.credits}).`;
  $(buyEl).textContent = `Débloquer (${u.price.toLocaleString('fr-FR')} crédits)`;
  $(buyEl).disabled = prof.profile.credits < u.price;
}
// Jauges notées sur 5 + chiffres (garage Détails, boutique). open = false : valeurs masquées (?)
function carStatsHTML(id, open) {
  return perfLine(id, !open) + Object.entries(CARS[id].stats).map(([k, v]) => `<span>${{ vitesse: 'Vitesse', acceleration: 'Accélération', maniabilite: 'Maniabilité', drift: 'Drift', nitro: 'Nitro' }[k] || k}</span><span class="bar">${open ? `<i style="width:${v * 20}%"></i>` : '<em style="font-size:12px;opacity:.6;padding-left:6px">?</em>'}</span><span class="sn">${open ? `<b>${v}</b> / 5` : '?'}</span>`).join('');
}
// Vitesse max et 0-100 km/h mesurés avec la vraie physique du jeu
function perfLine(id, locked) {
  const p = perfOf(id), f = (v) => String(v).replace('.', ',');
  // Indice de performance (Adrien 15/12) : montré même verrouillée, pour savoir ce qu'on va gagner ou acheter
  const ix = CAR_PERF[id], rk = perfRank(id);
  const perfBox = ix ? `<div title="Même bon pilote dans chaque voiture, sur 12 circuits : 1000 = Solstice R"><b>${ix}</b><small>indice · ${rk}${rk === 1 ? 're' : 'e'} sur ${PERF_COUNT}</small></div>` : '';
  return `<div class="perf"><div><b>${locked ? '?' : p.top}</b><small>km/h max</small></div><div><b>${locked || p.t100 == null ? '?' : f(p.t100) + ' s'}</b><small>0 à 100 km/h</small></div>${perfBox}</div>`;
}
function renderGarageScreen() {
  const id = garageCar, car = CARS[id], open = prof.unlocked('car', id);
  const owned = CAR_IDS.filter((c) => prof.unlocked('car', c)).length;
  $('garCount').textContent = `${owned} voiture${owned > 1 ? 's' : ''} sur ${CAR_IDS.length} · voiture ${CAR_IDS.indexOf(id) + 1} / ${CAR_IDS.length}`;
  $('garName').innerHTML = `<b>${open ? '' : '🔒 '}${carNameHTML(id)}${id === settings.car ? ' ✓' : ''}</b><small>${car.style.split(' · ')[0]}</small>`;
  // Détails = jauges + chiffres (Adrien 15/12) : chaque jauge a sa note sur 5
  $('garStats').innerHTML = carStatsHTML(id, open);
  lockUI('car', id, 'garLock', 'garBuy', 'garPick');
  if (garReturn === 'lobby' && arcadeCars() && !prof.unlocked('car', id)) { $('garPick').style.display = ''; $('garLock').textContent = 'Salon en mode Arcade : toutes les voitures sont permises pour ces courses.'; }
  $('garPick').textContent = id === settings.car ? 'Voiture actuelle ✓' : 'Choisir cette voiture';
  $('garPick').disabled = id === settings.car;
  $('garSum').textContent = `${owned} voiture${owned > 1 ? 's' : ''} sur ${CAR_IDS.length}`;
  if ($('shopSum')) $('shopSum').textContent = `💰 ${prof.profile.credits.toLocaleString('fr-FR')}`;
  if (!garCust || garCust.car !== id) garCust = { car: id, ...customOf(prof.profile, id) };
  renderCustom(open);
  $('garage').classList.toggle('vit', garView === 'vit');
  $('garage').classList.toggle('tun', garView === 'tun');
  for (const b of document.querySelectorAll('#garage .garTabs button')) b.classList.toggle('on', b.dataset.v === garView);
  if (garView === 'vit') renderGarGrid();
  const secret = secretCar(id), sEl = $('carSecret');
  if (sEl) sEl.classList.toggle('show', state === 'garage' && garView !== 'vit' && secret);
  if (state === 'garage') showPreview(garView !== 'vit' && !secret);
  if (previewOn) setPreviewCar();
}
const CUST_LABEL = { paint: 'Peinture', finish: 'Finition', rim: 'Jantes', sticker: 'Sticker', engine: 'Moteur' };
function renderCustom(open) {
  const el = $('garCustom');
  // Vue Détails = seulement les jauges et les chiffres (Adrien 15/12) ; toute la personnalisation est dans l'onglet Tuning
  if (!open || garView !== 'tun') { el.innerHTML = ''; return; }
  return renderTuning(el);
}
// Onglet Tuning (mise en page refaite 15/12, Adrien : « propre visuellement ») : 6 rubriques, une seule à la fois.
// Chaque ligne a la même forme : nom à gauche, choix au centre (◀ ▶ ou pastilles), état et achat en dessous.
const TUN_CATS = [
  ['peinture', 'Peinture', ['paint', 'finish', 'tmat', 'tint']],
  ['roues', 'Roues', ['rim', 'brake', 'stripe', 'camber', 'drop']],
  ['caisse', 'Carrosserie', ['skirt', 'front', 'rear', 'canard', 'wing', 'hood', 'scoop', 'louvre', 'fin', 'flare', 'pipes']],
  ['accessoires', 'Accessoires', ['roof', 'lights', 'antenna', 'flaps', 'hook', 'sun']],
  ['effets', 'Néons et boost', ['neon', 'neonfx', 'boost', 'pop', 'smoke']],
  ['stickers', 'Stickers', ['sticker', 'perso']],
  ['moteur', 'Moteur', ['engine']],
];
let tunCat = 'peinture';
const SWATCH_KINDS = ['neon', 'stripe', 'smoke', 'boost', 'flaps', 'hook', 'brake', 'tint', 'pop'];
const TINT_CSS = { fume: '#1a1d22', limo: '#050506', bleu: '#2a5cff', or: '#ffa81a', rose: '#ff2bd6' };
function tunRow(k) {
  const hexCss = (n) => '#' + n.toString(16).padStart(6, '0');
  const cr = prof.profile.credits;
  const buy = (kk, p) => (p.price > 0 && !p.noShop && TUNING[kk] ? `<button class="tunBuy" data-act="tunBuy" data-k="${kk}" ${cr < p.price ? 'disabled' : ''}>Acheter · ${p.price.toLocaleString('fr-FR')} crédits</button>` : '');
  const state = (p, ok, extra = '') => `<small class="tunSt ${ok ? '' : 'lk'}"><b>${p.name}</b>${ok ? extra : ` · 🔒 ${partHow(p)}`}</small>`;
  if (k === 'perso') return persoRow();
  if (LOCKED_PARTS[garCust.car]?.includes(k)) return '';
  const label = TUNING_LABEL[k] || CUST_LABEL[k];
  if (k === 'paint') {
    const sw = CUSTOM_PARTS.paint.filter((p) => p.id !== 'origine').map((p) => {
      const ok = partOpen(prof.profile, 'paint', p.id), bg = p.id === 'perso' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : hexCss(p.color);
      return `<button class="sw ${garCust.paint === p.id ? 'on' : ''} ${ok ? '' : 'lk'}" data-act="paintPick" data-id="${p.id}" style="background:${bg}" title="${p.name}${ok ? '' : ` (${partHow(p)})`}" aria-label="${p.name}">${ok ? '' : '🔒'}</button>`;
    }).join('');
    const cur = CUSTOM_PARTS.paint.find((x) => x.id === garCust.paint), ok = partOpen(prof.profile, 'paint', cur.id);
    const hsl = new THREE.Color(garCust.hex).getHSL({});
    const perso = garCust.paint === 'perso' && ok ? `<div class="persoRow"><label>Teinte<input type="range" id="pHue" min="0" max="359" value="${Math.round(hsl.h * 360)}"></label><label>Clarté<input type="range" id="pLum" min="8" max="85" value="${Math.round(hsl.l * 100)}"></label></div>` : '';
    return `<div class="tRow pk"><span class="tL">${label}</span><div class="sws">${sw}</div>${state(cur, ok, garCust.paint !== 'origine' ? ' · re-clique pour la couleur d’origine' : '')}${perso}</div>`;
  }
  if (k === 'sticker') {
    const list = CUSTOM_PARTS.sticker.filter((x) => !x.week || partOpen(prof.profile, 'sticker', x.id)); // trophées de la semaine : visibles seulement une fois gagnés
    const n = list.filter((x) => partOpen(prof.profile, 'sticker', x.id)).length;
    const cur = list.find((x) => x.id === garCust.sticker) || list[0], ok = partOpen(prof.profile, 'sticker', cur.id);
    const chips = list.map((x) => {
      const o = partOpen(prof.profile, 'sticker', x.id), img = x.id === 'aucun' ? '' : `background-image:url(${stickerThumb(x.id)})`;
      return `<button class="sw stk ${garCust.sticker === x.id ? 'on' : ''} ${o ? '' : 'lk'}" data-act="stickerPick" data-id="${x.id}" style="${img}" title="${x.name}${o ? '' : ` (${partHow(x)})`}" aria-label="Sticker ${x.name}">${x.id === 'aucun' ? '∅' : o ? '' : '🔒'}</button>`;
    }).join('');
    return `<div class="tRow pk"><span class="tL">Sticker <i>${n - 1} sur ${list.length - 1}</i></span><div class="sws">${chips}</div>${state(cur, ok)}</div>`;
  }
  const list = CUSTOM_PARTS[k], p = list.find((x) => x.id === garCust[k]) || list[0], ok = partOpen(prof.profile, k, p.id);
  if (SWATCH_KINDS.includes(k)) {
    // boost : pastille en dégradé (début → couleur → fin de la traînée)
    const bg = (q) => (k === 'boost' ? `linear-gradient(135deg,${hexCss(q.a)},${hexCss(q.b ?? q.v)} 55%,${hexCss(q.c)})` : k === 'pop' ? (q.v ? `linear-gradient(135deg,#fff3c0,${hexCss(BOOST_PAL[q.v].b.getHex())})` : '#2a2233') : k === 'tint' ? (q.v ? `linear-gradient(135deg,${TINT_CSS[q.v]},#cfe3ff 140%)` : '#2a2233') : q.v == null ? (k === 'smoke' ? '#e8e4dc' : '#2a2233') : hexCss(q.v));
    const sws = list.map((q) => { const o = partOpen(prof.profile, k, q.id); return `<button class="sw ${garCust[k] === q.id ? 'on' : ''} ${o ? '' : 'lk'}" data-act="tunPick" data-k="${k}" data-id="${q.id}" style="background:${bg(q)}" title="${q.name}${o ? '' : ` (${partHow(q)})`}" aria-label="${label} ${q.name}">${q.v == null ? (k === 'smoke' || k === 'boost' ? '' : '∅') : o ? '' : '🔒'}</button>`; }).join('');
    return `<div class="tRow pk"><span class="tL">${label}</span><div class="sws">${sws}</div>${state(p, ok, k === 'boost' ? ' · flammes, traînées et halo, visibles en ligne' : '')}${ok ? '' : buy(k, p)}</div>`;
  }
  const two = k === 'finish' && p.two ? `<div class="sws two"><span>2e couleur</span>${PAINT2.map((q) => { const o2 = partOpen(prof.profile, 'paint', q.id); return `<button class="sw ${garCust.paint2 === q.id ? 'on' : ''} ${o2 ? '' : 'lk'}" data-act="paint2Pick" data-id="${q.id}" style="background:${hexCss(q.color)}" title="${q.name}${o2 ? '' : ` (${partHow(q)})`}" aria-label="2e couleur ${q.name}">${o2 ? '' : '🔒'}</button>`; }).join('')}</div>` : '';
  const i = list.indexOf(p);
  return `<div class="tRow st"><span class="tL">${label}</span><div class="tSel"><button data-act="cust" data-k="${k}" data-d="-1" aria-label="${label} précédent">◀</button><b class="${ok ? '' : 'lk'}">${ok ? '' : '🔒 '}${p.name}</b><button data-act="cust" data-k="${k}" data-d="1" aria-label="${label} suivant">▶</button></div>`
    + `<div class="tDots">${list.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>${ok ? '' : `<small class="tunSt lk">🔒 ${partHow(p)}</small>` + buy(k, p)}${two}</div>`;
}
function renderTuning(el) {
  const fa = el.contains(document.activeElement) ? document.activeElement : null;
  const fKey = fa && fa.dataset.act ? `[data-act="${fa.dataset.act}"]` + ['k', 'id', 'd', 'c'].map((q) => (fa.dataset[q] ? `[data-${q}="${fa.dataset[q]}"]` : '')).join('') : fa?.id ? '#' + fa.id : null, fPad = fa?.classList.contains('padf');
  const cat = TUN_CATS.find((c) => c[0] === tunCat) || TUN_CATS[0];
  const tabs = TUN_CATS.map(([id, name]) => `<button class="${id === cat[0] ? 'on' : ''}" data-act="tunCat" data-c="${id}">${name}</button>`).join('');
  const w = totalWins(prof.profile), cr = prof.profile.credits;
  el.innerHTML = `<div class="tunCats">${tabs}</div><div class="tunBody">${cat[2].map(tunRow).join('')}</div>`
    + `<div class="wins">💰 ${cr.toLocaleString('fr-FR')} crédits · ${w} victoire${w > 1 ? 's' : ''} · les pièces s’ajustent à chaque voiture</div>`;
  if (fKey) { const nb = el.querySelector(fKey); if (nb) { if (fPad) padFocus(nb); else nb.focus({ preventScroll: true }); } }
}
// Stickers perso : mes images (4 au plus), zone et taille sur cette voiture
let stkSynced = false;
function persoRow() {
  if (!stkSynced && Acc.account.user) { stkSynced = true; import('./myStickers.js').then((S) => S.syncStickers()).then(() => { if (state === 'garage' && garView === 'tun') renderCustom(true); }); }
  const list = myStk();
  const chips = list.map((x) => `<button class="sw stk ${garCust.pstk === x.id ? 'on' : ''}" data-act="pstkPick" data-id="${x.id}" style="background-image:url(${x.data})" aria-label="Mon sticker"></button>`).join('');
  const zone = PERSO_ZONES.find(([z]) => z === garCust.pzone)?.[1] || 'Flancs', size = ['Petit', 'Moyen', 'Grand'][(garCust.psize || 2) - 1];
  const sel = garCust.pstk && list.some((x) => x.id === garCust.pstk);
  return `<div class="tRow pk"><span class="tL">Mes stickers <i>${list.length} sur 4</i></span><div class="sws"><button class="sw stk" data-act="pstkPick" data-id="" aria-label="Aucun sticker perso">∅</button>${chips}${list.length < 4 ? '<button class="sw stk" data-act="pstkAdd" aria-label="Importer une image">＋</button>' : ''}</div>`
    + `<small class="tunSt">${list.length ? 'Visibles par toi et tes amis seulement' : 'Importe ton image (PNG, JPEG ou WebP) : visible par toi et tes amis seulement'}${Acc.account.user ? '' : ' · connecte-toi pour que tes amis la voient'}</small>`
    + (sel ? `<button class="tunBuy" data-act="pstkDel">Supprimer cette image</button>` : '') + '</div>'
    + (sel ? `<div class="tRow st"><span class="tL">Position</span><div class="tSel"><button data-act="pstkZone" data-d="-1" aria-label="Position précédente">◀</button><b>${zone}</b><button data-act="pstkZone" data-d="1" aria-label="Position suivante">▶</button></div></div>`
      + `<div class="tRow st"><span class="tL">Taille</span><div class="tSel"><button data-act="pstkSize" data-d="-1" aria-label="Plus petit">◀</button><b>${size}</b><button data-act="pstkSize" data-d="1" aria-label="Plus grand">▶</button></div></div>` : '');
}
let myStkMod = null;
const myStk = () => (myStkMod ? myStkMod.myStickers() : (import('./myStickers.js').then((S) => { myStkMod = S; if (state === 'garage' && garView === 'tun') renderCustom(true); }), []));
async function persoChangedCar() {
  for (const k of ['pstk', 'pzone', 'psize']) prof.setCustom(garCust.car, k, garCust[k]);
  renderCustom(true);
  { const M = await import('./carModel.js'); for (const pm of previewCars()) M.applyPerso(pm, garCust.pstk ? { id: garCust.pstk, zone: garCust.pzone, size: garCust.psize } : null); }
}
function persoAct(a, b) {
  if (a === 'pstkPick') { garCust.pstk = b.dataset.id === garCust.pstk ? '' : b.dataset.id; persoChangedCar(); }
  if (a === 'pstkZone') { const i = PERSO_ZONES.findIndex(([z]) => z === garCust.pzone); garCust.pzone = PERSO_ZONES[(i + +b.dataset.d + PERSO_ZONES.length) % PERSO_ZONES.length][0]; persoChangedCar(); }
  if (a === 'pstkSize') { garCust.psize = Math.max(1, Math.min(3, (garCust.psize || 2) + +b.dataset.d)); persoChangedCar(); }
  if (a === 'pstkDel') { const id = garCust.pstk; garCust.pstk = ''; import('./myStickers.js').then((S) => { S.removeSticker(id); persoChangedCar(); }); }
  if (a === 'pstkAdd') {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp';
    inp.onchange = async () => { const S = await import('./myStickers.js'); const r = await S.importSticker(inp.files[0]); if (r.err) { toast(r.err); return; } garCust.pstk = r.id; persoChangedCar(); };
    inp.click();
  }
}
// Choix de la couleur du boost : l'aperçu montre les flammes 2 s
const boostDemo = { until: 0 };
function previewBoost() { boostDemo.until = time + 2; }
const popDemo = { until: 0 }; // pétarades : 2,5 s de démo au choix de la couleur
async function tuneChanged() {
  { const M = await import('./carModel.js'); for (const pm of previewCars()) M.setTune(pm, tuneOf(garCust)); }
}
function tunPick(k, id) {
  if (SWATCH_KINDS.includes(k) && k !== 'neonfx' && id === garCust[k]) id = 'aucun';
  if (k === 'pop' && id !== 'aucun') popDemo.until = time + 2.5;
  garCust[k] = id;
  if (partOpen(prof.profile, k, id)) prof.setCustom(garCust.car, k, id); // l'aperçu montre aussi les pièces verrouillées
  renderCustom(true); tuneChanged();
  if (k === 'boost') previewBoost();
}
function tunBuy(k) {
  const p = TUNING[k].find((x) => x.id === garCust[k]); if (!p || partOpen(prof.profile, k, p.id)) return;
  if (prof.buyPart(k, p.id, p.price)) { audio.sfx('best'); notify(`🛒 Acheté : <b>${p.name}</b>`, 'ok'); prof.setCustom(garCust.car, k, p.id); renderProfile(); }
  else toast('Pas assez de crédits');
  renderCustom(true);
}
async function pickSticker(id) {
  if (id === garCust.sticker && id !== 'aucun') id = 'aucun'; // re-cliquer le sticker choisi le retire
  garCust.sticker = id;
  if (partOpen(prof.profile, 'sticker', id)) prof.setCustom(garCust.car, 'sticker', id); // l'aperçu montre aussi les stickers verrouillés
  renderCustom(true);
  { const M = await import('./carModel.js'); for (const pm of previewCars()) M.applySticker(pm, id); }
}
function pickPaint(id) {
  if (id === garCust.paint) id = 'origine'; // re-cliquer la teinte choisie rend la couleur d'origine
  garCust.paint = id;
  if (partOpen(prof.profile, 'paint', id)) prof.setCustom(garCust.car, 'paint', id);
  renderCustom(true);
  import('./carModel.js').then((M) => { for (const pm of previewCars()) M.setPaint(pm, paintColor(id, garCust) ?? CARS[garCust.car].color); });
}
function pickPaint2(id) {
  garCust.paint2 = id;
  if (partOpen(prof.profile, 'paint', id)) prof.setCustom(garCust.car, 'paint2', id);
  renderCustom(true);
  import('./carModel.js').then((M) => { for (const pm of previewCars()) M.setFinish(pm, garCust.finish, paint2Color(garCust)); });
}
function persoChanged() {
  const h = +$('pHue').value / 360, l = +$('pLum').value / 100;
  garCust.hex = new THREE.Color().setHSL(h, 0.85, l).getHex();
  prof.setCustom(garCust.car, 'hex', garCust.hex);
  import('./carModel.js').then((M) => { for (const pm of previewCars()) M.setPaint(pm, garCust.hex); });
}
document.addEventListener('input', (e) => { if (e.target.id === 'pHue' || e.target.id === 'pLum') persoChanged(); });
async function stepCustom(k, d) {
  const list = CUSTOM_PARTS[k], i = list.findIndex((x) => x.id === garCust[k]);
  const p = list[(i + d + list.length) % list.length];
  garCust[k] = p.id;
  if (partOpen(prof.profile, k, p.id)) prof.setCustom(garCust.car, k, p.id); // l'aperçu montre aussi les options verrouillées
  renderCustom(true);
  const M = await import('./carModel.js');
  for (const m of previewCars()) {
    if (k === 'paint') M.setPaint(m, paintColor(p.id) ?? CARS[garCust.car].color);
    if (k === 'finish') M.setFinish(m, p.id, paint2Color(garCust));
    if (k === 'rim') M.setRim(m, p.id);
    if (k === 'sticker') M.applySticker(m, p.id);
    if (TUNING[k]) M.setTune(m, tuneOf(garCust));
  }
  if (k === 'engine') { audio.initAudio(settings); const e = engineFor(garCust.car, p.id); audio.previewEngine(e.id, e.pitch); }
}
function renderProfile() {
  const p = prof.levelProgress();
  $('prof').innerHTML = `<span class="lv">Niv. ${p.level}</span><span><span class="xpb" style="display:block"><i style="width:${(p.frac * 100).toFixed(0)}%"></i></span><small>${prof.profile.xp.toLocaleString('fr-FR')} XP · niveau suivant dans ${p.toNext.toLocaleString('fr-FR')}</small></span><span>💰 ${prof.profile.credits.toLocaleString('fr-FR')}</span>${guardBeaten(prof.profile, 'horizon', true) ? `<span class="pfT">✦ ${PF_TITLE}</span>` : ''}`;
  const nAch = Object.keys(prof.profile.ach || {}).length; if ($('achSum')) $('achSum').textContent = `${nAch} / ${ACHIEVEMENTS.length} succès · XP et crédits à gagner`;
  // Salon : l'hôte ne peut choisir que ses circuits débloqués
  for (const o of $('lTrack').options) o.disabled = !prof.unlocked('track', o.value);
}
renderGarage();

// Commandes affichées en pause : version allégée (Adrien 13/12 20h40 : « moins rempli »).
// Une seule colonne, celle de l'appareil utilisé (manette ou clavier), et seulement l'essentiel.
// Le tableau complet reste dans Réglages > Commandes.
// « Comment jouer » : affiché tout seul la 1re fois qu'on arrive au menu (après l'écran de connexion), puis via le bouton du menu
function howtoSeen() { try { return localStorage.getItem('retrofury.howto') === '1'; } catch { return true; } }
function renderHowto() {
  const B = inputMod.bindings;
  const both = (list, f) => list.filter((v) => v != null).map(f).join(' / ') || '—';
  const rows = [['up', 'Accélérer'], ['down', 'Freiner'], ['left', 'Tourner', 'right'], ['drift', 'Drift'], ['boost', 'Boost'], ['camera', 'Caméra'], ['reset', 'Se replacer'], ['pause', 'Pause']];
  const pair = (dev, f, a, b) => [0, 1].map((i) => (B[dev][a][i] != null && B[dev][b][i] != null ? f(B[dev][a][i]) + ' ' + f(B[dev][b][i]) : null)).filter(Boolean).join(' / ') || '—';
  const col = (dev, f) => rows.map(([a, t, b]) => `<kbd>${b ? pair(dev, f, a, b) : both(B[dev][a], f)}</kbd><span>${t}</span>`).join('');
  $('howKeys').innerHTML = MOBILE
    ? '<span class="howDev">Sur téléphone</span><kbd>◀ ▶</kbd><span>Tourner (ou incliner le téléphone)</span><kbd>GAZ</kbd><span>Accélérer</span><kbd>FREIN</kbd><span>Freiner</span><kbd>DRIFT</kbd><span>Drift</span><kbd>BOOST</kbd><span>Boost</span>'
    : `<span class="howDev">Clavier</span>${col('kb', keyName)}<span class="howDev">Manette (stick gauche pour tourner)</span><kbd>${both(B.pad.up, padName)}</kbd><span>Accélérer</span><kbd>${both(B.pad.down, padName)}</kbd><span>Freiner</span><kbd>${both(B.pad.drift, padName)}</kbd><span>Drift</span><kbd>${both(B.pad.boost, padName)}</kbd><span>Boost</span>`;
}
function renderCtrl() {
  const B = inputMod.bindings;
  const pad = inputMod.usingPad && [...(navigator.getGamepads?.() || [])].some(Boolean);
  const both = (list, f) => list.filter((v) => v != null).map(f).join(' / ') || '—';
  const key = (a) => pad ? both(B.pad[a], padName) : both(B.kb[a], keyName);
  const rows = [
    ['Drift', key('drift')], ['Boost', key('boost')], ['Caméra', key('camera')], ['Se replacer', key('reset')],
    ...(pendingMode === 'tt' || (R && R.mode === 'tt') ? [['Fantôme', key('ghost')]] : []),
    ['Masquer l’écran', key('hud')],
  ];
  $('ctrlPause').innerHTML = rows.map(([a, k]) => `<div><kbd>${k}</kbd><span>${a}</span></div>`).join('') + `<p class="ctrlHint">Toutes les commandes : Réglages › Commandes</p>`;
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

// ---------- Multijoueur ----------
const inviteLink = () => `${location.origin}${location.pathname}?salon=${net.code}`;
function toastMenu(msg) { $('lInfo').textContent = msg; }
function goOnline(code) {
  const name = cleanName($('mpName').value);
  settings.name = name; saveSettings();
  if (code && !/^[A-Z]{5}$/.test(code)) { $('mpErr').textContent = 'Le code fait 5 lettres.'; return; }
  if (net) net.close();
  lobbyStep = 0;
  $('mpErr').textContent = 'Connexion…';
  net = new NetClient({
    onMessage: onNet,
    // coupure réseau : reconnexion automatique, la voiture est conduite par l'IA en attendant (20 s au plus)
    onStatus: (st, n) => {
      const el = $('waitMsg'), racing = mode === 'online' && state === 'race';
      if (st === 'reconnecting') {
        if (racing && el) { el.hidden = false; el.innerHTML = `<b>Connexion perdue</b><span>Reconnexion… (essai ${n} sur 8)</span><small>L’IA garde ta voiture en piste en attendant</small>`; }
        else toastMenu('Connexion perdue, reconnexion…');
      } else { if (el && !net?.waiting) el.hidden = true; toast(st === 'back' ? 'Reconnecté : tu reprends ta voiture' : 'Reconnecté'); }
    },
    onClose: (reason) => {
      net = null;
      if (mode === 'online') { clearRaceModels(); mode = 'race'; }
      setState('mp'); $('mpErr').textContent = reason;
    },
  });
  net.connect(name, code);
  window.__retrofuryNet = net; // diagnostic (écarts de prédiction)
}
function leaveOnline() {
  const wasWatching = !!watching;
  if (net) { net.close(); net = null; }
  watching = null;
  if (mode === 'online') { clearRaceModels(); mode = 'race'; }
  lobby = null;
  setState(wasWatching && Acc.isLoggedIn() ? 'friends' : 'menu');
}
function onNet(m) {
  if (m.t === 'err') { $('mpErr').textContent = m.msg; net && net.close(); net = null; return; }
  if (m.t === 'welcome') {
    myId = m.id; $('mpErr').textContent = ''; sendMyCar();
    if (Acc.getToken()) net.send({ t: 'auth', tok: Acc.getToken() });
    if (pendingSave) { net.send({ t: 'saveLoad', id: pendingSave }); pendingSave = null; }
  }
  if (m.t === 'note') { toast(m.msg); $('lInfo').textContent = m.msg; }
  if (m.t === 'watcher' && (state === 'race' || state === 'paused')) notify(`👀 <b>${escapeHtml(cleanName(m.name))}</b> vous regarde !`, 'ok', [], 4500);
  if (m.t === 'view' && !isHost()) {
    if (m.c === false) { if (state === 'tour') { onlineGlobe = false; setState('lobby'); } }
    else { if (state !== 'tour') { onlineGlobe = true; setState('tour'); } m.c ? openCountry(m.c) : closeCountry(); }
  }
  if (m.t === 'lobby') {
    lobby = m;
    if (!canDrive(settings.car)) { settings.car = okCar(settings.car); renderGarage(); sendMyCar(); } // l'hôte repasse en « Réalistes » : retour à une voiture à moi
    renderLobby();
    // on reste sur l'écran d'invitation d'amis ou les réglages ouverts depuis le salon (avant : retour forcé au salon à chaque mise à jour)
    if (m.state === 'lobby' && state !== 'lobby' && !(state === 'friends' && friendsFrom === 'lobby') && !(state === 'ranks' && ranksFrom === 'lobby') && !(state === 'garage' && garReturn === 'lobby')) {
      if (mode === 'online') clearRaceModels();
      mode = 'online'; setState('lobby');
    }
  }
  if (m.t === 'start') startOnlineRace(m);
  if (m.t === 'wait') showWait(m);
  if (m.t === 'go') showWait(null);
  if (m.t === 'snap') { if (net.latestAt && performance.now() / 1000 - net.latestAt > 0.25) freezeTag('réseau'); net.latestAt = performance.now() / 1000; if (R && R.mode === 'rush' && (m.rt || m.rs)) rushApplyNet(R, m.rt, m.rs, performance.now() / 1000); if (R && R.traffic && m.tr) { m.tr.forEach((t, i) => { const o = R.traffic[i]; if (o) { o.x = t[0]; o.z = t[1]; o.h = t[2]; } }); (m.br || []).forEach((a, i) => { if (R.barrels[i]) R.barrels[i].alive = !!a; }); } }
  if (m.t === 'ev') for (const e of m.l) handleEvent(e);
  if (m.t === 'dr' && R && R.drift) R.driftV = m.d; // concours de drift : phase, pilote, score, notes
  if (m.t === 'results') { if (m.group && lobby && lobby.save) lobby.save.tour = m.group.tour; showOnlineResults(m.res, m.champ, m.group); }
}
const elimLabel = (e) => `${e.cars} voitures${e.elimPer > 1 ? ` · ${e.elimPer} éliminées par tour, puis duel` : ''}`;
const evLabel = (e) => `${MODE_NAMES[e.mode] || e.mode} · ${e.mode === 'champ' ? '4 circuits' : e.name}`;
const isHost = () => !!(lobby && lobby.players.find((p) => p.id === myId)?.host);
// Salon en ligne (refonte 14/12, choix d'Adrien) : 0 = salon (mode en grand + options, pilotes, salons des amis),
// 2 = grille des circuits (ouverte depuis la ligne Circuit), 3 = garage. Valider sa voiture = prêt ;
// l'hôte a « C'est parti » (2e appui = départ sans attendre ceux qui sont encore au garage).
// Nom du mode en grand (Adrien 14/12 : « HEURE DE P... » tronqué) : la police rétrécit jusqu'à ce que le nom tienne en entier.
function fitModeName(el) {
  if (!el) return;
  const key = el.textContent + '|' + innerWidth; if (el.dataset.fit === key && el.clientWidth) return; // le salon se redessine souvent : pas de clignotement
  el.dataset.fit = key; el.style.fontSize = '';
  requestAnimationFrame(() => {
    const row = el.parentElement; if (!row || !row.clientWidth) return;
    const arrows = [...row.children].filter((c) => c !== el && c.offsetParent).reduce((w, c) => w + c.offsetWidth + 14, 0);
    const room = row.clientWidth - arrows - 8, base = parseFloat(getComputedStyle(el).fontSize);
    if (el.scrollWidth > room) el.style.fontSize = Math.max(16, Math.floor(base * room / el.scrollWidth)) + 'px';
  });
}
addEventListener('resize', () => { fitModeName($('lModeName')); fitModeName($('locModeName')); });
const LOBBY_MODES = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', rush: 'Heure de pointe', champ: 'Championnat', endur: 'Endurance', fracas: 'Fracas', drift: 'Drift', tour: 'Tour du monde' };
const LOBBY_DESC = {
  race: 'Le premier à franchir la ligne gagne.',
  elim: 'À la fin de chaque tour, le dernier est éliminé et passe en spectateur.',
  tt: 'Chacun son chrono sur 3 tours, sans contact : le meilleur temps gagne.',
  champ: 'Plusieurs courses à la suite, des points à chaque arrivée.',
  endur: 'Tous les circuits du niveau à la suite, des IA de plus en plus fortes, sauvegarde après chaque circuit.',
  fracas: 'Course avec chocs : envoie les autres dans le décor.',
  drift: 'Concours de drift : chacun son tour sur le toit, 15 s de drift notées par les autres joueurs.',
  rush: 'Autoroute à 6 voies, circulation à contresens : frôle les voitures. Un choc de face et c’est fini, un choc de côté te fait rebondir.',
  tour: 'Une épreuve du Tour du monde, à plusieurs.',
};
let lobbyForce = 0; // hôte : instant du 1er appui sur « C'est parti » quand quelqu'un n'est pas prêt
const lobbyRacers = () => (lobby ? lobby.players.filter((p) => !p.spec) : []);
function renderLobby() {
  if (!lobby || !net) return;
  const meP = lobby.players.find((p) => p.id === myId);
  const host = !!(meP && meP.host), S = lobby.settings, CW = lobby.champ, SV = lobby.save;
  $('lCode').textContent = net.code || '';
  $('lLink').textContent = inviteLink();
  const guests = lobbyRacers().filter((p) => !p.host), nReady = guests.filter((p) => p.ready).length;
  $('lPilots').textContent = `Pilotes · ${lobby.players.length} / ${lobby.max}`;
  $('lPlayers').classList.toggle('many', lobby.players.length > 10);
  $('lPlayers').innerHTML = lobby.players.map((p) => {
    const url = requestThumb(p.car, true), col = '#' + p.color.toString(16).padStart(6, '0');
    const tag = p.host ? ['host', 'Hôte'] : p.spec ? ['', 'Spectateur'] : p.ready ? ['ok', lobby.players.length > 10 ? 'Prêt ✓' : 'Voiture validée ✓'] : ['', lobby.players.length > 10 ? 'Garage…' : 'Au garage…'];
    return `<li><i style="background:${col}"></i><img data-thumb="${p.car}:d" ${url ? `src="${url}" class="ok"` : ''} alt=""><span class="pn"><b>${escapeHtml(p.name)}${p.id === myId ? ' (toi)' : ''}</b><small>${escapeHtml(carNameHTML(p.car).replace(/<[^>]+>/g, ''))}</small></span><span class="tag ${tag[0]}">${tag[1]}</span></li>`;
  }).join('');
  $('lInfo').textContent = host ? (guests.length ? `${nReady} sur ${guests.length} ont validé leur voiture.` : 'Envoie le code ou le lien à tes potes, ou lance seul avec des IA.') : 'L’hôte choisit le mode. Valide ta voiture au garage : tu seras prêt.';
  // Mode en grand + options (l'hôte les change ; les autres voient le résumé)
  const LM = S.mode, TV = EVENTS[S.tourEv];
  $('lModeHead').textContent = host ? 'Mode de jeu' : 'Mode de jeu · choisi par l’hôte';
  $('lModeName').textContent = SV ? 'Tour en groupe' : LOBBY_MODES[LM] || LM;
  fitModeName($('lModeName'));
  $('lModeName').disabled = !host || !!SV || !!CW;
  $('lModeDesc').textContent = SV ? 'Progression commune : le chef choisit l’épreuve sur le globe ou une endurance.' : LOBBY_DESC[LM] || '';
  $('lChamp').innerHTML = CW ? `<table><tr><td class="lbl" colspan="2">${CW.endur ? 'Endurance' : 'Championnat'} · ${CW.idx + 1} course${CW.idx ? 's' : ''} sur ${CW.total} · suivante : ${escapeHtml(TRACKS[CW.next]?.name || '')}</td><td class="lbl num">Points</td></tr>` + CW.table.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${escapeHtml(r.name)}</td><td class="num">${r.pts}</td></tr>`).join('') + '</table>' : '';
  $('lStartChamp').hidden = !CW || !host;
  $('lAIon').checked = S.ai > 0; $('lAI').value = Math.max(1, S.ai); $('lAIsel').value = String(S.ai); $('lAIlvl').value = S.aiLevel || 'intermediaire'; $('lLaps').value = S.laps; $('lCars').value = S.cars === 'arcade' ? 'arcade' : 'real';
  for (const el of document.querySelectorAll('.aiOpt')) el.style.display = S.ai > 0 ? '' : 'none';
  $('lTrack').value = S.track; $('lMode').value = LM;
  $('lTrkBtn').textContent = TRACKS[S.track]?.name || '';
  // Tour du monde : l'hôte choisit parmi SES pays ouverts
  const open = REGIONS.filter((r) => regionOpen(prof.profile.tour, r) || (TV && r.id === TV.region));
  $('lTourC').innerHTML = open.map((r) => `<option value="${r.id}">${escapeHtml(r.countryName)}</option>`).join('');
  if (TV) { $('lTourC').value = TV.region; const rg = REGIONS.find((r) => r.id === TV.region); $('lTourE').innerHTML = rg.events.map((e) => `<option value="${e.id}">${escapeHtml(evLabel(e))}</option>`).join(''); $('lTourE').value = TV.id; }
  for (const el of document.querySelectorAll('.tourOpt')) el.style.display = LM === 'tour' ? '' : 'none';
  const RU = LM === 'rush'; // Heure de pointe : ni circuit, ni tours, ni IA ; seulement le niveau (vitesse mini et circulation)
  $('lTrackRow').style.display = LM === 'tour' || LM === 'champ' || LM === 'endur' || LM === 'drift' || RU ? 'none' : '';
  $('lLapsRow').style.display = LM === 'tour' || LM === 'elim' || LM === 'tt' || LM === 'endur' || LM === 'drift' || RU ? 'none' : '';
  $('lRacesRow').style.display = (LM === 'champ' || LM === 'endur' || LM === 'drift') ? '' : 'none';
  $('lRaces').innerHTML = (LM === 'endur' ? endurLobbyOpts(lobby) : LM === 'drift' ? [[1, '1 passage'], [2, '2 (meilleur gardé)'], [3, '3 (meilleur gardé)']] : [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8']]).map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  $('lRaces').value = LM === 'endur' ? (S.endurL || 'debutant') + (lobbyEndRes ? ':r' : '') : LM === 'drift' ? S.rounds || 2 : S.races;
  $('lAIsel').closest('.row').style.display = LM === 'drift' || RU ? 'none' : ''; // pas d'IA au concours ni en Heure de pointe
  if (LM === 'drift') for (const el of document.querySelectorAll('.aiOpt')) el.style.display = 'none';
  $('lAIlvlLbl').textContent = RU ? 'Niveau' : 'Niveau des IA';
  if (RU) $('lAIlvlRow').style.display = '';
  if (LM === 'endur' && $('lRaces').selectedIndex < 0) $('lRaces').selectedIndex = 0;
  $('lRacesLbl').textContent = LM === 'endur' ? 'Niveau' : LM === 'drift' ? 'Passages par joueur' : 'Nombre de courses';
  if (LM === 'endur') $('lAIlvlRow').style.display = 'none'; // en endurance, les IA montent toutes seules
  const nAIshown = Math.max(0, Math.min(lobby.settings.ai, 20 - lobby.players.length)); // 20 voitures au plus en course
  $('lSum').textContent = RU ? `Heure de pointe · ${TRACKS.pointe.name} · niveau ${(AI_LEVELS[S.aiLevel === 'allstar' ? 'expert' : S.aiLevel] || AI_LEVELS.intermediaire).name}` : LM === 'drift' ? `Concours de drift · ${TRACKS[DRIFT_TRACK].name} · ${lobby.settings.rounds || 2} passage${(lobby.settings.rounds || 2) > 1 ? 's' : ''} de 15 s par joueur, notés par les autres` : LM === 'tour' && TV ? `Tour du monde · ${REGIONS.find((r) => r.id === TV.region).countryName} · ${evLabel(TV)}` : `${TRACKS[lobby.settings.track]?.name || ''} · ${{ elim: 'Élimination', tt: 'Contre-la-montre, 3 tours', champ: `Championnat, ${lobby.settings.races} courses`, endur: `Endurance ${LEVEL_NAMES[lobby.settings.endurL] || ''}, ${endurCount(lobby.settings.endurL || 'debutant')} circuits`, fracas: `Fracas, ${lobby.settings.laps} tours` }[LM] || lobby.settings.laps + ' tours'}${nAIshown > 0 ? (LM === 'endur' ? ` · ${nAIshown} IA de plus en plus fortes` : ` · ${nAIshown} IA ${(AI_LEVELS[lobby.settings.aiLevel] || AI_LEVELS.intermediaire).name}`) : ''}`;
  $('lSum').textContent += S.cars === 'arcade' ? ' · Voitures : Arcade (toutes)' : ' · Voitures : Réalistes (débloquées)';
  // Sauvegarde de groupe : nom, membres présents ou absents, globe partagé à la place des réglages de course
  $('lSave').innerHTML = SV ? `<div class="sv"><b>${escapeHtml(SV.name)}</b> · ★ ${totalStars(SV.tour)} / ${TOUR_MAX}<br>${SV.members.map((m) => `<span class="m ${m.here ? '' : 'no'}">${m.here ? '✓' : '✗'} ${escapeHtml(m.name)}</span>`).join('')}${SV.started ? '' : '<br><small>Les joueurs connectés à la 1re course deviendront membres.</small>'}</div>`
    + (host ? '<div class="btns"><button class="primary" data-act="lGlobe">Ouvrir le globe<small>Choisis le pays et l’épreuve ; tes potes voient ta vue</small></button>'
      + endurLobbyOpts(lobby).map(([v, t]) => `<button data-act="lEndSv" data-v="${v}">Endurance ${escapeHtml(t)}<small>Sauvegardée dans le groupe après chaque circuit</small></button>`).join('') + '</div>'
      : '') : '';
  for (const el of document.querySelectorAll('#lobby .hostOnly')) el.style.display = host && !SV && !CW ? '' : 'none';
  $('lStartChamp').style.display = host && CW ? '' : 'none';
  $('lHost').style.display = host && !SV && !CW ? '' : 'none'; // réglages figés pendant un championnat
  $('lSum').style.display = (host && !CW) || SV ? 'none' : '';
  // Circuits : grille de boutons (ouverte depuis la ligne Circuit)
  renderLobbyTracks();
  renderLobbyGarage();
  showLobbyStep();
}
// Circuits du salon (Adrien 14/12) : toutes les cartes du jeu, triées au choix.
// 'mode' = circuits faits pour le mode choisi + classiques ; 'fam' = tout, rangé par mode d'origine ; 'pays' = tout, par pays ; 'az' = tout, A → Z.
let lobbyTrkSort = (() => { try { return localStorage.getItem('retrofury.trkSort') || 'mode'; } catch { return 'mode'; } })();
const byName = (a, b) => TRACKS[a].name.localeCompare(TRACKS[b].name, 'fr');
function lobbyTrkGroups() {
  const mode = lobby?.settings?.mode;
  if (lobbyTrkSort === 'fam') return TRACK_FAMILIES.map(([f, label]) => [label, MP_TRACK_IDS.filter((id) => trackFamily(id) === f)]).filter(([, L]) => L.length);
  if (lobbyTrkSort === 'pays') { const G = new Map(); for (const id of MP_TRACK_IDS) { const r = trackCountry(id); if (!G.has(r)) G.set(r, []); G.get(r).push(id); } return [...G].sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([r, L]) => [r, L.sort(byName)]); }
  if (lobbyTrkSort === 'az') return [[null, [...MP_TRACK_IDS].sort(byName)]];
  return [[null, mpTracksFor(mode)]];
}
const lobbyTrkList = () => lobbyTrkGroups().flatMap(([, L]) => L);
function renderLobbyTracks() {
  if (!lobby) return;
  const S = lobby.settings, groups = lobbyTrkGroups(), n = groups.reduce((k, [, L]) => k + L.length, 0);
  for (const b of document.querySelectorAll('#lTrkSort button')) b.classList.toggle('on', b.dataset.v === lobbyTrkSort);
  $('lTrkCount').textContent = `${n} circuit${n > 1 ? 's' : ''}`;
  const btn = (id) => `<button data-act="lTrk" data-id="${id}" class="${id === S.track ? 'sel' : ''}"><b>${escapeHtml(TRACKS[id].name)}</b><small>${escapeHtml(lobbyTrkSort === 'pays' ? FAMILY_NAME[trackFamily(id)] : TRACKS[id].region || '')}</small></button>`;
  const el = $('lTrackList'), html = `<button data-act="lTrk" data-id="random"><b>Au hasard</b><small>Parmi ces ${n} circuits</small></button>`
    + groups.map(([label, L]) => (label ? `<p class="trkGrp">${escapeHtml(label)} · ${L.length}</p>` : '') + L.map(btn).join('')).join('');
  if (el.dataset.html === html) return; // le salon se met à jour souvent : ne pas perdre le défilement ni le focus
  const top = el.scrollTop, foc = el.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  el.innerHTML = html; el.dataset.html = html; el.scrollTop = top;
  if (foc) { const f = el.querySelector(`[data-id="${foc}"]`), pf = document.querySelector('.padf'); if (f) { f.focus({ preventScroll: true }); if (!pf || !pf.isConnected) f.classList.add('padf'); } }
}
const FAMILY_NAME = Object.fromEntries(TRACK_FAMILIES);
// Garage du salon : voitures débloquées du joueur (rangée de vignettes) + bouton unique
function renderLobbyGarage() {
  if (!lobby) return;
  const meP = lobby.players.find((p) => p.id === myId), host = !!meP?.host, CW = lobby.champ, SV = lobby.save;
  const mine = CAR_IDS.filter(canDrive), i = mine.indexOf(settings.car);
  $('lCarHead').textContent = `Ta voiture · ${i + 1} / ${mine.length}${arcadeCars() ? ' · Arcade : toutes les voitures du jeu' : ''}`;
  $('lOwnHead').textContent = arcadeCars() ? `Toutes les voitures · ${mine.length}` : `Tes voitures · ${mine.length}`;
  // grandes vignettes à droite (Adrien 15/12) ; reconstruites seulement si elles changent (le salon se met à jour souvent : focus manette et défilement gardés)
  const own = $('lOwn'), html = mine.length > 1 ? mine.map((id) => { const ok = prof.unlocked('car', id), url = requestThumb(id, !ok); return `<button data-act="lPickCar" data-id="${id}" class="${id === settings.car ? 'sel' : ''}" title="${escapeHtml(CARS[id].name)}"><img data-thumb="${ok ? thumbKey(id) : id + ':d'}" ${url ? `src="${url}" class="ok"` : ''} alt=""><span>${escapeHtml(CARS[id].name)}</span></button>`; }).join('') : '';
  if (own.dataset.html !== html) {
    const top = own.scrollTop, foc = own.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    own.innerHTML = html; own.dataset.html = html; own.scrollTop = top;
    if (foc) { const f = own.querySelector(`[data-id="${foc}"]`), pf = document.querySelector('.padf'); if (f) { f.focus({ preventScroll: true }); if (!pf || !pf.isConnected) f.classList.add('padf'); } }
  }
  const selB = own.querySelector('.sel');
  if (selB && own.dataset.selId !== settings.car && own.offsetParent) { own.dataset.selId = settings.car; selB.scrollIntoView({ block: 'nearest' }); }
  const guests = lobbyRacers().filter((p) => !p.host), late = guests.filter((p) => !p.ready);
  const forcing = lobbyForce && performance.now() - lobbyForce < 5000;
  if (host) {
    const go = CW ? 'Course suivante' : SV ? 'Choisir l’épreuve' : 'C’est parti !';
    $('lGo').textContent = forcing && late.length ? 'Partir sans attendre ▸' : go + (guests.length ? ` · ${guests.length - late.length} / ${guests.length} prêts` : '');
    $('lGoMsg').textContent = forcing && late.length ? `Encore au garage : ${late.map((p) => p.name).join(', ')}. Appuie encore pour partir quand même.` : SV ? 'Le globe s’ouvre pour choisir l’épreuve.' : '';
  } else {
    $('lGo').textContent = meP?.ready ? 'Voiture validée ✓ · changer' : 'Valider ma voiture';
    $('lGoMsg').textContent = meP?.ready ? 'Tu es prêt : l’hôte lance la course.' : 'Valide ta voiture pour être prêt.';
  }
  $('lGo').classList.toggle('on', !host && !!meP?.ready);
  $('lWho').innerHTML = lobbyRacers().filter((p) => p.id !== myId).map((p) => `<span class="${p.host || p.ready ? 'ok' : ''}">${escapeHtml(p.name)} ${p.host ? '(hôte)' : p.ready ? '✓' : '…'}</span>`).join('');
}
// Bouton unique du garage : invité = valider / dévalider sa voiture ; hôte = départ (2e appui si quelqu'un traîne)
function lobbyGoPress() {
  if (!net || !lobby) return;
  const meP = lobby.players.find((p) => p.id === myId);
  if (!meP) return;
  if (!meP.host) { sendMyCar(); net.send({ t: 'ready', v: !meP.ready }); return; }
  if (lobby.save && !lobby.champ) { openOnlineGlobe(); return; }
  const late = lobbyRacers().filter((p) => !p.host && !p.ready);
  if (late.length && !(lobbyForce && performance.now() - lobbyForce < 5000)) { lobbyForce = performance.now(); renderLobbyGarage(); return; }
  lobbyForce = 0; sendMyCar(); sendLobbySettings(); net.send({ t: 'start' });
}
// Voiture changée dans le salon : envoyée aux autres ; un invité déjà prêt redevient « au garage » (il revalide)
function lobbyCarChanged() {
  if (!net || !lobby) return;
  sendMyCar();
  const meP = lobby.players.find((p) => p.id === myId);
  if (meP && !meP.host && meP.ready) net.send({ t: 'ready', v: false });
  renderLobbyGarage();
}
// Rejoindre (ou regarder, s'il est en course) le salon d'un ami : on quitte d'abord le salon actuel
function joinFriendRoom(code) {
  if (net && net.code === code) return;
  if (net) { net.close(); net = null; lobby = null; if (mode === 'online') { clearRaceModels(); mode = 'race'; } }
  lobbyStep = 0; if (state !== 'mp') setState('mp'); if (!$('mpName').value.trim() && Acc.account.user) $('mpName').value = Acc.account.user.name; $('mpCode').value = code; goOnline(code);
}
let lobbyStep = 0;
function showLobbyStep() {
  if (!lobby) return;
  if (!isHost() && lobbyStep === 2) lobbyStep = 0;
  for (const el of document.querySelectorAll('#lobby .lstep')) el.classList.toggle('on', +el.dataset.s === lobbyStep);
  for (const el of document.querySelectorAll('#lStep span')) el.classList.toggle('on', +el.dataset.s === (lobbyStep === 2 ? 0 : lobbyStep));
  const side = lobbyStep === 3 && state === 'lobby';
  $('lobby').classList.toggle('side', side);
  if (side !== previewOn) showPreview(side);
  if (lobbyStep === 0 && state === 'lobby') pollFriendRooms();
  if (lobbyStep !== lobbyShownStep && state === 'lobby') { lobbyShownStep = lobbyStep; if ([...(navigator.getGamepads?.() || [])].some(Boolean)) setTimeout(() => { const f = lobbyFocusEl(); if (f && f.offsetParent) padFocus(f); }, 40); }
}
// Manette : focus par défaut de chaque étape du salon (mode pour l'hôte, Garage pour les autres, bouton unique au garage)
function lobbyFocusEl() {
  if (lobbyStep === 3) return $('lGo');
  if (lobbyStep === 2) return $('lTrackList').querySelector('.sel') || $('lTrackList').querySelector('button');
  return !$('lModeName').disabled && $('lModeName').offsetParent ? $('lModeName') : $('lToCar');
}
let lobbyShownStep = -1;
function lobbyGo(d) { lobbyStep = d > 0 ? 3 : 0; showLobbyStep(); }
// Salons des amis (à droite du salon et de l'écran Multijoueur) : rafraîchis toutes les 10 s tant qu'ils sont affichés
let friendRoomsAt = 0, friendRoomsBusy = false, friendRoomsData = null;
function friendRoomsHTML() {
  if (!Acc.isLoggedIn()) return `<p class="lbl lHead">Salons de tes amis</p><p class="none">Connecte-toi à ton compte pour voir les salons de tes amis.</p>`;
  if (!friendRoomsData) return `<p class="lbl lHead">Salons de tes amis</p><p class="none">Chargement…</p>`;
  const rooms = new Map(), free = [];
  for (const f of friendRoomsData) {
    if (f.room && f.room.code && f.room.code !== net?.code) { const r = rooms.get(f.room.code) || { ...f.room, friends: [] }; r.friends.push(f.name); rooms.set(f.room.code, r); }
    else if (f.online && !(f.room && f.room.code === net?.code)) free.push(f);
  }
  const what = (r) => r.mode === 'tour' && EVENTS[r.tourEv] ? `Tour du monde · ${REGIONS.find((x) => x.id === EVENTS[r.tourEv].region)?.countryName || ''}`
    : r.mode === 'endur' ? `Endurance ${LEVEL_NAMES[r.endurL] || ''}` : r.mode === 'champ' ? 'Championnat' : `${LOBBY_MODES[r.mode] || 'Course'} · ${TRACKS[r.track]?.name || ''}`;
  const list = [...rooms.values()].sort((a, b) => (a.state === 'racing') - (b.state === 'racing'));
  return `<p class="lbl lHead">Salons de tes amis</p>` + (list.length ? list.map((r) => {
    const openR = r.state !== 'racing' && r.n < r.max;
    const st = r.state === 'racing' ? `En course${r.step ? ` · course ${r.step[0]}/${r.step[1]}` : ''} · regarder` : r.n >= r.max ? 'Complet' : 'Dans le salon · rejoindre';
    return `<button class="fr${openR ? ' open' : ''}" data-act="frJoin" data-code="${r.code}"${r.n >= r.max ? ' disabled' : ''}><span class="n">${r.n} / ${r.max}</span><b>Salon de ${escapeHtml(r.host || r.friends[0])}</b><div>${escapeHtml(what(r))}${r.save ? ' · groupe' : ''}</div><div>${r.friends.map(escapeHtml).join(', ')}</div><em>${st}</em></button>`;
  }).join('') : '<p class="none">Aucun ami dans un salon pour l’instant.</p>')
    + (free.length ? `<p class="lbl lHead frFreeH">En ligne sans salon${state === 'lobby' ? ' <small>· « Inviter un ami » en haut</small>' : ''}</p>` + free.slice(0, 8).map((f) => { const D = friendDoing(f), live = D && D.live && f.act, tx = `<b>${escapeHtml(f.name)}</b><span>${escapeHtml(D ? D.top : 'En ligne')}${D && D.map ? ` · ${escapeHtml(D.map.name || '')}` : ''}</span>`; return live ? `<button class="fr open frLive" data-act="frWatch" data-n="${escapeHtml(f.name)}">${tx}<em>👀 Regarder</em></button>` : `<div class="frFree">${tx}</div>`; }).join('') : '');
}
function drawFriendRooms() {
  const el = state === 'lobby' ? $('lFriends') : state === 'mp' ? $('mpFriends') : null;
  if (!el) return;
  const foc = document.activeElement?.closest?.('.friendRooms') ? document.activeElement.dataset.code : null;
  el.innerHTML = friendRoomsHTML();
  if (foc) { const b = el.querySelector(`[data-code="${foc}"]`); if (b) padFocus(b); }
}
async function pollFriendRooms(force = false) {
  drawFriendRooms();
  if (!Acc.isLoggedIn() || friendRoomsBusy || (!force && performance.now() - friendRoomsAt < 9000)) return;
  friendRoomsBusy = true; friendRoomsAt = performance.now();
  const r = await Acc.friends(); friendRoomsBusy = false;
  if (r && Array.isArray(r.friends)) friendRoomsData = r.friends;
  drawFriendRooms();
}
setInterval(() => { if ((state === 'lobby' && lobbyStep === 0) || state === 'mp') pollFriendRooms(); else if (state === 'friends' && Acc.isLoggedIn()) refreshFriendList(); }, 10000);
// Endurance en ligne : niveaux ouverts dans le profil de l'hôte (ou la sauvegarde de groupe), reprise possible
let lobbyEndRes = false;
function endurRun(lb, L) { return (lb && lb.save && lb.save.endur && lb.save.endur[L]) || (lb && lb.save ? null : (prof.profile.endurOn || {})[L]) || null; }
function endurLobbyOpts(lb) {
  const out = [];
  const svDone = lb.save ? Object.fromEntries(Object.keys(lb.save.endurDone || {}).map((k) => ['endur:' + k, 1])) : {};
  for (const L of ENDUR_LEVELS.filter((l) => endurLevelOpen(prof.profile.done, l) || endurLevelOpen(svDone, l))) {
    const run = endurRun(lb, L), n = endurCount(L);
    if (run) out.push([L + ':r', `${LEVEL_NAMES[L]} · reprendre au circuit ${run.idx + 1}/${n}`]);
    out.push([L, `${LEVEL_NAMES[L]} · ${n} circuits${run ? ' (depuis le début)' : ''}`]);
  }
  return out;
}
function sendLobbySettings() {
  if (net && $('lMode').value === 'endur') {
    const [L, r] = String($('lRaces').value || 'debutant').split(':'); lobbyEndRes = r === 'r';
    const run = lobbyEndRes ? endurRun(lobby, L) : null;
    net.send({ t: 'settings', cars: $('lCars').value, ai: $('lAIon').checked ? +$('lAI').value : 0, aiLevel: $('lAIlvl').value, laps: +$('lLaps').value, track: $('lTrack').value, mode: 'endur', endurL: ENDUR_LEVELS.includes(L) ? L : 'debutant', endurRes: run && !(lobby && lobby.save) ? run : null, endurFresh: !lobbyEndRes, races: 0 });
    return;
  }
  const dr = $('lMode').value === 'drift';
  if (net) net.send({ t: 'settings', cars: $('lCars').value, ai: $('lAIon').checked ? +$('lAI').value : 0, aiLevel: $('lAIlvl').value, laps: +$('lLaps').value, track: $('lTrack').value, mode: $('lMode').value, races: dr ? lobby?.settings.races || 4 : +$('lRaces').value || 0, ...(dr ? { rounds: Math.max(1, Math.min(3, +$('lRaces').value || 2)) } : {}), tourEv: $('lTourE').value || undefined }); }
// Sous-titre « Hors ligne » : nombre de modes calculé à partir des boutons réels (hors Tour du monde)
$('offCount').textContent = `Tour du monde et ${$('offline').querySelectorAll('.btns button:not([data-act=tour]):not([data-act=ere])').length} modes`;
$('lTrack').innerHTML = MP_TRACK_IDS.map((id) => `<option value="${id}">${TRACKS[id].name}</option>`).join('');
$('sDiff').addEventListener('change', () => { settings.aiLevel = $('sDiff').value; saveSettings(); prof.setTourLevel(settings.aiLevel); });
renderProfile();
for (const id of ['lAI', 'lAIon', 'lAIlvl', 'lLaps', 'lTrack', 'lMode', 'lRaces', 'lTourE', 'lCars']) $(id).addEventListener('change', sendLobbySettings);
$('lAIsel').addEventListener('change', () => { const v = +$('lAIsel').value; $('lAIon').checked = v > 0; $('lAI').value = String(Math.max(1, v)); sendLobbySettings(); });
$('lTourC').addEventListener('change', () => { const rg = REGIONS.find((r) => r.id === $('lTourC').value); $('lTourE').innerHTML = `<option value="${rg.events[0].id}"></option>`; $('lTourE').value = rg.events[0].id; sendLobbySettings(); });
$('mpCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') goOnline($('mpCode').value.trim().toUpperCase()); });
function startOnlineRace(m) {
  mode = 'online';
  loadTrack(m.track, m.weather || undefined);
  const entrants = m.entrants.map((e) => ({ id: e.id, name: e.name, cfg: { ...(e.ai ? aiCfgLook(e.base || e.car, e.car, e.color) : carCfg(e.car, e.color)), look: e.id !== myId ? cleanLook(e.look) : null }, ai: e.ai, skill: 0.9 }));
  R = createRace(track, ['elim', 'tt', 'fracas', 'drift', 'rush'].includes(m.mode) ? m.mode : 'race', entrants, { rushL: m.rushL || 'debutant', elimPer: m.elimPer || 1 });
  if (m.mode === 'drift') { setupDrift(R, m.dr ? m.dr.rds : 2); R.driftV = m.dr || driftView(R); }
  else if (m.mode !== 'elim' && m.mode !== 'rush') R.laps = m.laps;
  onlineChamp = m.champ || null;
  onlineRankMode = m.champ ? (m.champ.endur ? 'endur' : 'champ') : m.mode;
  onlineTour = m.tourEv ? { ev: EVENTS[m.tourEv], level: m.aiLevel || 'intermediaire' } : null;
  if (onlineChamp) setTimeout(() => toast(`${onlineChamp.endur ? 'Endurance' : 'Championnat'} · course ${onlineChamp.idx + 1} sur ${onlineChamp.total}`), 400);
  spectating = !R.cars.some((c) => c.id === myId);
  setupRace();
  audio.initAudio(settings); audio.raceMusic(track.def.id, true);
  net.raceGo = R.goFrame;
  // Départ synchronisé : on prévient le serveur quand le circuit, les voitures et les shaders sont prêts ;
  // le décompte 3, 2, 1 ne commence qu'une fois tous les joueurs chargés (ou après 20 s).
  showWait(m.wait ? { n: 0, of: m.entrants.filter((e) => !e.ai).length, left: 20, missing: [] } : null);
  const race = R, cap = new Promise((r) => setTimeout(r, 15000));
  Promise.race([raceReady, cap])
    .then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    .then(() => { if (R === race && net && mode === 'online') net.send({ t: 'loaded' }); });
}
function showWait(w) {
  const el = $('waitMsg'); if (!el) return;
  el.hidden = !w;
  if (!w) return;
  el.innerHTML = `<b>En attente des pilotes</b><span>${w.n} / ${w.of} prêts · départ dans ${w.left} s au plus tard</span>` + (w.missing && w.missing.length ? `<small>Chargement : ${w.missing.map(escapeHtml).join(', ')}</small>` : '');
}
function showOnlineResults(res, ch = null, group = null) {
  const rushR = res.some((r) => r.score != null);
  if (res[0] && res[0].drift) $('resTable').innerHTML = driftResRows(res.map((r) => ({ id: r.id, name: r.name, place: r.place, best: r.drift.best })));
  else $('resTable').innerHTML = (rushR ? '<tr><td class="lbl">#</td><td class="lbl">Pilote</td><td class="lbl">Score</td><td class="lbl">Distance · frôlements</td></tr>' : '<tr><td class="lbl">#</td><td class="lbl">Pilote</td><td class="lbl">Meilleur tour</td><td class="lbl">Temps</td></tr>') + res.map((r) => {
    const tr = document.createElement('tr'); if (r.id === myId) tr.className = 'me';
    for (const v of rushR ? [r.place, r.name, fmtN(r.score), `${(r.dist / 1000).toFixed(1).replace('.', ',')} km · ${r.near} (×${r.combo})`] : [r.place, r.name + (r.ai ? ' (IA)' : ''), r.best ? fmt(r.best) : '', r.out ? 'éliminé' : r.finished ? fmt(r.time) : 'non classé']) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    return tr.outerHTML;
  }).join('');
  const mine = res.find((r) => r.id === myId);
  if (mine) prof.recordResult('online', mine.place, res.length);
  if (mine && rushR) Acc.submitScore('rush', (R && R.rushL) || 'debutant', mine.score);
  if (mine && mine.drift && mine.drift.best) Acc.submitScore('drift', DRIFT_TRACK, mine.drift.best.pts);
  $('champTable').innerHTML = ch ? `<table><tr><td class="lbl" colspan="2">${ch.endur ? 'Endurance' : 'Championnat'} · course ${ch.idx + 1} sur ${ch.total}</td><td class="lbl num">Points</td></tr>` +
    ch.standings.map((s, i) => `<tr class="${s.id === myId ? 'me' : ''}"><td class="num">${i + 1}</td><td>${escapeHtml(s.name)}</td><td class="num">${s.pts}</td></tr>`).join('') + '</table>' : '';
  const host = isHost();
  const myRank = ch ? ch.standings.findIndex((s) => s.id === myId) + 1 : 0;
  // Tour du monde en ligne : chacun gagne ses étoiles et déblocages selon SON résultat
  let stars = null; const tourUnl = [];
  const OT = onlineTour && onlineTour.ev;
  if (OT && mine && (OT.mode !== 'champ' || (ch && ch.last))) {
    // Adrien 14/12 : la progression perso ne compte que SA place (la sauvegarde de groupe garde, elle, le meilleur du groupe)
    const n = eventStars(OT, { place: OT.mode === 'champ' ? myRank : mine.place, bestLap: mine.best }, onlineTour.level);
    const r = prof.recordStars(OT.id, n, onlineTour.level);
    stars = { n, note: n > r.prev ? (r.prev ? 'nouveau record' : '') : r.prev ? `ton record : ${r.prev}` : '' };
    for (const id of r.fresh) tourUnl.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
    const L = onlineTour.level, TL = prof.profile.tourL[L] || {};
    const before = REGIONS.filter((rg) => totalStars({ ...TL, [OT.id]: r.prev }) >= rg.need).length;
    for (const rg of REGIONS.filter((rg) => regionOpen(TL, rg)).slice(before)) tourUnl.push({ kind: 'Région ouverte', name: rg.name });
    let won = n > 0 ? prof.markDone([`tev:${L}:${OT.id}`]) : [];
    if (n > 0 && tourLevelFull(prof.profile, L)) won = won.concat(prof.markDone([`tour:${L}`, `full:tour:${L}`]));
    for (const id of won) tourUnl.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
  }
  if (ch && ch.endur && ch.L) {
    if (host && !(lobby && lobby.save)) prof.saveEndurOn(ch.L, ch.last ? null : { idx: ch.idx + 1, table: ch.standings.map((s) => ({ name: s.name, pts: s.pts })) });
    if (ch.won && mine) for (const id of prof.markDone([`endur:${ch.L}`, `full:endur:${ch.L}`])) tourUnl.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
    if (lobby && lobby.save && ch.L) { lobby.save.endur = { ...(lobby.save.endur || {}), [ch.L]: ch.last ? null : { idx: ch.idx + 1 } }; if (ch.won) lobby.save.endurDone = { ...(lobby.save.endurDone || {}), [ch.L]: 1 }; }
  }
  const g = applyGain(mine && mine.gain);
  const btns = [];
  if (ch && !ch.last) btns.push(host ? { act: 'mpNext', label: `Course suivante : ${TRACKS[ch.next]?.name || ''}` } : { act: 'toLobby', label: 'L’hôte lancera la course suivante' });
  // championnat en cours : retour au salon sans perdre le classement (changer de voiture, se mettre prêt)
  if (ch && !ch.last && host) btns.push({ act: 'champLobby', label: 'Salon (classement, changer de voiture)' });
  if (host && (!ch || ch.last)) btns.unshift({ act: 'mpRematch', label: 'Revanche (mêmes réglages)' });
  if (lobby && lobby.save && (!ch || ch.last)) btns.unshift(host ? { act: 'mpGlobe', label: 'Retour au globe (choisir la suite)' } : { act: 'toLobby', label: 'Salon : le chef choisit la suite' });
  if (!(ch && !ch.last && host)) btns.push({ act: 'toLobby', label: host ? 'Salon : choisir la suite' : 'Salon' });
  btns.push({ act: 'mpLeave', label: 'Menu principal (quitter le salon)' });
  revealResults({
    title: ch && ch.last ? (myRank === 1 ? 'Champion !' : `${ch.endur ? 'Endurance' : 'Championnat'} : ${myRank}e`) : mine ? (R && R.drift ? (mine.place === 1 ? 'Concours gagné !' : `Concours : ${mine.place}e`) : mode === 'online' && R && R.mode === 'tt' ? `Meilleur tour : ${mine.place}e` : mine.place === 1 ? 'Victoire !' : mine.out ? `Éliminé : ${mine.place}e` : `Arrivée : ${mine.place}e`) : 'Résultats',
    stars, gain: g.html, unlocks: [...g.unlocks, ...tourUnl, ...achUnlocks()],
    buttons: btns,
  });
  renderLobby();
}
// Lien d'invitation : ?salon=CODE ouvre directement l'écran multijoueur
{
  const c = new URLSearchParams(location.search).get('salon');
  if (c && /^[A-Za-z]{5}$/.test(c)) setTimeout(() => { setState('mp'); $('mpCode').value = c.toUpperCase(); }, 0);
}

// ---------- Utilitaires HUD ----------
const fmt = (t) => { if (!isFinite(t) || t < 0) t = 0; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; };
const ord = (n) => (n === 1 ? '1<sup>er</sup>' : `${n}<sup>e</sup>`);
const hudCache = {};
const setHUD = (id, v, html = false) => { if (hudCache[id] === v) return; hudCache[id] = v; html ? ($(id).innerHTML = v) : ($(id).textContent = v); };
let toastTimer = 0;
function toast(msg, cls = '') { const t = $('toast'); t.textContent = msg; t.className = 'hud num show ' + cls; toastTimer = 2.2; }

// Mini-carte
const mini = $('mini'), mctx = mini.getContext('2d');
let minX, maxX, minZ, maxZ, mScale, trackPath;
const mp = (x, z) => [170 + (x - (minX + maxX) / 2) * mScale, 170 + (z - (minZ + maxZ) / 2) * mScale];
function buildMinimap() {
  minX = minZ = Infinity; maxX = maxZ = -Infinity;
  for (let i = 0; i < track.N; i++) { minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]); minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]); }
  mScale = 300 / Math.max(maxX - minX, maxZ - minZ);
  trackPath = new Path2D();
  for (let i = 0; i <= track.N; i++) { const [x, y] = mp(track.px[i % track.N], track.pz[i % track.N]); i ? trackPath.lineTo(x, y) : trackPath.moveTo(x, y); }
}
buildMinimap();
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
  for (const c of R.cars) if (c !== me && !c.out) dot(c.x, c.z, '#' + c.cfg.color.toString(16).padStart(6, '0'), 8);
  dot(me.x, me.z, '#ff5a3c', 11);
}

// ---------- Boucle ----------
const clock = new THREE.Clock();
let frameTimes = [], qualityTimer = 0, time = 0;
const tmpV = new THREE.Vector3();
const soloInputs = new Map();
// Compteur d'images : moyenne et pire image sur 1 s, résolution de rendu (et ping en ligne)
let fpsN = 0, fpsT = 0, fpsWorst = 0;
// Journal des gels en course (image > 150 ms) avec ce qui venait de se passer : affiché avec le compteur d'images/s
// (Réglages) pour qu'un joueur puisse envoyer une capture. Étiquettes posées par freezeTag (décor, résolution, réseau…).
const freezes = [], lastTag = {};
function freezeTag(k) { lastTag[k] = performance.now(); }
window.__rfTag = freezeTag;
document.addEventListener('visibilitychange', () => freezeTag('onglet caché'));
function noteFreeze(raw) {
  if (state !== 'race' || raw < 0.15) return;
  const now = performance.now(), why = Object.keys(lastTag).filter((k) => now - lastTag[k] < raw * 1000 + 600);
  freezes.push({ ms: Math.round(raw * 1000), why: why.join('+') || '?', at: Math.round((R?.t || 0)) });
  if (freezes.length > 30) freezes.shift();
}
function freezeText() {
  if (!freezes.length) return '';
  const top = freezes.reduce((a, f) => (f.ms > a.ms ? f : a));
  const why = {}; for (const f of freezes) why[f.why] = (why[f.why] || 0) + 1;
  return ` · gels ${freezes.length} (max ${top.ms} ms) : ` + Object.entries(why).map(([k, n]) => `${k} ×${n}`).join(', ');
}
function fpsMeter(dt) {
  if (!settings.fps) return;
  fpsN++; fpsT += dt; fpsWorst = Math.max(fpsWorst, dt);
  if (fpsT < 1) return;
  const res = Math.round(pixelRatio * 100);
  $('fps').textContent = `${Math.round(fpsN / fpsT)} img/s · pire ${Math.round(fpsWorst * 1000)} ms · rendu ${res} % (${renderer.domElement.width}×${renderer.domElement.height})` + (GPU.soft ? ' · sans accélération graphique' : '') + (net ? ` · ping ${Math.round(net.rtt * 1000)} ms` : '') + padDiag() + freezeText();
  fpsN = 0; fpsT = 0; fpsWorst = 0;
}

function simulate(inp) {
  for (const c of R.cars) prev.set(c.id, [c.x, c.z, c.h]);
  soloInputs.set('p1', inp);
  if (local) for (let i = 1; i < local.ids.length; i++) soloInputs.set(local.ids[i], localInps[i] || emptyInput());
  stepRace(R, soloInputs);
  me.braking = inp.brake > 0;
  // Fantôme : enregistrement à 20 Hz du tour en cours
  if (R.t >= 0 && me.lap >= 1 && R.frame % 3 === 0) ghostRec.push(+me.x.toFixed(2), +me.z.toFixed(2), +me.h.toFixed(3));
  for (const ev of R.events) handleEvent(ev);
  R.events.length = 0;
}

function handleEvent(ev) {
  if (ev.type === 'go') { audio.sfx('go'); }
  if (R && R.mode === 'rush') { rushEvent(ev); return; }
  if (R && R.drift) { // concours de drift
    if (ev.type === 'runEnd') audio.sfx('finish');
    if (ev.type === 'runScore') audio.sfx(ev.total >= 8 ? 'best' : 'lap');
    if (ev.type === 'driftOver' && mode !== 'online') finishShownAt = R.t;
    return;
  }
  if (ev.type === 'boom') boom(ev.x, ev.z, true);
  if (ev.type === 'annihil') { // Ère dimensionnelle : éclair violet et doré là où la voiture a disparu
    const y = 0.8 + hAt(ev.x, ev.z);
    for (let k = 0; k < 6; k++) { const a = k * 1.047; sparks.burst(ev.x, y, ev.z, Math.cos(a), Math.sin(a), 0, 0, 14, 1.6); }
    if (ev.car === myId) { audio.sfx('annihil'); shake = Math.max(shake, 0.6); toast('Annihilé ! Mur touché en antimatière', 'bad'); }
    else if (me && Math.hypot(me.x - ev.x, me.z - ev.z) < 120) audio.sfx('annihil');
  }
  if (ev.type === 'takedown') {
    boom(ev.x, ev.z, ev.cause === 'baril');
    const v = R.cars.find((x) => x.id === ev.car), by = ev.by && R.cars.find((x) => x.id === ev.by);
    if (by === me) toast(`TAKEDOWN ! ${v ? v.name : ''} · +boost`, 'good');
    else if (v === me) toast(by ? `Takedown par ${by.name} !` : { circulation: 'Accident !', baril: 'Boum !', mur: 'Dans le mur !', souffle: 'Soufflé par l’explosion !' }[ev.cause] || 'Épave !', 'bad');
  }
  if (ev.type === 'elim') {
    const c = R.cars.find((x) => x.id === ev.car);
    if (ev.car === myId) { spectating = true; specIdx = 0; audio.sfx('hit'); toast(`Éliminé ! Tu regardes la course (${ev.left} restants)`, 'bad'); showPlace(ev.place || ev.left + 1, R.cars.length); }
    else { audio.sfx('lap'); toast(`${c ? c.name : 'Un pilote'} est éliminé · ${ev.left} restants`); }
    if (c) { c.out = true; c.finished = true; }
    return;
  }
  if (ev.type === 'finish' && ev.winner && ev.car !== myId) { const c = R.cars.find((x) => x.id === ev.car); toast(`${c ? c.name : '?'} gagne l’élimination !`); if (mode !== 'online') finishShownAt = R.t; return; }
  if (ev.type === 'pulse') { const me2 = R.cars.find((x) => x.id === myId); audio.sfx(me2 && me2.beam ? 'pulseOn' : 'pulse'); return; }
  if (ev.car !== myId) return;
  if (ev.type === 'pickup') { audio.sfx('pickup'); const g = $('boostG'); g.classList.remove('gain'); void g.offsetWidth; g.classList.add('gain'); }
  if (ev.type === 'anti') { audio.sfx('anti'); const g = $('antiG'); g.classList.remove('gain'); void g.offsetWidth; g.classList.add('gain'); }
  if (ev.type === 'lap' && lastOpts.daily && mode === 'tt') dailyLap(ev.time, ghostRec);
  else if (ev.type === 'lap' && !local) Acc.submitLap(R.T.def.id, ev.time, rankModeNow());
  if (ev.type === 'lap' && ev.lap + 1 === R.laps && mode !== 'tt') audio.setMusicIntensity(3); // dernier tour : la musique s'emballe
  if (ev.type === 'lap' && mode === 'online') { audio.sfx('lap'); toast('Tour ' + fmt(ev.time)); if (ev.lap + 1 === R.laps) setTimeout(() => toast('Dernier tour !'), 1400); return; }
  if (ev.type === 'lap') {
    const isBest = !ghostBest || ev.time < ghostBest.time;
    if (ghostBest) {
      const d = ev.time - ghostBest.time;
      $('delta').textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3);
      $('delta').className = 'num ' + (d < 0 ? 'good' : 'bad');
    }
    if (isBest) {
      ghostBest = { time: ev.time, pts: ghostRec };
      saveJSON(ghostKey(), ghostBest);
      audio.sfx('best'); toast('Meilleur tour ! ' + fmt(ev.time));
    } else { audio.sfx('lap'); toast('Tour ' + fmt(ev.time)); }
    if (mode === 'tt') {
      const g = lapRewards(isBest); ttGain.xp += g.xp; ttGain.cr += g.cr; ttGain.laps++;
      // Temps or réussi (défi de la semaine : record de la semaine battu) : le contre-la-montre se termine tout de suite
      if (lastOpts.daily) { if (!me.finished && ttT[3] && ev.time < ttT[3]) { me.finished = true; me.finishTime = R.t; finishShownAt = R.t; audio.sfx('finish'); showBanner('Record battu !', '#ffd23f'); } }
      else if (!me.finished && ev.time <= ttT[2]) { me.finished = true; me.finishTime = R.t; finishShownAt = R.t; audio.sfx('finish'); showBanner('Terminé', '#ffd23f'); }
    }
    ghostRec = [];
    if ((mode === 'race' || mode === 'fracas') && ev.lap + 1 === R.laps) setTimeout(() => toast('Dernier tour !'), 1400);
  }
  if (ev.type === 'finish' && mode !== 'tt') showPlace(me.place, R.cars.length);
  if (ev.type === 'finish' && mode === 'tt') showBanner('Terminé', '#ffd23f');
  if (ev.type === 'finish') { audio.sfx('finish'); if (mode !== 'online' && !local) finishShownAt = R.t; else { me.finishTime = ev.time; toast('Arrivée !'); } }
}

// Voile sombre des menus dessiné DANS la 3D (et non en CSS par-dessus le canvas) :
// un calque CSS plein écran sur la 3D animée faisait clignoter des rectangles sombres sous Chrome (vidéos d'Adrien 13/12)
const veilMat = new THREE.ShaderMaterial({
  uniforms: { uMode: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uMode;
    void main(){
      vec4 c;
      if (uMode < 0.5) { // dégradé radial (centre en haut), comme l'ancien fond CSS
        float d = length((vUv - vec2(0.5, 0.7)) / vec2(0.707, 0.99));
        c = mix(vec4(1.0, 0.353, 0.235, 0.25), vec4(0.165, 0.078, 0.2, 0.82), clamp(d / 0.7, 0.0, 1.0));
      } else if (uMode < 1.5) { // panneau latéral : sombre à gauche, transparent à droite
        float a = vUv.x < 0.55 ? mix(0.75, 0.15, vUv.x / 0.55) : mix(0.15, 0.0, (vUv.x - 0.55) / 0.45);
        c = vec4(0.165, 0.078, 0.2, a);
      } else if (uMode < 2.5) c = vec4(0.118, 0.055, 0.157, 0.78); // vitrine du garage
      else if (uMode < 3.5) c = vec4(0.165, 0.078, 0.2, 0.1 + 0.15 * vUv.y); // menu principal : décor bien visible à droite du bandeau
      else { // fond néon des menus : nuit violette, horizon corail, soleil rose, lignes de sol
        vec3 top = vec3(0.10, 0.04, 0.16), mid = vec3(0.42, 0.10, 0.42), hor = vec3(1.0, 0.42, 0.30);
        float y = vUv.y;
        vec3 col = y > 0.42 ? mix(hor, mix(mid, top, smoothstep(0.55, 1.0, y)), smoothstep(0.42, 0.62, y)) : mix(vec3(0.07, 0.03, 0.12), vec3(0.20, 0.06, 0.26), smoothstep(0.0, 0.42, y));
        float sun = smoothstep(0.17, 0.16, length((vUv - vec2(0.66, 0.50)) * vec2(1.78, 1.0)));
        float bands = step(0.5, fract((vUv.y - 0.42) * 26.0)) + step(vUv.y, 0.5);
        col = mix(col, mix(vec3(1.0, 0.85, 0.35), vec3(1.0, 0.25, 0.55), smoothstep(0.66, 0.42, vUv.y)), sun * clamp(bands, 0.0, 1.0) * step(0.42, vUv.y));
        if (y < 0.42) { float d = 0.42 - y; float gz = fract(0.08 / (d + 0.004)); float gx = fract((vUv.x - 0.5) / (d + 0.02) * 0.06);
          float line = max(smoothstep(0.94, 1.0, gz), smoothstep(0.96, 1.0, abs(gx * 2.0 - 1.0))); col += vec3(1.0, 0.2, 0.7) * line * 0.55 * smoothstep(0.0, 0.42, y); }
        col += hor * 0.25 * exp(-abs(y - 0.42) * 30.0);
        c = vec4(col, 1.0);
      }
      gl_FragColor = c;
    }`,
});
const veilScene = new THREE.Scene(), veilCam = new THREE.Camera();
{ const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veilMat); q.frustumCulled = false; veilScene.add(q); }
// Univers miroir (Horizon Noir) : négatif des couleurs par simple mélange d'un carré plein écran sur l'image finie,
// sans rendu hors écran (souvenir du bug des rectangles noirs). Résultat = teinte × (1 − image) quand k = 1.
const mirMat = new THREE.ShaderMaterial({
  uniforms: { uK: { value: 0 }, uTint: { value: new THREE.Color(0.66, 0.6, 0.78) } },
  vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform float uK; uniform vec3 uTint; void main(){ gl_FragColor = vec4(uTint * uK, 1.); }',
  depthTest: false, depthWrite: false, transparent: true,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneMinusConstantColorFactor,
});
const mirScene = new THREE.Scene();
{ const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mirMat); q.frustumCulled = false; mirScene.add(q); }
let mirK = 0, mirView = null, mirWas = false;
function drawMirror() {
  mirMat.uniforms.uK.value = mirK; mirMat.blendColor.setScalar(mirK);
  renderer.autoClear = false; renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.render(mirScene, veilCam); renderer.autoClear = true;
}
/** Intensité du miroir pour la voiture suivie, lissée ; ciel, musique et annonce suivent. */
function updateMirror(dt) {
  const on = (state === 'race' || state === 'paused') && !local && mirView && track.def.dest === 'horizon' && R && R.T === track;
  const want = on ? mirrorK(track, mirView.s) : 0;
  mirK += (want - mirK) * Math.min(1, dt * (want > mirK ? 6 : 14));
  if (mirK < 0.002) mirK = 0;
  if (world.mirror) world.mirror.k = mirK;
  if (on) audio.mirrorPrep();
  const inside = mirK > 0.5;
  if (inside !== mirWas) { mirWas = inside; audio.mirrorMusic(inside); if (state === 'race') { audio.sfx('mirror'); if (inside) toast('Univers miroir'); } }
}
// Temps tordu (Horizon Noir) : la voiture suivie traverse le puits → bords de l'écran qui s'assombrissent en violet,
// champ de vision resserré, son étouffé et musique ralentie ; à la sortie, tout repart d'un coup (coup de zoom + souffle).
let warpW = 0;
function updateWarp() {
  const on = (state === 'race' || state === 'paused') && !local && mirView && track.def.warp && R && R.T === track;
  const w = on ? (1 - warpAt(track, mirView.s)) / WARP_DEPTH : 0;
  if (warpW > 0.6 && w < 0.05 && state === 'race') { audio.sfx('warpOut'); boostKick = 1; }
  warpW = w;
  audio.setWarp(state === 'paused' ? 0 : w);
  const el = $('warpFx'); if (el) el.style.opacity = (w * (settings.fxLow ? 0.35 : 0.9)).toFixed(3);
}
const panelEls = [...document.querySelectorAll('.panel')];
// Contournement d'affichage (cartes NVIDIA + superpositions Windows) : dans les menus, l'image 3D est recopiée
// dans un canvas 2D et le canvas WebGL est masqué. Test : #c1 = copie à chaque image, #c2 = copie 4 fois par seconde
const MENU_COPY = +((/#c([0123])/.exec(location.hash) || [])[1] ?? 4);
// Mode 4 (par défaut) : dans les menus sans voiture qui tourne, le fond 3D devient une simple IMAGE (pas de canvas
// à l'écran du tout). Les rectangles noirs restaient même avec un canvas 2D figé (#c3) : on retire tout canvas.
const menuImg = document.createElement('img'); menuImg.id = 'menuImg'; menuImg.alt = '';
menuImg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none';
canvas.after(menuImg);
let stillOn = false, stillKey = '', stillN = 0, stillFlip = false, dmgFlip = false;
const dmgEl = document.createElement('div'); dmgEl.id = 'dmg';
dmgEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;background:#000;opacity:0.01;display:none';
document.body.appendChild(dmgEl);
// Fond figé : tout dessin « hors boucle » dans le canvas (vignettes du garage, changement de taille…) efface
// l'image gardée → on le note pour redessiner le fond tout de suite (sinon fond vide/sombre).
let mainDraw = false, canvasDirty = false, menuFlat = false;
{ const r0 = renderer.render.bind(renderer), s0 = renderer.setSize.bind(renderer), p0 = renderer.setPixelRatio.bind(renderer);
  renderer.render = (sc, cam) => { if (!mainDraw && !renderer.getRenderTarget()) canvasDirty = true; return r0(sc, cam); };
  renderer.setSize = (...a) => { canvasDirty = true; return s0(...a); };
  renderer.setPixelRatio = (...a) => { canvasDirty = true; return p0(...a); }; }
function setStill(on) {
  if (on === stillOn) return; stillOn = on;
  if (!on) { canvas.style.display = ''; menuImg.style.display = 'none'; stillKey = ''; }
}
let menuKey = '', menuFrames = 0; // #c3 : fond des menus figé (rendu puis recopié une seule fois par écran)
const menuBg = $('menuBg'), menuCtx = menuBg.getContext('2d', { alpha: false });
let menuCopyT = 0, menuCopyOn = false;
function menuCopy(dt) {
  const on = MENU_COPY >= 1 && MENU_COPY <= 3 && panelEls.some((e) => e.classList.contains('show')); // tests #c1..#c3 seulement (activé par erreur par défaut le 13/12)
  if (on !== menuCopyOn) { menuCopyOn = on; menuBg.style.display = on ? 'block' : 'none'; canvas.style.visibility = on ? 'hidden' : 'visible'; menuCopyT = 0; }
  if (!on) return;
  if (MENU_COPY === 3) { if (menuFrames > 3) return; }
  else { menuCopyT -= dt; if (menuCopyT > 0) return; menuCopyT = MENU_COPY === 2 ? 0.25 : 0; }
  if (menuBg.width !== canvas.width || menuBg.height !== canvas.height) { menuBg.width = canvas.width; menuBg.height = canvas.height; }
  menuCtx.drawImage(canvas, 0, 0);
}
function drawVeils() {
  let drawn = false;
  for (const el of panelEls) {
    if (!el.classList.contains('show') || el.id === 'tour' || el.id === 'binds') continue;
    if (el.id === 'results' && el.classList.contains('underLb')) continue;
    veilMat.uniforms.uMode.value = el.id === 'menu' ? 3 : el.id === 'lb' && state === 'results' ? 1 : el.id === 'garage' && el.classList.contains('vit') ? 2 : el.classList.contains('side') ? 1 : 0;
    if (!drawn) { renderer.autoClear = false; drawn = true; renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); }
    renderer.render(veilScene, veilCam);
  }
  if (drawn) renderer.autoClear = true;
}
// Plafond d'images/s : au-delà de 144 img/s (écrans rapides, synchro verticale coupée), la carte graphique
// tourne à vide et la file d'images peut se remplir jusqu'à figer l'écran (gels de Hundsruk à 220 img/s).
const FPS_CAP = 144;
let lastFrameAt = 0;
// ---- Regarder un ami en course (solo : relais en direct ; dans un salon : on rejoint le salon en spectateur) ----
let watching = null; // { name, key, over } pendant que je regarde un ami
async function watchFriend(name, btn) {
  if (state === 'race' || state === 'paused') return;
  if (btn) { btn.disabled = true; btn.textContent = 'Connexion…'; }
  const r = await Acc.watchFriend(name);
  if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = '👀 Regarder'; }
  if (r.err) { notify(escapeHtml(r.err), 'bad'); refreshFriendList(); return; }
  if (r.room) { joinFriendRoom(r.room); return; }
  if (net) { net.close(); net = null; lobby = null; }
  watching = { name: cleanName(r.name || name), key: r.key, over: false };
  const w = new WatchNet(r.key, {
    onMessage: (m) => { if (net === w) onWatch(m); },
    onClose: (msg) => { if (net !== w) return; const was = watching; net = null; watching = null; if (mode === 'online') { clearRaceModels(); mode = 'race'; } if (state === 'race' || state === 'paused' || state === 'friends') { notify(escapeHtml(was ? `${was.name} : ${msg}` : msg)); setState(Acc.isLoggedIn() ? 'friends' : 'menu'); } },
  });
  net = w; w.connect();
  notify(`Connexion à la course de <b>${escapeHtml(watching.name)}</b>…`, '', [], 4000);
}
function onWatch(m) {
  if (!watching) return;
  if (m.t === 'wwait' && !m.live) notify(`<b>${escapeHtml(watching.name)}</b> va être prévenu, sa course s’affiche dans quelques secondes…`, '', [], 6000);
  if (m.t === 'wend') { if (m.why === 'off' || m.why === 'menu') { notify(`<b>${escapeHtml(watching.name)}</b> a quitté la course`); leaveOnline(); } else watching.over = true; return; }
  if (m.t === 'start' && Array.isArray(m.entrants)) {
    watching.over = false;
    if (R) clearRaceModels();
    myId = '__watch';
    const ents = m.entrants.slice(0, 24).filter((e) => e && typeof e.id === 'string').map((e) => ({ id: e.id.slice(0, 12), name: cleanName(e.name), color: Number.isFinite(e.color) ? e.color : 0xffffff, car: CARS[e.car] ? e.car : 'solstice', ai: !!e.ai, base: CARS[e.base] ? e.base : undefined, look: e.look }));
    startOnlineRace({ track: TRACKS[m.track] ? m.track : 'corniche', weather: typeof m.weather === 'string' ? m.weather : undefined, mode: m.mode, laps: Math.max(1, Math.min(99, m.laps | 0 || 3)), rushL: m.rushL || null, entrants: ents, wait: false });
    const alive = R.cars.filter((c) => !c.out), i = alive.findIndex((c) => !c.isAI && c.id === 'p1');
    specIdx = Math.max(0, i);
    return;
  }
  if (m.t === 'snap' && Array.isArray(m.c)) onNet(m);
}
// Diffuseur : seulement en course solo ou en écran partagé (les salons ont leur propre mode spectateur)
function myLook(carId) {
  const cu = customOf(prof.profile, carId), look = {};
  for (const k of ['paint', 'finish', 'rim', 'sticker', 'paint2', 'hex', ...Object.keys(TUNING), 'pzone', 'psize']) look[k] = cu[k];
  if (cu.pstk && Acc.account.user) { look.pstk = cu.pstk; look.powner = Acc.account.user.name; }
  return look;
}
const streamer = new Streamer(() => {
  if (!R || mode === 'online' || watching || !Acc.isLoggedIn() || !(state === 'race' || state === 'paused' || state === 'results')) return null;
  if (!R._wEnt) R._wEnt = R.cars.map((c) => ({ id: c.id, name: c === me && !local ? Acc.account.user.name : c.name, color: c.cfg.color, car: c.cfg.id, ai: !!c.isAI, ...(c.isAI ? { base: c.cfg.aiBase || 'solstice' } : {}), ...(c === me ? { look: myLook(c.cfg.id) } : {}) }));
  return { R, trackId: track.def.id, weather: track.def.weather || null, mode: R.drift ? 'race' : R.mode, entrants: R._wEnt, live: state !== 'results' };
}, (n, names) => {
  let el = $('watchBadge');
  if (!el) { el = document.createElement('div'); el.id = 'watchBadge'; el.className = 'hud'; document.body.appendChild(el); }
  el.textContent = n ? `👀 ${names.length ? names.join(', ') : n} ${n > 1 ? 'te regardent' : 'te regarde'}` : '';
});
function frame() {
  requestAnimationFrame(frame);
  streamer.tick();
  const now = performance.now();
  if (now - lastFrameAt < 1000 / FPS_CAP - 1) return;
  lastFrameAt = now;
  let dt = clock.getDelta();
  pollInputs();
  if (inviteToastEl && padJustPressed(2)) acceptInviteFromKey(); // X à la manette : accepter l'invitation
  if (state === 'menu' && $('menu').classList.contains('show') && padJustPressed(3)) openDefi(); // Triangle : défi de la semaine
  if (state === 'lobby' && $('lobby').classList.contains('show') && padJustPressed(3)) $(lobbyStep === 3 ? 'lGo' : 'lToCar').click(); // Triangle : garage, puis valider / c'est parti
  // Écran de fin : X sur une voiture débloquée = prévisualisation ; dans l'aperçu, Y = garage, B = retour
  if (state === 'results') {
    if (peekId) { if (padJustPressed(3)) $('peekGarage').click(); else if (padJustPressed(1)) closePeek(); }
    else if (padJustPressed(2)) { const f = document.activeElement?.closest?.('[data-act=carPeek]') || $('resUnlock').querySelector('[data-act=carPeek]'); if (f && !$('resUnlock').classList.contains('pg-off')) f.click(); }
  }
  noteFreeze(dt);
  if (dt > 0.1) dt = 0.1;
  time += dt;
  world.seaUniforms.uTime.value = time;
  if (world.snowUniforms) world.snowUniforms.uCam.value.copy(camera.position);
  if (world.features) world.features.update(time);
  if (world.update) world.update(camera.position.z, time);
  if (world.weather) { world.weather.uniforms.uTime.value = time; world.weather.uniforms.uCam.value.copy(camera.position); }
  pickupFx.update(time); if (dimFx) dimFx.update(time, R && R.T === track ? R.t : null);
  updateMirror(dt); updateWarp(); FIN_T.value = time; // peaux animées (cristal, lave, plasma)

  if (state === 'race' || state === 'paused' || state === 'results') {
    if (consumePress('pause') && !raceLoading) setState(state === 'paused' ? 'race' : state === 'race' ? 'paused' : state);
    if (consumePress('horn')) { const e = engineFor(me.cfg.id, 'auto'); audio.horn(e.id, e.pitch); }
    if (consumePress('camera')) { settings.camera = (settings.camera + 1) % 5; saveSettings(); toast(CAM_NAMES[settings.camera]); }
    if (inputMod.padPressed('fullscreen')) toggleFullscreen();
    if (consumePress('hud')) { document.body.classList.toggle('minimal'); toast(document.body.classList.contains('minimal') ? 'Mode minimaliste' : 'Interface affichée'); }
    if (consumePress('ghost')) { settings.ghost = settings.ghost === false; saveSettings(); toast(settings.ghost ? 'Fantôme affiché' : 'Fantôme masqué'); }
    if (state !== 'paused' || mode === 'online') {
      const inp = state === 'paused' || spectating ? emptyInput() : local ? readInputDev(local.devs[0], settings.autoDrift) : readInput(settings.autoDrift);
      if (local) {
        localInps = local.devs.map((d) => (state === 'paused' ? emptyInput() : readInputDev(d, settings.autoDrift)));
        local.ids.forEach((id, i) => { const c = R.cars.find((x) => x.id === id); if (c && R.t > 0 && !R.drift && devPressed(local.devs[i], 'reset')) resetCar(c); });
        if (!finishShownAt && local.ids.every((id) => { const c = R.cars.find((x) => x.id === id); return !c || c.finished || c.out; })) finishShownAt = R.t;
      }
      if (mode !== 'online' && mode !== 'rush' && consumePress('reset') && R.t > 0 && !local && !R.drift) resetCar(me);
      if (resumeT > 0 && state === 'race') { resumeT -= dt; if (resumeT <= 0) { resumeT = 0; resumeGo = 0.7; } }
      else if (raceLoading && mode !== 'online') acc = 0; // écran de chargement : rien ne démarre
      else if (introT > 0 && mode !== 'online') { introT -= dt; if (introT <= 0) raceInfoTop(); else tickIntro(); } else acc += dt;
      if (mode === 'online') onlineStep(inp, dt);
      else while (acc >= DT) { simulate(inp); acc -= DT; }
      if (me.hit > 0.25 && shake < 0.1) { audio.sfx('hit', (me.hit - 0.2) / 0.4); shake = 0.25 + me.hit; }
      if (me.boosting && !lastBoosting) audio.sfx('boostStart');
      lastBoosting = me.boosting;
      const info = engineInfo(me);
      oppAudio(dt);
      audio.updateCarAudio({ rpm: R.t < 0 ? 0.25 + inp.throttle * 0.6 : info.rpm, throttle: inp.throttle, slip: Math.atan2(me.slip || 0, Math.max(Math.abs(info.speed) || 0, 0.1)) > 0.19 ? me.slip : 0 /* crissement seulement en vrai drift */, offroad: me.offroad, boosting: me.boosting, speed: info.speed, active: state === 'race' });
      if (finishShownAt && R.t - finishShownAt > 2.5 && state === 'race' && (mode === 'race' || mode === 'elim' || mode === 'fracas' || mode === 'drift' || mode === 'rush' || (mode === 'tt' && R.laps < Infinity))) showResults();
      if (R.drift && state === 'race') driftVoteNav(consumePress('left'), consumePress('right'), consumePress('drift'));
      else if (spectating && state === 'race') { if (consumePress('left')) specIdx--; if (consumePress('right')) specIdx++; }
    } else { audio.updateCarAudio({ rpm: 0, throttle: 0, slip: 0, offroad: false, boosting: false, speed: 0, active: false }); audio.updateOpponents([], 0, 1, dt, false); }
    renderRace(dt);
  } else {
    readInput(false);
    // vitrine du garage : gauche/droite servent à la grille (avant, ça changeait aussi de voiture en fond et la sélection sautait)
    // sauf quand le focus est sur une rangée d'options (peinture, finition, 2e couleur…) : là gauche/droite parcourent la rangée
    if (state === 'selCar' || state === 'selTrack' || (state === 'garage' && garView !== 'vit')) {
      const inRow = !!document.activeElement?.closest?.('#garCustom, .sws, .crow, .persoRow'); // appui consommé quand même (sinon il resservirait plus tard)
      if (consumePress('left') && !inRow) document.querySelector(`#${state} [data-act$=Prev]`).click();
      if (consumePress('right') && !inRow) document.querySelector(`#${state} [data-act$=Next]`).click();
    }
    if ((state === 'selCar' || state === 'garage' || state === 'shop' || (state === 'lobby' && lobbyStep === 3)) && previewModel) {
      // caméra proche, voiture décalée à droite de l'écran (le panneau est à gauche)
      const P = previewModel.root.position, h = track.heading[0];
      previewModel.root.rotation.y = time * 0.6; if (previewShown) previewShown.root.rotation.y = time * 0.6;
      for (const pm of previewCars()) garageFx(pm, dt, time, time < popDemo.until);
      if (boostDemo.until > 0) { const on = time < boostDemo.until; for (const pm of previewCars()) demoBoost(pm, on, dt, time); if (!on && time > boostDemo.until + 0.5) boostDemo.until = 0; }
      const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
      // salon en ligne (Adrien 15/12) : voiture au centre de la zone vide de gauche (.lgStage), à la taille de cette zone
      // (décalage de la projection : la voiture reste vue de face, quel que soit le format d'écran)
      const st = state === 'lobby' ? document.querySelector('#lobby .lgStage')?.getBoundingClientRect() : null;
      if (st && st.width > 50 && st.height > 50) {
        const W = innerWidth, H = innerHeight, d = Math.min(16, Math.max(6, (5.2 * H) / (0.653 * st.width), (2.3 * H) / (0.69 * st.height)));
        camera.position.set(P.x + fx * d, P.y + 3.0 * d / 11.5, P.z + fz * d);
        camera.lookAt(P.x, P.y + 0.6, P.z);
        camera.setViewOffset(W, H, W / 2 - (st.left + st.width / 2), H / 2 - (st.top + st.height / 2), W, H);
      } else {
        if (camera.view?.enabled) camera.clearViewOffset();
        camera.position.set(P.x + fx * 11.5 + rx * 3.2, P.y + 3.0, P.z + fz * 11.5 + rz * 3.2);
        camera.lookAt(P.x + rx * 3.0, P.y + 0.6, P.z + rz * 3.0);
      }
      setFov(42);
      world.sun.position.copy(SUN_DIR).multiplyScalar(200).add(P);
      world.sun.target.position.copy(P);
    } else {
    if (camera.view?.enabled) camera.clearViewOffset();
    const a = time * 0.05;
    camera.position.set(world.center[0] + Math.cos(a) * 360, 110, world.center[1] + Math.sin(a) * 360);
    camera.lookAt(world.center[0], 0, world.center[1]);
    setFov(55);
    world.sun.position.copy(SUN_DIR).multiplyScalar(300).add(tmpV.set(world.center[0], 0, world.center[1]));
    world.sun.target.position.set(world.center[0], 0, world.center[1]);
    }
  }
  if (bootOn) { for (let b = 0; b < 17; b++) if (padJustPressed(b)) { bootEnd(); break; } } else menuPad(dt);
  smoke.update(dt); sparks.update(dt); trails.update(time);
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').classList.remove('show');
  if (state === 'results') drawMiniCar(dt);
  drawConfetti(dt);
  // Paramètres ouverts : seulement la route derrière (voitures masquées, demande d'Adrien 13/12)
  const hiddenCars = [];
  if ($('opts').classList.contains('show')) for (const m of [previewModel, previewShown, ghostModel, ...models]) if (m && m.root.visible) { m.root.visible = false; hiddenCars.push(m); }
  if (optTab === 'cam' && $('opts').classList.contains('show')) renderCamPreview(); else if (camPrevCar) { scene.remove(camPrevCar.root); disposeCarModel(camPrevCar); camPrevCar = null; }
  autoQuality(dt); // AVANT le rendu : changer la résolution vide l'image ; après, l'écran clignotait (vidéo d'Adrien 13/12)
  if (thumbReady.length && !previewBusy()) renderOneThumb(); // vignette du garage rendue puis recouverte par l'image normale
  const garVit = $('garage').classList.contains('show') && $('garage').classList.contains('vit');
  const carLive = !garVit && (!!(previewShown && previewShown.root.parent) || !!(previewModel && previewModel.root.parent && previewModel.root.visible) || !!camPrevCar);
  // Menus sans voiture affichée : fond = dégradé néon dessiné à chaque image (pas de 3D). Choix d'Adrien 13/12 14h17.
  menuFlat = state !== 'tour' && state !== 'race' && state !== 'paused' && state !== 'results' && !carLive && panelEls.some((e) => e.classList.contains('show'));
  const menuCar = !menuFlat && carLive && state !== 'tour' && state !== 'race' && state !== 'paused' && state !== 'results' && panelEls.some((e) => e.classList.contains('show'));
  // Menus sans décor 3D (fond dessiné, voiture seule) : toujours la même résolution nette. Avant, elle changeait à chaque
  // passage Vitrine ↔ Détails (réallocation de l'image ≈ 65 ms + écran vidé) : à-coup à chaque ouverture d'aperçu.
  const sharp = menuFlat || menuCar;
  if (sharp !== menuSharp) { menuSharp = sharp; pixelRatio = sharp ? ratioCap() : Math.min(ratioCap(), window.devicePixelRatio || 1); renderer.setPixelRatio(pixelRatio); resize(); }
  const wantStill = false && state !== 'tour' && state !== 'race' && state !== 'paused' && state !== 'results' && !carLive && panelEls.some((e) => e.classList.contains('show'));
  if (!wantStill) setStill(false);
  else {
    stillOn = true;
    // la clé change aussi quand le décor finit de charger (modèles, textures) : on redessine alors le fond
    const key = panelEls.filter((e) => e.classList.contains('show')).map((e) => e.id + e.className).join(',') + innerWidth + 'x' + innerHeight + state + optTab + '|' + renderer.info.memory.geometries + ',' + renderer.info.memory.textures + ',' + (world?.root?.children.length || 0) + ',' + scene.children.length;
    if (key !== stillKey) { stillKey = key; stillN = 0; }
  }
  if (MENU_COPY === 3) { const key = panelEls.filter((e) => e.classList.contains('show')).map((e) => e.id + e.className).join(',') + innerWidth + 'x' + innerHeight + state; if (key !== menuKey || !menuCopyOn) { menuKey = key; menuFrames = 0; } else menuFrames++; }
  // Image fixe : on force quand même Chrome à recomposer TOUT l'écran à chaque image (opacité qui alterne
  // imperceptiblement). Sinon, sur les cartes NVIDIA, des zones gardent une ancienne image (capture d'Adrien 13/12 5h37).
  // Bug NVIDIA + Chrome (13/12 13h45) : la zone figée montrait une ANCIENNE image du canvas 3D alors qu'il était caché
  // → le canvas plein écran passe en « plan matériel » (overlay MPO) qui n'est pas effacé. Hors course : canvas jamais
  // caché et très légèrement transparent (0,999), ce qui l'empêche d'être promu en overlay ; en course, rendu normal.
  { const op = GPU.soft || (state === 'race' && !local) ? '' : '0.999'; if (canvas.style.opacity !== op) canvas.style.opacity = op; }
  // Hors course : un voile invisible au-dessus de TOUT change à chaque image, pour que l'écran entier soit
  // recomposé (en course c'est déjà le cas, et le bug n'y apparaît pas).
  if (GPU.soft) { /* rendu logiciel : pas de bug d'overlay, et recomposer tout l'écran coûte cher */ }
  else if (state !== 'race') { dmgFlip = !dmgFlip; dmgEl.style.opacity = dmgFlip ? '0.011' : '0.01'; if (dmgEl.style.display !== 'block') dmgEl.style.display = 'block'; }
  else if (dmgEl.style.display !== 'none') dmgEl.style.display = 'none';
  $('confetti').style.display = state === 'results' ? '' : 'none';
  if (canvasDirty) { canvasDirty = false; stillN = 0; }
  if (stillOn && stillN > 3) { /* fond = image fixe : rien à redessiner */ }
  else if (MENU_COPY === 3 && menuCopyOn && menuFrames > 4) { /* fond figé : rien à redessiner */ }
  else {
    mainDraw = true;
    if (state === 'tour' && globe) { globe.update(dt); placeTourLabels(); renderer.render(globe.scene, globe.camera); if (leavingT > 0 && (leavingT -= dt) <= 0) { setState('space'); } }
    else if (state === 'space' && spaceMap) { spaceMap.update(dt); placeSpaceLabels(); renderer.render(spaceMap.scene, spaceMap.camera); }
    else if (local && !(R && R.drift) && (state === 'race' || state === 'paused')) renderSplit(dt);
    else if (menuFlat) { renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); veilMat.uniforms.uMode.value = 4; renderer.render(veilScene, veilCam); if (state === 'local' && locPhase === 1) renderLocalCars(); }
    else if (menuCar) { // aperçu de voiture dans un menu : fond néon + la voiture seule (pas de décor 3D)
      renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
      veilMat.uniforms.uMode.value = 4; renderer.render(veilScene, veilCam);
      const off = [], bg = scene.background, fg = scene.fog;
      if (world && world.root) for (const o of world.root.children) if (o.visible && !o.isLight) { o.visible = false; off.push(o); }
      // voitures de la course précédente encore en scène (IA avec pseudo) : masquées, seule la voiture de l'aperçu reste (bug « Brisa » 13/12)
      for (const m of [...models, ghostModel]) if (m && m !== previewModel && m !== previewShown && m !== camPrevCar && m.root.visible) { m.root.visible = false; off.push(m.root); }
      scene.background = null; scene.fog = null;
      renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = true;
      for (const o of off) o.visible = true; scene.background = bg; scene.fog = fg;
    }
    else if ((cullProps(camera), post)) post.render(scene, camera);
    else renderer.render(scene, camera);
    if (mirK > 0 && !settings.fxLow && !menuFlat && !menuCar && (state === 'race' || state === 'paused')) drawMirror();
    if (!menuFlat && !menuCar) drawVeils();
    mainDraw = false;
    if (stillOn) stillN++; // après quelques images, le canvas garde la dernière : on arrête de dessiner (plus de canvas caché)
  }
  menuCopy(dt);
  for (const m of hiddenCars) m.root.visible = true;
  endDevFrame(); endCodeFrame();
  fpsMeter(dt);
}

// Menus pilotables à la manette (le panneau visible reçoit le focus)
// Croix = valider, Rond = retour, croix directionnelle / stick = se déplacer (haut/bas/gauche/droite), L1-L2 / R1-R2 = onglets
function padFocus(el) {
  document.querySelectorAll('.padf').forEach((e) => e.classList.remove('padf'));
  if (!el) return;
  el.classList.add('padf'); el.focus({ preventScroll: false });
  el.scrollIntoView?.({ block: 'nearest' });
}
// Élément le plus proche dans la direction voulue (gère les grilles et les lignes de boutons)
function spatialNext(items, from, dx, dy) {
  const r0 = from.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bs = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const along = (x - cx) * dx + (y - cy) * dy, side = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
    if (along <= 4) continue;
    if (dx && side > Math.max(r0.height, r.height) * 0.8) continue; // gauche/droite : même ligne seulement
    const sc = along + side * 2.2;
    if (sc < bs) { bs = sc; best = el; }
  }
  return best;
}
// Haut/bas « par rangée » : la rangée la plus proche dans la direction, puis le bouton le plus proche en x
function rowNext(items, from, dy) {
  const r0 = from.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  const c = items.filter((el) => el !== from).map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; }).filter((o) => (o.y - cy) * dy > 4);
  if (!c.length) return null;
  const near = c.reduce((b, o) => (Math.abs(o.y - cy) < Math.abs(b.y - cy) ? o : b));
  return c.filter((o) => Math.abs(o.y - near.y) < Math.max(near.h, 10) * 0.5).reduce((b, o) => (Math.abs(o.x - cx) < Math.abs(b.x - cx) ? o : b)).el;
}
function stepValue(el, d) {
  if (el.tagName === 'SELECT') { const n = el.options.length; el.selectedIndex = (el.selectedIndex + d + n) % n; el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  if (el.tagName === 'INPUT' && el.type === 'range') {
    const lo = +el.min || 0, hi = +(el.max || 100), st = +el.step || (hi - lo) / 20;
    el.value = Math.min(hi, Math.max(lo, +el.value + d * Math.max(st, (hi - lo) / 20))); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true;
  }
  return false;
}
function menuPad(dt) {
  if (isCapturing()) return;
  const panel = ['howto', 'welcome', 'recov', 'myAcc', 'lvl', 'career', 'ach', 'endLen', 'lb', 'friends', 'ranks', 'stats', 'binds', 'opts', 'results', 'pause', 'saves', 'mp', 'lobby', 'shop', 'local', 'daily', 'menu', 'play', 'offline', 'garage', 'selTrack', 'selCar', 'tour', 'space', 'dim'].map($).find((el) => el && el.classList.contains('show'));
  const m = readMenuPad(dt);
  if (!panel) return;
  if (m.select) toggleFullscreen(); // bouton Select / View / Share (en course, il sert à se replacer)
  if (panel.id === 'local') { localLobbyTick(dt); return; } // salon local : chaque manette est lue à part
  // Nouveau panneau avec une manette branchée : focus direct sur le premier bouton
  if (panel !== lastPadPanel) {
    lastPadPanel = panel;
    if ([...(navigator.getGamepads?.() || [])].some(Boolean) && panel.id !== 'tour') setTimeout(() => { const f = (panel.id === 'lobby' && lobbyFocusEl()) || [...panel.querySelectorAll('button, select, input')].find((el) => el.offsetParent !== null && !el.disabled); if (f && !panel.contains(document.activeElement)) padFocus(f); }, 30);
  }
  // Onglets (L1/L2, R1/R2)
  if (m.prevTab || m.nextTab) {
    const d = m.nextTab ? 1 : -1;
    if (panel.id === 'lb') { lbStep(d); return; }
    // Ères (Adrien 16/12) : L1 = ère plus proche (zoom), R1 = ère plus lointaine (dézoom) ; L2/R2 = niveau du Tour sur le globe
    if (panel.id === 'tour' && !onlineGlobe && !tourCountry) {
      if (m.l2 || m.r2) { const open = TOUR_LEVELS.filter((l) => tourLevelOpen(prof.profile.tourL, l)), i = Math.max(0, open.indexOf(settings.aiLevel)); setTourLvl(open[(i + (m.r2 ? 1 : -1) + open.length) % open.length]); return; }
      if (d > 0 && spaceUnlocked()) { goToSpace(); return; }
      if (d < 0) return;
    }
    if (panel.id === 'space' && spaceMap && !spaceAstre) { padEra(d); return; }
    const tabs = [...panel.querySelectorAll('.tabs button')].filter((b) => b.offsetParent !== null);
    if (tabs.length) { const i = Math.max(0, tabs.findIndex((b) => b.classList.contains('on'))); tabs[(i + d + tabs.length) % tabs.length].click(); return; }
    // Carrousels (voiture, circuit) : L/R font défiler
    const arrow = [...panel.querySelectorAll(m.nextTab ? '[data-act$=Next]' : '[data-act$=Prev]')].find((b) => b.offsetParent !== null);
    if (arrow) { arrow.click(); return; }
  }
  if (peekId) { if (m.ok) document.activeElement?.click?.(); else if (m.left || m.right || m.up || m.down) padFocus(document.activeElement === $('peekGarage') ? document.querySelector('#carPeek [data-act=peekClose]') : $('peekGarage')); return; }
  if (panel.id === 'results' && resPage < resPages.length - 1) { if (m.ok || m.back || m.up || m.down || m.left || m.right) nextResPage(); return; }
  // Globe du Tour du monde : stick (gauche ou droit) pour tourner, croix pour ouvrir le pays au centre
  if (panel.id === 'tour' && globe && !tourCountry && !(onlineGlobe && !isHost())) {
    if (m.select && !onlineGlobe && spaceUnlocked()) { goToSpace(); return; } // Share / Select : vers l'espace
    // Stick droit : rotation libre. Stick gauche / croix : saut au pays le plus proche dans la direction poussée.
    if (m.rx || m.ry) globe.drag(-m.rx * 900 * dt, -m.ry * 600 * dt);
    const list = REGIONS.filter((r) => regionState(tourStars(), r) !== 'locked');
    const mag = Math.hypot(m.sx || 0, m.sy || 0);
    let dir = null; // m.up/down/left/right se déclenchent (avec répétition) au stick gauche comme à la croix
    if (m.left || m.right || m.up || m.down) dir = mag > 0.3 ? [m.sx / mag, m.sy / mag] : m.left ? [-1, 0] : m.right ? [1, 0] : m.up ? [0, -1] : [0, 1];
    if (dir && list.length) {
      globeSel = Math.min(globeSel, list.length - 1);
      const W = innerWidth, H = innerHeight, o = globe.screenOf(list[globeSel].country, W, H);
      let best = -1, bs = Infinity;
      for (const vis of [true, false]) { // d'abord les pays visibles ; la face cachée seulement s'il n'y a rien devant
        list.forEach((r, i) => {
          if (i === globeSel) return;
          const p = globe.screenOf(r.country, W, H);
          if (p.visible !== vis) return;
          const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1, cos = (dx * dir[0] + dy * dir[1]) / d;
          if (cos < 0.35) return; // hors du cône de ±70°
          const sc = d * (2.2 - cos * 1.2);
          if (sc < bs) { bs = sc; best = i; }
        });
        if (best >= 0) break;
      }
      if (best >= 0) { globeSel = best; globe.focus(list[best].country, false); }
    }
    document.querySelectorAll('#tourLabels .clabel').forEach((b) => b.classList.toggle('padSel', !!list[globeSel] && b.dataset.c === list[globeSel].country));
    if (m.ok) {
      const open = REGIONS.filter((r) => regionState(tourStars(), r) !== 'locked');
      const code = (open[globeSel] || REGIONS[0]).country;
      if (regionOf(code)) { openCountry(code); setTimeout(() => { const bs = [...$('tourPop').querySelectorAll('button')]; padFocus(bs.find((b) => !b.disabled) || bs[0]); }, 80); }
      return;
    }
    if (m.back) { const b = visibleBack(); if (b) b.click(); }
    return;
  }
  if (panel.id === 'tour' && tourCountry && m.back) { closeCountry(); return; }
  // Système solaire : ◀ ▶ (ou stick) pour passer d'un astre à l'autre, Croix pour ouvrir, Rond pour revenir
  if (panel.id === 'space' && spaceMap && !spaceAstre) {
    // nœuds de la vue : Terre + astres (ère spatiale, + « Ère dimensionnelle » si ouverte) ou destinations + système solaire
    const nodes = spaceNodes();
    if (m.rx || m.ry) spaceMap.drag(-m.rx * 900 * dt, -m.ry * 600 * dt);
    if (m.left || m.up) spaceSel = (spaceSel + nodes.length - 1) % nodes.length;
    if (m.right || m.down) spaceSel = (spaceSel + 1) % nodes.length;
    spaceSel %= nodes.length; const id = nodes[spaceSel];
    document.querySelectorAll('#spaceLabels .clabel').forEach((b) => b.classList.toggle('padSel', b.dataset.a === id));
    if (m.y && dimUnlocked()) { padEra(spaceMap.deep ? -1 : 1); return; } // Triangle : bascule entre les deux ères de l'espace
    if (m.ok) {
      if (id === 'terre') { setState('tour'); return; }
      if (id === 'deep') { padEra(1); return; }
      if (id === 'systeme') { padEra(-1); return; }
      openAstre(id); setTimeout(() => { const bs = [...$('spacePop').querySelectorAll('button')]; padFocus(bs.find((b) => !b.disabled) || bs[0]); }, 80); return;
    }
    if (m.back) { const b = visibleBack(); if (b) b.click(); }
    return;
  }
  if (panel.id === 'space' && spaceAstre && m.back) { closeAstre(); return; }
  const scope = panel.id === 'tour' ? $('tourPop') : panel.id === 'space' ? $('spacePop') : panel;
  const items = [...scope.querySelectorAll('button, select, input:not([type=hidden]), .field')].filter((el) => el.offsetParent !== null && !el.disabled && el.tabIndex !== -1);
  // Boutons fixes hors panneau (compte, amis, plein écran, invitations) : atteignables aussi au stick / à la croix
  const extras = state === 'race' ? [] : [...document.querySelectorAll('#acct button, #prof button, #rkBtn, #frBtn, #fsBtn, #radioBar select, #radioBar button, #toasts button')].filter((el) => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !items.includes(el));
  const inPanel = items.slice(); items.push(...extras);
  let cur = items.includes(document.activeElement) ? document.activeElement : null;
  const first = items.find((e) => e.classList.contains('primary')) || items[0]; // par défaut : l'action principale (ex. épreuve suivante)
  const dirs = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  for (const [k, dx, dy] of dirs) {
    if (!m[k] || !items.length) continue;
    if (!cur) { padFocus(first); cur = first; continue; }
    if (dx && (cur.tagName === 'SELECT' || cur.type === 'range') && stepValue(cur, dx)) continue;
    // garage du salon : vers la droite depuis la colonne de gauche = directement sur la voiture choisie dans la grille
    if (dx > 0 && cur.closest('#lobby .lgL') && (cur.matches('.lGoBtns button:last-of-type, [data-act=carNext]') || !cur.nextElementSibling)) { const sel = $('lOwn').querySelector('.sel') || $('lOwn').querySelector('button'); if (sel) { padFocus(sel); sel.scrollIntoView({ block: 'nearest' }); cur = sel; continue; } }
    if (dy && cur.closest('#lobby .lLeft')) { // colonne du mode : haut/bas = ligne précédente/suivante, dans l'ordre
      const col = inPanel.filter((e) => e.closest('#lobby .lLeft')), g = col[col.indexOf(cur) + dy];
      if (g) { padFocus(g); cur = g; continue; }
    }
    if (dx && cur.closest('.modeBig')) { cur.closest('.modeBig').querySelector(`.mArrow[data-d="${dx}"]`)?.click(); continue; } // mode en grand du salon : gauche/droite change de mode
    // Depuis un bouton fixe des coins (Amis, plein écran, compte…) : on revient toujours dans le panneau
    // (avant, au choix de voiture, la manette restait coincée entre Amis et Plein écran — Adrien 13/12 22h38)
    if (!inPanel.includes(cur)) {
      const back = spatialNext(inPanel, cur, dx, dy) || inPanel.find((e) => e.classList.contains('primary')) || inPanel[0];
      const g = (dx && spatialNext(extras, cur, dx, 0)) || back; // gauche/droite : bouton voisin de la même barre ; sinon le panneau
      if (g) { padFocus(g); g.scrollIntoView?.({ block: 'nearest' }); cur = g; }
      continue;
    }
    // Choix de voiture / circuit et garage (Détails) : gauche/droite = voiture précédente/suivante, rien d'autre
    // (avant, le focus glissait aussi vers les onglets Vitrine/Détails, retour d'Adrien 13/12)
    if (dx && (state === 'selCar' || state === 'selTrack' || (state === 'garage' && garView !== 'vit')) && !cur.closest('#garCustom, .sws, .crow, .persoRow')) continue;
    // Vitrine du garage : vraie grille. Gauche/droite = voiture précédente/suivante (passe à la rangée suivante),
    // haut/bas = même colonne dans la rangée du dessus/dessous (les groupes par mode comptent comme des rangées)
    if (state === 'garage' && garView === 'vit' && cur.classList.contains('garCard')) {
      const cards = [...document.querySelectorAll('#garGrid .garCard')], i = cards.indexOf(cur);
      let g = null;
      if (dx) g = cards[i + dx] || null;
      else {
        const top = (el) => Math.round(el.getBoundingClientRect().top), x0 = cur.getBoundingClientRect().left, t0 = top(cur);
        const rows = [...new Set(cards.map(top))].sort((a, b) => a - b), ri = rows.indexOf(t0) + dy, rowTop = rows[ri];
        if (rowTop !== undefined) g = cards.filter((c) => top(c) === rowTop).reduce((b, c) => (!b || Math.abs(c.getBoundingClientRect().left - x0) < Math.abs(b.getBoundingClientRect().left - x0) ? c : b), null);
        else if (dy < 0) g = spatialNext(inPanel.filter((e) => !e.classList.contains('garCard')), cur, 0, -1); // tout en haut : boutons de tri / onglets
      }
      if (g) { padFocus(g); g.scrollIntoView({ block: 'nearest' }); cur = g; }
      continue;
    }
    // Carrières hors ligne (choix de la carte / de l'épreuve, Adrien 14/12) : gauche/droite = épreuve précédente/suivante,
    // dans l'ordre 1 → 20 (passe à la rangée suivante au bout d'une ligne) ; haut/bas = même colonne (spatialNext plus bas)
    if (dx && state === 'career' && cur.matches('#crGrid .cmap[data-act]')) {
      const cards = [...document.querySelectorAll('#crGrid .cmap[data-act]')], g = cards[cards.indexOf(cur) + dx];
      if (g) { padFocus(g); cur = g; }
      continue;
    }
    // Options du garage : haut/bas passe à la ligne de boutons voisine (sinon la grille des stickers « aspirait »
    // le focus et sautait les lignes Finition et Jantes)
    if (dy && state === 'garage' && cur.closest('#garCustom')) {
      const bs = [...document.querySelectorAll('#garCustom button')].filter((e) => e.offsetParent !== null), top = (e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2);
      const lines = bs.map(top).sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] >= 6), li = lines.findIndex((t) => Math.abs(t - top(cur)) < 6) + dy;
      if (li >= 0 && li < lines.length) {
        const x0 = cur.getBoundingClientRect().left + cur.getBoundingClientRect().width / 2, cx = (e) => e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2;
        const g = bs.filter((e) => Math.abs(top(e) - lines[li]) < 6).reduce((b, e) => (!b || Math.abs(cx(e) - x0) < Math.abs(cx(b) - x0) ? e : b), null);
        if (g) { padFocus(g); g.scrollIntoView({ block: 'nearest' }); cur = g; continue; }
      }
    }
    // Menu principal : haut/bas = rangée voisine d'abord (avant, depuis « Jouer », bas sautait les boutons
    // Garage / Boutique, décalés sur les côtés, et allait directement sur « Comment jouer ? » — Adrien 15/12)
    if (dy && panel.id === 'menu' && inPanel.includes(cur)) {
      const g = rowNext(inPanel, cur, dy);
      if (g) { padFocus(g); cur = g; continue; }
    }
    // d'abord les boutons du panneau ; les boutons fixes des coins seulement au-delà
    let nxt = (inPanel.includes(cur) && spatialNext(inPanel, cur, dx, dy)) || spatialNext(items, cur, dx, dy);
    // au bord d'une rangée d'options (peintures, jantes…), gauche/droite ne doit pas changer de voiture ou de circuit
    if (!nxt && dx && !cur.closest('#garCustom, .sws, .crow, .persoRow')) { const arrow = [...panel.querySelectorAll(dx > 0 ? '[data-act$=Next]' : '[data-act$=Prev]')].find((b) => b.offsetParent !== null); if (arrow) { arrow.click(); continue; } }
    if (!nxt && dy) nxt = items[(items.indexOf(cur) + dy + items.length) % items.length];
    if (nxt) { padFocus(nxt); cur = nxt; }
  }
  if (m.ok) {
    if (!cur) { if (items.length) padFocus(first); }
    else if (cur.type === 'checkbox') { cur.checked = !cur.checked; cur.dispatchEvent(new Event('change', { bubbles: true })); }
    else if (cur.tagName === 'SELECT' || cur.type === 'range') stepValue(cur, 1);
    else if (cur.tagName === 'INPUT') cur.focus();
    else cur.click();
  }
  if (m.back) {
    if (document.activeElement?.tagName === 'INPUT' && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range') { document.activeElement.blur(); return; }
    const back = visibleBack() || panel.querySelector('[data-act=bindBack],[data-act=back],[data-act=resume],[data-act=toMenu],[data-act=toTrack]');
    if (back) back.click();
    else if (panel.id === 'pause') setState('race');
  }
}
let globeSel = 0, lastPadPanel = null;
function toggleFullscreen() {
  const d = document;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const e = d.documentElement; (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e)?.catch?.(() => toast('Plein écran refusé par le navigateur : appuie sur F ou clique sur ⛶')); } // la manette ne compte pas comme un geste pour le navigateur
}
// Plein écran : touche reconfigurable (Paramètres > Commandes), partout, course comprise
addEventListener('keydown', (e) => {
  if (e.repeat || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') || inputMod.isCapturing() || e.rfCaptured) return;
  const ks = inputMod.bindings.kb.fullscreen.filter(Boolean).map((k) => k.toLowerCase());
  if (ks.includes(e.key.toLowerCase())) { e.preventDefault(); toggleFullscreen(); }
});

// Pas réseau : prédiction de ma voiture, réconciliation, interpolation des autres
function onlineStep(inp, frameDt = 1 / 60) {
  if (!net) return;
  if (net.latest) {
    R.t = net.latest.tt + (performance.now() / 1000 - (net.latestAt || 0));
    if (!spectating) net.reconcile(me, track);
  }
  if (net.waiting) acc = 0; // départ en attente du chargement de tous les joueurs : rien ne bouge
  if (R.mode === 'rush') rushProject(R, performance.now() / 1000, Math.max(0, net.lead() - (net.delay || 0)));
  // Concours de drift : je conduis seulement pendant mon passage (décompte + 15 s), sinon je regarde
  const DV = R.drift && R.driftV, myTurn = !!(DV && DV.id === myId && (DV.ph === 'intro' || DV.ph === 'run'));
  if (DV) {
    if (myTurn && spectating) { net.correction = { x: 0, z: 0, h: 0 }; me.out = false; }
    spectating = !myTurn;
    if (myTurn && DV.ph === 'run' && R.driftPh === 'intro' && Math.hypot(me.vx, me.vz) < 1) { me.vx = Math.sin(me.h) * 16; me.vz = Math.cos(me.h) * 16; me.driftV = 16; } // départ lancé, comme sur le serveur
    R.driftPh = DV.ph;
  }
  // autres voitures au présent (une fois par image) : affichage ET obstacles de ma prédiction
  for (const c of R.cars) {
    if (c === me && !spectating) {
      const s = net.latest && net.latest.c.find((x) => x[0] === myId);
      if (s) { c.lap = s[9]; c.place = s[10]; c.finished = !!(s[8] & 8); c.lapStart = s[14]; c.pickupList = s[15]; c.antiT = s[28] || 0; c.annT = s[29] || 0; if (s[8] & 64 && !R.drift) { c.out = true; spectating = true; } }
      continue;
    }
    const s = net.sampleRemote(c.id, frameDt);
    if (!s) continue;
    applyState(c, s);
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    c.slip = Math.abs(c.vx * -fz + c.vz * fx);
    prev.set(c.id, [c.x, c.z, c.h]);
  }
  const obstacles = spectating || me.out || R.mode === 'tt' || R.drift ? null
    : R.cars.filter((c) => c !== me && !c.out && !(R.traffic && ((c.wreck || 0) > 0 || (c.safe || 0) > 0))).map((c) => ({ id: c.id, x: c.x, z: c.z, h: c.h, vx: c.vx, vz: c.vz, cfg: c.cfg }));
  while (acc >= DT) {
    prev.set(me.id, [me.x, me.z, me.h]);
    if (me.wreck > 0) wreckSlide(me); // épave (mode Fracas) : glisse et tourne, comme sur le serveur
    // une commande par pas, rejouée telle quelle par le serveur ; chocs calculés comme sur le serveur
    if (!spectating) net.predict(me, inp, track, me.wreck > 0 ? 'still' : DV ? (DV.ph === 'run' ? '' : 'pre') : net.phaseFor(me), obstacles);
    me.braking = inp.brake > 0;
    acc -= DT;
  }
}

/** Animation des chocs (Adrien 13/12 : chocs réalistes) : la caisse encaisse sur ses suspensions, étincelles au point
 *  de contact, frottement de tôle côte à côte, secousse de caméra et son à la mesure du choc. Purement visuel :
 *  lit la trace laissée par la physique (c.jx, c.jz, c.jk…) puis l'efface ; en ligne, les autres voitures
 *  reçoivent la trace des chocs que je leur donne (prédiction), sinon on la déduit d'un saut de vitesse. */
let scrapeT = 0;
function impactFx(c, md, dt) {
  let jx = c.jx || 0, jz = c.jz || 0, jk = c.jk || 0, px = c.jpx, pz = c.jpz, rub = c.rub || 0;
  c.jx = c.jz = c.jk = 0; c.rub = Math.max(0, rub - dt);
  if (mode === 'online' && net && c !== me) {
    const j = net.jolts.get(c.id);
    if (j) { net.jolts.delete(c.id); jx += j.jx; jz += j.jz; if (j.jk > jk) { jk = j.jk; px = j.jpx; pz = j.jpz; } if (j.rub) { rub = j.rub; c.rub = j.rub; px = j.jpx; pz = j.jpz; } }
    // chocs entre deux autres voitures : on les voit au saut de vitesse renvoyé par le serveur
    const lv = c._lv; c._lv = [c.vx, c.vz];
    if (lv && !jk) { const dx = c.vx - lv[0], dz = c.vz - lv[1], d = Math.hypot(dx, dz); if (d > 4.5 && d < 40) { jx = dx; jz = dz; jk = d; px = c.x - dx / d * (c.cfg.hw || 1); pz = c.z - dz / d * (c.cfg.hw || 1); } }
  }
  if (jk > 0.8) joltCar(md, jx, jz, c.h);
  if (px == null) return;
  const y = 0.45 + hAt(px, pz);
  if (jk > 2.5) {
    let ox = px - c.x, oz = pz - c.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
    sparks.burst(px, y, pz, ox, oz, c.vx, c.vz, Math.min(28, Math.round(4 + jk * 2)), Math.min(1.6, 0.6 + jk * 0.06));
    if (jk > 7) for (let i = 0; i < 3; i++) smoke.emit(px, y, pz, c.vx, c.vz, 1.2);
    if (c === me || (spectating && c === view0())) { shake = Math.max(shake, Math.min(0.55, 0.06 + jk * 0.035)); if (jk > 3.5 && !(me.hit > 0.25)) audio.sfx('hit', (jk - 3) / 14); }
  }
  if (rub > 0) {
    md.rubT = 0.08;
    const sp = Math.hypot(c.vx, c.vz);
    if (sp > 8 && Math.random() < 0.6) sparks.burst(px, y - 0.1, pz, -Math.sin(c.h), -Math.cos(c.h), c.vx, c.vz, 2, 0.7);
    if (c === me && sp > 8 && (scrapeT -= dt) <= 0) { scrapeT = 0.11; audio.sfx('scrape'); }
  }
}
// Moteurs des adversaires proches : position et vitesse relatives à la voiture qu'on écoute (Doppler, gauche/droite)
const oppList = [];
function oppAudio(dt) {
  const L = spectating ? view0() : me; oppList.length = 0;
  if (!L) return;
  for (const c of R.cars) {
    if (c === L || c.out || c.crashed) continue;
    const dx = c.x - L.x, dz = c.z - L.z; if (dx * dx + dz * dz > 85 * 85) continue;
    if (!c._eng) c._eng = engineFor(c.cfg.id);
    const ei = engineInfo(c);
    oppList.push({ key: c.id, eng: c._eng, rpm: ei.rpm, dx, dz, rvx: c.vx - L.vx, rvz: c.vz - L.vz, speed: ei.speed, boosting: !!c.boosting });
  }
  audio.updateOpponents(oppList, Math.sin(L.h), Math.cos(L.h), dt, state === 'race');
}
const view0 = () => { const alive = R.cars.filter((c) => !c.out); return alive.length ? alive[((specIdx % alive.length) + alive.length) % alive.length] : me; };

function resetCar(c) {
  const q = queryTrack(track, c.x, c.z, c.idx);
  c.x = track.px[q.idx]; c.z = track.pz[q.idx]; c.h = track.heading[q.idx];
  c.vx = c.vz = 0; c.drifting = false;
  prev.set(c.id, [c.x, c.z, c.h]);
}

const TAIL = new THREE.Color(0xff2a2a).multiplyScalar(0.55), tailLights = [];
// Décors répétés (blocs de ~120 m) : au-delà de 720 m ils ne font que quelques pixels dans la brume, on ne les dessine pas.
let propChunks = [], propChunksRoot = null, propChunksT = 0;
function cullProps(cam) {
  carLod(models, cam); if (fx?.traffic) carLod(fx.traffic, cam);
  const root = world?.root; if (!root) return;
  const now = performance.now(); if (root !== propChunksRoot || now - propChunksT > 1500) { propChunksRoot = root; propChunksT = now; propChunks = []; root.traverse((o) => { if (o.userData.propLod || o.userData.stripChunk || (o.userData.propChunk && !o.parent?.isLOD)) propChunks.push(o); }); }
  const cp = cam.position;
  for (const o of propChunks) {
    // bloc avec niveau de détail : centre = position du LOD, rayon = celui du bloc détaillé
    const sp = o.isLOD ? o.levels[0].object.boundingSphere : o.boundingSphere || o.geometry.boundingSphere; if (!sp) continue;
    const wc = o.isLOD ? o.position : o.userData.wc || sp.center, cx = wc.x, cz = wc.z;
    o.visible = Math.hypot(cx - cp.x, cz - cp.z) - sp.radius < (o.userData.stripChunk || (ECO.on ? 520 : 720));
  }
}
/** Ère dimensionnelle : peau d'antimatière pendant le mode, sons d'allumage et de faille pour ma voiture. */
function dimCarFx(c, md, dt) {
  const on = c.antiT > 0 || !!c.reflet; // le Reflet est toujours en antimatière
  setAntimatter(md, on, time);
  if (on && !md._antiWas && c === me) audio.sfx('antiOn');
  md._antiWas = on;
  if ((c.warp || 0) !== (md._warp || 0)) { md._warp = c.warp || 0; prev.set(c.id, [c.x, c.z, c.h]); if (c === me) { audio.sfx('warp'); boostKick = 1; } }
}
function renderRace(dt) {
  const alpha = acc / DT;
  // feux arrière des voitures : traînées rouges sur la route mouillée
  tailLights.length = 0;
  for (const c of R.cars) if (!c.out) tailLights.push({ x: c.x - Math.sin(c.h) * 2.2, z: c.z - Math.cos(c.h) * 2.2, w: 1.3, k: (c.braking ? 1.6 : 0.8) * (world.roadNight ?? 1) * (c === me ? 0.5 : 1), c: TAIL });
  updateRoadLights(camera, world.roadLights, tailLights, world.roadWet ?? 0.3);
  R.cars.forEach((c, i) => {
    const md = models[i], p = prev.get(c.id) || [c.x, c.z, c.h];
    let dh = c.h - p[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    let rxp = p[0] + (c.x - p[0]) * alpha, rzp = p[1] + (c.z - p[1]) * alpha, ryaw = p[2] + dh * alpha;
    if (mode === 'online' && c === me && net) { const k = net.smooth(dt); rxp += k.x; rzp += k.z; ryaw += k.h; }
    if (track.roll) md.root.rotation.set(0, 0, 0); // la vrille de l'image précédente ne doit pas rester dans l'orientation
    md.root.rotation.y = ryaw; seat(md.root, rxp, rzp, ryaw);
    md.airY = 0;
    if (c.air > 0 && c.airMax) { const u = 1 - c.air / c.airMax; md.airY = 4 * (2.4 * c.airMax) * u * (1 - u); md.root.position.y += md.airY; md.root.rotation.x = -0.12 * (1 - 2 * u); }
    // Ère dimensionnelle : pose « à plat » gardée pour la caméra, puis la voiture tourne avec la piste (mur, plafond)
    (md.flat ||= new THREE.Vector3()).copy(md.root.position); md.flat.yaw = ryaw; md.rolled = false;
    if (track.roll) { const F = rollFrame(track, c.s, rollF); if (F) { rollObject(md.root, F); md.rolled = true; } }
    if (track.def.dim) dimCarFx(c, md, dt);
    if (md.tag) { const dx = md.root.position.x - camera.position.x, dz = md.root.position.z - camera.position.z; md.tag.visible = dx * dx + dz * dz < 220 * 220; }
    const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
    impactFx(c, md, dt);
    animateCar(md, c, vf, dt, time);
    // traînées néon du boost, accrochées aux sorties d'échappement
    md.flames.forEach((f, k) => {
      const on = c.boosting && md.bk > 0.3 && !c.out && md.root.visible;
      if (on) { f.updateWorldMatrix(true, false); _ex.setFromMatrixPosition(f.matrixWorld); }
      trails.add(c.id + ':' + k, _ex.x, _ex.y, _ex.z, on, time, md.boostI || 0);
    });
    // Traces et fumée quand ça glisse
    // Glace / neige : la voiture glisse en permanence ; sans ce filtre, la fumée de pneus formait un brouillard
    // devant la caméra (vidéo d'Adrien 13/12). Là-bas : seulement en vrai drift, peu de fumée, petite.
    const lowGrip = c.ice || c.snow;
    // Trois situations bien séparées (retour d'un pote d'Adrien, 13/12) :
    // - tourner fort : rien (ni fumée ni trace) ;
    // - drift : fumée + traces, exactement quand la jauge de boost se remplit (même seuil d'angle que physics.js) ;
    // - freinage appuyé : feux stop + traces courtes, sans fumée.
    const slipAng = Math.atan2(c.slip || 0, Math.max(vf, 0.1));
    const drifting = (lowGrip ? c.driftAmt > 0.3 && c.slip > 7 : vf > 12 && slipAng > 0.19) && !c.offroad; // virage serré sans drift : angle ≤ 0,15 (mesuré)
    c.brT = c.braking && vf > 20 ? (c.brT || 0) + dt : 0;
    const brakeMark = !drifting && !c.offroad && c.brT > 0 && c.brT < 0.45;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const s of [-1, 1]) {
      const wx = c.x - fx * 1.38 + fz * -0.86 * s, wz = c.z - fz * 1.38 - fx * -0.86 * s;
      skids.add(c.id + s, wx, wz, fx, fz, (drifting || brakeMark) && !md.rolled); // pas de traces au sol dans une vrille (elles resteraient à plat)
      if ((drifting || (c.offroad && vf > 12)) && Math.random() < (lowGrip ? 0.08 : c === me ? 0.6 : 0.25)) smoke.emit(wx, 0.4 + hAt(wx, wz), wz, c.vx, c.vz, lowGrip ? 1.1 : c.offroad ? 1.6 : 2.2, 0, drifting ? md.tune?.smoke ?? null : null);
    }
  });
  if (R.mode === 'rush') renderRush(dt); else if (R.traffic) renderFracas(dt);
  // Pickups visibles selon MON cooldown
  R.pickups.forEach((p, i) => pickupFx.setVisible(i, mode === 'online' ? !(me.pickupList || []).includes(p.i) : !((me.pickupCd[p.i] || 0) > R.t), time));
  if (dimFx && R.antis) R.antis.forEach((p, i) => dimFx.setVisible(i, mode === 'online' ? !(me.pickupList || []).includes('a' + p.i) : !((me.pickupCd['a' + p.i] || 0) > R.t), time));

  // Fantôme (contre-la-montre)
  if (mode === 'tt' && settings.ghost !== false && ghostBest && me.lap >= 1 && ghostBest.pts.length) {
    const lt = R.t - me.lapStart, f = lt * 20, i = Math.floor(f) * 3, P = ghostBest.pts;
    if (i + 5 < P.length) {
      const t = f - Math.floor(f);
      let dh = P[i + 5] - P[i + 2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      ghostModel.root.visible = true;
      ghostModel.root.rotation.y = P[i + 2] + dh * t;
      seat(ghostModel.root, P[i] + (P[i + 3] - P[i]) * t, P[i + 1] + (P[i + 4] - P[i + 1]) * t, P[i + 2] + dh * t);
    } else ghostModel.root.visible = false;
  } else if (ghostModel) ghostModel.root.visible = false;

  // Caméra : ma voiture, ou en spectateur la voiture suivie (gauche/droite pour changer)
  let view = me;
  if (R.drift) view = (mode === 'online' ? R.cars.find((c) => c.id === R.driftV?.id) : activeCar(R)) || me; // concours : la caméra suit toujours le pilote en piste
  else if (spectating) {
    const alive = R.cars.filter((c) => !c.out);
    if (alive.length) view = alive[((specIdx % alive.length) + alive.length) % alive.length];
  }
  mirView = view;
  R.cars.forEach((c, i) => { models[i].root.visible = !c.out && !(c.annT > 0); }); // annihilée : invisible jusqu'à la réapparition
  const md = models[R.cars.indexOf(view)];
  const pos = md.flat || md.root.position, h = md.flat ? md.flat.yaw : md.root.rotation.y; // pose à plat (la vrille est appliquée à la fin)
  if (camRolled) { camera.position.copy(camFlat); camRolled = false; } // la caméra suit sa position à plat, pas celle tournée
  const info = engineInfo(view);
  const vAng = Math.atan2(view.vx, view.vz);
  let target = h;
  if (info.speed > 6) { let d = vAng - h; d = Math.atan2(Math.sin(d), Math.cos(d)); target = h + d * 0.35; }
  let dy = target - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  camYaw += dy * Math.min(1, dt * 6);
  // Derrière, Vue basse, Capot (capot visible), Immersive (rapprochée, réagit à l'accélération), Personnalisée (Paramètres / molette)
  const cams = [[8.6, 3.4, 1.3, 5], [6.6, 2.3, 1.2, 6], null, [5.2, 1.65, 1.05, 9], [settings.camDist, settings.camHeight, Math.min(1.4, 0.4 + settings.camHeight * 0.3), 5]];
  if (!(settings.camera >= 0 && settings.camera < cams.length)) settings.camera = 0;
  const hood = settings.camera === 2;
  const [dist, hgt, lookH, ahead] = cams[settings.camera] || cams[0];
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const speedK = Math.min(1, info.speed / view.cfg.maxSpeed);
  const immersive = settings.camera === 3;
  camAcc += ((info.speed - camLastSpeed) / Math.max(dt, 1e-3) - camAcc) * Math.min(1, dt * 5); camLastSpeed = info.speed;
  const back = dist + speedK * (immersive ? 2.4 : 1.4) + (immersive ? Math.max(-0.5, Math.min(1.4, camAcc * 0.09)) + (me.boosting ? 0.8 : 0) : 0);
  const cx = pos.x - fx * back, cz = pos.z - fz * back;
  const gy = pos.y - 0.6 * (models[R.cars.indexOf(me)]?.airY || 0), camY = Math.max(gy + hgt, hAt(cx, cz) + 1.6); // relief : la caméra suit la hauteur de la voiture sans passer sous le sol
  // Vue capot : caméra derrière le pare-brise, fixée à la voiture ; on voit le capot en bas de l'image.
  // (vu de l'intérieur, l'habitacle n'est pas dessiné : ses faces sont tournées vers l'extérieur)
  const lookBack = state === 'race' && view === me && isHeld('look'); // rétroviseur : vue arrière tant que la touche est tenue
  if (lookBack) camera.position.set(pos.x + Math.sin(h) * 5.5, gy + 2.6, pos.z + Math.cos(h) * 5.5);
  else if (hood) camera.position.set(pos.x + Math.sin(h) * md.hood[0], gy + md.hood[1], pos.z + Math.cos(h) * md.hood[0]);
  else if (wasLookBack) { camera.position.set(cx, camY, cz); wasLookBack = false; } // retour net à la vue normale
  else camera.position.lerp(tmpV.set(cx, camY, cz), Math.min(1, dt * 12));
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake * 0.6; }
  if (view.boosting) { const sk = 0.03 + boostKick * 0.08; camera.position.x += (Math.random() - 0.5) * sk * 0.6; camera.position.y += (Math.random() - 0.5) * sk; }
  if (lookBack) { camera.lookAt(pos.x - Math.sin(h) * 30, hAt(pos.x - Math.sin(h) * 30, pos.z - Math.cos(h) * 30) + 1.2, pos.z - Math.cos(h) * 30); wasLookBack = true; }
  else if (hood) camera.lookAt(pos.x + Math.sin(h) * 30, hAt(pos.x + Math.sin(h) * 30, pos.z + Math.cos(h) * 30) + 0.75, pos.z + Math.cos(h) * 30);
  else camera.lookAt(pos.x + fx * ahead, gy + lookH, pos.z + fz * ahead);
  // Ère dimensionnelle : la caméra tourne avec la piste autour de la voiture suivie (on voit le décor basculer)
  if (track.roll) { camFlat.copy(camera.position); const F = rollFrame(track, view.s, rollF); if (F) { rollObject(camera, F); camRolled = true; } }
  // Écran de fin : caméra qui tourne lentement autour du vainqueur
  // Boost (refonte 15/12) : coup de zoom au déclenchement qui retombe, champ de vision élargi tant que ça pousse,
  // lignes de vitesse néon et lueur sur les bords de l'écran dans toutes les caméras.
  const bkV = md.bk || 0;
  if (view.boosting && !boostCamOn) boostKick = 1;
  boostCamOn = !!view.boosting; boostKick = Math.max(0, boostKick - dt * 3.2);
  const kickF = boostKick * boostKick * (hood ? 7 : 9);
  let fovT = (settings.camera === 4 ? settings.camFov + speedK * 10 + bkV * 6 : immersive ? 58 + speedK * 24 + bkV * 14 : 60 + speedK * 14 + bkV * 8) + kickF - (settings.fxLow ? 0 : warpW * 14);
  const slOn = state === 'race' && !lookBack;
  drawSpeedLines(slOn ? Math.max(immersive ? Math.max(0, speedK - 0.35) / 0.65 : 0, 0) + bkV * (immersive ? 0.5 : 0.8) : 0, dt, bkV);
  boostScreen(slOn ? bkV : 0, boostKick);
  if (state === 'results' && !local) {
    const win = R.cars.find((c) => c.place === 1 && !c.out) || view, wm = models[R.cars.indexOf(win)];
    if (wm) {
      const wp = wm.root.position; resOrbit += dt * 0.32;
      const ox = wp.x + Math.cos(resOrbit) * 8.5, oz = wp.z + Math.sin(resOrbit) * 8.5, oy = Math.max(wp.y + 2.6, hAt(ox, oz) + 1.4);
      camera.position.lerp(tmpV.set(ox, oy, oz), Math.min(1, dt * 3));
      camera.lookAt(wp.x, wp.y + 0.9, wp.z); fovT = 48;
    }
  }
  fov += (fovT - fov) * Math.min(1, dt * 4);
  setFov(fov);

  // Ombres centrées sur le joueur
  world.sun.position.copy(SUN_DIR).multiplyScalar(200).add(pos);
  world.sun.target.position.copy(pos);

  // HUD
  const count = Math.ceil(-R.t);
  if (resumeGo > 0) resumeGo -= dt;
  const DVb = R.drift ? (mode === 'online' ? R.driftV : R.drift) : null, dPh = DVb && (DVb.ph || DVb.phase);
  const banner = DVb ? (resumeT > 0 ? String(Math.ceil(resumeT)) : introT > 0 && mode !== 'online' ? '' : dPh === 'intro' ? String(Math.max(1, Math.ceil(DVb.pt))) : dPh === 'run' && DVb.pt > 14 ? 'GO !' : '') // concours de drift : décompte avant chaque passage
    : resumeT > 0 ? String(Math.ceil(resumeT)) : resumeGo > 0 ? 'GO !' : introT > 0 || (mode === 'online' && net && net.waiting) ? '' : R.t < 0 ? String(count) : R.t < 1 ? 'GO !' : '';
  if (banner !== lastBanner) {
    if (banner && banner !== 'GO !') audio.sfx('count');
    $('banner').textContent = banner; $('banner').classList.toggle('show', !!banner); lastBanner = banner;
  }
  setHUD('speed', String(Math.round(info.speed * 3.6)));
  setHUD('gear', R.t < 0 ? 'N' : String(info.gear));
  setHUD('time', fmt(Math.max(0, me.finished ? me.finishTime : R.t)));
  setHUD('laptime', fmt(me.lap >= 1 && !me.finished ? R.t - me.lapStart : 0));
  setHUD('best', ghostBest ? fmt(ghostBest.time) : '--');
  if (watching) setHUD('spec', watching.over ? `👀 ${watching.name} a terminé · sa prochaine course s’affichera ici · Échap pour quitter` : `👀 Tu regardes ${view.name}${view.place ? ` (${view.place}e)` : ''}${R.cars.length > 1 ? ' · ← → pour changer' : ''}`);
  else if (spectating && view !== me && !R.drift) setHUD('spec', `Spectateur · ${view.name} (${view.place}e) · ← → pour changer`);
  else setHUD('spec', '');
  if (mode !== 'tt') {
    setHUD('place', ord(me.place) + `<span class="lbl"> / ${R.cars.length}</span>`, true);
    setHUD('lap', R.mode === 'elim' ? `${Math.max(me.lap, 1)} · ${R.cars.filter((c) => !c.out).length} en lice` : `${Math.min(Math.max(me.lap, 1), R.laps)}/${R.laps}`);
  } else { $('ttLap').textContent = me.finished ? 'terminé' : `tour ${Math.min(Math.max(me.lap, 1), R.laps)}/${R.laps}`; updateTTRef(); }
  if (R.drift) { // concours de drift : bandeau, score en direct, vote, note du passage
    const V = mode === 'online' ? R.driftV : driftView(R);
    if (V) updateDriftHud(V, Object.fromEntries(R.cars.map((c) => [c.id, c.name])), local ? local.ids : [myId],
      (v, who) => { if (mode === 'online') { if (net) net.send({ t: 'vote', v }); } else castVote(R, who, v); });
  }
  $('boostG').firstElementChild.style.width = (me.boost * 100).toFixed(1) + '%';
  { const aw = $('antiW'), has = !!R.antis?.length; if (aw.hidden === has) aw.hidden = !has; }
  if (R.antis?.length) { const g = $('antiG'), on = me.antiT > 0; g.firstElementChild.style.width = ((on ? me.antiT / 4 : me.anti) * 100).toFixed(1) + '%'; g.classList.toggle('on', on); g.classList.toggle('full', !on && me.anti >= 1); }
  $('boostG').classList.toggle('on', me.boosting); $('boostG').classList.toggle('full', me.boost > 0.985);
  if (R.mode === 'rush') rushHud(view); else drawMini();
  liveRank(view);
}

// Classement en direct, minimaliste (Réglages > Graphismes > Classement en direct). Rebâti seulement quand l'ordre change.
let rankKey = '';
const rankCol = new Map();
function liveRank(view) {
  const on = !!settings.liveRank && !local && mode !== 'tt' && R.mode !== 'tt' && R.mode !== 'rush' && !R.drift && R.cars.length > 1;
  document.body.classList.toggle('showRank', on);
  if (!on) { rankKey = ''; return; }
  const hi = spectating && view ? view : me;
  const list = [...R.cars].sort((a, b) => (a.place || 99) - (b.place || 99));
  let rows = list;
  if (list.length > 10) { // grand salon : les 3 premiers, puis les voisins du joueur suivi
    const k = list.indexOf(hi), lo = Math.max(3, Math.min(k - 2, list.length - 5));
    rows = [...list.slice(0, 3), null, ...list.slice(lo, lo + 5)];
    if (lo === 3) rows.splice(3, 1);
  }
  const key = rows.map((c) => c ? `${c.id}${c.out ? 'o' : ''}${c.finished ? 'f' : ''}${c === hi ? '*' : ''}` : '-').join(',');
  if (key === rankKey) return;
  rankKey = key;
  $('liveRank').innerHTML = rows.map((c) => {
    if (!c) return '<div class="gap">···</div>';
    let cl = rankCol.get(c.id);
    if (!cl) { cl = '#' + new THREE.Color(models[R.cars.indexOf(c)]?.color ?? c.cfg?.color ?? 0xffffff).getHexString(); rankCol.set(c.id, cl); }
    return `<div class="r${c === hi ? ' me' : ''}${c.out ? ' out' : ''}${c.finished && !c.out ? ' fin' : ''}"><b class="num">${c.place || '–'}</b><i style="--c:${cl}"></i><span>${escapeHtml(c.name || '')}</span></div>`;
  }).join('');
}

// Gains : ajoutés au profil et affichés sous le classement
// Gains : ajoutés au profil ; renvoie le tableau et la liste de ce qui a été débloqué
function applyGain(g) {
  if (!g) return { html: '', unlocks: [] };
  const r = prof.grant(g.xp, g.cr);
  const unlocks = [];
  if (r.levelUp) unlocks.push({ kind: 'Niveau supérieur', name: `Niveau ${r.levelUp}` });
  for (const f of r.fresh) unlocks.push(f.kind === 'car' ? { kind: 'Voiture débloquée', name: carNameHTML(f.id), carId: f.id } : { kind: 'Circuit débloqué', name: TRACKS[f.id].name });
  renderProfile(); renderGarage();
  const html = '<table>' + g.lines.map((l) => `<tr><td>${l.label}</td><td class="num">+${l.xp} XP</td><td class="num">+${l.cr} cr</td></tr>`).join('') +
    `<tr class="tot"><td>Total</td><td class="num"><b data-to="${g.xp}">0</b> XP</td><td class="num"><b data-to="${g.cr}">0</b> cr</td></tr></table>`;
  return { html, unlocks };
}
// Écran de fin en pages : classement, puis championnat, puis étoiles, puis gains + déblocages + boutons.
// N'importe quelle touche, clic ou bouton de manette passe à la page suivante.
let resOrbit = 0;
// Confettis (podium du joueur) et podium des 3 premiers, sur l'écran de fin
let confT = 0, confP = [];
function resCelebrate(place) {
  resOrbit = Math.atan2(camera.position.z - (me.z || 0), camera.position.x - (me.x || 0));
  const top = R.cars.filter((c) => c.place >= 1 && c.place <= 3 && !c.out).sort((a, b) => a.place - b.place);
  const col = (c) => '#' + new THREE.Color(models[R.cars.indexOf(c)]?.color ?? c.cfg.color ?? 0xffffff).getHexString();
  $('podium').innerHTML = mode === 'tt' || local || top.length < 2 ? '' : [top[1], top[0], top[2]].filter(Boolean).map((c) => `<div class="pd p${c.place}${c === me ? ' me' : ''}"><span class="nm">${escapeHtml(c.name)}</span><div class="blk" style="--c:${col(c)}"><b>${c.place}</b></div></div>`).join('');
  confT = place >= 1 && place <= 3 ? (place === 1 ? 7 : 4) : 0;
  const cv = $('confetti'); cv.width = innerWidth; cv.height = innerHeight; confP = [];
  const pal = place === 1 ? ['#ffd23f', '#ff3cc8', '#ffffff', '#3cf0ff', '#ff6a3c'] : ['#ffffff', '#ff3cc8', '#b9bfcc'];
  for (let i = 0; i < (place === 1 ? 220 : 110); i++) confP.push({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - 0.5) * 8, w: 6 + Math.random() * 6, h: 10 + Math.random() * 8, c: pal[i % pal.length] });
  if (confT) audio.sfx('best');
}
function drawConfetti(dt) {
  const cv = $('confetti'), g = cv.getContext('2d');
  if (state !== 'results' || confT <= 0) { if (confP.length) { g.clearRect(0, 0, cv.width, cv.height); confP = []; } return; }
  confT -= dt; g.clearRect(0, 0, cv.width, cv.height);
  const fade = Math.min(1, confT / 1.2);
  for (const p of confP) {
    p.x += p.vx * dt + Math.sin(p.y / 40) * 30 * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    if (p.y > cv.height + 20 && confT > 1.5) { p.y = -20; p.x = Math.random() * cv.width; }
    g.save(); g.globalAlpha = fade; g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.7))); g.restore();
  }
}
let revealTimers = [], resPages = [], resPage = 0, resPageAt = 0, resStarsN = 0;
function revealResults({ title, stars, gain, unlocks, buttons }) {
  revealTimers.forEach(clearTimeout); revealTimers = [];
  $('resTitle').textContent = title;
  resStarsN = stars ? stars.n : 0;
  $('resStars').innerHTML = stars ? `<div class="sr">${[0, 1, 2].map((i) => `<span class="${i < stars.n ? 'on' : 'off'}">★</span>`).join('')}</div><div class="of">${stars.n} étoile${stars.n > 1 ? 's' : ''} sur 3${stars.note ? ' · ' + stars.note : ''}</div>` : '';
  $('resGain').innerHTML = gain || '';
  for (const u of unlocks || []) if (u.carId) markNewCar(u.carId);
  $('resUnlock').innerHTML = (unlocks || []).map((u) => u.carId
    ? `<button class="unl car" data-act="carPeek" data-id="${u.carId}" style="flex-basis:100%"><em class="newTag">NOUVEAU</em><b>${u.kind}</b><span>${u.name}</span><canvas data-car="${u.carId}"></canvas><small class="peekHint">Clique ou appuie sur X pour prévisualiser</small></button>`
    : `<div class="unl"><b>${u.kind}</b><span>${u.name}</span></div>`).join('');
  $('resBtns').innerHTML = buttons.map((b, i) => `<button class="${i === 0 ? 'primary' : ''}" data-act="${b.act}"${b.id ? ` data-id="${b.id}"` : ''}>${b.label}</button>`).join('');
  const has = (id) => $(id).innerHTML.trim() !== '';
  resPages = mode === 'tt' ? [] : [['resTable']]; // contre-la-montre : pas de classement
  if (has('champTable')) resPages.push(['champTable']);
  if (has('resTrophy')) resPages.push(['resTrophy']);
  if (has('resStars')) resPages.push(['resStars']);
  resPages.push(['resGain', 'resUnlock', 'resBtns']);
  setState('results');
  showResPage(0);
}
function showResPage(n) {
  revealTimers.forEach(clearTimeout); revealTimers = [];
  resPage = n; resPageAt = performance.now();
  const on = new Set(resPages[n]), last = n === resPages.length - 1;
  for (const id of ['resTable', 'champTable', 'resTrophy', 'resStars', 'resGain', 'resUnlock', 'resBtns']) {
    const el = $(id); el.classList.toggle('pg-off', !on.has(id));
    el.classList.remove('rv'); if (on.has(id)) { void el.offsetWidth; el.classList.add('rv'); el.style.animationDelay = '0s'; }
  }
  $('resHint').classList.toggle('off', last);
  $('results').querySelector('.card').scrollTop = 0;
  if (on.has('resStars')) $('resStars').querySelectorAll('.sr span').forEach((sp, i) => {
    sp.style.animation = 'none'; void sp.offsetWidth; sp.style.animation = ''; sp.style.animationDelay = (0.25 + i * 0.35) + 's';
    if (i < resStarsN) revealTimers.push(setTimeout(() => audio.sfx('pickup'), (0.25 + i * 0.35) * 1000));
  });
  if (on.has('resGain')) {
    let t = 0.2;
    $('resGain').style.animationDelay = t + 's';
    revealTimers.push(setTimeout(() => countUp(false), t * 1000)); t += 1.1;
    // chaque gain qui apparaît est amené à l'écran (sinon les derniers restaient cachés sous les boutons collés en bas)
    $('results').querySelector('.card').style.setProperty('--resBtnsH', ($('resBtns').offsetHeight + 12) + 'px');
    $('resUnlock').querySelectorAll('.unl').forEach((u) => { u.style.animationDelay = t + 's'; const cv = u.querySelector('canvas'); if (cv) startMiniCar(cv, cv.dataset.car, t); revealTimers.push(setTimeout(() => { audio.sfx('best'); u.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, t * 1000)); t += cv ? 1.2 : 0.6; });
    $('resBtns').style.animationDelay = t + 's';
    revealTimers.push(setTimeout(() => { const b = $('resBtns').querySelector('button'); if (b) padFocus(b); }, t * 1000));
  }
}
// Aperçu 3D de la voiture débloquée : elle apparaît en « pop » puis tourne
let mini3d = null;
// Voitures débloquées pas encore vues : badge NOUVEAU à l'écran de fin et dans la vitrine du garage
const newCars = () => new Set(loadJSON('rf_newCars', []));
function markNewCar(id) { const s = newCars(); s.add(id); saveJSON('rf_newCars', [...s]); }
function seeCar(id) { const s = newCars(); if (s.delete(id)) saveJSON('rf_newCars', [...s]); }
// Aperçu d'une voiture débloquée, par-dessus l'écran de fin
let peekId = null;
function openPeek(id) {
  peekId = id; const car = CARS[id];
  $('peekName').innerHTML = `${carNameHTML(id)}<small>${car.style.split(' · ')[0]}</small>`;
  $('peekStats').innerHTML = perfLine(id, false) + Object.entries(car.stats).map(([k, v]) => `<span>${{ vitesse: 'Vitesse', acceleration: 'Accélération', maniabilite: 'Maniabilité', drift: 'Drift', nitro: 'Nitro' }[k] || k}</span><span class="bar"><i style="width:${v * 20}%"></i></span>`).join('');
  $('peekGarage').dataset.id = id;
  $('carPeek').classList.add('show');
  startMiniCar($('peekCv'), id, 0, 380);
  audio.sfx('click'); padFocus($('peekGarage'));
}
function closePeek(silent) {
  if (!peekId) return;
  peekId = null; $('carPeek').classList.remove('show'); stopMiniCar();
  const cv = $('resUnlock').querySelector('canvas[data-car]'); if (cv && !silent) { startMiniCar(cv, cv.dataset.car, 0); mini3d.t = 1; }
  if (!silent) { const b = $('resUnlock').querySelector('[data-act=carPeek]'); if (b) padFocus(b); }
}
function startMiniCar(canvas, id, delay, h = 150) {
  stopMiniCar();
  const w = canvas.clientWidth || 380;
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xfff3e0, 0x2a1433, 2.2));
  const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(3, 5, 4); sc.add(d);
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 100); cam.position.set(0, 2.4, 10.5); cam.lookAt(0, 0.7, 0);
  const m = createCarModel(CARS[id].color, { id }); sc.add(m.root); m.root.scale.setScalar(0.001);
  mini3d = { r, sc, cam, m, t: -delay };
}
function stopMiniCar() { if (mini3d) { mini3d.r.dispose(); mini3d = null; } }
function drawMiniCar(dt) {
  if (!mini3d) return;
  const M = mini3d; M.t += dt;
  const k = Math.max(0, Math.min(1, M.t / 0.55)), back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // rebond
  M.m.root.scale.setScalar(Math.max(0.001, back));
  M.m.root.rotation.y = 0.6 + Math.max(0, M.t) * 0.9;
  M.r.render(M.sc, M.cam);
}
// Passe à la page suivante (ignoré pendant 0,4 s pour éviter de sauter une page par accident)
function nextResPage() {
  if (state !== 'results' || resPage >= resPages.length - 1 || performance.now() - resPageAt < 400) return false;
  showResPage(resPage + 1); audio.sfx('click'); return true;
}
function countUp(instant) {
  for (const b of $('resGain').querySelectorAll('b[data-to]')) {
    const to = +b.dataset.to, t0 = performance.now();
    if (instant) { b.textContent = to; continue; }
    const tick = (now) => { const k = Math.min(1, (now - t0) / 900); b.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}
$('results').addEventListener('click', (e) => { if (!peekId && !e.target.closest('button')) nextResPage(); });
window.addEventListener('keydown', (e) => {
  if (state === 'results' && peekId) { if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); closePeek(); } else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); $('peekGarage').click(); } return; }
  if (!e.repeat && state === 'results' && !$('lb').classList.contains('show') && resPage < resPages.length - 1) { e.preventDefault(); nextResPage(); }
}, true);

// Épreuve suivante du Tour du monde (dans la région, puis la région d'après si elle est ouverte)
function nextTourEvent(ev) {
  if (ev.dim) { const all = DESTS.flatMap((d) => d.events), nx = all[all.indexOf(ev) + 1]; return nx && destOpen(prof.profile.tour, DESTS.find((d) => d.id === nx.region)) ? nx : null; }
  if (ev.space) { const all = ASTRES.flatMap((a) => a.events), nx = all[all.indexOf(ev) + 1]; return nx && astreOpen(prof.profile.tour, ASTRES.find((a) => a.id === nx.region)) ? nx : null; }
  const all = REGIONS.flatMap((r) => r.events), i = all.indexOf(ev), nx = all[i + 1];
  return nx && regionOpen(prof.profile.tour, REGIONS.find((r) => r.id === nx.region)) ? nx : null;
}
function resultButtons({ last = true } = {}) {
  // Défi de la semaine (Adrien 15/12) : on reste dans le défi (réessayer, voir le classement), pas de circuit suivant ni de menu du contre-la-montre
  if (lastOpts?.daily && mode === 'tt') return [{ act: 'restart', label: 'Réessayer le défi' }, { act: 'defiBoard', label: 'Classement du défi' }, { act: 'quitMenu', label: 'Menu principal' }];
  const B = [];
  if (champ && !last) B.push({ act: 'nextRace', label: `Course suivante (${champ.idx + 2} sur ${champ.tracks.length})` });
  else if (tourEv) { const nx = nextTourEvent(tourEv); if (nx) B.push({ act: 'nextEv', id: nx.id, label: `Épreuve suivante : ${MODE_NAMES[nx.mode]}` }); }
  else if (careerRun && !champ) {
    const CR = careerRun, maps = careerMaps(CR.mode, CR.L), i = maps.indexOf(track.def.id);
    const nx = [...maps.slice(i + 1), ...maps.slice(0, Math.max(0, i))].find((id) => !mapDone(prof.profile, CR.mode, CR.L, id));
    if (nx) B.push({ act: 'cnext', id: nx, label: `Carte suivante : ${TRACKS[nx].name}` });
  }
  else if (!champ && mode !== 'online') {
    const ids = tracksFor(mode).filter((id) => prof.unlocked('track', id)), nx = ids[(ids.indexOf(track.def.id) + 1) % ids.length];
    if (ids.length > 1 && nx !== track.def.id) B.push({ act: 'nextTrack', id: nx, label: `Circuit suivant : ${TRACKS[nx].name}` });
  }
  if (!(champ && !last)) B.push({ act: 'restart', label: champ ? (champ.endur ? 'Recommencer l’endurance' : 'Recommencer le championnat') : tourEv ? 'Recommencer l’épreuve' : 'Recommencer' });
  if (tourEv) B.push({ act: 'tourRegion', label: tourEv.dim ? 'Ère dimensionnelle' : tourEv.space ? 'Système solaire' : 'Tour du monde' });
  else if (careerRun) B.push({ act: 'careerMenu', label: `Cartes · ${MODE_NAME[careerRun.mode]} ${LEVEL_NAMES[careerRun.L]}` });
  else if (champ && champ.endur && !local) B.push({ act: 'endurMenu', label: 'Menu Endurance' }); // avant : « Menu Championnat », qui ouvrait le Championnat
  else if (champ) B.push({ act: 'champMenu', label: 'Menu Championnat' });
  else B.push({ act: 'modeMenu', label: `Menu ${MODE_NAME[mode] || MODE_NAMES[mode] || 'du mode'}` }); // MODE_NAME connaît aussi Fracas
  B.push({ act: 'quitMenu', label: 'Menu principal' });
  return B;
}
function withGarage(B, unlocks) {
  const car = unlocks.find((u) => u.carId);
  if (car) B.splice(1, 0, { act: 'garageFrom', id: car.carId, label: 'Voir le garage' });
  return B;
}

// Classement de fin : les IA encore en course continuent ; leur temps n'apparaît qu'au moment où elles passent la ligne
function resultRows() {
  return [...R.cars].sort((a, b) => a.place - b.place).map((c) => {
    const best = c.lapTimes.length ? Math.min(...c.lapTimes) : 0;
    const t = c.out ? 'éliminé' : c.finished ? fmt(c.finishTime) : 'en course';
    return `<tr class="${c === me ? 'me' : ''}"><td class="num">${c.place}</td><td>${c.name}</td><td class="num">${best ? fmt(best) : ''}</td><td class="num">${t}</td></tr>`;
  }).join('');
}
let resLive = 0;
// Concours de drift : classement à la meilleure manche (note sur 10, juges et score auto)
function driftResRows(list) {
  const f1 = (v) => (v == null ? '—' : v.toFixed(1).replace('.', ','));
  return '<tr><td class="lbl">#</td><td class="lbl">Pilote</td><td class="lbl">Meilleure note</td><td class="lbl">Juges · auto</td></tr>' + [...list].sort((a, b) => a.place - b.place).map((r) =>
    `<tr class="${r.id === myId ? 'me' : ''}"><td class="num">${r.place}</td><td>${escapeHtml(r.name)}</td><td class="num">${r.best ? f1(r.best.total) + ' / 10' : '—'}</td><td class="num">${r.best ? `${f1(r.best.vote)} · ${f1(r.best.auto)} (${r.best.pts} pts)` : ''}</td></tr>`).join('');
}
function refreshResTable() { if (R && R.drift) { $('resTable').innerHTML = driftResRows(R.cars.map((c) => ({ id: c.id, name: c.name, place: c.place, best: bestOf(R, c.id) }))); return; }
  $('resTable').innerHTML = `<tr><td class="lbl">#</td><td class="lbl">Pilote</td><td class="lbl">Meilleur tour</td><td class="lbl">Temps</td></tr>${resultRows()}`; }
function showResults() {
  if (R && R.mode === 'rush' && mode !== 'online') { showRushResults(); return; }
  refreshResTable();
  clearInterval(resLive);
  resLive = setInterval(() => { if (state !== 'results' || mode === 'online' || !R) { clearInterval(resLive); return; } refreshResTable(); if (R.cars.every((c) => c.finished || c.out)) clearInterval(resLive); }, 400);
  let gain = null, champHtml = '', stars = null;
  const unlocks = [];
  const best = me.lapTimes.length ? Math.min(...me.lapTimes) : 0;
  if (R.rewarded) { setState('results'); return; } // déjà affiché
  R.rewarded = true;
  if (R.drift && !local) { const b = bestOf(R, myId); if (b) Acc.submitScore('drift', DRIFT_TRACK, b.pts); }
  if (mode === 'race' || mode === 'elim' || mode === 'fracas' || mode === 'drift') gain = rewardsForRace(R)[me.id];
  if (mode === 'tt' && ttGain.xp) gain = { lines: [{ label: `Contre-la-montre : ${ttGain.laps} tour${ttGain.laps > 1 ? 's' : ''}`, xp: ttGain.xp, cr: ttGain.cr }], xp: ttGain.xp, cr: ttGain.cr };
  let starsPlace = me.place, last = true;
  if (champ) {
    for (const c of R.cars) { champ.pts[c.id] = (champ.pts[c.id] || 0) + (CHAMP_POINTS[c.place - 1] || 0); champ.names[c.id] = c.name; }
    const order = Object.keys(champ.pts).sort((a, b) => champ.pts[b] - champ.pts[a] || R.cars.find((c) => c.id === a).place - R.cars.find((c) => c.id === b).place);
    last = champ.idx === champ.tracks.length - 1;
    if (champ.endur && champ.L && !local) prof.saveEndur(champ.L, last ? null : { idx: champ.idx + 1, pts: champ.pts, names: champ.names }); // sauvegarde auto après chaque circuit
    if (champ.endur && champ.L && local) saveLocalEndur(champ.L, last ? null : { idx: champ.idx + 1, pts: champ.pts, names: champ.names, n: local.n, cars: champ.def.local.cars }); // écran scindé : sauvegarde à part
    starsPlace = order.indexOf('p1') + 1;
    champHtml = `<table><tr><td class="lbl" colspan="2">${champ.endur ? 'Endurance' : 'Championnat'} · course ${champ.idx + 1} sur ${champ.tracks.length}</td><td class="lbl num">Points</td></tr>` +
      order.map((id, i) => `<tr class="${id === 'p1' ? 'me' : ''}"><td class="num">${i + 1}</td><td>${champ.names[id]}</td><td class="num">${champ.pts[id]}</td></tr>`).join('') + '</table>';
    if (last && gain) {
      const bonus = champBonus(starsPlace);
      if (bonus) gain = { lines: [...gain.lines, { label: `${champ.endur ? 'Endurance' : 'Championnat'} : ${starsPlace}${starsPlace === 1 ? 'er' : 'e'}`, xp: bonus.xp, cr: bonus.cr }], xp: gain.xp + bonus.xp, cr: gain.cr + bonus.cr };
    }
  }
  $('champTable').innerHTML = champHtml;
  // Remise des trophées en fin de championnat
  $('resTrophy').innerHTML = champ && last ? (() => {
    const du = champ.endur ? 'de l’endurance' : 'du championnat', T = [['🏆', 'Champion !', 'gold'], ['🥈', 'Vice-champion', 'silver'], ['🥉', `3e ${du}`, 'bronze']][starsPlace - 1];
    return T ? `<div class="trophy ${T[2]}"><div class="cup">${T[0]}</div><b class="neo">${T[1]}</b><small>${champ.endur ? 'Endurance' : 'Championnat'} · ${champ.pts.p1 || 0} points</small></div>` : `<div class="trophy"><b class="neo">${starsPlace}e ${du}</b><small>${champ.pts.p1 || 0} points · le podium sera pour la prochaine fois</small></div>`;
  })() : '';
  resCelebrate(champ ? (last ? starsPlace : 0) : (mode === 'tt' || (R.drift && !local) ? 0 : me.place));
  if (champ && last) prof.recordResult('champ', starsPlace, R.cars.length);
  else if (!champ && (mode === 'race' || mode === 'elim' || mode === 'fracas')) prof.recordResult(mode === 'fracas' ? 'race' : mode, me.place, R.cars.length);
  if (mode === 'tt' && !tourEv && !lastOpts?.daily && best) stars = { n: ttT.filter((t) => best <= t).length, note: '' };
  if (tourEv && (tourEv.mode !== 'champ' || last)) {
    const n = eventStars(tourEv, { place: starsPlace, bestLap: best }, R.lvl);
    const r = prof.recordStars(tourEv.id, n, R.lvl);
    stars = { n, note: n > r.prev ? (r.prev ? 'nouveau record' : '') : r.prev ? `ton record : ${r.prev}` : '' };
    for (const id of r.fresh) unlocks.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
    if (tourEv.dim) {
      const before = DESTS.filter((d) => destOpen({ ...prof.profile.tour, [tourEv.id]: r.prev }, d)).length;
      for (const d of DESTS.filter((d) => destOpen(prof.profile.tour, d)).slice(before)) unlocks.push({ kind: 'Destination ouverte', name: d.name });
    } else if (tourEv.space) {
      const before = ASTRES.filter((a) => astreOpen({ ...prof.profile.tour, [tourEv.id]: r.prev }, a)).length;
      for (const a of ASTRES.filter((a) => astreOpen(prof.profile.tour, a)).slice(before)) unlocks.push({ kind: 'Astre ouvert', name: a.name });
    } else {
      const before = REGIONS.filter((rg) => totalStars({ ...prof.profile.tour, [tourEv.id]: r.prev }) >= rg.need).length;
      for (const rg of REGIONS.filter((rg) => regionOpen(prof.profile.tour, rg)).slice(before)) unlocks.push({ kind: 'Région ouverte', name: rg.name });
    }
  }
  // Succès du mode au niveau choisi -> voitures (une par mode et par niveau)
  const L = R.lvl || settings.aiLevel || 'intermediaire', keys = [];
  let careerLvlDone = false;
  if (careerRun && !tourEv) {
    // Carrière : la carte (ou la coupe / l'endurance) est réussie ; les 6 cartes du niveau donnent la voiture du mode
    const CR = careerRun, isCh = CR.mode === 'champ' || CR.mode === 'endur';
    const okRun = isCh ? !!(champ && last && starsPlace === 1) : mode === 'tt' ? !!(best && best <= ttT[1]) : me.place === 1 && R.cars.length > 1;
    const wasDone = careerLevelDone(prof.profile, CR.mode, CR.L);
    if (okRun) { const fresh = CR.tracks.filter((id) => !mapDone(prof.profile, CR.mode, CR.L, id)); prof.markDone(CR.tracks.map((id) => cevKey(CR.mode, CR.L, id))); if (fresh.length) unlocks.push({ kind: 'Carte réussie', name: `${careerCount(prof.profile, CR.mode, CR.L)}/${careerMaps(CR.mode, CR.L).length} · ${escapeHtml(TRACKS[fresh[0]]?.name || '')}${fresh.length > 1 ? ` (+${fresh.length - 1})` : ''}` }); }
    // Course : une voiture à la 7e, 14e et 20e épreuve réussie du niveau
    if (isStepMode(CR.mode)) { const cnt = careerCount(prof.profile, CR.mode, CR.L); COURSE_STEPS.forEach((st, k) => { if (cnt >= st) keys.push(`${CR.mode}:${CR.L}:${k + 1}`); }); }
    if (!wasDone && careerLevelDone(prof.profile, CR.mode, CR.L)) {
      careerLvlDone = true; if (CR.mode !== 'race') keys.push(`${CR.mode}:${CR.L}`); keys.push(`full:${CR.mode}:${CR.L}`);
      unlocks.push({ kind: 'Niveau terminé à 100 %', name: `${MODE_NAME[CR.mode]} · ${LEVEL_NAMES[CR.L]}` });
    }
  }
  else if (tourEv) { if (stars && stars.n > 0) keys.push(`tev:${L}:${tourEv.id}`); }
  // Parties libres (hors carrière) : clés free:… pour les succès seulement ; elles ne débloquent plus de voiture
  // (bug 14/12 : une seule victoire libre donnait la voiture qu'on annonce à 7 épreuves de carrière)
  else if (champ) { if (last && starsPlace === 1 && (!champ.endur || R.nAI >= ENDUR_MIN_AI)) { keys.push(champ.endur ? `endur:${champ.L || L}` : `free:champ:${L}`); if (champ.endur) keys.push(`full:endur:${champ.L || L}`); } }
  else if (mode === 'elim' && me.place === 1 && R.cars.length > 1) keys.push(`free:elim:${L}`);
  else if (mode === 'tt' && best && best <= ttT[2]) keys.push(`free:tt:${L}`);
  let won = prof.markDone(keys);
  if (tourEv && keys.length && tourLevelFull(prof.profile, L)) won = won.concat(prof.markDone([`tour:${L}`, `full:tour:${L}`]));
  for (const id of won) unlocks.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
  const g = applyGain(gain);
  unlocks.unshift(...g.unlocks);
  const dBest = R.drift ? bestOf(R, me.id) : null;
  if (R.drift && !local && dBest) { const rec = loadJSON('retrofury.driftBest', null); if (!rec || dBest.total > rec.total) { saveJSON('retrofury.driftBest', { total: dBest.total, pts: dBest.pts }); unlocks.push({ kind: 'Record perso', name: `${dBest.total.toFixed(1).replace('.', ',')} / 10 au concours de drift` }); } }
  const title = R.drift ? (local ? (me.place === 1 ? 'Victoire !' : `Concours : ${me.place}e`) : `Meilleure note : ${dBest ? dBest.total.toFixed(1).replace('.', ',') : '0'} / 10`)
    : mode === 'tt' ? (best ? `Terminé · meilleur tour ${fmt(best)}` : 'Terminé')
    : champ && last ? (starsPlace === 1 ? 'Champion !' : `${champ.endur ? 'Endurance' : 'Championnat'} : ${starsPlace}e`) // même titre qu’en ligne
    : me.place === 1 ? 'Victoire !' : mode === 'elim' ? `Éliminé : ${me.place}e` : `Arrivée : ${me.place}e`;
  unlocks.push(...achUnlocks());
  revealResults({ title, stars, gain: g.html, unlocks, buttons: withGarage(resultButtons({ last }), unlocks) });
  if (lastOpts?.daily && mode === 'tt') showDefiRank();
}

// Qualité automatique : baisse la résolution si l'image ralentit, la remonte sinon. Si ça ne suffit pas, passe au palier
// graphique inférieur (LADDER), gardé pour les prochaines parties sur cet appareil.
let slowWins = 0, floorWins = 0, ratioCeil = Infinity, frameSum = 0;
function autoQuality(dt) {
  if (settings.quality !== 'auto' && !GPU.soft) return;
  // Hors course, la résolution ne bouge jamais : chaque changement réalloue l'image et faisait clignoter
  // des rectangles sombres sur les menus (vidéos d'Adrien 13/12)
  if (state !== 'race' || raceLoading) { frameTimes = []; frameSum = 0; return; }
  frameTimes.push(dt); frameSum += dt;
  // une décision toutes les 45 images, ou après 1,2 s si l'image est très lente (avant : plus de 40 s à 1 img/s)
  if (frameTimes.length < 45 && (frameSum < 1.2 || frameTimes.length < 8)) return;
  // On regarde les images lentes (pas seulement la moyenne) : ce sont elles qu'on ressent comme des saccades.
  const sorted = frameTimes.slice().sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)];
  frameTimes = []; frameSum = 0;
  const cap = ratioCap(), screen = window.devicePixelRatio || 1;
  // rendu logiciel : 30 img/s régulières valent mieux qu'une image floue ; plancher ~0,16 Mpx
  const floor = GPU.soft ? Math.min(cap, Math.sqrt(0.16e6 / Math.max(1, innerWidth * innerHeight))) : Math.min(cap, 0.45);
  const slow = GPU.soft ? 1 / 27 : 1 / 52, bad = GPU.soft ? 1 / 17 : 1 / 35, fast = GPU.soft ? 1 / 45 : 1 / 62;
  const mid = sorted[sorted.length >> 1];
  // palier inférieur : tout de suite si c'est injouable (moins de 22 img/s pendant 3 à 4 s, pas un simple à-coup), sinon au départ suivant (changer les ombres recompile tout = un gel)
  if (!GPU.soft && tier < LADDER.length - 1) {
    if (mid > 1 / 22) { if ((floorWins += 1) >= 3) { floorWins = 0; slowWins = 0; dropTier(mid > 1 / 12 ? 2 : 1, true); return; } }
    else if (p90 > 1 / 45 && pixelRatio <= floor + 0.01) { if ((floorWins += 1) >= 4) { floorWins = 0; dropTier(1, false); } }
    else floorWins = 0;
  }
  // une seule fenêtre lente (chargement, compilation) ne suffit pas : il en faut deux d'affilée
  // Chaque changement de résolution réalloue l'image (petit gel) : on ne remonte jamais jusqu'au niveau qui
  // a ralenti pendant la course (sinon, sur écran 144 Hz, ça montait et redescendait sans arrêt = gels réguliers)
  const top = Math.min(cap, ratioCeil);
  // écran 60 Hz : une image ne peut pas durer moins de 16,7 ms, donc « fluide » = 17,5 ms ; on remonte alors au plus à la taille de l'écran
  const canRise = p90 < fast ? top > pixelRatio + 0.05 : p90 < 1 / 57 && Math.min(top, screen) > pixelRatio + 0.05;
  if (p90 > slow && pixelRatio > floor + 0.005 && (slowWins += 1) >= 2) { slowWins = 0; ratioCeil = pixelRatio - 0.05 * Math.min(1, cap); pixelRatio = Math.max(floor, pixelRatio * (p90 > bad ? 0.75 : 0.88)); qualityTimer = 0; }
  else if (canRise && (qualityTimer += 1) > 12) { slowWins = 0; pixelRatio = Math.min(top, pixelRatio + 0.1); qualityTimer = 0; }
  else { if (p90 <= slow) slowWins = 0; return; }
  freezeTag('résolution');
  renderer.setPixelRatio(pixelRatio); resize();
}

applyQuality();
setupPost();
setState('menu');
let bootOn = true, bootEnd = () => {}; // tant que l'ouverture est là, la manette ne pilote pas le menu caché dessous
frame();
// Ouverture : le jeu se prépare dessous pendant l'animation. Une fois chargé (et l'animation jouée, 1,6 s au moins
// depuis l'ouverture de la page), « Appuie sur une touche » : touche, clic ou bouton de manette pour aller au menu (Adrien 15/12).
{ const boot = $('loading'); let ready = false, gone = false;
  const end = (e) => {
    if (!ready || gone) return; gone = true;
    if (e && e.cancelable) { e.preventDefault(); e.stopPropagation(); }
    clearPresses(); boot.classList.add('out'); bootOn = false; setTimeout(() => boot.remove(), 650);
    removeEventListener('keydown', end, true); removeEventListener('pointerdown', end, true);
  };
  bootEnd = () => end(null);
  setTimeout(() => { ready = true; boot.classList.add('ready'); $('loadMsg').textContent = MOBILE ? 'Touche l’écran' : 'Appuie sur une touche'; }, Math.max(0, 1600 - performance.now()));
  addEventListener('keydown', end, true); addEventListener('pointerdown', end, true); }
// Session gardée : connexion automatique ; sinon écran d'accueil (connexion, compte, invité).
Acc.restore().then((ok) => {
  renderProfile(); renderGarage(); renderAcct();
  if (!ok && state === 'menu') { welcomeView('choice'); setState('welcome'); }
  howtoReady = true;
  if (ok && state === 'menu' && !howtoSeen()) setState('howto');
});
setupGoogle();

// Scène préparée sans figer le menu : shaders compilés en parallèle (compileAsync), puis textures envoyées
// à la carte graphique une par image (avant : renderer.compile synchrone, gel du menu ~2,5 s après le chargement)
async function warmScene(sc, cam) {
  try { await (renderer.compileAsync ? renderer.compileAsync(sc, cam) : Promise.resolve(renderer.compile(sc, cam))); } catch { /* rien */ }
  for (const t of texturesOf(sc)) { if (texReady(t)) continue; renderer.initTexture(t); await new Promise((r) => requestAnimationFrame(r)); }
}
function texturesOf(root) {
  const tex = new Set(), add = (t) => { if (t && t.isTexture && !t.isRenderTargetTexture) tex.add(t); };
  root.traverse((o) => { for (const mt of [].concat(o.material || [])) if (mt) { for (const k in mt) add(mt[k]); if (mt.uniforms) for (const u of Object.values(mt.uniforms)) add(u && u.value); } });
  return tex;
}
const texReady = (t) => { const pr = renderer.properties.get(t); return pr.__webglInit && pr.__version === t.version; };
// Outils de test (seulement avec #debug dans l'adresse)
// Préchargement discret du globe une fois le jeu prêt
// Globe préparé en tâche de fond peu après le chargement (sinon gel à la 1re ouverture du Tour du monde)
// (délai max : sur une machine chargée, le navigateur n'est jamais « au repos » et le globe n'était jamais préparé)
setTimeout(() => (window.requestIdleCallback || ((f) => f()))(() => loadGlobe().then(() => {
  if (globe) return;
  (window.requestIdleCallback || ((f) => setTimeout(f, 0)))(() => { if (globe) return; globe = createGlobe(); globe.resize(innerWidth, innerHeight); warmScene(globe.scene, globe.camera); }, { timeout: 3000 });
}), { timeout: 3000 }), 2500);
if (location.hash === '#debug') window.__rf = { makeThumb: async (id, locked) => { // tools/genthumbs.cjs
  const m = createCarModel(CARS[id].color, { id, custom: locked ? null : customOf({}, id) }); m.noLod = true;
  if (locked) m.root.userData.silhouette = silhouetteMat;
  await Promise.resolve(m.ready).catch(() => {}); if (locked) toSilhouette(m.root);
  const blob = await new Promise((done) => thumbReady.push({ key: '__gen', m, gen: true, done }));
  return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
}, CAR_IDS, carFile: (id) => carFileUrl(id), THREE, revealResults, setState, startRace, prof,
  splitDebug: (trk) => { localSetup.n = 2; localSetup.track = trk; localSetup.ai = 0; localSlots = [{ dev: 'kb', car: 'solstice', ready: true }, { dev: 0, car: 'tempete', ready: true }]; startLocal(); }, get spaceMap() { return spaceMap; }, get scene() { return scene; }, get previewModel() { return previewModel; }, get previewShown() { return previewShown; }, get garageCar() { return garageCar; }, startChamp, get champ() { return champ; }, get renderer() { return renderer; }, get R() { return R; }, get me() { return me; }, get net() { return net; }, showResults, showOnlineResults, get myId() { return myId; }, showPlace, loadTrack, startRace, brain: (s) => createBrain(s, 0), get world() { return world; }, get models() { return models; }, get cam() { return camera; }, get perf() { return { tier, tierNext, ratio: +pixelRatio.toFixed(2), q: qualityName(), eco: ECO.on, worldEco, gpu: GPU.name, post: !!post }; }, dropTier, get track() { return track; }, get pickupFx() { return pickupFx; }, get time() { return time; }, get post() { return post; }, cullProps: (c) => cullProps(c) };

// ---- Compte : accueil, connexion, création ----
function welcomeView(v) {
  $('wChoice').classList.toggle('hidden', v !== 'choice');
  $('wLoginForm').classList.toggle('hidden', v !== 'login');
  $('wRegForm').classList.toggle('hidden', v !== 'register');
  $('wRecForm').classList.toggle('hidden', v !== 'forgot');
  $('wErr').textContent = '';
  const f = v === 'login' ? $('wLoginId') : v === 'register' ? $('wRegName') : v === 'forgot' ? $('wRecId') : null;
  if (f) setTimeout(() => f.focus(), 30);
  updateBackFab();
}
async function afterSignIn(r) {
  if (!r.ok) { $('wErr').textContent = r.err || 'Échec.'; return; }
  renderProfile(); renderGarage();
  if (r.recovery) { $('recCode').textContent = r.recovery; setState('recov'); }
  else setState('menu');
  toast(`Connecté : ${Acc.account.user.name}`);
}
$('wRecForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('wErr').textContent = 'Vérification…';
  afterSignIn(await Acc.recover($('wRecId').value, $('wRecCode').value, $('wRecPw').value));
});
$('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('myAccMsg').textContent = '…';
  const r = await Acc.changePassword($('pwOld').value, $('pwNew').value);
  $('myAccMsg').textContent = r.ok ? 'Mot de passe changé.' : (r.err || 'Échec.');
  if (r.ok) { $('pwOld').value = ''; $('pwNew').value = ''; }
});
$('nameForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('myAccMsg').textContent = '…'; $('myAccMsg').classList.remove('good');
  const old = Acc.account.user?.name, r = await Acc.rename($('nameNew').value.trim());
  if (!r.user) { $('myAccMsg').textContent = r.err || 'Échec.'; return; }
  // Le pseudo des salons en ligne suit le compte s'il était identique (ou vide)
  if (!settings.name || settings.name === old) { settings.name = r.user.name; saveSettings(); }
  $('nameNew').value = r.user.name; renderAcct();
  $('myAccMsg').textContent = `Pseudo changé : ${r.user.name}`; $('myAccMsg').classList.add('good');
});
$('wLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('wErr').textContent = 'Connexion…';
  Acc.setRemember($('wLoginKeep').checked);
  afterSignIn(await Acc.login($('wLoginId').value, $('wLoginPw').value));
});
$('wRegForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('wErr').textContent = 'Création du compte…';
  Acc.setRemember($('wRegKeep').checked);
  afterSignIn(await Acc.register($('wRegName').value, $('wRegEmail').value, $('wRegPw').value));
});
function renderAcct() {
  const u = Acc.account.user;
  $('acct').innerHTML = u ? `<span aria-hidden="true">👤</span><b></b><button data-act="myAcc">Mon compte</button><button class="out" data-act="logout">Se déconnecter</button>` : `<span class="guest">Invité</span><button data-act="signin">Se connecter</button>`;
  if (u) $('acct').querySelector('b').textContent = u.name;
}
// Connexion Google : activée quand le serveur a un identifiant client (GOOGLE_CLIENT_ID).
async function setupGoogle() {
  const c = await Acc.config();
  if (!c.google) return;
  const sc = document.createElement('script');
  sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
  sc.onload = () => {
    window.google.accounts.id.initialize({ client_id: c.google, callback: async (resp) => { $('wErr').textContent = 'Connexion Google…'; afterSignIn(await Acc.loginGoogle(resp.credential)); } });
    window.google.accounts.id.renderButton($('gBtn'), { theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', locale: 'fr' });
  };
  document.head.append(sc);
}

// ---- Amis ----
const escapeHtml = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { if (!t) return 'jamais vu'; const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `vu il y a ${m} min` : m < 1440 ? `vu il y a ${Math.round(m / 60)} h` : `vu il y a ${Math.round(m / 1440)} j`; };
// ---- Amis : bouton en haut à droite, demandes, invitations, notifications ----
const seenReq = new Set();
function updateFrBtn() {
  const inMenus = !['race', 'paused', 'results', 'welcome'].includes(state);
  $('prof').style.display = inMenus && state !== 'tour' && state !== 'space' ? 'flex' : 'none'; // globe : son propre bandeau d'étoiles, pas de chevauchement avec le titre
  $('prof').style.left = $('backFab').style.display === 'block' ? '150px' : '18px';
  // Menu principal : compte en haut à gauche, la barre de niveau juste en dessous
  const acctOn = state === 'menu' && $('backFab').style.display !== 'block'; // pas de compte sous le bouton Retour (Réglages ouverts par-dessus le menu)
  $('acct').style.display = acctOn ? 'flex' : 'none';
  $('prof').style.top = acctOn ? '74px' : '18px';
  const on = Acc.isLoggedIn() && inMenus;
  $('frBtn').style.display = on ? 'block' : 'none';
  $('rkBtn').style.display = on ? 'block' : 'none';
  if (on) $('rkBtn').style.right = 18 + $('frBtn').offsetWidth + 12 + 'px'; // juste à gauche du bouton Amis
  $('frOn').textContent = notif.online ? ` · ${notif.online} en ligne` : '';
  $('frBadge').textContent = notif.requests.length; $('frBadge').style.display = notif.requests.length ? 'inline-block' : 'none';
}
function notify(html, cls = '', actions = [], ttl = 6000) {
  const el = document.createElement('div');
  el.className = 'toast ' + cls; el.innerHTML = html;
  if (actions.length) {
    const tb = document.createElement('div'); tb.className = 'tb';
    for (const a of actions) { const bt = document.createElement('button'); bt.innerHTML = a.label; if (a.primary) bt.className = 'primary'; bt.addEventListener('click', () => { a.run(); close(); }); tb.appendChild(bt); }
    el.appendChild(tb);
  }
  const close = () => { el.remove(); if (inviteToastEl === el) inviteToastEl = null; };
  el.close = close;
  $('toasts').appendChild(el);
  setTimeout(close, ttl);
  return el;
}
function joinInvite(code) {
  if (state === 'race' || state === 'paused') return;
  if (net) { net.close(); net = null; lobby = null; }
  setState('mp'); $('mpCode').value = code;
  if (Acc.isLoggedIn()) $('mpName').value = Acc.account.user.name;
  goOnline(code);
}
function acceptInviteFromKey() { if (inviteToastEl && state !== 'race' && state !== 'paused') { const c = inviteToastEl.dataset.code; inviteToastEl.close(); joinInvite(c); return true; } return false; }
window.addEventListener('keydown', (e) => { if (e.code === 'KeyY' && !e.target.closest?.('input')) acceptInviteFromKey(); });
// Salon : R (clavier) pour se dire prêt / pas prêt
window.addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat && state === 'lobby' && $('lobby').classList.contains('show') && !e.target.closest?.('input,select')) { e.preventDefault(); $(lobbyStep === 3 ? 'lGo' : 'lToCar').click(); } if (e.code === 'KeyP' && !e.repeat && state === 'lobby' && lobbyStep === 3 && !e.target.closest?.('input,select')) { e.preventDefault(); document.querySelector('[data-act=lGarage]').click(); } });
async function answerRequest(name, yes) {
  const r = await (yes ? Acc.acceptFriend(name) : Acc.declineFriend(name));
  notif.requests = notif.requests.filter((x) => x !== name); updateFrBtn();
  if (yes && !r.err) notify(`✓ <b>${escapeHtml(r.name || name)}</b> est maintenant ton ami`, 'ok');
  if ($('friends').classList.contains('show')) renderFriends();
}
async function sendInvite(name, btn) {
  if (!net || !net.code) return;
  const r = await Acc.invite(name, net.code);
  if (btn) { btn.textContent = r.err ? 'Échec' : 'Invité ✓'; btn.disabled = true; }
  if (r.err) notify(escapeHtml(r.err));
}
Acc.setNotifyHandler((r) => {
  notif = r; updateFrBtn();
  for (const n of r.notes || []) {
    if (n.k === 'friend') notify(`✓ <b>${escapeHtml(n.name)}</b> a accepté : vous êtes amis`, 'ok');
    if (n.k === 'defiBeat') { notify(`⚔️ <b>${escapeHtml(n.name)}</b> t’a pris la 1re place du défi de la semaine`, '', [{ label: 'Reprendre la tête', primary: true, run: () => openDefi() }, { label: 'Plus tard', run: () => {} }], 15000); defiTopCache = null; renderDefiBanner(); }
    if (n.k === 'defiWin') { notify(`${DEFI_ICO} Tu es le meilleur de la ${weekLabel(n.week)} ! Trophée unique <b>S${+n.week.split('-')[1]}</b> au garage (stickers) · +${(n.cr || 0).toLocaleString('fr-FR')} crédits`, 'ok', [], 20000); Acc.pushProfileNow?.(); }
    if (n.k === 'watch' && n.key) { streamer.want(n.key, n.name); notify(`👀 <b>${escapeHtml(n.name)}</b> te regarde !`, 'ok', [], 5000); }
    if (n.k === 'invite') {
      if (inviteToastEl) inviteToastEl.close();
      inviteToastEl = notify(`🏁 <b>${escapeHtml(n.name)}</b> t’invite dans son salon`, '', [
        { label: 'Accepter <kbd>Y</kbd> <kbd>X</kbd>', primary: true, run: () => joinInvite(n.code) }, { label: 'Ignorer', run: () => {} }], 25000);
      inviteToastEl.dataset.code = n.code;
    }
  }
  for (const name of r.requests || []) if (!seenReq.has(name)) {
    seenReq.add(name);
    notify(`👋 <b>${escapeHtml(name)}</b> veut être ton ami`, '', [{ label: 'Accepter', primary: true, run: () => answerRequest(name, true) }, { label: 'Plus tard', run: () => {} }], 15000);
  }
  if ($('friends').classList.contains('show') && (r.notes || []).length) renderFriends();
});

// Ce que je fais, pour mes amis (envoyé avec les notifications) : écran du menu, ou mode + carte de la course en cours
const ACT_SCREEN = { garage: 'garage', selCar: 'garage', shop: 'shop', tour: 'tour', space: 'space', dim: 'dim', lobby: 'lobby', career: 'career', lvl: 'career', endLen: 'career', selTrack: 'career', daily: 'career', ranks: 'ranks', opts: 'opts', binds: 'opts', friends: 'friends', stats: 'stats', ach: 'stats' };
function myActivity() {
  if (watching) return { s: 'menu', w: 'watch' };
  if ((state === 'race' || state === 'paused' || state === 'results') && R) {
    const online = mode === 'online';
    const k = local ? 'local' : online ? 'online' : tourEv?.dim ? 'dim' : tourEv?.space ? 'space' : tourEv ? 'tour' : champ ? 'champ' : lastOpts?.daily ? 'defi' : careerRun ? 'career' : null;
    const withAi = (R.nAI || 0) > 0 || k === 'tour' || k === 'career' || k === 'champ';
    return { s: state === 'results' ? 'res' : 'race', m: online ? onlineRankMode || 'race' : mode, t: track.def.id, k, l: withAi && !online ? R.lvl || settings.aiLevel : null };
  }
  return { s: 'menu', w: ACT_SCREEN[state] || 'menu' };
}
Acc.setActivityProvider(myActivity);
const ACT_WHERE = { watch: 'Regarde la course d’un ami', menu: 'Au menu', garage: 'Au garage', shop: 'À la boutique', tour: 'Sur le globe du Tour du monde', space: 'Dans l’ère spatiale', dim: 'Dans l’ère dimensionnelle', lobby: 'Dans un salon', career: 'Choisit une épreuve', ranks: 'Regarde les classements', opts: 'Dans les réglages', friends: 'Regarde ses amis', stats: 'Regarde ses statistiques' };
const ACT_KIND = { local: 'écran partagé', online: 'en ligne', tour: 'Tour du monde', space: 'Ère spatiale', dim: 'Ère dimensionnelle', champ: 'Championnat', defi: 'Défi de la semaine', career: 'Carrière' };
// Ligne « que fait mon ami » : { top : l'action (mode), map : la carte et son pays, tag : le cadre (carrière, niveau…) }
function friendDoing(f) {
  const r = f.room, a = f.act;
  if (r && r.code) {
    const roomMode = r.mode === 'tour' && EVENTS[r.tourEv] ? 'Tour du monde' : r.mode === 'endur' ? `Endurance ${LEVEL_NAMES[r.endurL] || ''}`.trim() : LOBBY_MODES[r.mode] || 'Course';
    const d = r.mode === 'tour' && EVENTS[r.tourEv] ? TRACKS[EVENTS[r.tourEv].track] : TRACKS[r.track];
    return { live: r.state === 'racing', top: `${r.state === 'racing' ? 'En course' : 'Dans un salon'} · ${roomMode}`, map: d, tag: `Salon de ${r.host || '?'} · ${r.n}/${r.max}${r.step ? ` · course ${r.step[0]}/${r.step[1]}` : ''}`, room: r };
  }
  if (!f.online) return null;
  if (a && (a.s === 'race' || a.s === 'res')) {
    const tag = [a.k && ACT_KIND[a.k], a.l && LEVEL_NAMES[a.l]].filter(Boolean).join(' · ');
    return { live: a.s === 'race', top: `${a.s === 'res' ? 'Résultats' : 'En course'} · ${LOBBY_MODES[a.m] || MODE_LABEL[a.m] || 'Course'}`, map: TRACKS[a.t] || null, tag };
  }
  return { live: false, top: a ? ACT_WHERE[a.w] || 'Au menu' : 'En ligne', map: null, tag: '' };
}
const mapLine = (d) => (d ? `${escapeHtml(d.name || '')}${d.region ? ` <span class="frReg">· ${escapeHtml(d.region)}</span>` : ''}` : '');
function friendCardHTML(f, canInvite) {
  const n = escapeHtml(f.name), D = f.mutual ? friendDoing(f) : null, r = D && D.room;
  const st = !f.mutual ? 'pending' : D ? (D.live ? 'live' : 'on') : 'off';
  const status = !f.mutual ? 'Demande envoyée · en attente' : D ? escapeHtml(D.top) : ago(f.seen).replace(/^vu/, 'Vu');
  const joinBtn = r && r.code !== net?.code ? (r.state === 'racing' ? `<button class="primary" data-act="frJoin" data-code="${r.code}">Regarder</button>` : r.n < r.max ? `<button class="primary" data-act="frJoin" data-code="${r.code}">Rejoindre</button>` : '') : '';
  const watchBtn = !r && D && D.live && f.act ? `<button class="primary" data-act="frWatch" data-n="${n}">👀 Regarder</button>` : '';
  const invBtn = canInvite && f.mutual && f.online && !(r && r.code === net?.code) ? `<button class="primary" data-act="frInv" data-n="${n}">Inviter</button>` : '';
  return `<div class="frCard ${st}"><span class="frAv" aria-hidden="true">${escapeHtml((f.name || '?')[0].toUpperCase())}<i></i></span>
    <div class="frTx"><b>${n}</b><span class="frSt">${status}</span>${D && D.map ? `<span class="frMap">${trackSvg(D.map.id)}<span>${mapLine(D.map)}</span></span>` : ''}${D && D.tag ? `<small class="frTag">${escapeHtml(D.tag)}</small>` : ''}</div>
    <div class="frBt">${joinBtn}${watchBtn}${invBtn}<button class="frX" data-act="frDel" data-n="${n}" title="Retirer ${n} de mes amis" aria-label="Retirer ${n}">✕</button></div></div>`;
}
async function renderFriends() {
  const body = $('frBody');
  if (!Acc.isLoggedIn()) { body.innerHTML = '<p class="sub">Crée un compte ou connecte-toi pour ajouter des amis.</p><div class="btns"><button class="primary" data-act="signin">Se connecter</button></div>'; return; }
  body.innerHTML = `<div class="frHead"><p class="sub">Ton pseudo : <b>${escapeHtml(Acc.account.user.name)}</b> <small>(donne-le à tes potes)</small></p>
    <div class="row frAdd"><input id="frName" class="field" maxlength="16" placeholder="Pseudo d’un ami" aria-label="Pseudo d’un ami"><button data-act="frAdd">Ajouter</button></div>
    <p class="err" id="frErr" role="alert"></p></div><div id="frList" class="frList"><p class="sub">Chargement…</p></div>`;
  $('frName').addEventListener('keydown', (e) => { if (e.key === 'Enter') addFriendFromInput(); });
  await refreshFriendList();
}
// Liste seule (rafraîchie toutes les 10 s tant que le panneau est ouvert, sans toucher au champ de saisie)
let frListBusy = false;
async function refreshFriendList() {
  if (frListBusy || !$('frList')) return;
  frListBusy = true; const r = await Acc.friends(); frListBusy = false;
  const el = $('frList'); if (!el || state !== 'friends') return;
  const ae = document.activeElement, foc = ae && el.contains(ae) ? [ae.dataset.act, ae.dataset.n || ae.dataset.code] : null;
  if (r.err) { el.innerHTML = `<p class="err">${escapeHtml(r.err)}</p>`; return; }
  const canInvite = !!(net && net.code && lobby);
  const req = (r.requests || []).map((n) => `<div class="frCard req"><span class="frAv" aria-hidden="true">👋</span><div class="frTx"><b>${escapeHtml(n)}</b><span class="frSt">veut être ton ami</span></div><div class="frBt"><button class="primary" data-act="frAcc" data-n="${escapeHtml(n)}">Accepter</button><button data-act="frDec" data-n="${escapeHtml(n)}">Refuser</button></div></div>`).join('');
  const F = r.friends || [], on = F.filter((f) => f.mutual && f.online), off = F.filter((f) => f.mutual && !f.online), pend = F.filter((f) => !f.mutual);
  on.sort((a, b) => !!friendDoing(b)?.live - !!friendDoing(a)?.live || a.name.localeCompare(b.name));
  off.sort((a, b) => (b.seen || 0) - (a.seen || 0));
  const sec = (title, list) => (list.length ? `<p class="lbl frSec">${title} <span>${list.length}</span></p>${list.map((f) => friendCardHTML(f, canInvite)).join('')}` : '');
  el.innerHTML = (req ? `<p class="lbl frSec">Demandes reçues <span>${r.requests.length}</span></p>${req}` : '')
    + (F.length ? sec('En ligne', on) + sec('Hors ligne', off) + sec('Demandes envoyées', pend)
      : '<p class="sub">Pas encore d’amis. Ajoute-les avec leur pseudo : ils recevront une demande.</p>');
  if (foc) { const b = [...el.querySelectorAll(`[data-act="${foc[0]}"]`)].find((x) => (x.dataset.n || x.dataset.code) === foc[1]); if (b) padFocus(b); }
}
async function addFriendFromInput() {
  const n = $('frName').value.trim(); if (!n) return;
  const r = await Acc.addFriend(n);
  if (r.err) { $('frErr').textContent = r.err; return; }
  if (r.added) notify(`✓ <b>${escapeHtml(r.name)}</b> est maintenant ton ami`, 'ok');
  else notify(`Demande envoyée à <b>${escapeHtml(r.name || n)}</b>`, 'ok');
  renderFriends();
}

// ---- Statistiques ----
function renderStats() {
  const p = prof.profile, st = p.stats || {}, lv = prof.levelProgress();
  const sum = (k) => Object.values(st).reduce((n, m) => n + (m[k] || 0), 0);
  const races = sum('races'), pct = (n, d) => (d ? Math.round((n / d) * 100) + ' %' : '–');
  const cars = Object.keys(CARS).filter((id) => prof.unlocked('car', id)).length;
  const tracks = TRACK_IDS.filter((id) => prof.unlocked('track', id)).length;
  const box = (v, l) => `<div class="stbox"><b>${v}</b><small>${l}</small></div>`;
  const NAMES = { race: 'Course', elim: 'Élimination', champ: 'Championnat', online: 'En ligne' };
  $('stBody').innerHTML = `<h3>Progression</h3><div class="stgrid">
      ${box(`Niv. ${lv.level}`, `${p.xp} XP · encore ${lv.toNext} XP`)}${box(p.credits, 'crédits')}
      ${box(`${totalStars(p.tour)} / ${TOUR_MAX}`, 'étoiles du Tour du monde')}${box(`${cars} / ${Object.keys(CARS).length}`, 'voitures')}
      ${box(`${tracks} / ${TRACK_IDS.length}`, 'circuits')}${box(races, 'courses terminées')}</div>
    <h3>Résultats</h3><div class="stgrid">${box(pct(sum('wins'), races), `de 1res places (${sum('wins')})`)}${box(pct(sum('podiums'), races), `de podiums (${sum('podiums')})`)}</div>
    <table class="lbt" style="margin-top:12px"><tr><td class="lbl">Mode</td><td class="lbl num">Courses</td><td class="lbl num">1re place</td><td class="lbl num">Podium</td></tr>
    ${Object.entries(NAMES).map(([k, n]) => { const m = st[k] || {}; return `<tr><td>${n}</td><td class="num">${m.races || 0}</td><td class="num">${pct(m.wins || 0, m.races)}</td><td class="num">${pct(m.podiums || 0, m.races)}</td></tr>`; }).join('')}</table>
    <p class="sub" style="font-size:13px">Les statistiques comptent à partir d’aujourd’hui (le contre-la-montre n’est pas compté).</p>`;
}

// ---- Classement (bouton à côté de Amis) : un classement par mode, et par carte dans chaque mode ----
const RK_MODES = [['race', 'Course'], ['elim', 'Élimination'], ['tt', 'Contre-la-montre'], ['champ', 'Championnat'], ['endur', 'Endurance'], ['fracas', 'Fracas'], ['rush', 'Heure de pointe'], ['drift', 'Drift'], ['tour', 'Tour du monde']];
const rk = { mode: 'race', sub: '', view: 'world', data: null, subs: {} };
let ranksFrom = 'menu', rkReq = 0;
// Mode du classement pour le tour qui vient d'être bouclé
function rankModeNow() {
  if (mode === 'online') return onlineRankMode;
  if (champ) return champ.endur ? 'endur' : 'champ';
  return mode;
}
const rkSubName = (m, id) => (m === 'rush' || m === 'tour' ? LEVEL_NAMES[id] || id : TRACKS[id]?.name || id);
function openRanks() {
  $('rkModes').innerHTML = RK_MODES.map(([m, n]) => `<button data-act="rkMode" data-m="${m}">${n}</button>`).join('');
  if (!Acc.isLoggedIn()) { $('rkBody').innerHTML = '<p class="sub">Connecte-toi pour voir les classements.</p>'; return; }
  loadRanks();
}
async function loadRanks() {
  for (const b of $('rkModes').querySelectorAll('button')) b.classList.toggle('on', b.dataset.m === rk.mode);
  const m = rk.mode, sub = m === 'drift' ? DRIFT_TRACK : rk.sub, n = ++rkReq;
  $('rkBody').innerHTML = '<p class="sub">Chargement…</p>';
  const d = await Acc.ranks(m, sub);
  if (n !== rkReq) return; // un autre onglet a été choisi entre-temps
  rk.data = d;
  if (!d.err) rk.subs[m] = d.subs;
  drawRanks();
}
function drawRanks() {
  const m = rk.mode, d = rk.data, sel = $('rkSub');
  for (const b of document.querySelectorAll('#ranks .rkView button')) b.classList.toggle('on', b.dataset.v === rk.view);
  // Choix : général du mode, ou une carte (les cartes où quelqu'un a déjà un résultat)
  const subs = [...(rk.subs[m] || [])];
  if (m === 'rush' || m === 'tour') subs.sort((a, b) => LEVEL_IDS.indexOf(a.id) - LEVEL_IDS.indexOf(b.id));
  else subs.sort((a, b) => rkSubName(m, a.id).localeCompare(rkSubName(m, b.id), 'fr'));
  if (rk.sub && !subs.some((x) => x.id === rk.sub)) subs.unshift({ id: rk.sub, n: 0 });
  const tourFr = m === 'tour' && rk.view === 'friends'; // Amis du Tour du monde : tous niveaux confondus, sans choix de niveau
  sel.parentElement.style.display = m === 'drift' || tourFr ? 'none' : '';
  const genName = m === 'tour' ? 'Général · étoiles des 4 niveaux' : m === 'rush' ? 'Général · points de tous les niveaux' : 'Général du mode · points de toutes les cartes';
  sel.innerHTML = `<option value="">${genName}</option>` + subs.map((x) => `<option value="${x.id}">${escapeHtml(rkSubName(m, x.id))}${x.n ? ` · ${x.n} pilote${x.n > 1 ? 's' : ''}` : ''}</option>`).join('');
  sel.value = rk.sub;
  $('rkSubInfo').textContent = m === 'rush' || m === 'tour' ? `${subs.length} niveau${subs.length > 1 ? 'x' : ''} avec des résultats` : subs.length ? `${subs.length} carte${subs.length > 1 ? 's' : ''} avec des résultats` : 'aucune carte encore jouée';
  if (!d) return;
  if (d.err) { $('rkBody').innerHTML = `<p class="err">${escapeHtml(d.err)}</p>`; return; }
  const val = (e) => d.kind === 'time' ? fmt(e.v) : d.kind === 'stars' ? `${e.v} ★` : d.kind === 'pts' ? `${e.v} pts${e.w ? ` · ${e.w} 1re${e.w > 1 ? 's' : ''} place${e.w > 1 ? 's' : ''}` : ''}` : fmtN(e.v);
  const head = { time: 'Meilleur tour', score: m === 'drift' ? 'Meilleur passage (points)' : 'Meilleur score', pts: 'Points', stars: 'Étoiles' }[d.kind];
  const list = rk.view === 'friends' ? d.friends : d.top;
  const row = (e) => `<tr class="${e.me ? 'me' : ''}"><td class="num">${e.rank || '–'}</td><td>${escapeHtml(e.name)}</td><td class="num">${val(e)}</td></tr>`;
  const meLine = d.me && rk.view === 'world' && !(d.me.rank && d.me.rank <= list.length) ? `<tr class="me sep"><td class="num">${d.me.rank || '100+'}</td><td>${escapeHtml(d.me.name)}</td><td class="num">${val(d.me)}</td></tr>` : '';
  const what = tourFr ? 'amis · tous niveaux confondus' : rk.sub || m === 'drift' ? (m === 'rush' || m === 'tour' ? `niveau ${rkSubName(m, rk.sub)}` : rkSubName(m, m === 'drift' ? DRIFT_TRACK : rk.sub)) : m === 'rush' || m === 'tour' ? 'tous les niveaux' : 'toutes les cartes';
  $('rkHead').textContent = `${RK_MODES.find((x) => x[0] === m)[1]} · ${what} · ${tourFr ? d.friends.length : d.count} pilote${(tourFr ? d.friends.length : d.count) > 1 ? 's' : ''}`;
  $('rkBody').innerHTML = list.length || meLine
    ? `<table class="lbt"><tr><td class="lbl num">#</td><td class="lbl">Pilote</td><td class="lbl num">${head}</td></tr>${list.map(row).join('')}${meLine}</table>` +
      (d.kind === 'pts' ? `<p class="sub rkNote">Chaque ${m === 'rush' ? 'niveau' : 'carte'} donne 25, 18, 15, 12, 10, 8, 6, 4, 2 et 1 points aux 10 meilleurs.</p>` : '')
    : `<p class="sub">${rk.view === 'friends' ? 'Aucun ami classé ici pour l’instant.' : 'Personne n’est encore classé ici. À toi de jouer !'}</p>`;
}
$('rkSub').addEventListener('change', () => { rk.sub = $('rkSub').value; loadRanks(); });

// ---- Classements (depuis l'écran de fin) ----
let lbTab = 'me', lbData = null;
const LB_TABS = ['me', 'friends', 'daily'];
function lbStep(d) { if (!$('lb').classList.contains('show')) return false; lbTab = LB_TABS[(LB_TABS.indexOf(lbTab) + d + 3) % 3]; drawLeaderboard(); return true; }
window.addEventListener('keydown', (e) => { if (!$('lb').classList.contains('show')) return; if (e.code === 'KeyQ' || e.code === 'KeyA') lbStep(-1); if (e.code === 'KeyE') lbStep(1); });
async function openLeaderboard() {
  $('lb').classList.add('show'); $('results').classList.add('underLb'); updateBackFab(); // page à part : l'écran de fin est masqué
  const T = R && R.T.def;
  $('lbTrack').textContent = T ? `Meilleurs tours · ${T.name}` : '';
  if (!Acc.isLoggedIn()) { lbData = null; $('lbBody').innerHTML = '<p class="sub">Connecte-toi pour enregistrer tes chronos et voir les classements.</p><div class="btns"><button class="primary" data-act="signin">Se connecter</button></div>'; return; }
  $('lbBody').innerHTML = '<p class="sub">Chargement…</p>';
  lbData = await Acc.leaderboard(T.id);
  drawLeaderboard();
}
function drawLeaderboard() {
  for (const b of document.querySelectorAll('#lb .tabs button')) b.classList.toggle('on', b.dataset.t === lbTab);
  const d = lbData; if (!d) return;
  if (d.err) { $('lbBody').innerHTML = `<p class="err">${escapeHtml(d.err)}</p>`; return; }
  const row = (r, n, t) => `<tr class="${r.me ? 'me' : ''}"><td class="num">${n}</td><td>${escapeHtml(r.name)}</td><td class="num">${t ? fmt(t) : '–'}</td></tr>`;
  if (lbTab === 'me') $('lbBody').innerHTML = `<div class="stgrid">
      <div class="stbox"><b>${d.me.best ? fmt(d.me.best) : '–'}</b><small>ton record sur ce circuit</small></div>
      <div class="stbox"><b>${d.me.dayRank ? d.me.dayRank + (d.me.dayRank === 1 ? 'er' : 'e') : '–'}</b><small>au mondial du jour (${d.me.dayCount} pilotes)${d.me.dayTime ? ' · ' + fmt(d.me.dayTime) : ''}</small></div></div>`;
  if (lbTab === 'friends') $('lbBody').innerHTML = d.friends.length > 1 ? `<table class="lbt">${d.friends.map((f, i) => row(f, f.t ? i + 1 : '', f.t)).join('')}</table>` : '<p class="sub">Aucun ami n’a encore de chrono ici. Ajoute des amis depuis le menu.</p>';
  if (lbTab === 'daily') $('lbBody').innerHTML = d.daily.length ? `<table class="lbt">${d.daily.map((e) => row(e, e.rank, e.t)).join('')}</table><p class="sub" style="font-size:13px">Remis à zéro chaque jour à 1 h (heure de Paris).</p>` : '<p class="sub">Personne n’a encore roulé ici aujourd’hui.</p>';
}

// ---- Succès et jauges de progression ----
function achUnlocks() {
  const lv0 = prof.levelProgress().level, got = prof.claimAchievements();
  const out = got.map((a) => ({ kind: `Succès · ${[a.xp ? `+${a.xp} XP` : '', a.cr ? `+${a.cr} crédits` : ''].filter(Boolean).join(', ')}`, name: a.name }));
  if (got.length) { // les succès versent XP et crédits : barre du haut à jour tout de suite (avant : seulement au retour au menu)
    const lv1 = prof.levelProgress().level; if (lv1 > lv0) out.push({ kind: 'Niveau supérieur', name: `Niveau ${lv1}` });
    renderProfile();
  }
  return out;
}
function renderAch() {
  const p = prof.profile, done = ACHIEVEMENTS.filter((a) => p.ach?.[a.id]);
  $('achHead').textContent = `${done.length} sur ${ACHIEVEMENTS.length} · ${done.reduce((s, a) => s + a.xp, 0).toLocaleString('fr-FR')} XP et ${done.reduce((s, a) => s + a.cr, 0).toLocaleString('fr-FR')} crédits gagnés`;
  const rows = [...ACHIEVEMENTS].sort((a, b) => (+!!p.ach?.[a.id]) - (+!!p.ach?.[b.id]));
  $('achList').innerHTML = rows.map((a) => {
    const ok = !!p.ach?.[a.id], v = achProgress(p, a);
    return `<div class="arow ${ok ? 'done' : ''}"><span class="ic">${ok ? '🏆' : '🔒'}</span><span class="tx"><b>${a.name}</b><small>${a.desc}${ok ? '' : ` · ${v} / ${a.goal}`}</small>${ok ? '' : `<span class="pg"><i style="width:${(100 * v / a.goal).toFixed(0)}%"></i></span>`}</span><span class="rw">${a.xp ? `+${a.xp} XP<br>` : ''}+${a.cr} cr</span></div>`;
  }).join('');
}
// Jauge « batterie » à côté de chaque mode hors ligne
// Un seul bouton pour les trois étapes (Adrien 16/12) : Tour du monde → Ère spatiale → Ère dimensionnelle.
// Il mène à l'étape la plus lointaine ouverte ; on passe ensuite de l'une à l'autre (clic sur la Terre, dézoom…).
function eraTop() { return dimUnlocked() ? 'dim' : spaceUnlocked() ? 'space' : 'tour'; }
function openEra() {
  champ = null; tourEv = null; tourCountry = null; careerRun = null; if (R) clearRaceModels();
  const top = eraTop();
  if (top === 'dim') setState('dim'); else if (top === 'space') setState('space'); else setState('tour');
}
function renderEraBtn() {
  const b = $('bEra'), top = eraTop(), P = prof.profile, E = P.tourL?.[ERA_L];
  const [name, sub, f] = top === 'dim' ? ['Ère dimensionnelle', 'Oort, Proxima, Nébuleuse, Pulsar, Horizon Noir · dézoome vers le système solaire', dimStars(E) / DIM_MAX]
    : top === 'space' ? ['Ère spatiale', 'Lune, Mars, Saturne, Jupiter, Soleil · clic sur la Terre pour le Tour du monde', spaceStars(E) / SPACE_MAX]
    : ['Tour du monde', '20 pays à conquérir', modeProgress(P, 'tour')];
  const pc = Math.floor(Math.max(0, Math.min(1, f)) * 100);
  b.innerHTML = `${name}<small>${sub}</small><span class="bat"><span class="cell"><i style="width:${Math.max(3, pc)}%;background:hsl(${Math.round(f * 120)},80%,52%)"></i></span><span>${pc} %</span></span>`;
}
// ---- Ère dimensionnelle (Adrien 15/12) : 5 destinations × 3 épreuves, ouverte quand l'ère spatiale est à 100 % dans un niveau ----
const dimUnlocked = () => dimOpen(prof.profile) || location.hash === '#debug' || localStorage.getItem('retrofury.dim') === '1';
const DEST_COL = { oort: '#8fe4ff', proxima: '#ff5a2a', nebuleuse: '#ff7ad8', pulsar: '#4aa8ff', horizon: '#ffb43a' };
// Le Reflet : ton meilleur tour sur la carte (toutes voitures confondues ; chaque meilleur tour est gardé comme fantôme, quel que soit le mode) − 3 %.
// Sans record, il prend le chrono or du contre-la-montre du niveau.
function refletBest(ev) {
  let best = Infinity;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(`retrofury.ghost.${ev.track}.`)) { const g = loadJSON(k, null); if (g && g.time > 0) best = Math.min(best, g.time); } } } catch {}
  return best;
}
function refletPace(ev) {
  const b = refletBest(ev);
  if (b < Infinity) return +(b * REFLET_GAP).toFixed(2);
  const gold = ttTargets(ev.track)[2] * (TT_LEVEL_K[settings.aiLevel || 'intermediaire'] || 1);
  return +(gold * REFLET_GAP).toFixed(2);
}
function renderDestPop(d) {
  const T = prof.profile.tour, open = destOpen(T, d), got = destStars(T, d), i = DESTS.indexOf(d);
  $('spRegion').textContent = `Destination ${i + 1} sur ${DESTS.length} · vitesse ×${String(d.speed).replace('.', ',')}`;
  $('spName').textContent = d.name;
  $('spSum').textContent = open ? `★ ${got} étoiles sur ${d.events.length * 3} · ${d.rule}` : `🔒 Il te faut ${d.need} étoiles dimensionnelles pour l’ouvrir (tu en as ${dimStars(T)}).`;
  $('spEvents').innerHTML = d.events.map((e) => {
    const extra = e.reflet ? (refletBest(e) < Infinity ? `Il vise ${fmt(refletPace(e))} au tour` : 'Ton meilleur tour − 3 %') + ' · titre « Passeur de Faille »' : e.duel ? `Duel · ${e.guard.desc} · peau « ${FINISHES.find((f) => f.dest === e.region)?.name} »` : e.mode === 'tt' ? `Or : ${fmt(+(e.targets[2] * (TT_LEVEL_K[ERA_L] || 1)).toFixed(2))}` : e.mode === 'elim' ? elimLabel(e) : `${e.laps} tours${e.cars ? ` · ${e.cars} voitures` : ''}`;
    const title = e.reflet ? 'Boss : le Reflet' : e.duel ? `Gardien : ${e.guard.name}` : MODE_NAMES[e.mode];
    return `<button data-act="dimEv" data-id="${e.id}" class="${e.duel ? 'duel' : ''}" ${open ? '' : 'disabled'}><b>${title}</b>${e.name}<br><small>${extra}</small><div class="st">${starTxt(starsOf(T, e.id))}</div></button>`;
  }).join('');
}
function renderModeBars() {
  for (const b of document.querySelectorAll('#offline .btns button[data-act]')) {
    const m = b.dataset.act; if (!MODE_ACTS.includes(m) || m === 'ere' || m === 'dim') continue; // Fracas a aussi sa carrière (20 × 3) : jauge comme les autres
    const f = Math.max(0, Math.min(1, modeProgress(prof.profile, m))), pc = Math.floor(f * 100); // floor : 100 % seulement quand tout est fait
    const col = `hsl(${Math.round(f * 120)},80%,52%)`;
    let bat = b.querySelector('.bat');
    if (!bat) { bat = document.createElement('span'); bat.className = 'bat'; b.appendChild(bat); }
    bat.innerHTML = `<span class="cell"><i style="width:${Math.max(3, pc)}%;background:${col}"></i></span><span>${pc} %</span>`;
  }
}

function endDur(n) { const m = Math.round(n * 2.5); return m < 60 ? `≈ ${m} min` : `≈ ${Math.floor(m / 60)} h${m % 60 >= 10 ? ' ' + String(Math.round((m % 60) / 5) * 5).padStart(2, '0') : ''}`; }
function renderEndLen() {
  const L = settings.aiLevel || 'debutant', tr = endurTracks(L), sv = (prof.profile.endur || {})[L];
  $('endTitle').textContent = `Endurance · ${LEVEL_NAMES[L]}`;
  $('endInfo').textContent = `${tr.length} circuits enchaînés, toujours les mêmes et dans le même ordre (${endDur(tr.length)}). 2 tours chacun, points selon la place. Sauvegarde après chaque circuit.`;
  $('endList').innerHTML = (sv ? `<button class="primary" data-act="endGo" data-r="1">Reprendre<small>Circuit ${sv.idx + 1} sur ${tr.length} · ${escapeHtml(TRACKS[tr[sv.idx]]?.name || '')} · ${sv.pts.p1 || 0} points</small></button>` : '')
    + `<button class="${sv ? '' : 'primary'}" data-act="endGo">${sv ? 'Recommencer depuis le début' : 'Commencer'}<small>${escapeHtml(TRACKS[tr[0]]?.name || '')} en premier</small></button>`;
  $('endMaps').innerHTML = tr.map((id, k) => `<li class="${sv && k < sv.idx ? 'done' : ''}">${k + 1}. ${escapeHtml(TRACKS[id]?.name || id)}</li>`).join('');
}
let endurResume = null;

// ---- Mode Fracas : circulation, barils, explosions, épaves ----
const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.2, 10), barrelMat = new THREE.MeshLambertMaterial({ color: 0xd62828, emissive: 0x330000 });
const stripeMat = new THREE.MeshLambertMaterial({ color: 0xffd23f });
const boomGeo = new THREE.SphereGeometry(1, 14, 10);
const TRAFFIC_COLORS = [0x9aa5b1, 0x5c677d, 0xe9ecef, 0x6c757d, 0xadb5bd, 0x495057];
function setupFracasView() {
  clearFracasView();
  if (R && R.mode === 'rush') { fx = { traffic: [], barrels: [], booms: [], rush: createTrafficView(scene) }; fx.rush.setNight(world.roadNight ?? 0.5); return; }
  if (!R || !R.traffic) return;
  fx = { traffic: [], barrels: [], booms: [] };
  R.traffic.forEach((o, i) => { const md = createCarModel(TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], { id: i % 2 ? 'comete' : 'kodiak' }); scene.add(md.root); fx.traffic.push(md); });
  for (const b of R.barrels) {
    const g = new THREE.Group(); const m = new THREE.Mesh(barrelGeo, barrelMat); m.position.y = 0.6; g.add(m);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.18, 10), stripeMat); st.position.y = 0.75; g.add(st);
    g.position.set(b.x, hAt(b.x, b.z), b.z); scene.add(g); fx.barrels.push(g);
  }
}
function clearFracasView() {
  if (!fx) return;
  if (fx.rush) fx.rush.dispose();
  for (const md of fx.traffic) { scene.remove(md.root); disposeCarModel(md); }
  for (const g of fx.barrels) scene.remove(g);
  for (const b of fx.booms) scene.remove(b.m);
  fx = null;
}
function boom(x, z, big = true) {
  if (!fx) return;
  const m = new THREE.Mesh(boomGeo, new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0.9 }));
  m.position.set(x, 1 + hAt(x, z), z); scene.add(m); fx.booms.push({ m, t: 0, big });
  for (let i = 0; i < 14; i++) smoke.emit(x + (Math.random() - 0.5) * 2, 0.8 + hAt(x, z), z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 3.5);
  audio.sfx('hit', big ? 1 : 0.6);
}

// ---------- Heure de pointe : autoroute 6 voies, éviter la circulation (src/shared/rush.js) ----------
const AMB_NAME = { jour: 'Plein jour', couchant: 'Coucher de soleil', nuit: 'De nuit', pluie: 'Sous la pluie' };
const RUSH_LEVELS_UI = RUSH_LIDS; // Débutant, Intermédiaire, Expert
const fmtN = (n) => Math.round(n).toLocaleString('fr-FR');
function rushEvOf(L, n) {
  const ev = n ? (RUSH_CAREER[L] || RUSH_CAREER.debutant)[n - 1] : null;
  const amb = ev ? ev.amb : 'couchant';
  return { ...(ev || { n: 0 }), amb, w: amb === 'pluie' ? 'rain' : amb };
}
const rushBest = () => loadJSON('rf_rushBest', {});
function openRushLevel() {
  $('lvlMode').textContent = 'Heure de pointe';
  $('lvlList').innerHTML = RUSH_LEVELS_UI.map((l) => {
    const n = rushCount(prof.profile, l), rec = rushBest()[l];
    return `<button data-act="lvl" data-l="${l}" class="${l === (settings.aiLevel || 'debutant') ? 'primary' : ''}">${LEVEL_NAMES[l]} <small class="prize">${n}/20 épreuves${rec ? ` · record ${fmtN(rec)} pts` : ''}</small><small>${{ debutant: 'Circulation fluide, vitesse mini douce', intermediaire: 'Ça se resserre, vitesse mini plus haute', expert: 'Bouchons à 200 km/h, aucune erreur permise' }[l]}</small><small class="prize">${(prof.profile.done || {})[`full:rush:${l}`] ? '✓ ' + carNameHTML(RUSH_CARS[l]) + ' gagnée' : '🔒 À gagner à 20/20 : ' + carNameHTML(RUSH_CARS[l])}</small></button>`;
  }).join('');
  if (!RUSH_LEVELS_UI.includes(settings.aiLevel)) { settings.aiLevel = 'debutant'; }
  setState('lvl');
}
function renderRushCareer() {
  const L = RUSH_LEVELS_UI.includes(settings.aiLevel) ? settings.aiLevel : 'debutant', P = prof.profile, n = rushCount(P, L);
  $('crMode').textContent = `Heure de pointe · ${LEVEL_NAMES[L]}`;
  $('crProg').innerHTML = `<b>${n}/20</b> · Réussis l’objectif de chaque épreuve. Circulation à contresens : un choc de face et c’est fini, un choc de côté te fait rebondir ! La voiture du niveau se gagne à 20/20.`;
  $('crGrid').classList.add('rushGrid'); $('crGrid').classList.remove('fewGrid'); $('career').querySelector('h2').textContent = 'Choisis l’épreuve';
  $('crGrid').innerHTML = RUSH_CAREER[L].map((e) => { const ok = !!(P.done || {})[rushKey(L, e.n)]; return `<button class="cmap${ok ? ' done' : ''}" data-act="rushEv" data-n="${e.n}">${ok ? '<span class="ok">✓</span>' : ''}<span class="rnum">${e.n}</span><b>${rushGoalText(e)}</b><small class="rgoal">${AMB_NAME[e.amb]}</small></button>`; }).join('');
  $('crFoot').innerHTML = `<button data-act="rushFree">Partie libre (sans objectif)</button>`;
  const first = (crLast && $('crGrid').querySelector(`[data-act=rushEv][data-n="${crLast}"]`)) || $('crGrid').querySelector('button[data-act]'); if (first) padFocus(first);
}
function startRush(L, n) { const ev = rushEvOf(L, n); startRace('rush', { track: 'pointe', weather: ev.w, rushL: L }); }

function rushHud(view) {
  const c = view || me, ev = careerRun && careerRun.n ? rushEvOf(careerRun.L, careerRun.n) : null;
  setHUD('rScore', fmtN(c.score || 0));
  const cb = $('rCombo'); cb.firstElementChild.textContent = `×${c.combo || 1}`; cb.classList.toggle('hot', (c.combo || 1) >= 4);
  cb.querySelector('u').style.width = ((c.comboT || 0) / COMBO_TIME * 100).toFixed(1) + '%';
  setHUD('rDist', `${((c.dist || 0) / 1000).toFixed(1).replace('.', ',')} km`);
  const vm = rushVmin(c); setHUD('rVmin', vm > 0 ? `${Math.round(vm * 3.6)} km/h` : R.t < 4 ? 'départ' : '–');
  const rec = mode === 'online' ? 0 : rushBest()[R.rushL] || 0; setHUD('rRec', rec ? `Record : ${fmtN(rec)}` : '');
  $('rGoalL').style.display = $('rGoal').style.display = ev ? '' : 'none';
  if (ev) { const ok = rushGoalMet(ev, c); setHUD('rGoal', (ok ? '✓ ' : '') + rushGoalText(ev)); $('rGoal').classList.toggle('ok', ok); }
  if (mode === 'online') { $('rGoalL').style.display = ''; $('rGoal').style.display = ''; setHUD('rGoal', `${ord(c.place)} / ${R.cars.length} · ${R.cars.filter((x) => !x.crashed).length} en piste`, true); $('rGoalL').textContent = 'Classement'; } else $('rGoalL').textContent = 'Objectif';
}
let rPopT = 0;
function rushPop(txt, close) { const el = $('rPop'); el.textContent = txt; el.classList.toggle('close', !!close); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(rPopT); rPopT = setTimeout(() => el.classList.remove('show'), 950); }
function rushEvent(ev) {
  const mine = ev.car === myId;
  if (ev.type === 'near' && mine) { rushPop(`${ev.close ? 'DE JUSTESSE' : 'FRÔLÉ'} +${ev.pts}${ev.combo > 1 ? `  ×${ev.combo}` : ''}`, ev.close); audio.sfx(ev.close ? 'best' : 'pickup'); }
  if (ev.type === 'bump') { // accrochage par le côté (Adrien 14/12 : rebond, pas d'accident)
    const c = R.cars.find((x) => x.id === ev.car);
    // en ligne, la physique tourne sur le serveur : on recrée la trace du choc pour l'animation (étincelles, caisse qui tangue)
    if (c && mode === 'online') { c.jx = (c.jx || 0) + ev.sgn * ev.k; c.jz = c.jz || 0; c.jk = Math.max(c.jk || 0, ev.k); c.jpx = ev.px; c.jpz = ev.pz; }
    if (mine) { shake = Math.max(shake, 0.35); audio.sfx('scrape'); if (mode === 'online' || !(me.jk > 3.5)) audio.sfx('hit'); }
  }
  if (ev.type === 'palier' && mine) { toast(`Palier ${ev.n} · ${ev.vmin} km/h minimum`, 'good'); audio.sfx('lap'); }
  if (ev.type === 'crash') {
    for (let i = 0; i < 16; i++) smoke.emit(ev.x + (Math.random() - 0.5) * 2, 0.8, ev.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 3.2);
    const c = R.cars.find((x) => x.id === ev.car);
    if (c) { c.crashed = true; c.finished = true; c.finishTime = R.t; }
    if (mine) {
      audio.sfx('hit', 1); shake = 0.9; showBanner('Accident !', '#ff5a3c');
      if (mode !== 'online') finishShownAt = R.t;
      else { const alive = R.cars.filter((x) => !x.crashed && x !== me); if (alive.length) { spectating = true; specIdx = 0; toast('Accident ! Tu regardes les autres (← →)', 'bad'); } }
    } else { audio.sfx('hit', 0.6); toast(`${c ? c.name : 'Un pilote'} s’est crashé · ${fmtN(ev.score || 0)} pts`); }
  }
}
function renderRush(dt) {
  if (!fx || !fx.rush) return;
  fx.rush.update(R.traffic, camera.position.z, time, dt);
  R.cars.forEach((c, i) => {
    const md = models[i]; if (!md) return;
    const t = c.crashed ? R.t - (c.finishTime || R.t) : -1;
    if (t >= 0) {
      const amp = Math.exp(-1.8 * t);
      md.root.rotation.z = 0.36 * amp * Math.sin(11 * t); md.root.rotation.x = -0.14 * amp * Math.cos(9 * t);
      md.root.position.y += 0.3 * amp * Math.abs(Math.sin(8 * t));
      if (t < 1.5 && Math.random() < 0.5) smoke.emit(c.x + (Math.random() - 0.5) * 1.5, 0.6, c.z + (Math.random() - 0.5) * 1.5, c.vx * 0.3, c.vz * 0.3, 1.6);
    } else { md.root.rotation.x = 0; md.root.rotation.z = 0; }
  });
}
function showRushResults() {
  if (R.rewarded) { setState('results'); return; }
  R.rewarded = true;
  const L = R.rushL || 'debutant', ev = careerRun && careerRun.n ? rushEvOf(careerRun.L, careerRun.n) : null, ok = !!(ev && rushGoalMet(ev, me));
  const unlocks = [], keys = [];
  const all = rushBest(), prevRec = all[L] || 0, rec = me.score > prevRec;
  if (!local) Acc.submitScore('rush', L, me.score);
  if (rec) { all[L] = me.score; saveJSON('rf_rushBest', all); }
  if (ok) {
    const before = rushCount(prof.profile, L), was = !!(prof.profile.done || {})[rushKey(L, ev.n)];
    prof.markDone([rushKey(L, ev.n)]);
    const cnt = rushCount(prof.profile, L);
    if (!was) unlocks.push({ kind: 'Épreuve réussie', name: `${cnt}/20 · ${rushGoalText(ev)}` });
    if (before < 20 && cnt >= 20) { keys.push(`rush:${L}`, `full:rush:${L}`); unlocks.push({ kind: 'Niveau terminé à 100 %', name: `Heure de pointe · ${LEVEL_NAMES[L]}` }); }
  }
  for (const id of prof.markDone(keys)) unlocks.push({ kind: 'Voiture gagnée', name: carNameHTML(id), carId: id });
  const g = applyGain(rushGain(me, ok));
  unlocks.unshift(...g.unlocks);
  unlocks.push(...achUnlocks());
  $('champTable').innerHTML = ''; $('resTrophy').innerHTML = '';
  const row = (a, b, cls = '') => `<tr class="${cls}"><td>${a}</td><td class="num" style="text-align:right">${b}</td></tr>`;
  $('resTable').innerHTML = `<tr><td class="lbl" colspan="2">Heure de pointe · ${LEVEL_NAMES[L]}${ev ? ` · épreuve ${ev.n}` : ''}</td></tr>`
    + row('Score', fmtN(me.score), 'me') + row('Distance', `${(me.dist / 1000).toFixed(2).replace('.', ',')} km`) + row('Frôlements', me.near)
    + row('Combo max', `×${me.bestCombo}`) + row('Record', rec ? `${fmtN(me.score)} · nouveau !` : fmtN(prevRec))
    + (ev ? row('Objectif', `${rushGoalText(ev)} ${ok ? '✓' : '✗'}`, ok ? 'me' : '') : '');
  resCelebrate(ok || rec ? 1 : 0);
  const B = [];
  if (ev) { const nx = RUSH_CAREER[L].find((e) => e.n > ev.n && !(prof.profile.done || {})[rushKey(L, e.n)]) || RUSH_CAREER[L].find((e) => !(prof.profile.done || {})[rushKey(L, e.n)]);
    if (ok && nx && nx.n !== ev.n) B.push({ act: 'rushNext', id: nx.n, label: `Épreuve suivante : ${rushGoalText(nx)}` }); }
  B.push({ act: 'restart', label: ok || !ev ? 'Rejouer' : 'Réessayer' });
  B.push({ act: 'careerMenu', label: `Épreuves · ${LEVEL_NAMES[L]}` });
  B.push({ act: 'quitMenu', label: 'Menu principal' });
  const title = ev ? (ok ? 'Objectif réussi !' : 'Objectif manqué') : rec ? 'Nouveau record !' : 'Accident !';
  revealResults({ title, stars: null, gain: g.html, unlocks, buttons: withGarage(B, unlocks) });
}
function renderFracas(dt) {
  if (!fx) return;
  R.traffic.forEach((o, i) => { const md = fx.traffic[i]; if (!md) return; md.root.rotation.y = o.h; seat(md.root, o.x, o.z, o.h); animateCar(md, o, 24, dt, time); });
  R.barrels.forEach((b, i) => { fx.barrels[i].visible = b.alive; });
  for (const b of fx.booms) { b.t += dt; const k = b.t / 0.6; b.m.scale.setScalar((b.big ? 6 : 4) * Math.min(1, k * 1.6)); b.m.material.opacity = Math.max(0, 0.9 * (1 - k)); }
  fx.booms = fx.booms.filter((b) => { if (b.t > 0.6) { scene.remove(b.m); return false; } return true; });
  // épaves : voiture retournée et assombrie
  R.cars.forEach((c, i) => {
    const md = models[i]; if (!md) return;
    // épave : la caisse tangue fort au choc puis se repose (plus de voiture retournée), fumée au début
    const t = c.wreck > 0 ? 2.5 - c.wreck : -1;
    if (t >= 0) {
      const amp = Math.exp(-2.2 * t);
      md.root.rotation.z = 0.32 * amp * Math.sin(11 * t); md.root.rotation.x = -0.12 * amp * Math.cos(9 * t);
      md.root.position.y += 0.25 * amp * Math.abs(Math.sin(8 * t));
      if (t < 1.2 && Math.random() < 0.5) smoke.emit(c.x + (Math.random() - 0.5) * 1.5, 0.6 + hAt(c.x, c.z), c.z + (Math.random() - 0.5) * 1.5, c.vx * 0.3, c.vz * 0.3, 1.6);
    } else { md.root.rotation.x = 0; md.root.rotation.z = 0; }
    md.root.visible = !(c.safe > 0) || Math.floor(time * 10) % 2 === 0; // clignote pendant l'invulnérabilité
  });
}
document.addEventListener('pointerdown', () => padFocus(null));

// Précharge les modèles 3D des voitures et des jantes dès l'ouverture du jeu (évite l'attente au départ d'une course)
setTimeout(async () => {
  const [A, Mo] = await Promise.all([import('./assets.js'), import('./models.js')]);
  // une texture envoyée à la carte graphique à la fois, quand le navigateur est libre : plus d'à-coup au premier affichage en course
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 50));
  const upload = (root) => root.traverse((m) => { if (!m.isMesh) return; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) { const t = m.material?.[k]; if (t && !t.userData.up) { t.userData.up = 1; idle(() => renderer.initTexture(t)); } } });
  // Seulement la voiture choisie et les jantes : précharger les 25 voitures saturait la mémoire graphique
  // (≈1,7 Go de textures), Chrome n'arrivait plus à dessiner certaines zones des menus (rectangles noirs, 13/12)
  const mine = Mo.CAR_MODELS[settings.car] || Mo.CAR_MODELS[String(settings.car).replace(/_s?x?$/, '')];
  for (const spec of [mine, ...Object.values(Mo.RIMS)]) if (spec && spec.url) A.loadGLB(spec.url).then(upload).catch(() => {});
}, 300);

// ---------- Partie locale : 2 ou 4 joueurs en écran scindé (manettes, clavier + souris) ----------
const LOCAL_COLORS = [null, 0x3a86ff, 0x2ec4b6, 0xffc93c];
let localSetup = { n: 2, cars: [settings.car, 'tempete', 'lynx', 'solstice'], track: null, ai: 0, mode: 'race' };
// Endurance en écran scindé : niveaux ouverts selon la progression du joueur 1 (l'hôte), sauvegarde après chaque circuit
const LOCAL_ENDUR_KEY = 'retrofury.endurLocal.v1';
const localEndurSaves = () => { try { return JSON.parse(localStorage.getItem(LOCAL_ENDUR_KEY)) || {}; } catch { return {}; } };
function saveLocalEndur(L, run) { const all = localEndurSaves(); if (run) all[L] = run; else delete all[L]; try { localStorage.setItem(LOCAL_ENDUR_KEY, JSON.stringify(all)); } catch {} }
const endurOpen = (done, L) => LEVEL_IDS.includes(L); // Adrien 13/12 : tous les niveaux ouverts
// Salon local : chaque joueur rejoint avec SON appareil (manette, moitié gauche ou droite du clavier),
// choisit sa voiture et se déclare prêt ; départ automatique quand tout le monde est prêt.
let localSlots = [], locCur = -1, locCount = 0, locMsgTxt = '';
const locPrev = new Map(); // boutons / stick de chaque manette à l'image précédente
const kbSlots = () => localSlots.filter((s) => typeof s.dev === 'string');
const devLabel = (d) => (typeof d === 'number' ? 'Manette ' + (d + 1) : kbSlots().length < 2 ? 'Clavier' : d === 'kbL' ? 'Clavier gauche' : 'Clavier droit');
const devHelp = (d) => (typeof d === 'number' ? 'Stick ou croix · gâchettes gaz / frein · Croix drift · Carré boost' : KB_HELP[kbSlots().length < 2 ? 'kb' : d]);
// Appareils réels de la course : un seul joueur au clavier = clavier complet + souris
const slotDevs = () => localSlots.map((s) => (typeof s.dev === 'string' && kbSlots().length < 2 ? 'kb' : s.dev));
// Deux étapes (refonte 14/12, choix d'Adrien) : 0 = mode + joueurs (le joueur 1 règle, chacun rejoint et peut se connecter
// à SON compte), 1 = garage en écran scindé (voiture 3D qui tourne par joueur, textures 1024) ; Croix = valider sa voiture
// (= prêt), départ automatique 3 s après que tout le monde a validé.
const LOC_GUEST = { xp: 0, owned: { car: [], track: [] }, tour: {}, done: {}, stats: {} }; // invité : voitures d'un profil neuf
const slotName = (s, i) => (i === 0 ? (Acc.account.user?.name || settings.name || 'Joueur 1') : s.acc ? s.acc.name : `Invité ${i + 1}`);
const slotKind = (s, i) => (i === 0 ? (Acc.isLoggedIn() ? 'Compte du PC' : 'Profil du PC') : s.acc ? 'Compte connecté' : 'Invité');
const slotProfile = (s, i) => (i === 0 ? prof.profile : s && s.acc ? s.acc.profile || LOC_GUEST : LOC_GUEST);
// Voitures de CE joueur : joueur 1 = profil du PC ; autres = leur compte, sinon voitures de départ
const slotCars = (s, i) => CAR_IDS.filter((id) => (i === 0 ? prof.unlocked('car', id) : isUnlocked(slotProfile(s, i), 'car', id)));
const localOwns = (i, id) => slotCars(localSlots[i], i).includes(id);
const locColor = (i) => '#' + (LOCAL_COLORS[i] ?? 0xff4fb8).toString(16).padStart(6, '0');
function localRows() { // lignes réglables par le joueur 1 (haut/bas pour choisir, gauche/droite pour changer)
  const en = localSetup.mode.startsWith('endur'), dr = localSetup.mode === 'drift', sv = en && localEndurSaves()[localSetup.mode.slice(6)];
  return ['mode', ...(en || dr ? [] : ['track']), ...(dr ? [] : ['ai']), 'n', ...(sv ? ['save'] : [])];
}
const LOC_KEYS = { ok: ['Croix', 'Espace', 'Entrée'], back: ['Rond', 'A', 'Retour arrière'], login: ['Triangle', 'E', 'P'] };
const keysTxt = (k) => LOC_KEYS[k].map((x) => `<kbd>${x}</kbd>`).join('');
function renderLocal() {
  const L = localSetup, el = $('local');
  const tracks = MP_TRACK_IDS.filter((id) => prof.unlocked('track', id)); // toutes les cartes du jeu (Adrien 14/12)
  if (!tracks.includes(L.track)) L.track = tracks.includes(settings.track) ? settings.track : tracks[0];
  localSlots.forEach((s, i) => { const c = slotCars(s, i); if (!c.includes(s.car)) s.car = c[0] || 'solstice'; });
  if (locPhase === 1 && localSlots.length < L.n) locPhase = 0;
  el.classList.toggle('ph0', locPhase === 0); el.classList.toggle('ph1', locPhase === 1);
  for (const sp of document.querySelectorAll('#locSteps span')) sp.classList.toggle('on', sp.dataset.p === String(locPhase));
  $('locTrack').innerHTML = [...TRACK_FAMILIES].sort((a, b) => (b[0] === 'race') - (a[0] === 'race') || (b[0] === 'classic') - (a[0] === 'classic')).map(([f, label]) => { const G = tracks.filter((t) => trackFamily(t) === f); return G.length ? `<optgroup label="${label}">${G.map((t) => `<option value="${t}"${t === L.track ? ' selected' : ''}>${escapeHtml(TRACKS[t].name)} · ${escapeHtml(TRACKS[t].region || '')}</option>`).join('')}</optgroup>` : ''; }).join('');
  const lvls = LEVEL_IDS.filter((l) => endurOpen(prof.profile.done, l));
  if (L.mode.startsWith('endur') && !lvls.includes(L.mode.slice(6))) L.mode = 'race';
  $('locMode').innerHTML = `<option value="race">Course simple</option><option value="drift">Concours de drift</option>` + lvls.map((l) => `<option value="endur:${l}">Endurance ${LEVEL_NAMES[l]}</option>`).join('');
  $('locMode').value = L.mode;
  const en = L.mode.startsWith('endur'), dr = L.mode === 'drift', sv = en && localEndurSaves()[L.mode.slice(6)];
  $('locModeName').textContent = en ? `Endurance ${LEVEL_NAMES[L.mode.slice(6)]}` : dr ? 'Drift' : 'Course';
  fitModeName($('locModeName'));
  $('locModeDesc').textContent = en ? `${endurCount(L.mode.slice(6))} circuits à la suite, des IA de plus en plus fortes, sauvegarde après chaque circuit.` : dr ? 'Chacun son tour en plein écran : le plus beau drift gagne.' : 'Le premier à franchir la ligne gagne.';
  $('locSum').textContent = (en ? `Endurance ${LEVEL_NAMES[L.mode.slice(6)]}` : dr ? 'Concours de drift' : `Course · ${TRACKS[L.track].name}`) + (L.ai && !dr ? ` · ${L.ai} IA` : '') + ` · ${L.n} joueurs`;
  $('locTrack').closest('.row').style.display = en || dr ? 'none' : '';
  $('locAI').closest('.row').style.display = dr ? 'none' : ''; // pas d'IA au concours de drift
  $('locSave').closest('.row').style.display = sv ? '' : 'none';
  if (sv) { const r = $('locSave').value === 'new' ? 'new' : 'resume'; $('locSave').innerHTML = `<option value="resume">Reprendre · circuit ${sv.idx + 1} sur ${endurCount(L.mode.slice(6))} (${sv.n} joueurs)</option><option value="new">Recommencer depuis le début</option>`; $('locSave').value = r; }
  $('locAI').value = String(L.ai); $('locNsel').value = String(L.n);
  const rows = localRows(); if (locCur >= rows.length) locCur = rows.length - 1;
  for (const r of document.querySelectorAll('#local .locRow')) r.classList.toggle('locCur', locPhase === 0 && rows[Math.max(0, locCur)] === r.dataset.r);
  const full = localSlots.length >= L.n;
  $('locGo').disabled = !full;
  $('locGo').textContent = full ? 'Choisir les voitures ▸' : `Choisir les voitures ▸ (encore ${L.n - localSlots.length} joueur${L.n - localSlots.length > 1 ? 's' : ''})`;
  // Joueurs (étape 1)
  $('locSlots').innerHTML = Array.from({ length: L.n }, (_, i) => {
    const s = localSlots[i];
    if (!s) return `<div class="lslot2 empty"><i style="background:${locColor(i)};opacity:.5"></i><b>J${i + 1} · En attente…</b><span class="a">Manette : <kbd>Croix</kbd> · clavier : <kbd>Espace</kbd> ou <kbd>Entrée</kbd></span></div>`;
    const login = i === 0 ? '' : s.acc ? ` · ${keysTxt('login').split('</kbd>')[0]}</kbd> se déconnecter` : ` · <kbd>${typeof s.dev === 'number' ? 'Triangle' : s.dev === 'kbR' ? 'P' : 'E'}</kbd> se connecter`;
    return `<div class="lslot2"><i style="background:${locColor(i)}"></i><b style="color:${locColor(i)}">J${i + 1} · ${escapeHtml(slotName(s, i))}</b><span class="d">${devLabel(s.dev)}</span><span class="a">${slotKind(s, i)}${login}<br><small style="opacity:.75">${slotCars(s, i).length} voiture${slotCars(s, i).length > 1 ? 's' : ''}</small></span></div>`;
  }).join('');
  // Garage scindé (étape 2)
  if (locPhase === 1) renderLocalGarage();
  $('locHints').innerHTML = locPhase === 0
    ? `<span>${keysTxt('ok')} rejoindre · J1 : choisir les voitures</span><span>${keysTxt('back')} quitter</span><span><kbd>Triangle</kbd><kbd>E</kbd><kbd>P</kbd> se connecter à son compte</span><span>J1 : <kbd>↕</kbd> ligne · <kbd>↔</kbd> changer</span>`
    : `<span><kbd>↔</kbd> voiture</span><span>${keysTxt('ok')} valider ma voiture (prêt)</span><span>${keysTxt('back')} annuler · J1 : retour au mode</span><span>Départ automatique 3 s après que tout le monde a validé</span>`;
  locMsgTxt = ''; localMsg();
}
function renderLocalGarage() {
  const L = localSetup;
  $('locGar').style.gridTemplateColumns = `repeat(${L.n}, minmax(0, 1fr))`;
  $('locGar').innerHTML = localSlots.slice(0, L.n).map((s, i) => {
    const cars = slotCars(s, i), k = cars.indexOf(s.car), car = CARS[s.car];
    const stat = Object.entries(car.stats).map(([n, v]) => `<span>${{ vitesse: 'Vitesse', acceleration: 'Accél.', maniabilite: 'Maniabilité', drift: 'Drift', nitro: 'Nitro' }[n] || n}</span><span class="bar"><i style="width:${v * 20}%"></i></span>`).join('');
    const own = cars.length > 1 ? `<div class="own">${cars.slice(Math.max(0, Math.min(k - 4, cars.length - 9)), Math.max(0, Math.min(k - 4, cars.length - 9)) + 9).map((id) => { const u = requestThumb(id, true); return `<img data-thumb="${id}:d" ${u ? `src="${u}"` : ''} class="${id === s.car ? 'sel' : ''}" alt="">`; }).join('')}</div>` : '';
    return `<div class="lgc" style="--pc:${locColor(i)}"><div class="h"><b>J${i + 1} · ${escapeHtml(slotName(s, i))}</b><span>${slotKind(s, i)}</span></div>
      <div class="cv" data-i="${i}"><button class="la" data-act="locCar" data-i="${i}" data-d="-1" tabindex="-1" aria-label="Voiture précédente">◀</button><button class="la" data-act="locCar" data-i="${i}" data-d="1" tabindex="-1" aria-label="Voiture suivante">▶</button></div>
      <div class="nm">${carNameHTML(s.car)}</div><div class="ct">${k + 1} / ${cars.length} · ${escapeHtml(car.style.split(' · ')[0])}</div>
      <div class="carstat">${perfLine(s.car, false)}${stat}</div>${own}
      <div class="st">${s.ready ? '<span class="bnd ok"><span>PRÊT ✓</span></span>' : `<button class="bnd" data-act="locReady" data-i="${i}" tabindex="-1"><span>${typeof s.dev === 'number' ? 'Croix' : s.dev === 'kbR' ? 'Entrée' : 'Espace'} : valider ma voiture</span></button>`}</div></div>`;
  }).join('');
}
const localAllReady = () => localSlots.length === localSetup.n && localSlots.every((s) => s.ready);
function localMsg() {
  const miss = localSetup.n - localSlots.length, notReady = localSlots.filter((s) => !s.ready).length;
  const t = locPhase === 0 ? (miss > 0 ? `En attente de ${miss} joueur${miss > 1 ? 's' : ''}.` : 'Tout le monde est là : le joueur 1 valide pour passer au garage.')
    : notReady > 0 ? `${localSetup.n - notReady} sur ${localSetup.n} prêts.` : `Tout le monde est prêt · départ dans ${Math.ceil(locCount)}…`;
  if (t !== locMsgTxt) { locMsgTxt = t; $('locMsg').textContent = t; if (locPhase === 1) $('locSum').textContent = t; }
}
function locUnready() { for (const s of localSlots) s.ready = false; locCount = 0; }
function locSetPhase(p) { locPhase = p; locUnready(); renderLocal(); syncLocalCars(); }
function localEvent(dev, act) {
  if (!$('locLogin').hidden) return; // connexion en cours : le clavier sert au formulaire
  const i = localSlots.findIndex((s) => s.dev === dev), s = localSlots[i];
  if (!s) {
    if (locPhase === 0 && (act === 'ok' || act === 'start')) {
      if (localSlots.length >= localSetup.n) { toast(`Salon complet (${localSetup.n} joueurs)`); return; }
      const n = localSlots.length, ns = { dev, car: localSetup.cars[n] || settings.car, ready: false, acc: null };
      localSlots.push(ns); const c = slotCars(ns, n); if (!c.includes(ns.car)) ns.car = c[n % c.length] || 'solstice';
      locCount = 0; renderLocal();
    } else if (act === 'back' && !localSlots.length) $('local').querySelector('.backBtn').click();
    return;
  }
  if (locPhase === 0) {
    if (act === 'back') { localSlots.splice(i, 1); if (i === 0) locCur = -1; renderLocal(); return; }
    if (act === 'login') { if (i > 0) { if (s.acc) { s.acc = null; renderLocal(); } else openLocLogin(i); } else toast('Le joueur 1 joue avec le compte du PC'); return; }
    if (i !== 0) return;
    if (act === 'ok' || act === 'start') { if (localSlots.length >= localSetup.n) locSetPhase(1); else toast(`Il manque ${localSetup.n - localSlots.length} joueur(s)`); return; }
    const rows = localRows();
    if (act === 'up' || act === 'down') { locCur = Math.max(0, Math.min(rows.length - 1, Math.max(0, locCur) + (act === 'down' ? 1 : -1))); renderLocal(); return; }
    if (act === 'left' || act === 'right') { locStepRow(rows[Math.max(0, locCur)], act === 'right' ? 1 : -1); return; }
    return;
  }
  // Garage
  if (act === 'back') { if (s.ready) { s.ready = false; locCount = 0; renderLocal(); } else if (i === 0) locSetPhase(0); return; }
  if (act === 'ok' || act === 'start') { s.ready = !s.ready; locCount = localAllReady() ? 3 : 0; renderLocal(); return; }
  if ((act === 'left' || act === 'right') && !s.ready) {
    const cars = slotCars(s, i), d = act === 'right' ? 1 : -1;
    s.car = cars[(cars.indexOf(s.car) + d + cars.length) % cars.length]; localSetup.cars[i] = s.car; renderLocal(); syncLocalCars();
  }
}
function locStepRow(r, d) {
  if (r === 'n') { $('locNsel').value = localSetup.n === 2 ? '4' : '2'; $('locNsel').dispatchEvent(new Event('change', { bubbles: true })); return; }
  stepValue({ mode: $('locMode'), track: $('locTrack'), ai: $('locAI'), save: $('locSave') }[r], d);
}
// Connexion d'un joueur 2 à 4 à SON compte (jeton gardé en mémoire seulement, jamais enregistré sur ce PC)
let locLoginSlot = -1;
function openLocLogin(i) {
  locLoginSlot = i; setLobbyKeys(false);
  const f = $('locLogin'); f.hidden = false; f.style.setProperty('--pc', locColor(i));
  $('locLoginT').textContent = `Connexion du joueur ${i + 1}`; $('locLoginErr').textContent = ''; $('locLoginId').value = ''; $('locLoginPw').value = '';
  setTimeout(() => $('locLoginId').focus(), 30);
}
function closeLocLogin() { $('locLogin').hidden = true; locLoginSlot = -1; if (state === 'local') setLobbyKeys(true); renderLocal(); }
$('locLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const i = locLoginSlot, s = localSlots[i]; if (!s) { closeLocLogin(); return; }
  $('locLoginErr').textContent = 'Connexion…';
  const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: $('locLoginId').value.trim(), password: $('locLoginPw').value }) }).then((x) => x.json().catch(() => ({}))).catch(() => ({ err: 'Serveur injoignable.' }));
  if (!r.token || !r.user) { $('locLoginErr').textContent = r.err || 'Connexion refusée.'; return; }
  if (Acc.account.user && r.user.id === Acc.account.user.id) { $('locLoginErr').textContent = 'Ce compte est déjà celui du joueur 1.'; return; }
  if (localSlots.some((x, k) => k !== i && x.acc && x.acc.id === r.user.id)) { $('locLoginErr').textContent = 'Ce compte est déjà connecté sur un autre joueur.'; return; }
  s.acc = { id: r.user.id, name: r.user.name, profile: r.user.profile || LOC_GUEST };
  fetch('/api/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + r.token } }).catch(() => {}); // on n'a besoin que du profil : la session est fermée tout de suite
  toast(`${r.user.name} est connecté : ${slotCars(s, i).length} voiture(s)`);
  closeLocLogin();
});
$('locLogin').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLocLogin(); } });
// Voitures 3D du garage scindé : une par joueur, dans une petite scène à part (textures 1024, jamais la HD)
let locScene = null, locCam = null;
function syncLocalCars() {
  const want = locPhase === 1 && state === 'local' ? localSlots.slice(0, localSetup.n).map((s) => s.car) : [];
  locCars.forEach((m, i) => { if (m && m.id !== want[i]) { if (locScene) locScene.remove(m.md.root); releaseThumbCar(m.md); locCars[i] = null; } });
  locCars.length = want.length;
  if (!want.length) return;
  if (!locScene) {
    locScene = new THREE.Scene();
    locScene.add(new THREE.HemisphereLight(0xfff1e6, 0x3a2450, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(4, 6, 5); locScene.add(d);
    locCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  }
  want.forEach((id, i) => {
    if (locCars[i]) return;
    const s = localSlots[i], cu = i === 0 ? customOf(prof.profile, id) : s && s.acc ? customOf(s.acc.profile || {}, id) : null;
    const md = createCarModel((cu && paintColor(cu.paint, cu)) ?? CARS[id].color, { id, custom: cu }); md.noLod = true;
    locScene.add(md.root); locCars[i] = { id, md };
  });
}
function renderLocalCars() {
  if (!locScene || !locCars.length) return;
  locScene.environment = scene.environment;
  renderer.autoClear = false; renderer.setScissorTest(true);
  for (const el of document.querySelectorAll('#locGar .cv')) {
    const m = locCars[+el.dataset.i]; if (!m) continue;
    const r = el.getBoundingClientRect(); if (r.width < 10 || r.height < 10) continue;
    for (const o of locCars) if (o) o.md.root.visible = o === m;
    m.md.root.rotation.y = time * 0.6 + +el.dataset.i * 0.8;
    locCam.aspect = r.width / r.height; locCam.position.set(0, 2, Math.max(7, 12 / locCam.aspect)); locCam.lookAt(0, 0.55, 0); locCam.updateProjectionMatrix();
    const y = innerHeight - r.bottom;
    renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height);
    renderer.clearDepth(); renderer.render(locScene, locCam);
  }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.autoClear = true;
}
// Appelé à chaque image quand le salon local est affiché : manettes une par une + touches du clavier
function localLobbyTick(dt) {
  if ($('locLogin').hidden) setLobbyKeys(true);
  for (const e of drainLobbyKeys()) localEvent(e.dev, e.act);
  const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
  for (const gp of pads) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = (k) => (gp.buttons[k]?.value || 0) > 0.5;
    const cur = { ok: b(0), back: b(1), login: b(3), start: b(9), up: b(12) || ay < -0.5, down: b(13) || ay > 0.5, left: b(14) || ax < -0.5, right: b(15) || ax > 0.5 };
    const pv = locPrev.get(gp.index); locPrev.set(gp.index, cur);
    if (!pv) continue; // première image : un bouton déjà enfoncé (celui qui a ouvert le salon) ne compte pas
    for (const k in cur) if (cur[k] && !pv[k]) localEvent(gp.index, k);
  }
  const before = localSlots.length;
  localSlots = localSlots.filter((s) => typeof s.dev === 'string' || pads.some((p) => p.index === s.dev)); // manette débranchée
  if (localSlots.length !== before) { locUnready(); renderLocal(); syncLocalCars(); }
  if (locCount > 0 && localAllReady()) { locCount -= dt; if (locCount <= 0) { localGo(); return; } localMsg(); }
}
function localGo() { if (!localAllReady()) return; locCount = 0; const en = localSetup.mode.startsWith('endur'), sv = en && localEndurSaves()[localSetup.mode.slice(6)]; locPhase = 0; syncLocalCars(); startLocal(!!sv && $('locSave').value === 'resume'); }
addEventListener('gamepaddisconnected', () => { if (state === 'local') renderLocal(); });
addEventListener('keydown', (e) => { if (state === 'local' && e.key === 'Escape' && !e.repeat) { e.preventDefault(); $('local').querySelector('.backBtn').click(); } });
addEventListener('contextmenu', (e) => { if (local && state === 'race') e.preventDefault(); });
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'locTrack') localSetup.track = t.value;
  else if (t.id === 'locMode') localSetup.mode = t.value;
  else if (t.id === 'locAI') localSetup.ai = +t.value;
  else if (t.id === 'locNsel') { localSetup.n = +t.value; localSlots.length = Math.min(localSlots.length, localSetup.n); }
  else if (t.id !== 'locSave') return;
  if (state === 'local') { locUnready(); renderLocal(); }
});
function startLocal(resume = false) {
  const L = localSetup;
  if (!localAllReady()) return;
  const devs = slotDevs(), cars = localSlots.map((s) => s.car);
  setLobbyKeys(false); locUnready();
  settings.car = cars[0]; saveSettings();
  localCams = Array.from({ length: L.n }, () => ({ cam: new THREE.PerspectiveCamera(62, 1, 0.5, 4000), yaw: null }));
  champ = null; tourEv = null;
  const lo = { n: L.n, devs, cars, ai: L.ai, names: localSlots.map((s, i) => slotName(s, i)) };
  if (L.mode === 'drift') return startRace('drift', { track: DRIFT_TRACK, local: { ...lo, ai: 0 }, rounds: 2 }); // concours : chacun son tour, en plein écran
  if (L.mode.startsWith('endur')) { // endurance : mêmes circuits et même montée des IA qu'en solo
    const lv = L.mode.slice(6), sv = resume ? localEndurSaves()[lv] : null;
    if (!resume) saveLocalEndur(lv, null);
    // reprise : chacun garde la voiture qu'il vient de choisir au garage (refonte 14/12)
    settings.aiLevel = lv; return startChamp({ tracks: endurTracks(lv), laps: 2, ai: 0, endur: true, L: lv, local: lo }, null, sv);
  }
  startRace('race', { track: L.track, local: lo });
}
function localHud() {
  let el = $('locHud');
  if (!el) { el = document.createElement('div'); el.id = 'locHud'; document.body.appendChild(el); }
  const n = local.n, html = local.ids.map((id, i) => {
    const c = R.cars.find((x) => x.id === id); if (!c) return '';
    const kmh = Math.round(engineInfo(c).speed * 3.6);
    const st = c.finished ? `Arrivé · ${ord(c.place)}` : c.out ? 'Éliminé' : `${ord(c.place)} / ${R.cars.length} · Tour ${Math.min(Math.max(c.lap, 1), R.laps)}/${R.laps}`;
    return `<div class="lh n${n} q${i}"><b>J${i + 1}</b> ${st}<span>${kmh} km/h</span></div>`;
  }).join('');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
}
function renderSplit(dt) {
  const size = renderer.getSize(new THREE.Vector2()), W = size.x, H = size.y, n = local.n;
  const rects = n === 2 ? [[0, H / 2, W, H / 2], [0, 0, W, H / 2]] : [[0, H / 2, W / 2, H / 2], [W / 2, H / 2, W / 2, H / 2], [0, 0, W / 2, H / 2], [W / 2, 0, W / 2, H / 2]];
  renderer.setScissorTest(true);
  local.ids.forEach((id, i) => {
    const ci = R.cars.findIndex((x) => x.id === id), c = R.cars[ci], md = models[ci], L = localCams[i];
    if (!c || !md || !L) return;
    const pos = md.flat || md.root.position, h = md.flat ? md.flat.yaw : md.root.rotation.y; // pose à plat (Ère dimensionnelle : la vrille est appliquée ensuite)
    if (L.yaw == null) L.yaw = h;
    let d = h - L.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); L.yaw += d * Math.min(1, dt * 6);
    const sp = Math.min(1, engineInfo(c).speed / c.cfg.maxSpeed), back = 8.6 + sp * 1.4, fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
    const cx = pos.x - fx * back, cz = pos.z - fz * back;
    if (!L.flat) L.flat = L.cam.position.clone();
    L.flat.lerp(tmpV.set(cx, Math.max(pos.y + 3.4, hAt(cx, cz) + 1.6), cz), Math.min(1, dt * 12));
    L.cam.position.copy(L.flat); L.cam.quaternion.identity();
    L.cam.lookAt(pos.x + fx * 5, pos.y + 1.3, pos.z + fz * 5);
    if (track.roll) { const F = rollFrame(track, c.s, rollF); if (F) rollObject(L.cam, F); } // vrille, mur, plafond : la vue tourne avec la piste
    const [x, y, w, hh] = rects[i];
    L.cam.aspect = w / hh; L.cam.fov = 60 + sp * 12 + (md.bk || 0) * 7; L.cam.updateProjectionMatrix();
    renderer.setViewport(x, y, w, hh); renderer.setScissor(x, y, w, hh);
    const tagWas = md.tag ? md.tag.visible : false; if (md.tag) md.tag.visible = false; // pas son propre pseudo dans sa vue
    L.cam.updateMatrixWorld(); cullProps(L.cam); // décor et voitures : versions selon la distance à CETTE caméra
    renderer.render(scene, L.cam);
    if (md.tag) md.tag.visible = tagWas;
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  localHud();
}

// Présentation au départ : le mode puis le circuit au centre, puis en petit en haut au milieu pendant la course
// Intro de course : les infos défilent une par une, au même endroit (mode, pays, épreuve, circuit, météo),
// puis le compte à rebours ; ensuite tout reste en petit sur une ligne en haut au milieu.
const MODE_LABEL = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', fracas: 'Fracas', endur: 'Endurance', champ: 'Championnat', rush: 'Heure de pointe' };
function raceSteps() {
  if (R && R.drift) return [local ? 'Partie locale' : '', 'Concours de drift'].filter(Boolean);
  if (tourEv?.dim) { const d = DESTS.find((x) => x.id === tourEv.region); return ['Ère dimensionnelle', d ? d.name : '', MODE_NAMES[tourEv.mode] || ''].filter(Boolean); }
  if (tourEv?.space) { const a = ASTRES.find((x) => x.id === tourEv.region); return ['Étape spatiale', a ? a.name : '', MODE_NAMES[tourEv.mode] || ''].filter(Boolean); }
  if (tourEv) { const r = REGIONS.find((x) => x.id === tourEv.region); return ['Tour du monde', r ? r.countryName : '', MODE_NAMES[tourEv.mode] || ''].filter(Boolean); }
  if (champ) return [champ.endur ? 'Endurance' : 'Championnat', `Course ${champ.idx + 1} / ${champ.tracks.length}`];
  if (local) return ['Partie locale', `${local.n} joueurs`];
  if (mode === 'online' && R?.mode === 'rush') return ['Heure de pointe', 'En ligne', LEVEL_NAMES[R.rushL] || ''].filter(Boolean);
  if (mode === 'rush') { const ev = careerRun && careerRun.n ? rushEvOf(careerRun.L, careerRun.n) : null; return ['Heure de pointe', LEVEL_NAMES[R?.rushL] || '', ...(ev ? [`Épreuve ${ev.n}/20 · ${rushGoalText(ev)}`] : ['Partie libre'])].filter(Boolean); }
  return [MODE_LABEL[mode] || 'Course'];
}
function raceModeLabel() { return raceSteps().join(' · '); }
const STEP_T = 0.85;
let garReturn = null; // garage ouvert depuis le choix de voiture : « Choisir » et « Retour » y ramènent
let introSteps = [], introStep = -1, introTotal = 0;
function showRaceInfo() {
  const el = $('raceInfo');
  const WXN = { rain: 'Pluie · route glissante', storm: 'Orage · rafales de vent', blizzard: 'Tempête de neige' }[weatherFor(track.def)];
  const base = [...raceSteps(), track.def.name];
  introSteps = WXN ? [...base, WXN] : base; introStep = -1;
  el.dataset.line = base.join(' · ');
  el.classList.remove('top', 'show'); void el.offsetWidth; el.classList.add('show');
  if (mode === 'online') { introT = 0; raceInfoTop(); } else { introTotal = introT = introSteps.length * STEP_T; el.innerHTML = '<b></b>'; tickIntro(); }
}
function tickIntro() {
  const k = Math.min(introSteps.length - 1, Math.floor((introTotal - introT) / STEP_T));
  if (k === introStep) return;
  introStep = k;
  const el = $('raceInfo'), wx = k === introSteps.length - 1 && introSteps.length > 1 && /Pluie|Orage|Tempête/.test(introSteps[k]);
  el.innerHTML = `<b class="${wx ? 'wx' : ''}">${introSteps[k]}</b>`;
}
function raceInfoTop() { const el = $('raceInfo'); el.innerHTML = `<b>${el.dataset.line || ''}</b>`; el.classList.add('top'); }

// ---------- Défi du jour : même épreuve pour tous (circuit, voiture, météo), meilleur tour, classement entre potes ----------
const WX_LABEL = { clear: 'Temps clair', snow: 'Neige', rain: 'Pluie · route glissante', storm: 'Orage · rafales de vent', blizzard: 'Tempête de neige' };
// record perso : seulement s'il a été fait sur le circuit de la semaine (16/12 : le circuit de la semaine 51 avait changé en cours de route)
const dailyBest = () => { const d = loadJSON('rf_defiw', null), ch = weeklyChallenge(); return d && d.week === ch.week && d.track === ch.track ? d.best : 0; };
function dailyLap(t, pts) {
  const week = lastOpts.daily, b = dailyBest(), pb = !b || t < b;
  if (week !== weekOf()) return;
  if (pb) { localStorage.setItem('rf_defiw', JSON.stringify({ week, track: track.def.id, best: t })); toast(`Défi de la semaine : nouveau record ${fmt(t)}`, 'good'); }
  // la trajectoire part avec un record perso : le serveur la garde comme fantôme si ce tour devient le meilleur de la semaine
  if (Acc.account.user) Acc.defiTime(t, week, track.def.id, pb && pts?.length ? pts.slice() : null).then((r) => {
    if (r?.err) toast(r.err, 'bad'); if (!r || !r.rank) return;
    defiLast = r; if (state === 'results' && $('resDefi')) showDefiRank();
    if (!r.best) return;
    defiTopCache = null;
    toast(r.lead ? `Défi de la semaine : tu prends la 1re place !` : `Défi de la semaine : ${r.rank}${r.rank === 1 ? 'er' : 'e'} sur ${r.count}`, 'good');
  });
}
// Écran de fin du défi : ton meilleur tour de la semaine et ta place (réponse du serveur au dernier tour envoyé)
let defiLast = null;
function showDefiRank() {
  let el = $('resDefi');
  if (!el) { el = document.createElement('div'); el.id = 'resDefi'; el.className = 'resDefi'; } $('resGain').prepend(el);
  const b = dailyBest(), r = defiLast;
  el.innerHTML = `${DEFI_ICO}<span><b>Défi de la semaine</b> · ton meilleur tour ${b ? fmt(b) : '—'}${r?.rank ? ` · ${r.rank}${r.rank === 1 ? 'er' : 'e'} sur ${r.count}` : Acc.account.user ? '' : ' · connecte-toi pour entrer au classement'}</span>`;
}
const openDefi = () => { tourEv = null; champ = null; setState('daily'); };
// Temps restant avant la fin de la semaine (« 3 j 4 h », « 5 h 12 min »)
function leftTxt(ms) {
  const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d} j ${h} h` : h ? `${h} h ${m % 60} min` : `${m % 60} min`;
}
async function renderDaily() {
  const ch = weeklyChallenge(), b = dailyBest();
  $('dailyInfo').innerHTML = `<div class="dcard"><small>Circuit</small><b>${TRACKS[ch.track].name}</b></div><div class="dcard"><small>Voiture imposée</small><b>${carNameHTML(ch.car)}</b></div><div class="dcard"><small>Météo</small><b>${WX_LABEL[ch.weather] || ch.weather}</b></div><div class="dcard"><small>Ton meilleur tour</small><b>${b ? fmt(b) : '—'}</b></div>`;
  $('dailyDate').innerHTML = `${weekLabel(ch.week)[0].toUpperCase() + weekLabel(ch.week).slice(1)} · 3 tours, pas d’étoiles : bats le record de la semaine et la course s’arrête aussitôt · tentatives illimitées · fin dans ${leftTxt(weekEnd() - Date.now())}<br><span class="defiPrize">${DEFI_ICO}Le meilleur de la semaine gagne le trophée unique <b>S${+ch.week.split('-')[1]}</b> (sticker) et ${WEEK_CREDITS.toLocaleString('fr-FR')} crédits</span>`;
  const el = $('dailyBoard');
  if (!Acc.account.user) { el.innerHTML = '<p class="sub">Connecte-toi pour entrer au classement, voir les temps de tes amis et gagner le trophée.</p>'; return; }
  el.innerHTML = '<p class="sub">Chargement du classement…</p>';
  const r = await Acc.defiBoard();
  if (state !== 'daily') return;
  if (!r || r.err) { el.innerHTML = `<p class="sub">${r?.err || 'Classement indisponible.'}</p>`; return; }
  const rows = (list) => list.map((e) => `<tr class="${e.me ? 'me' : ''}"><td class="num">${e.rank === 1 ? DEFI_ICO : e.rank}</td><td>${escapeHtml(e.name)}</td><td class="num">${fmt(e.t)}</td></tr>`).join('');
  const champ0 = r.champion ? `<p class="sub">Gagnant de la ${weekLabel(r.champion.week)} : <b>${escapeHtml(r.champion.name)}</b> · ${fmt(r.champion.t)}</p>` : '';
  el.innerHTML = (r.count ? `<div class="dcols"><div><h3>Amis</h3><table>${rows(r.friends) || '<tr><td>Aucun ami n’a encore joué</td></tr>'}</table></div><div><h3>Monde · ${r.count} pilote${r.count > 1 ? 's' : ''}</h3><table>${rows(r.top)}</table></div></div>` : '<p class="sub">Personne n’a encore relevé le défi cette semaine. À toi d’ouvrir le bal !</p>') + champ0;
}
// ---- Bandeau du menu principal (Adrien 15/12) : « X est le meilleur de la semaine », touche D / Triangle pour tenter de le battre ----
async function renderDefiBanner() {
  const el = $('defiBan'); if (!el) return;
  if (!defiTopCache || Date.now() - defiTopAt > 60000) {
    const r = await Acc.defiTop();
    if (r && !r.err) { defiTopCache = r; defiTopAt = Date.now(); }
  }
  const r = defiTopCache;
  if (!r) { el.hidden = true; return; }
  el.hidden = false;
  const me = Acc.account.user?.name, L = r.leader, isMe = L && me && L.name === me;
  $('defiBanTitle').innerHTML = DEFI_ICO + (L ? (isMe ? 'Tu es le meilleur de la semaine' : `<b>${escapeHtml(L.name)}</b> est le meilleur de la semaine`) : 'Défi de la semaine');
  $('defiBanSub').innerHTML = (L ? `${TRACKS[weeklyChallenge().track].name} · ${fmt(L.t)} · ${r.count} pilote${r.count > 1 ? 's' : ''}` : `${TRACKS[weeklyChallenge().track].name} · personne n’a encore de temps`)
    + ` · fin dans ${leftTxt(r.endsAt - Date.now())}${r.champion ? ` · gagnant ${weekLabel(r.champion.week).split(' · ')[0]} : ${escapeHtml(r.champion.name)}` : ''}`;
  $('defiBanKey').innerHTML = `<kbd>D</kbd><kbd>Triangle</kbd> ${isMe ? 'Améliorer ton temps' : L ? 'Le battre' : 'Ouvrir le bal'}`;
}
window.addEventListener('keydown', (e) => { if (state === 'menu' && $('menu').classList.contains('show') && e.code === 'KeyD' && !e.repeat && !(e.target instanceof HTMLInputElement)) openDefi(); });

// ---------- Boutique : voitures, jantes, stickers, sons moteur, payés en crédits gagnés en jeu ----------
let shopKind = 'car';
function shopItems(kind) {
  const P = prof.profile;
  if (kind === 'car') return CAR_IDS.filter((id) => UNLOCKS.car[id]?.price > 0).sort((a, b) => UNLOCKS.car[a].price - UNLOCKS.car[b].price) // par prix : chaque voiture plus chère est plus rapide
    .map((id) => ({ id, name: carNameHTML(id), sub: `${CARS[id].style.split(' · ')[0]}${CAR_PERF[id] ? ` · indice ${CAR_PERF[id]}` : ''}`, price: UNLOCKS.car[id].price, owned: prof.unlocked('car', id) }));
  return CUSTOM_PARTS[kind].filter((x) => x.price > 0 && !x.noShop).map((x) => ({ id: x.id, name: x.name, sub: x.wins >= 1e9 && !x.level ? 'boutique uniquement' : partOpen(P, kind, x.id) && !(P.owned.part || []).includes(partKey(kind, x.id)) ? 'gagnée en jouant' : `ou ${partHow(x).replace(/ ou boutique$/, '')}`, price: x.price, owned: partOpen(P, kind, x.id) }));
}
function renderShop() {
  const cr = prof.profile.credits;
  $('shopCr').textContent = `💰 ${cr.toLocaleString('fr-FR')} crédits`;
  for (const t of document.querySelectorAll('#shopTabs button')) t.classList.toggle('on', t.dataset.k === shopKind);
  // voitures : vignette toute faite (couleurs d'origine) pour reconnaître la voiture sans attendre l'aperçu 3D
  const pic = (id) => { const url = requestThumb(id, true); return `<img data-thumb="${id}:d" decoding="async" ${url ? `src="${url}" class="ok"` : ''} alt="">`; };
  $('shopGrid').classList.toggle('cars', shopKind === 'car');
  $('shopGrid').innerHTML = shopItems(shopKind).map((it) => `<button data-act="shopPick" data-k="${shopKind}" data-id="${it.id}" class="${it.owned ? 'owned' : ''}${!it.owned && cr < it.price ? ' poor' : ''}">${shopKind === 'car' ? pic(it.id) : ''}<b>${it.name}</b><small>${it.sub}</small><span class="pr">${it.owned ? '✓ Possédé' : `${it.price.toLocaleString('fr-FR')} crédits`}</span></button>`).join('');
  $('shopMsg').textContent = shopKind === 'car' ? 'Les voitures du Tour du monde et des modes se gagnent en jouant, pas en boutique.' : 'Ce que tu achètes s’applique dans le garage, sur toutes tes voitures.';
  shopSelUI();
  // fichiers des voitures en vente téléchargés d'avance (≈ 1,5 Mo chacune) : l'aperçu n'attend plus le réseau au clic
  if (shopKind === 'car') import('./assets.js').then((A) => { for (const it of shopItems('car')) A.prefetchCar(carFileUrl(it.id)); });
}
// Sélection seule (clic, achat) : classes, bouton d'achat et stats mis à jour sans reconstruire la grille
function shopSelUI() {
  const cr = prof.profile.credits;
  for (const el of document.querySelectorAll('#shopGrid button')) el.classList.toggle('sel', shopSel?.k === shopKind && shopSel.id === el.dataset.id);
  const sel = shopSel && shopItems(shopSel.k).find((x) => x.id === shopSel.id), bb = $('shopBuyBtn');
  bb.hidden = !sel; if (sel) { bb.disabled = sel.owned || cr < sel.price; bb.innerHTML = sel.owned ? `✓ ${sel.name} possédé` : cr < sel.price ? `Il manque ${(sel.price - cr).toLocaleString('fr-FR')} crédits` : `Acheter ${sel.name} · ${sel.price.toLocaleString('fr-FR')} crédits`; }
  // stats de la voiture choisie (Adrien 15/12) : vraies valeurs même si elle n'est pas encore à toi, pour savoir ce qu'on achète
  const car = sel && shopSel.k === 'car' ? shopSel.id : null, st = $('shopStats');
  st.hidden = !car;
  if (car) st.innerHTML = `<h3>${carNameHTML(car)} <small>${CARS[car].style.split(' · ')[0]}</small></h3>` + carStatsHTML(car, true);
}
// Survol (souris) ou focus (manette) d'une voiture en vente : fichier décodé d'avance, le clic l'affiche presque tout de suite.
// Décodées mais jamais affichées : libérées en quittant la boutique (celles affichées passent par SD_KEEP comme au garage).
function shopHover(e) {
  if (state !== 'shop' || MOBILE) return;
  const b = e.target.closest && e.target.closest('#shopGrid button[data-k="car"]'), u = b && carFileUrl(b.dataset.id);
  if (!u || shopParsed.has(u)) return;
  shopParsed.add(u); import('./assets.js').then((A) => A.loadGLB(u));
}
document.addEventListener('pointerover', shopHover); document.addEventListener('focusin', shopHover);
function dropShopParsed() {
  const keep = new Set([...SD_KEEP, carFileUrl(garageCar), carFileUrl(settings.car)]);
  for (const u of shopParsed) if (!keep.has(u)) releaseIfUnused(u, null);
  shopParsed.clear();
}
// Clic sur un article : aperçu 3D qui tourne à droite (voiture, ou ta voiture avec la jante / le sticker), son moteur joué
let shopSel = null;
function shopPreview() { if (previewOn) setPreviewCar(); else showPreview(true); } // même article : rien n'est rechargé
function shopPick(kind, id) {
  shopSel = { k: kind, id };
  // son joué sur la voiture montrée dans l'aperçu (ta voiture). garCust est vide tant que le garage n'a pas été ouvert :
  // l'ancien garCust.car plantait ici, et le bouton d'achat n'apparaissait jamais (bug des sons moteur, Adrien 15/12)
  if (kind === 'engine') { try { audio.initAudio(settings); const e = engineFor(settings.car, id); audio.previewEngine(e.id, e.pitch); } catch (err) { console.warn('aperçu du son moteur', err); } }
  shopPreview(); shopSelUI();
}
function shopBuy(kind, id) {
  const it = shopItems(kind).find((x) => x.id === id);
  if (!it || it.owned) return;
  const ok = kind === 'car' ? prof.buy('car', id) : prof.buyPart(kind, id, it.price);
  if (ok) { audio.sfx('best'); notify(`🛒 Acheté : <b>${it.name}</b>`, 'ok'); renderProfile(); }
  else toast('Pas assez de crédits');
  shopPreview(); renderShop();
  const again = document.querySelector(`#shopGrid [data-id="${id}"]`); if (again) padFocus(again);
}

// Caméra personnalisée : la molette rapproche / éloigne la caméra en course (Maj + molette : hauteur)
window.addEventListener('wheel', (e) => {
  if (state !== 'race' || settings.camera !== 4) return;
  const d = Math.sign(e.deltaY) * 0.4;
  if (e.shiftKey) settings.camHeight = Math.max(0.8, Math.min(8, +(settings.camHeight + d * 0.5).toFixed(1)));
  else settings.camDist = Math.max(3.5, Math.min(16, +(settings.camDist + d).toFixed(1)));
  saveSettings();
}, { passive: true });

// Commandes : barre rose lumineuse qui montre où on en est dans la liste (elle suit la molette, le stick et la croix)
function syncBindBar() {
  const sc = $('bindScroll'), bar = $('bindBar'); if (!sc || !bar) return;
  const vis = sc.clientHeight / Math.max(1, sc.scrollHeight);
  bar.parentElement.style.display = vis >= 0.999 ? 'none' : '';
  const hh = Math.max(24, sc.clientHeight * vis);
  bar.style.height = hh + 'px';
  bar.style.top = ((sc.scrollTop / Math.max(1, sc.scrollHeight - sc.clientHeight)) * (sc.clientHeight - hh)) + 'px';
}
$('bindScroll').addEventListener('scroll', syncBindBar);
new ResizeObserver(syncBindBar).observe($('bindScroll'));

// Caméra personnalisée : aperçu en direct dans les réglages (ta voiture sur la ligne de départ, vue avec tes réglages)
const camPrevCam = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 4000);
function renderCamPreview() {
  const T = track, key = settings.car + '|' + T.def.id;
  if (!camPrevCar || camPrevKey !== key) {
    if (camPrevCar) { scene.remove(camPrevCar.root); disposeCarModel(camPrevCar); }
    camPrevCar = createCarModel(CARS[settings.car]?.color ?? 0xff3c6e, { id: settings.car, custom: customOf(prof.profile, settings.car) }); camPrevKey = key;
    scene.add(camPrevCar.root);
  }
  const i = 4 % T.N, x = T.px[i], z = T.pz[i], h = T.heading[i];
  camPrevCar.root.rotation.y = h; seat(camPrevCar.root, x, z, h);
  // mêmes valeurs que la caméra de course (updateCamera), voiture à l'arrêt
  const k = settings.camera, fx = Math.sin(h), fz = Math.cos(h), gy = camPrevCar.root.position.y;
  const cams = [[8.6, 3.4, 1.3, 5], [6.6, 2.3, 1.2, 6], null, [5.2, 1.65, 1.05, 9], [settings.camDist, settings.camHeight, Math.min(1.4, 0.4 + settings.camHeight * 0.3), 5]];
  if (k === 2 && camPrevCar.hood) { // vue capot
    camPrevCam.position.set(x + fx * camPrevCar.hood[0], gy + camPrevCar.hood[1], z + fz * camPrevCar.hood[0]);
    camPrevCam.lookAt(x + fx * 30, hAt(x + fx * 30, z + fz * 30) + 0.75, z + fz * 30);
  } else {
    const [d, ht, lookH, ahead] = cams[k] || cams[0], cx = x - fx * d, cz = z - fz * d;
    camPrevCam.position.set(cx, Math.max(gy + ht, hAt(cx, cz) + (k === 4 ? 1.2 : 1.6)), cz);
    camPrevCam.lookAt(x + fx * ahead, gy + lookH, z + fz * ahead);
  }
  const c = renderer.domElement; camPrevCam.aspect = c.width / c.height; camPrevCam.fov = k === 4 ? settings.camFov : k === 3 ? 58 : 60; camPrevCam.updateProjectionMatrix();
  renderer.render(scene, camPrevCam);
  const out = $('camPrev'), g = out.getContext('2d'), ww = Math.min(c.width, c.height * 16 / 9), hh = ww * 9 / 16;
  g.drawImage(c, (c.width - ww) / 2, (c.height - hh) / 2, ww, hh, 0, 0, out.width, out.height);
}
// diagnostic (#debug) : lancer une épreuve du Tour et lire l'état de la course (tests du navigateur)
if (location.hash === '#debug') Object.assign(window.__rf || (window.__rf = {}), { tourEvent: (id) => { tourEv = EVENTS[id]; startEvent(EVENTS[id]); }, race: () => R && { n: R.cars.length, laps: R.laps, mode: R.mode, out: R.cars.filter((c) => c.out).length, t: R.t } });

// Repères des gâchettes (L1/R1…) affichés seulement quand une manette est branchée
{ const upd = () => document.body.classList.toggle('padOn', [...(navigator.getGamepads?.() || [])].some(Boolean)); addEventListener('gamepadconnected', upd); addEventListener('gamepaddisconnected', upd); }
