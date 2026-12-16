// Entrées : clavier et manette, entièrement reconfigurables (2 touches par action et par appareil).
// Les associations sont gardées dans settings.bindings.
import { emptyInput } from '../shared/physics.js';
import { settings, saveSettings } from './settings.js';
import { touch, consumeTouch } from './touch.js';

export const ACTIONS = [
  ['up', 'Accélérer'], ['down', 'Freiner, marche arrière'], ['left', 'Tourner à gauche'], ['right', 'Tourner à droite'],
  ['drift', 'Drift'], ['boost', 'Boost'], ['camera', 'Changer de caméra'], ['look', 'Rétroviseur (regarder derrière)'], ['reset', 'Se replacer sur la piste'], ['ghost', 'Afficher / masquer le fantôme'], ['horn', 'Klaxon'], ['hud', 'Mode minimaliste (masquer toute l’interface)'], ['fullscreen', 'Plein écran'], ['pause', 'Pause'],
];
export const DEFAULT_BINDINGS = {
  kb: { up: ['z', 'ArrowUp'], down: ['s', 'ArrowDown'], left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight'], drift: [' ', null], boost: ['Shift', 'e'], camera: ['c', null], look: ['x', null], reset: ['r', null], ghost: ['g', null], horn: ['k', null], hud: ['h', null], fullscreen: ['f', 'F11'], pause: ['Escape', 'p'] },
  pad: { up: [7, null], down: [6, null], left: [14, null], right: [15, null], drift: [0, 5], boost: [2, 1], camera: [3, null], look: [4, 11], reset: [8, null], ghost: [12, null], horn: [10, null], hud: [13, null], fullscreen: [null, null], pause: [9, null] },
};
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', 'Croix ↑', 'Croix ↓', 'Croix ←', 'Croix →', 'Home'];
const KEY_NAMES = { ' ': 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Shift: 'Maj', Escape: 'Échap', Control: 'Ctrl', Enter: 'Entrée', Tab: 'Tab', Backspace: 'Retour' };
export const keyName = (k) => (k == null ? '—' : KEY_NAMES[k] || (k.length === 1 ? k.toUpperCase() : k));
export const padName = (b) => (b == null ? '—' : PAD_NAMES[b] || 'Bouton ' + b);

// Fusion avec les valeurs par défaut (réglages anciens ou incomplets)
function loadBindings() {
  const saved = settings.bindings || {};
  const out = { kb: {}, pad: {} };
  for (const dev of ['kb', 'pad']) for (const [a] of ACTIONS) {
    const v = saved[dev] && saved[dev][a];
    out[dev][a] = Array.isArray(v) && v.length === 2 ? v : [...DEFAULT_BINDINGS[dev][a]];
  }
  return out;
}
export let bindings = loadBindings();
export function resetBindings() { bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS)); settings.bindings = bindings; saveSettings(); }
function setBinding(dev, action, slot, value) {
  // une touche ne sert qu'à une action : on la retire ailleurs
  for (const [a] of ACTIONS) bindings[dev][a] = bindings[dev][a].map((v) => (v === value ? null : v));
  bindings[dev][action][slot] = value;
  settings.bindings = bindings; saveSettings();
}

// ---------- Clavier ----------
const down = new Set();
const codes = new Set(), codePressed = new Set(); // touches physiques (e.code) : deux joueurs sur un même clavier
// Salon local : touches pour rejoindre / choisir / être prêt, par moitié de clavier
let lobbyOn = false; const lobbyQ = [];
const LOBBY_KEYS = {
  Space: ['kbL', 'ok'], KeyA: ['kbL', 'left'], KeyD: ['kbL', 'right'], KeyW: ['kbL', 'up'], KeyS: ['kbL', 'down'], KeyQ: ['kbL', 'back'], KeyE: ['kbL', 'login'],
  Enter: ['kbR', 'ok'], NumpadEnter: ['kbR', 'ok'], ArrowLeft: ['kbR', 'left'], ArrowRight: ['kbR', 'right'], ArrowUp: ['kbR', 'up'], ArrowDown: ['kbR', 'down'], Backspace: ['kbR', 'back'], KeyP: ['kbR', 'login'],
};
export function setLobbyKeys(on) { if (on !== lobbyOn) lobbyQ.length = 0; lobbyOn = on; }
export const drainLobbyKeys = () => lobbyQ.splice(0);
const pressed = new Set();
const byCode = new Map();          // code physique -> touche
const order = new Map(); let seq = 0; // ordre d'appui (dernière direction pressée prioritaire)
const norm = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
let capture = null; // { dev, action, slot, done }

addEventListener('keydown', (e) => {
  const k = norm(e);
  if (!capture) { if (!codes.has(e.code)) codePressed.add(e.code); codes.add(e.code); }
  if (lobbyOn && !capture && !e.repeat && LOBBY_KEYS[e.code] && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
    e.preventDefault(); e.stopPropagation(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); lobbyQ.push({ dev: LOBBY_KEYS[e.code][0], act: LOBBY_KEYS[e.code][1] });
  } else if (lobbyOn && LOBBY_KEYS[e.code]) e.preventDefault();
  if (capture && capture.dev === 'kb') {
    e.preventDefault(); e.stopPropagation(); e.rfCaptured = true;
    if (k !== 'Escape') setBinding('kb', capture.action, capture.slot, k);
    const done = capture.done; capture = null; done();
    return;
  }
  // Touche physique (e.code) -> touche lue à l'appui : le relâchement retire exactement ce qui a été
  // appuyé, même si Maj ou une autre touche a changé e.key entre-temps (touches « collées » sinon).
  const prev = byCode.get(e.code);
  if (prev && prev !== k) down.delete(prev);
  byCode.set(e.code, k);
  if (!down.has(k)) { pressed.add(k); order.set(k, ++seq); }
  down.add(k);
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && document.activeElement?.tagName !== 'SELECT') e.preventDefault();
}, true);
addEventListener('keyup', (e) => { codes.delete(e.code); const k = byCode.get(e.code) ?? norm(e); byCode.delete(e.code); down.delete(k); down.delete(norm(e)); }, true);
const releaseAll = () => { down.clear(); byCode.clear(); codes.clear(); codePressed.clear(); };
addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

const kbHeld = (a) => bindings.kb[a].some((k) => k != null && down.has(k));
const kbLast = (a) => Math.max(0, ...bindings.kb[a].map((k) => (k != null && down.has(k) ? order.get(k) || 0 : 0)));

// ---------- Manette ----------
// Valeur d'un bouton : certains pilotes de manette PlayStation donnent pressed = vrai avec value = 0 sur les gâchettes
const btnVal = (b) => Math.max(b.value || 0, b.pressed ? 1 : 0);
let pad = null, padNow = [], padPrev = [];
const stuck = new Map();
export let usingPad = false;
function pollPad() {
  padPrev = padNow;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  // Plusieurs manettes vues par le navigateur (manette virtuelle de Steam / DS4Windows en plus de la vraie, volant…) :
  // on suit celle dont on s'est servi en dernier (timestamp = dernier changement), pas forcément la première de la liste
  let best = null;
  for (const p of pads) if (p && p.connected && (!best || (p.timestamp || 0) > (best.timestamp || 0))) best = p;
  pad = best;
  padNow = pad ? pad.buttons.map(btnVal) : [];
  // Bouton déjà enfoncé quand on découvre la manette (gâchette mal calibrée qui reste à 1 au repos, ex. L2 = frein bloqué) :
  // ignoré tant qu'il n'est pas revenu au repos une fois
  if (pad) {
    let st = stuck.get(pad.index);
    if (!st) stuck.set(pad.index, (st = new Set(padNow.map((v, i) => (v > 0.5 ? i : -1)).filter((i) => i >= 0))));
    for (const i of st) { if ((padNow[i] || 0) < 0.2) st.delete(i); else padNow[i] = 0; }
  }
}
const padVal = (a) => Math.max(0, ...bindings.pad[a].map((b) => (b == null ? 0 : padNow[b] || 0)));
// Bouton de manette tout juste pressé (pour les notifications : X = bouton 2)
// Diagnostic (ligne du compteur d'images/s) : manette lue, gâchettes, gaz et frein vus par le jeu
export function padDiag() {
  if (!pad) return '';
  const st = stuck.get(pad.index), f = (v) => (v || 0).toFixed(2);
  return ` · manette ${pad.mapping || 'non standard'} (${[...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected).length}) gaz ${f(padVal('up'))} frein ${f(padVal('down'))} R2 ${f(pad.buttons[7] && btnVal(pad.buttons[7]))} L2 ${f(pad.buttons[6] && btnVal(pad.buttons[6]))}` + (st && st.size ? ` bloqués ${[...st].join(',')}` : '');
}
export const padJustPressed = (i) => (padNow[i] || 0) > 0.5 && !((padPrev[i] || 0) > 0.5);
export const padPressed = (a) => !capture && padHit(a);
const padHit = (a) => bindings.pad[a].some((b) => b != null && (padNow[b] || 0) > 0.5 && !((padPrev[b] || 0) > 0.5));

/** À appeler une fois par image, avant toute lecture. */
export function pollInputs() {
  pollPad();
  if (capture && capture.dev === 'pad' && pad) {
    const b = padNow.findIndex((v, i) => v > 0.5 && !((padPrev[i] || 0) > 0.5));
    if (b >= 0) {
      setBinding('pad', capture.action, capture.slot, b);
      const done = capture.done; capture = null; done();
    }
  }
}
export const isCapturing = () => !!capture;
export function startCapture(dev, action, slot, done) { capture = { dev, action, slot, done }; }
export function cancelCapture() { if (capture) { const d = capture.done; capture = null; d(); } }

export function consumePress(action) {
  if (capture) return false;
  let hit = false;
  for (const k of bindings.kb[action]) if (k != null && pressed.has(k)) { pressed.delete(k); hit = true; }
  return hit || padHit(action) || consumeTouch(action);
}

export function readInput(autoDrift) {
  const inp = emptyInput();
  if (capture) return inp;
  inp.throttle = kbHeld('up') ? 1 : 0;
  inp.brake = kbHeld('down') ? 1 : 0;
  // Sensibilités (Réglages) : simple mise en forme des commandes, comme le ferait une manette
  // réglable ; le serveur reçoit toujours une direction entre -1 et 1 (aucun avantage possible).
  const sens = settings.steerSens ?? 1, dsens = settings.driftSens ?? 1, dz = settings.deadzone ?? 0.12;
  // Gauche + droite ensemble : la dernière pressée l'emporte (au lieu de s'annuler et de « bloquer » la voiture).
  const L = kbHeld('left'), Rt = kbHeld('right');
  const dir = L && Rt ? (kbLast('left') > kbLast('right') ? 1 : -1) : (L ? 1 : 0) - (Rt ? 1 : 0);
  inp.steer = dir * Math.min(1, 0.55 + 0.45 * sens);
  inp.drift = kbHeld('drift');
  inp.boost = kbHeld('boost');
  if (pad) {
    const ax = pad.axes[0] || 0;
    const st = Math.abs(ax) > dz ? -Math.sign(ax) * Math.min(1, ((Math.abs(ax) - dz) / (1 - dz)) ** (1.4 / sens)) : 0;
    const thr = padVal('up'), brk = padVal('down');
    if (thr > 0.05 || brk > 0.05 || st !== 0) usingPad = true;
    inp.throttle = Math.max(inp.throttle, thr);
    inp.brake = Math.max(inp.brake, brk);
    if (st !== 0) inp.steer = st;
    if (padVal('left') > 0.5) inp.steer = 1;
    if (padVal('right') > 0.5) inp.steer = -1;
    inp.drift = inp.drift || padVal('drift') > 0.5;
    inp.boost = inp.boost || padVal('boost') > 0.5;
  }
  if (touch.on) { // téléphone : boutons à l'écran ou inclinaison (src/client/touch.js)
    inp.throttle = Math.max(inp.throttle, touch.throttle); inp.brake = Math.max(inp.brake, touch.brake);
    if (touch.steer !== 0) inp.steer = touch.steer * (settings.touchSteer === 'tilt' ? 1 : Math.min(1, 0.55 + 0.45 * sens));
    inp.drift = inp.drift || touch.drift; inp.boost = inp.boost || touch.boost;
  }
  if (inp.drift) inp.steer = Math.max(-1, Math.min(1, inp.steer * dsens));
  inp.autoDrift = autoDrift;
  return inp;
}

// Action maintenue (rétroviseur) : clavier ou manette
export const isHeld = (a) => !capture && (kbHeld(a) || (pad ? padVal(a) > 0.5 : false) || (a === 'look' && touch.on && touch.look));

export function clearPresses() { pressed.clear(); touch.presses.clear(); }

// Navigation des menus à la manette : croix ou stick, A valider, B retour (fixes, non reconfigurables).
let menuPrev = {}, menuHold = 0, menuRep = 0;
export function readMenuPad(dt) {
  const out = { up: false, down: false, left: false, right: false, ok: false, back: false, select: false, prevTab: false, nextTab: false, l2: false, r2: false, y: false, sx: 0, sy: 0, rx: 0, ry: 0 };
  if (!pad || capture) { menuPrev = { ok: true, back: true }; return out; }
  const b = (i) => (padNow[i] || 0) > 0.5;
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
  const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
  out.sx = dz(ax); out.sy = dz(ay); out.rx = dz(pad.axes[2] || 0); out.ry = dz(pad.axes[3] || 0);
  // seuil bas (0,45) pour le stick et répétition rapide quand on maintient une direction
  const cur = { up: b(12) || ay < -0.45, down: b(13) || ay > 0.45, left: b(14) || ax < -0.45, right: b(15) || ax > 0.45, ok: b(0), back: b(1), select: b(8), prevTab: b(4) || b(6), nextTab: b(5) || b(7), l2: b(6), r2: b(7), y: b(3) }; // l2/r2 à part : niveau du Tour sur le globe // L1/L2 et R1/R2 : onglets
  const dir = cur.up || cur.down || cur.left || cur.right;
  const sameDir = dir && ['up', 'down', 'left', 'right'].every((k) => cur[k] === !!menuPrev[k]);
  menuHold = sameDir ? menuHold + dt : 0;
  let fire = false;
  if (menuHold > 0.32) { menuRep += dt; if (menuRep >= 0.09) { menuRep = 0; fire = true; } } else menuRep = 0;
  for (const k in cur) out[k] = cur[k] && (!menuPrev[k] || (fire && (k === 'up' || k === 'down' || k === 'left' || k === 'right')));
  menuPrev = cur;
  return out;
}

// ---------- Partie locale (écran scindé) : une entrée par appareil ----------
// dev = 'kb' (clavier + souris : clic gauche = gaz, clic droit = frein) ou l'index d'une manette.
const mouse = { l: false, r: false };
addEventListener('mousedown', (e) => { if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
addEventListener('blur', () => { mouse.l = mouse.r = false; });
export const listPads = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected).map((p) => p.index);
const prevByPad = new Map();
export function readInputDev(dev, autoDrift) {
  const inp = emptyInput();
  if (capture) return inp;
  const sens = settings.steerSens ?? 1, dsens = settings.driftSens ?? 1, dz = settings.deadzone ?? 0.12;
  if (dev === 'kbL' || dev === 'kbR') {
    const K = KB_SPLIT[dev], h = (a) => K[a].some((c) => codes.has(c));
    inp.throttle = h('up') ? 1 : 0; inp.brake = h('down') ? 1 : 0;
    inp.steer = ((h('left') ? 1 : 0) - (h('right') ? 1 : 0)) * Math.min(1, 0.55 + 0.45 * sens);
    inp.drift = h('drift'); inp.boost = h('boost');
  } else if (dev === 'kb') {
    inp.throttle = kbHeld('up') || mouse.l ? 1 : 0;
    inp.brake = kbHeld('down') || mouse.r ? 1 : 0;
    const L = kbHeld('left'), Rt = kbHeld('right');
    const dir = L && Rt ? (kbLast('left') > kbLast('right') ? 1 : -1) : (L ? 1 : 0) - (Rt ? 1 : 0);
    inp.steer = dir * Math.min(1, 0.55 + 0.45 * sens);
    inp.drift = kbHeld('drift'); inp.boost = kbHeld('boost');
  } else {
    const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[dev];
    if (gp && gp.connected) {
      const v = (a) => Math.max(0, ...bindings.pad[a].map((b) => (b == null ? 0 : gp.buttons[b]?.value || 0)));
      const ax = gp.axes[0] || 0;
      inp.steer = Math.abs(ax) > dz ? -Math.sign(ax) * Math.min(1, ((Math.abs(ax) - dz) / (1 - dz)) ** (1.4 / sens)) : 0;
      if (v('left') > 0.5) inp.steer = 1;
      if (v('right') > 0.5) inp.steer = -1;
      inp.throttle = v('up'); inp.brake = v('down');
      inp.drift = v('drift') > 0.5; inp.boost = v('boost') > 0.5;
    }
  }
  if (inp.drift) inp.steer = Math.max(-1, Math.min(1, inp.steer * dsens));
  inp.autoDrift = autoDrift;
  return inp;
}
// Bouton d'action tout juste pressé sur un appareil donné (ex. se replacer, changer de caméra)
export function devPressed(dev, action) {
  if (dev === 'kbL' || dev === 'kbR') { const cs = KB_SPLIT[dev][action] || []; let hit = false; for (const c of cs) if (codePressed.has(c)) { codePressed.delete(c); hit = true; } return hit; }
  if (dev === 'kb') { let hit = false; for (const k of bindings.kb[action]) if (k != null && pressed.has(k)) { pressed.delete(k); hit = true; } return hit; }
  const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[dev];
  if (!gp) return false;
  const now = gp.buttons.map(btnVal), before = prevByPad.get(dev) || [];
  return bindings.pad[action].some((b) => b != null && (now[b] || 0) > 0.5 && !((before[b] || 0) > 0.5));
}
export function endDevFrame() { for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) if (gp) prevByPad.set(gp.index, gp.buttons.map(btnVal)); }

// ---------- Deux joueurs sur un seul clavier : touches fixes (codes physiques, ZQSD en AZERTY = WASD en QWERTY) ----------
// Pas de Ctrl : Ctrl + Z/W/Q fermerait ou annulerait dans le navigateur pendant que l'autre joueur appuie.
export const KB_SPLIT = {
  kbL: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], drift: ['Space'], boost: ['ShiftLeft'], reset: ['KeyR'] },
  kbR: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], drift: ['ShiftRight', 'Numpad0'], boost: ['Enter', 'NumpadEnter'], reset: ['Backspace', 'NumpadDecimal'] },
};
export const KB_HELP = {
  kb: 'Z Q S D ou flèches · Espace drift · Maj boost · R replacer · souris : clic gauche gaz, clic droit frein',
  kbL: 'Z Q S D · Espace drift · Maj gauche boost · R replacer',
  kbR: 'Flèches · Maj droite (ou 0 du pavé) drift · Entrée boost · Retour arrière replacer',
};
// Fin d'image : les appuis physiques non lus sont oubliés (pas d'action fantôme plus tard)
export function endCodeFrame() { codePressed.clear(); }
