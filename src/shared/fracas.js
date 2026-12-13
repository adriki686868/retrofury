// Mode « Fracas » : course où l'on élimine temporairement ses rivaux.
// - Takedown : percuter un rival assez fort (ou le pousser dans un mur, la circulation, un baril) le met en épave.
// - Circulation en sens inverse sur la piste.
// - Barils explosifs au bord de la route.
// Une épave reste immobile 2,5 s puis repart au centre de la piste. Le responsable gagne du boost.
import { pointAt, queryTrack } from './track.js';

export const WRECK_TIME = 2.5;
const TRAFFIC_SPEED = 24;          // m/s, sens inverse
const SHOVE_J = 7;                 // violence d'un choc voiture/voiture qui provoque une épave
const WALL_VN = 11;                // impact contre un mur (après une poussée) qui provoque une épave
const CREDIT_WINDOW = 1.5;         // s : délai pendant lequel la poussée d'un rival compte

export function setupFracas(R) {
  const T = R.T;
  const nTraffic = Math.max(4, Math.round(T.length / 450));
  R.traffic = Array.from({ length: nTraffic }, (_, i) => ({
    id: 't' + i, s: (T.length * (i + 0.5)) / nTraffic, lat: (i % 2 ? 1 : -1) * T.half * 0.45, x: 0, z: 0, h: 0, vx: 0, vz: 0, out: false, isTraffic: true,
  }));
  const nBar = 0; // pièges (barils) retirés à la demande d'Adrien (13/12)
  R.barrels = Array.from({ length: nBar }, (_, i) => {
    const p = pointAt(T, (T.length * (i + 0.3)) / nBar, (i % 2 ? 1 : -1) * (T.half - 1.4));
    return { i, x: p.x, z: p.z, alive: true, back: 0 };
  });
  placeTraffic(R);
  for (const c of R.cars) { c.wreck = 0; c.safe = 0; c.takedowns = 0; c.hitBy = null; c.hitAt = -9; }
}

function placeTraffic(R) {
  const T = R.T;
  for (const o of R.traffic) {
    const p = pointAt(T, o.s, o.lat);
    o.x = p.x; o.z = p.z; o.h = p.h + Math.PI; // dans l'autre sens
    o.vx = Math.sin(o.h) * TRAFFIC_SPEED; o.vz = Math.cos(o.h) * TRAFFIC_SPEED;
  }
}

function wreck(R, c, by, cause) {
  if (c.wreck > 0 || c.safe > 0 || c.finished) return;
  // Épave réaliste (13/12) : la voiture ne se fige plus, elle part en tête-à-queue et glisse jusqu'à l'arrêt
  c.wreck = WRECK_TIME; c.vx *= 0.6; c.vz *= 0.6; c.drifting = false; c.boosting = false;
  const sgn = (c.spin || 0) !== 0 ? Math.sign(c.spin) : (c.id.charCodeAt(c.id.length - 1) % 2 ? 1 : -1);
  c.wspin = sgn * (3 + Math.min(3, Math.hypot(c.vx, c.vz) / 10));
  const credit = by && by !== c.id ? R.cars.find((x) => x.id === by) : null;
  if (credit) { credit.takedowns = (credit.takedowns || 0) + 1; credit.boost = Math.min(1, credit.boost + 0.5); }
  R.events.push({ type: 'takedown', car: c.id, by: credit ? credit.id : null, cause, x: c.x, z: c.z });
}
const recentBy = (R, c) => (c.hitBy && R.t - c.hitAt < CREDIT_WINDOW ? c.hitBy : null);

/** Glissade d'une épave : freinage fort et rotation qui s'amortit (même calcul côté client). */
export function wreckSlide(c) {
  const v = Math.hypot(c.vx, c.vz), nv = Math.max(0, v - 20 / 60);
  if (v > 0) { c.vx *= nv / v; c.vz *= nv / v; }
  c.x += c.vx / 60; c.z += c.vz / 60;
  c.h += (c.wspin || 0) / 60; c.wspin = (c.wspin || 0) * 0.965;
}

/** Avant la physique : les épaves ne bougent pas ; fin d'épave = retour au centre de la piste. */
export function fracasBefore(R, c) {
  c.safe = Math.max(0, (c.safe || 0) - 1 / 60);
  if (!(c.wreck > 0)) return false;
  c.wreck -= 1 / 60; wreckSlide(c);
  if (c.wreck <= 0) {
    const T = R.T, q = queryTrack(T, c.x, c.z, c.idx);
    const j = q.idx;
    c.x = T.px[j]; c.z = T.pz[j]; c.h = T.heading[j];
    c.vx = Math.sin(c.h) * 12; c.vz = Math.cos(c.h) * 12;
    c.wreck = 0; c.safe = 2; c.spin = 0; c.wspin = 0; c.stun = 0; c.hitBy = null;
  }
  return true;
}

/** Après la physique et les collisions entre voitures. */
export function fracasAfter(R, started) {
  const T = R.T;
  // circulation
  for (const o of R.traffic) { o.s -= TRAFFIC_SPEED / 60; if (o.s < 0) o.s += T.length; }
  placeTraffic(R);
  for (const b of R.barrels) if (!b.alive && R.t > b.back) b.alive = true;
  if (!started) return;
  for (const c of R.cars) {
    if (c.out || c.finished || c.wreck > 0) { c.impactJ = 0; c.wallVn = 0; continue; }
    // choc violent d'un rival
    if (c.impactJ > SHOVE_J && c.impactBy) wreck(R, c, c.impactBy, 'choc');
    else if (c.impactBy && c.impactJ > 2) { c.hitBy = c.impactBy; c.hitAt = R.t; }
    // mur après une poussée
    if (c.wallVn > WALL_VN && recentBy(R, c)) wreck(R, c, recentBy(R, c), 'mur');
    c.impactJ = 0; c.impactBy = null; c.wallVn = 0;
    if (c.wreck > 0) continue;
    // circulation en sens inverse
    for (const o of R.traffic) if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 2.5 * 2.5) {
      wreck(R, c, recentBy(R, c), 'circulation');
      o.s = (o.s + T.length * 0.5) % T.length; // l'autre voiture disparaît (repart plus loin)
      break;
    }
    if (c.wreck > 0) continue;
    // barils explosifs
    for (const b of R.barrels) if (b.alive && (b.x - c.x) ** 2 + (b.z - c.z) ** 2 < 2.3 * 2.3) {
      b.alive = false; b.back = R.t + 10;
      R.events.push({ type: 'boom', i: b.i, x: b.x, z: b.z });
      wreck(R, c, recentBy(R, c), 'baril');
      // le souffle touche aussi les voitures proches
      for (const d of R.cars) if (d !== c && !d.out && (b.x - d.x) ** 2 + (b.z - d.z) ** 2 < 7 * 7) wreck(R, d, c.id === recentBy(R, d) ? c.id : recentBy(R, d), 'souffle');
      break;
    }
  }
}
