// Téléphone et tablette : commandes tactiles en course, taille de l'interface, paysage et plein écran.
// Rien n'est créé sur PC (MOBILE = false) : clavier, souris et manette restent exactement comme avant.
// Direction : deux boutons ◀ ▶ (glisser le pouce de l'un à l'autre marche), ou inclinaison du téléphone (Réglages).
import { MOBILE, IS_IOS } from './device.js';
import { settings, saveSettings } from './settings.js';

/** État lu par input.js à chaque image. presses : actions tout juste touchées (caméra, pause…). */
export const touch = { on: false, throttle: 0, brake: 0, steer: 0, drift: false, boost: false, look: false, presses: new Set() };

// Réglages propres au tactile (gardés avec les autres)
settings.touchSteer ??= 'buttons'; // 'buttons' | 'tilt'
settings.tiltSens ??= 1;
settings.autoGas ??= false;

// ---------- Taille de l'interface : on garde ~620 px CSS de hauteur en paysage ----------
// Le navigateur agrandit lui-même toute la page : menus, textes et boutons gardent leurs proportions de PC,
// et les coordonnées (clics, glisser) restent justes, contrairement à un zoom CSS.
const TARGET_H = 620;
function fitViewport() {
  const meta = document.querySelector('meta[name=viewport]'); if (!meta) return;
  const sw = screen.width, sh = screen.height, long = Math.max(sw, sh), short = Math.min(sw, sh);
  const land = (screen.orientation?.type || '').startsWith('landscape') || Math.abs(window.orientation || 0) === 90 || innerWidth > innerHeight;
  // tablettes (petit côté ≥ 620 px) : taille normale
  const w = short < TARGET_H ? Math.round(land ? (long * TARGET_H) / short : TARGET_H) : 'device-width';
  meta.setAttribute('content', `width=${w},user-scalable=no,viewport-fit=cover`);
}

// ---------- Boutons ----------
const BTN = [
  // id, libellé, zone, action
  ['tL', '◀', 'left', 'left'], ['tR', '▶', 'left', 'right'],
  ['tBrake', 'FREIN', 'right', 'brake'], ['tGas', 'GAZ', 'right', 'gas'], ['tDrift', 'DRIFT', 'right', 'drift'], ['tBoost', 'BOOST', 'right', 'boost'],
];
const TOP = [['tPause', '❚❚', 'pause'], ['tCam', '🎥', 'camera'], ['tReset', '↺', 'reset'], ['tLook', '⟲', 'look']];
const held = new Map(); // pointerId -> action
let root = null;

function buzz() { try { navigator.vibrate?.(8); } catch { /* ignoré */ } }
function recompute() {
  const acts = new Set(held.values());
  const L = acts.has('left'), R = acts.has('right');
  if (settings.touchSteer !== 'tilt') touch.steer = L && R ? lastSide : (L ? 1 : 0) - (R ? 1 : 0);
  touch.brake = acts.has('brake') ? 1 : 0;
  touch.throttle = acts.has('gas') || (settings.autoGas && !touch.brake) ? 1 : 0;
  touch.drift = acts.has('drift'); touch.boost = acts.has('boost'); touch.look = acts.has('look');
  if (root) for (const b of root.querySelectorAll('[data-a]')) b.classList.toggle('on', acts.has(b.dataset.a));
}
let lastSide = 0;
// action sous le doigt : dans la zone de gauche, la moitié gauche = ◀ et la droite = ▶ (on glisse sans relever le pouce)
function actionAt(x, y, zoneEl) {
  if (zoneEl.dataset.z === 'left') { const r = zoneEl.getBoundingClientRect(); return x < r.left + r.width / 2 ? 'left' : 'right'; }
  // bouton le plus proche sous le doigt (un peu de marge : un pouce déborde souvent du cercle)
  let best = null, bd = Infinity;
  for (const b of zoneEl.querySelectorAll('[data-a]')) {
    if (!b.offsetParent) continue;
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy) / (r.width / 2);
    if (d < 1.15 && d < bd) { bd = d; best = b.dataset.a; }
  }
  return best;
}
function bindZone(z) {
  const upd = (e) => {
    const a = actionAt(e.clientX, e.clientY, z), before = held.get(e.pointerId);
    if (a) held.set(e.pointerId, a); else held.delete(e.pointerId);
    if (a && a !== before) { buzz(); if (a === 'left' || a === 'right') lastSide = a === 'left' ? 1 : -1; }
    recompute();
  };
  z.addEventListener('pointerdown', (e) => { e.preventDefault(); z.setPointerCapture(e.pointerId); upd(e); });
  z.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) upd(e); });
  const end = (e) => { held.delete(e.pointerId); recompute(); };
  z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end); z.addEventListener('lostpointercapture', end);
}
function build() {
  root = document.createElement('div'); root.id = 'touchUI';
  const zl = document.createElement('div'); zl.className = 'tz tzL'; zl.dataset.z = 'left';
  const zr = document.createElement('div'); zr.className = 'tz tzR'; zr.dataset.z = 'right';
  for (const [id, txt, zone, a] of BTN) { const b = document.createElement('div'); b.id = id; b.className = 'tb'; b.dataset.a = a; b.textContent = txt; (zone === 'left' ? zl : zr).appendChild(b); }
  const top = document.createElement('div'); top.className = 'ttop';
  for (const [id, txt, a] of TOP) {
    const b = document.createElement('button'); b.id = id; b.className = 'tt'; b.textContent = txt; b.dataset.a = a;
    if (a === 'look') { // rétroviseur : tenu
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); held.set(e.pointerId, 'look'); recompute(); });
      const end = (e) => { held.delete(e.pointerId); recompute(); };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('pointerleave', end);
    } else b.addEventListener('pointerdown', (e) => { e.preventDefault(); buzz(); touch.presses.add(a); });
    top.appendChild(b);
  }
  root.append(zl, zr, top);
  document.body.appendChild(root);
  bindZone(zl); bindZone(zr);
  const rot = document.createElement('div'); rot.id = 'rotateMsg';
  rot.innerHTML = '<div><b>⟳</b><p>Tourne ton téléphone à l’horizontale</p></div>';
  document.body.appendChild(rot);
  applyLayout();
}
/** Disposition selon les réglages (inclinaison : pas de ◀ ▶ ; gaz auto : pas de bouton GAZ). */
export function applyLayout() {
  if (!root) return;
  root.classList.toggle('tilt', settings.touchSteer === 'tilt');
  root.classList.toggle('autoGas', !!settings.autoGas);
  if (settings.touchSteer !== 'tilt') touch.steer = 0;
  recompute();
}
/** En course seulement (main.js appelle à chaque changement d'écran). online : pas de bouton « se replacer ». */
export function showControls(on, { online = false } = {}) {
  if (!root) return;
  touch.on = on; root.classList.toggle('show', on); root.classList.toggle('online', online);
  if (!on) { held.clear(); touch.presses.clear(); recompute(); }
  else if (settings.touchSteer === 'tilt') tiltNeutral = null; // recalage du « tout droit » à chaque départ
}
export function consumeTouch(a) { if (!touch.presses.has(a)) return false; touch.presses.delete(a); return true; }

// ---------- Inclinaison (volant) ----------
// Gravité ramenée dans le plan de l'écran : l'angle ne dépend que de la rotation « volant », pas de
// l'inclinaison avant/arrière du téléphone. Le « tout droit » est pris au départ de chaque course.
let tiltNeutral = null, tiltListening = false;
function onMotion(e) {
  if (settings.touchSteer !== 'tilt' || !touch.on) return;
  const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
  const s = IS_IOS ? -1 : 1, gx = g.x * s, gy = g.y * s; // iOS donne la gravité de signe opposé
  const a = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
  const sx = gx * Math.cos(a) + gy * Math.sin(a), sy = -gx * Math.sin(a) + gy * Math.cos(a);
  let ang = (Math.atan2(sx, sy) * 180) / Math.PI;
  if (tiltNeutral == null) tiltNeutral = ang;
  ang -= tiltNeutral; if (ang > 180) ang -= 360; if (ang < -180) ang += 360;
  const full = 28 / (settings.tiltSens || 1), dz = 2; // 28° = braquage à fond
  const v = Math.abs(ang) < dz ? 0 : Math.sign(ang) * Math.min(1, (Math.abs(ang) - dz) / (full - dz));
  touch.steer = (settings.tiltInvert ? -1 : 1) * v;
}
/** À appeler sur un toucher (iOS demande l'autorisation des capteurs). Renvoie false si refusé. */
export async function enableTilt() {
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) { if ((await DeviceMotionEvent.requestPermission()) !== 'granted') return false; } } catch { return false; }
  if (!tiltListening) { addEventListener('devicemotion', onMotion); tiltListening = true; }
  tiltNeutral = null; return true;
}

// ---------- Plein écran et paysage (Android ; iPhone : « Sur l'écran d'accueil ») ----------
function goFullscreen() {
  const e = document.documentElement, fs = document.fullscreenElement || document.webkitFullscreenElement;
  if (fs || !(e.requestFullscreen || e.webkitRequestFullscreen)) return;
  try {
    const p = (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' });
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {});
  } catch { /* refusé */ }
}

if (MOBILE) {
  document.documentElement.classList.add('touch');
  fitViewport();
  addEventListener('orientationchange', () => setTimeout(fitViewport, 200));
  screen.orientation?.addEventListener?.('change', () => setTimeout(fitViewport, 200));
  const ready = () => build();
  if (document.body) ready(); else addEventListener('DOMContentLoaded', ready);
  // premier toucher : plein écran + paysage verrouillé (là où le navigateur le permet)
  addEventListener('pointerup', () => { if (settings.mobileFs !== false) goFullscreen(); }, { capture: true });
  if (settings.touchSteer === 'tilt') addEventListener('pointerup', () => enableTilt(), { once: true, capture: true });
  // pas de menu « copier / enregistrer l'image » sur un appui long
  addEventListener('contextmenu', (e) => e.preventDefault());
  saveSettings();
}
