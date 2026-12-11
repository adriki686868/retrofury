// Clavier (AZERTY ZQSD + flèches, QWERTY WASD via les codes physiques) et manette.
// On lit event.code (position physique) ET event.key pour couvrir AZERTY comme QWERTY.
import { emptyInput } from '../shared/physics.js';

const down = new Set();
const pressed = new Set(); // touches « appuyées une fois » (caméra, pause…)

const MAP = {
  up: ['ArrowUp', 'z', 'w'], down: ['ArrowDown', 's'], left: ['ArrowLeft', 'q', 'a'], right: ['ArrowRight', 'd'],
  drift: [' '], boost: ['Shift', 'e'],
};
const norm = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

addEventListener('keydown', (e) => {
  const k = norm(e);
  if (!down.has(k)) pressed.add(k);
  down.add(k);
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => down.delete(norm(e)));
addEventListener('blur', () => down.clear());

const any = (list) => list.some((k) => down.has(k));

let padPrev = {};
export function consumePress(name) {
  // name : 'camera' | 'pause' | 'reset'
  const keys = { camera: ['c'], pause: ['Escape', 'p'], reset: ['r'] }[name];
  let hit = false;
  for (const k of keys) if (pressed.has(k)) { pressed.delete(k); hit = true; }
  if (padState[name] && !padPrev[name]) hit = true;
  return hit;
}

const padState = {};
export let usingPad = false;

export function readInput(autoDrift) {
  const inp = emptyInput();
  inp.throttle = any(MAP.up) ? 1 : 0;
  inp.brake = any(MAP.down) ? 1 : 0;
  inp.steer = (any(MAP.left) ? 1 : 0) - (any(MAP.right) ? 1 : 0);
  inp.drift = any(MAP.drift);
  inp.boost = any(MAP.boost);

  padPrev = { ...padState };
  for (const k in padState) padState[k] = false;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) continue;
    const b = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
    const ax = p.axes[0] || 0;
    const st = Math.abs(ax) > 0.12 ? -Math.sign(ax) * ((Math.abs(ax) - 0.12) / 0.88) ** 1.4 : 0;
    const rt = b(7), lt = b(6);
    if (rt > 0.05 || lt > 0.05 || st !== 0) usingPad = true;
    inp.throttle = Math.max(inp.throttle, rt, b(12) > 0.5 ? 1 : 0);
    inp.brake = Math.max(inp.brake, lt, b(13) > 0.5 ? 1 : 0);
    if (st !== 0) inp.steer = st;
    if (b(14) > 0.5) inp.steer = 1; if (b(15) > 0.5) inp.steer = -1;
    inp.drift = inp.drift || b(0) > 0.5 || b(5) > 0.5;
    inp.boost = inp.boost || b(2) > 0.5 || b(1) > 0.5;
    padState.camera = padState.camera || b(3) > 0.5;
    padState.pause = padState.pause || b(9) > 0.5;
    padState.reset = padState.reset || b(8) > 0.5;
    break;
  }
  inp.autoDrift = autoDrift;
  return inp;
}

export function clearPresses() { pressed.clear(); }

// Navigation des menus à la manette : haut/bas (croix ou stick), A valider, B retour.
let menuPrev = {}, menuHold = 0;
export function readMenuPad(dt) {
  const out = { up: false, down: false, ok: false, back: false };
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = [...pads].find((x) => x && x.connected);
  if (!p) return out;
  const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  const ay = p.axes[1] || 0;
  const cur = { up: b(12) || ay < -0.5, down: b(13) || ay > 0.5, ok: b(0), back: b(1) };
  menuHold = cur.up || cur.down ? menuHold + dt : 0;
  const repeat = menuHold > 0.4;
  for (const k in cur) out[k] = cur[k] && (!menuPrev[k] || (repeat && (k === 'up' || k === 'down') && (menuHold % 0.15) < dt));
  menuPrev = cur;
  return out;
}
