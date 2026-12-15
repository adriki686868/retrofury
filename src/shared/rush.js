// Mode « Heure de pointe » (Adrien 14/12) : autoroute droite à 6 voies, circulation dense, il faut l'éviter.
// - Adrien 14/12 soir : toute la circulation de notre chaussée roule à CONTRESENS (elle vient en face).
//   Choc frontal (par l'avant / l'arrière) = fin de la partie ; choc par le côté (accrochage) = rebond, la partie continue
//   (le combo retombe à ×1). Les glissières ne font que ralentir.
// - Score = distance (1 pt / m) + frôlements (points × combo). Le combo monte à chaque frôlement enchaîné
//   (moins de 4 s entre deux) et retombe à ×1 sinon.
// - Difficulté par paliers : vitesse minimale imposée qui monte à chaque km parcouru (par joueur),
//   circulation de plus en plus dense avec le temps (commune à tout le salon).
// L'autoroute est une boucle de longueur RUSH_PERIOD qui se dessine comme une ligne droite infinie :
// les voitures avancent sans fin (z croît), la circulation vit sur [0, période) et s'affiche à la copie la plus proche.
// Pur JS, partagé client / serveur.

import { collidePair } from './physics.js';

export const RUSH_PERIOD = 3200;
export const LANES = 6, LANE_W = 3.6;
export const laneLat = (i) => (LANES - 1) / 2 * LANE_W - i * LANE_W; // voie 0 = la plus à droite (lent), 5 = la plus à gauche (rapide)
// Circulation à contresens : elle roule vers -z. Pour elle, la droite est notre gauche : voie 5 = sa voie lente.
const LANE_SPEED = [27, 25, 23, 21, 19, 17]; // m/s (61 à 97 km/h ; la vitesse de rapprochement s'ajoute à la nôtre)
export const TRAFFIC_DIR = -1;
const HEAVY_OK = (lane) => lane >= 3; // camions et bus : sur leur droite (nos voies de gauche)
// Gabarits : demi-largeur, demi-longueur
export const KINDS = [
  { id: 'car', hw: 0.92, hl: 2.2 },
  { id: 'van', hw: 1.0, hl: 2.6 },
  { id: 'truck', hw: 1.25, hl: 7.2 },
  { id: 'bus', hw: 1.25, hl: 6.2 },
];
// Gabarit et couleur d'un véhicule : fonction de son numéro (identiques sur le serveur et chez tous les clients)
const hash = (i) => { let h = (i + 1) * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; };
export const kindOf = (i) => { const k = hash(i) % 20; return k < 12 ? 0 : k < 15 ? 1 : k < 19 ? 2 : 3; };
export const colorOf = (i) => (hash(i * 7 + 3) >>> 4) % 12;

// Niveaux : vitesse mini (km/h) au départ, gain par km, plafond ; circulation au départ, maximum, véhicules ajoutés par seconde
export const RUSH_LEVELS = {
  // densités réduites pour le contresens : on croise les véhicules bien plus vite qu'on ne les dépassait
  debutant: { v0: 60, vStep: 10, vMax: 170, n0: 50, nMax: 115, nRate: 0.4 },
  intermediaire: { v0: 80, vStep: 12, vMax: 195, n0: 65, nMax: 145, nRate: 0.55 },
  expert: { v0: 100, vStep: 15, vMax: 220, n0: 85, nMax: 180, nRate: 0.7 },
};
export const RUSH_LIDS = Object.keys(RUSH_LEVELS);
const LV = (c) => RUSH_LEVELS[RUSH_LIDS[c.rl || 0]] || RUSH_LEVELS.debutant;
export const VMIN_DELAY = 4; // s après le départ avant que la vitesse mini ne s'applique
/** Palier (n° du km) et vitesse minimale imposée (m/s) d'une voiture, selon sa distance parcourue. */
export function rushPalier(c) { return Math.max(0, Math.floor((c.dist || 0) / 1000)); }
export function rushVmin(c) {
  if (c.crashed || !(c.rushT > VMIN_DELAY)) return 0;
  const L = LV(c), kmh = Math.min(L.vMax, L.v0 + L.vStep * rushPalier(c));
  // jamais plus de 80 % de la vitesse de pointe de la voiture : la vitesse mini reste tenable avec toutes les voitures
  return Math.min(kmh / 3.6, c.cfg.maxSpeed * 0.8);
}

export const NEAR_GAP = 1.15, CLOSE_GAP = 0.45, COMBO_TIME = 4, COMBO_MAX = 10;
export const NEAR_PTS = 100;
// Choc par le côté si le recouvrement latéral au contact reste faible (un pas de simulation ne peut pas en créer plus) ;
// au-delà, le véhicule a été percuté par l'avant (choc frontal).
export const SIDE_PEN = 0.3, BUMP_LOCK = 0.35;

const wrap = (d) => { d %= RUSH_PERIOD; if (d > RUSH_PERIOD / 2) d -= RUSH_PERIOD; else if (d < -RUSH_PERIOD / 2) d += RUSH_PERIOD; return d; };
const modP = (z) => ((z % RUSH_PERIOD) + RUSH_PERIOD) % RUSH_PERIOD;
export { wrap as rushWrap, modP as rushMod };

function rnd(R) { R.rseed = (Math.imul(R.rseed, 1664525) + 1013904223) >>> 0; return R.rseed / 4294967296; }

function newTraffic(R, i, s, lane) {
  const kind = kindOf(i), K = KINDS[kind];
  if (kind >= 2 && !HEAVY_OK(lane)) lane = 3 + Math.floor(rnd(R) * 3); // camions et bus : leurs voies de droite
  const vd = LANE_SPEED[lane] * (0.94 + 0.12 * rnd(R)) * (kind >= 2 ? 0.9 : 1);
  return { i, kind, hw: K.hw, hl: K.hl, s, lane, tl: lane, lat: laneLat(lane), v: vd, vd, blink: 0, chg: 0, wreck: 0, x: 0, z: 0, h: 0, isTraffic: true };
}

/** Place libre pour un véhicule : loin des joueurs encore en piste, sans voisin trop proche sur la voie. */
function freeSpot(R, s, lane, start) {
  for (const c of R.cars) {
    if (c.crashed) continue;
    const d = wrap(s - modP(c.z));
    // contresens : rien ne naît devant nous dans la zone visible (il apparaîtrait d'un coup) ni juste derrière
    if (start ? d > -60 && d < 400 : d > -150 && d < 1000) return false;
  }
  for (const o of R.traffic) if ((o.lane === lane || o.tl === lane) && Math.abs(wrap(o.s - s)) < o.hl + 18) return false;
  return true;
}
function spawn(R, o, start = false) {
  for (let tries = 0; tries < 40; tries++) {
    const s = rnd(R) * RUSH_PERIOD, lane = Math.floor(rnd(R) * LANES);
    if (!freeSpot(R, s, lane, start)) continue;
    Object.assign(o, newTraffic(R, o.i, s, lane));
    return true;
  }
  return false;
}

export function setupRush(R, level = 'debutant') {
  R.rseed = 12345; R.rushL = level; R.laps = Infinity;
  const L = RUSH_LEVELS[level] || RUSH_LEVELS.debutant;
  R.traffic = []; R.barrels = [];
  for (let i = 0; i < L.n0; i++) { const o = newTraffic(R, i, 0, 0); if (spawn(R, o, true)) R.traffic.push(o); }
  for (const c of R.cars) Object.assign(c, { rl: Math.max(0, RUSH_LIDS.indexOf(level)), z0: c.z, dist: 0, score: 0, nearPts: 0, near: 0, combo: 1, comboT: 0, bestCombo: 1, crashed: false, rushT: 0, palier: 0, rnear: {} });
  placeTraffic(R);
}

/** Cap d'un véhicule de la circulation : face à -z (contresens), incliné pendant un changement de voie. */
export const trafficHeading = (chg, v) => Math.atan2(-(chg || 0), -Math.max(5, v));
function placeTraffic(R) { for (const o of R.traffic) { o.x = -o.lat; o.z = o.s; if (!(o.wreck > 0)) o.h = trafficHeading(o.chg, o.v); } }

// Recouvrement de deux rectangles orientés (centre, cap, demi-largeur, demi-longueur), test des axes séparateurs
function obb(ax, az, ah, aw, al, bx, bz, bh, bw, bl) {
  const A = [[Math.sin(ah), Math.cos(ah)], [Math.cos(ah), -Math.sin(ah)]], B = [[Math.sin(bh), Math.cos(bh)], [Math.cos(bh), -Math.sin(bh)]];
  const dx = bx - ax, dz = bz - az;
  for (const [ux, uz] of [...A, ...B]) {
    const ra = al * Math.abs(A[0][0] * ux + A[0][1] * uz) + aw * Math.abs(A[1][0] * ux + A[1][1] * uz);
    const rb = bl * Math.abs(B[0][0] * ux + B[0][1] * uz) + bw * Math.abs(B[1][0] * ux + B[1][1] * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}

/** Avant la physique : une voiture accidentée glisse jusqu'à l'arrêt et ne conduit plus. */
export function rushBefore(R, c) {
  if (!c.crashed) return false;
  const v = Math.hypot(c.vx, c.vz), nv = Math.max(0, v - 18 / 60);
  if (v > 0) { c.vx *= nv / v; c.vz *= nv / v; }
  c.x += c.vx / 60; c.z += c.vz / 60;
  c.h += (c.wspin || 0) / 60; c.wspin = (c.wspin || 0) * 0.965;
  c.wreck = 99; // l'affichage et la prédiction en ligne traitent la voiture comme une épave
  return true;
}

function crash(R, c, o) {
  c.crashed = true; c.finished = true; c.finishTime = R.t; c.out = false;
  c.drifting = false; c.boosting = false; c.wreck = 99;
  // on dégage la voiture du véhicule percuté (sinon elle apparaît encastrée dedans)
  const hw = c.cfg.hw || 0.95, hl = c.cfg.hl || 2.2;
  for (let k = 0; k < 30; k++) {
    const dz = wrap(o.s - modP(c.z)), tz = c.z + dz;
    if (!obb(c.x, c.z, c.h, hw, hl, o.x, tz, o.h, o.hw, o.hl)) break;
    if (Math.abs(dz) > o.hl * 0.6) c.z -= Math.sign(dz) * 0.15; else c.x += Math.sign(c.x - o.x || 1) * 0.15;
  }
  const sgn = c.x > o.x ? 1 : -1;
  c.wspin = sgn * (2.5 + Math.min(3, Math.hypot(c.vx, c.vz) / 14));
  c.vx *= 0.45; c.vz = c.vz * 0.45 + TRAFFIC_DIR * o.v * 0.3;
  o.wreck = 7; o.wspin = -sgn * 1.6; o.v *= 0.5;
  R.events.push({ type: 'crash', car: c.id, x: c.x, z: c.z, score: c.score });
}

/** Choc frontal ? Recouvrement latéral (axe x du monde) entre la voiture et le véhicule au moment du contact :
 *  faible = on l'a accroché par le côté ; grand = on l'a percuté par l'avant (ou il nous a percutés). */
export function rushFrontal(c, o, tx) {
  const hw = c.cfg.hw || 0.95, hl = c.cfg.hl || 2.2;
  const ex = hw * Math.abs(Math.cos(c.h)) + hl * Math.abs(Math.sin(c.h)), ox = o.hw * Math.abs(Math.cos(o.h)) + o.hl * Math.abs(Math.sin(o.h));
  return ex + ox - Math.abs(c.x - tx) > SIDE_PEN;
}

/** Accrochage par le côté : rebond (le véhicule de la circulation ne bouge pas, il est « infiniment lourd »). */
function bump(R, c, o, tz) {
  const ob = { x: o.x, z: tz, h: o.h, vx: -(o.chg || 0), vz: TRAFFIC_DIR * o.v, cfg: { hw: o.hw, hl: o.hl } };
  const vx0 = c.vx;
  collidePair(c, ob, true);
  // écart garanti et petite poussée vers l'extérieur, même si la physique n'a presque rien renvoyé
  const sgn = c.x >= o.x ? 1 : -1;
  if (Math.sign(c.vx - vx0 || 0) !== sgn || Math.abs(c.vx - vx0) < 3) c.vx = vx0 * 0.2 + sgn * 4;
  const sp = Math.hypot(c.vx, c.vz), keep = 0.9;
  c.vz *= keep;
  c.bumpT = BUMP_LOCK; c.bumpO = o.i;
  delete c.rnear[o.i];
  if (c.combo > 1) R.events.push({ type: 'comboEnd', car: c.id, combo: c.combo });
  c.combo = 1; c.comboT = 0;
  R.events.push({ type: 'bump', car: c.id, x: c.x, z: c.z, px: (c.x + o.x) / 2, pz: (c.z + tz) / 2, k: Math.min(9, 3 + sp / 12), sgn });
}

/** Après la physique : circulation, vitesse mini, frôlements, accidents, score. */
export function rushAfter(R, started) {
  const dt = 1 / 60, L = RUSH_LEVELS[R.rushL] || RUSH_LEVELS.debutant;
  stepTraffic(R, dt);
  if (!started) return;
  // circulation de plus en plus dense
  const want = Math.min(L.nMax, Math.floor(L.n0 + L.nRate * R.t));
  if (R.traffic.length < want && R.frame % 20 === 0) { const o = newTraffic(R, R.traffic.length, 0, 0); if (spawn(R, o)) R.traffic.push(o); }
  for (const c of R.cars) {
    if (c.crashed) continue;
    c.rushT = (c.rushT || 0) + dt;
    // distance : seulement la progression vers l'avant
    const d = c.z - c.z0; if (d > c.dist) c.dist = d;
    const p = rushPalier(c);
    if (p > (c.palier || 0)) { c.palier = p; R.events.push({ type: 'palier', car: c.id, n: p, vmin: Math.round(rushVmin(c) * 3.6) }); }
    if (c.bumpT > 0) c.bumpT -= dt;
    if (c.comboT > 0 && (c.comboT -= dt) <= 0) { c.comboT = 0; if (c.combo > 1) R.events.push({ type: 'comboEnd', car: c.id, combo: c.combo }); c.combo = 1; }
    const cz = modP(c.z), hw = c.cfg.hw || 0.95, hl = c.cfg.hl || 2.2;
    const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
    for (const o of R.traffic) {
      const dz = wrap(o.s - cz);
      if (dz > 30 || dz < -30) { if (c.rnear[o.i] !== undefined) delete c.rnear[o.i]; continue; }
      const tz = c.z + dz, tx = o.x;
      if (obb(c.x, c.z, c.h, hw, hl, tx, tz, o.h, o.hw, o.hl)) {
        // déjà en train de rebondir sur ce véhicule : on le laisse filer le long de la carrosserie
        if (c.bumpT > 0 && c.bumpO === o.i) { const sgn = c.x >= tx ? 1 : -1; c.x += sgn * 0.08; continue; }
        if (rushFrontal(c, o, tx)) { crash(R, c, o); break; }
        bump(R, c, o, tz); continue;
      }
      if (o.wreck > 0) continue;
      const along = Math.abs(dz) < o.hl + hl + 0.5, gap = Math.abs(tx - c.x) - o.hw - hw;
      if (along && gap < NEAR_GAP) c.rnear[o.i] = Math.min(c.rnear[o.i] ?? 9, gap);
      // frôlement validé quand on a dépassé le véhicule, assez vite
      if (c.rnear[o.i] !== undefined && dz < -(o.hl + hl)) {
        const g = c.rnear[o.i]; delete c.rnear[o.i];
        if (vf - TRAFFIC_DIR * o.v > 5) { // contresens : la vitesse de croisement s'ajoute
          const close = g < CLOSE_GAP, pts = NEAR_PTS * (close ? 2 : 1) * c.combo;
          c.nearPts += pts; c.near++;
          R.events.push({ type: 'near', car: c.id, pts, combo: c.combo, close });
          c.combo = Math.min(COMBO_MAX, c.combo + 1); c.bestCombo = Math.max(c.bestCombo, c.combo); c.comboT = COMBO_TIME;
        }
      }
    }
    c.score = Math.floor(c.dist) + c.nearPts;
  }
  // tout le monde accidenté : partie finie
  const humans = R.cars.filter((c) => !c.isAI);
  if (!R.over && humans.length && humans.every((c) => c.crashed)) { R.over = true; R.events.push({ type: 'rushOver' }); }
}

function stepTraffic(R, dt) {
  const T = R.traffic;
  // voies triées par position : chaque véhicule suit celui de devant
  const lanes = Array.from({ length: LANES }, () => []);
  for (const o of T) { lanes[o.lane].push(o); if (o.tl !== o.lane) lanes[o.tl].push(o); }
  for (const ln of lanes) ln.sort((a, b) => a.s - b.s);
  const leader = new Map();
  lanes.forEach((ln, li) => {
    for (let k = 0; k < ln.length; k++) {
      // contresens : le véhicule de devant est celui de plus petite abscisse
      const o = ln[k], nx = ln[(k - 1 + ln.length) % ln.length];
      if (nx === o) continue;
      let gap = o.s - nx.s; if (gap <= 0) gap += RUSH_PERIOD; gap -= nx.hl + o.hl;
      const cur = leader.get(o); if (!cur || gap < cur.gap) leader.set(o, { o: nx, gap, li });
    }
  });
  for (const o of T) {
    if (o.wreck > 0) { // véhicule accidenté : s'arrête en tournant, puis repart ailleurs
      o.v = Math.max(0, o.v - 14 * dt); o.h += (o.wspin || 0) * dt; o.wspin = (o.wspin || 0) * 0.96;
      o.s = modP(o.s + TRAFFIC_DIR * o.v * dt);
      if ((o.wreck -= dt) <= 0) spawn(R, o);
      continue;
    }
    const L = leader.get(o);
    let target = o.vd;
    if (L) {
      const safe = 6 + o.v * 0.9;
      if (L.gap < safe) target = Math.min(target, L.o.v * (L.gap < 4 ? 0.8 : 1) - (safe - L.gap) * 0.15);
    }
    target = Math.max(0, target);
    o.v += Math.max(-7 * dt, Math.min(2.2 * dt, target - o.v));
    o.s = modP(o.s + TRAFFIC_DIR * o.v * dt);
    // changement de voie : clignotant 0,9 s, puis glissement latéral
    if (o.tl !== o.lane || o.blink) {
      if (o.blink > 0) { o.blink -= dt; if (o.blink <= 0) o.blink = 0; }
      else {
        const tl = laneLat(o.tl), d = tl - o.lat, st = Math.sign(d) * Math.min(Math.abs(d), 2.4 * dt);
        o.lat += st; o.chg = st / dt;
        if (Math.abs(tl - o.lat) < 0.01) { o.lat = tl; o.lane = o.tl; o.chg = 0; }
      }
    } else if (L && L.gap < 35 && L.o.v < o.vd - 2 && rnd(R) < 0.012) {
      const dirs = rnd(R) < 0.5 ? [1, -1] : [-1, 1];
      for (const d of dirs) {
        const nl = o.lane + d; if (nl < 0 || nl >= LANES || (o.kind >= 2 && !HEAVY_OK(nl))) continue;
        if (T.some((p) => p !== o && (p.lane === nl || p.tl === nl) && wrap(o.s - p.s) > -(p.hl + o.hl + 14) && wrap(o.s - p.s) < p.hl + o.hl + 18)) continue;
        // pas de déboîtement injouable : jamais sur la voie d'un joueur qu'il va croiser dans les 2-3 s
        if (R.cars.some((c) => !c.crashed && Math.abs(-c.x - laneLat(nl)) < 2.6 && wrap(o.s - modP(c.z)) > -6 && wrap(o.s - modP(c.z)) < 160)) continue;
        o.tl = nl; o.blink = 0.9; o.bdir = d; break;
      }
    }
  }
  placeTraffic(R);
}

/** Classement : au score (les accidentés gardent le leur). */
export function rushPlaces(R) {
  [...R.cars].sort((a, b) => (b.score || 0) - (a.score || 0)).forEach((c, i) => { c.place = i + 1; });
}

// ---------- Carrière : 20 épreuves par niveau (Débutant, Intermédiaire, Expert) ----------
// Objectifs : score, distance (km), frôlements, combo. Ambiance qui varie (jour, couchant, nuit, pluie).
const GOALS = ['score', 'dist', 'near', 'score', 'combo'];
const AMB = ['jour', 'couchant', 'nuit', 'jour', 'pluie', 'couchant', 'nuit'];
const SCALE = { debutant: 1, intermediaire: 1.7, expert: 2.6 };
function goalTarget(g, L, k) { // k = 0..19
  const f = SCALE[L], t = k / 19;
  if (g === 'score') return Math.round((3000 + 22000 * t ** 1.3) * f / 500) * 500;
  if (g === 'dist') return Math.round((2 + 8 * t ** 1.2) * (0.8 + 0.3 * f) * 2) / 2; // km
  if (g === 'near') return Math.round((6 + 44 * t ** 1.2) * (0.7 + 0.35 * f));
  return Math.min(10, Math.round(3 + 6 * t * (0.75 + 0.15 * f))); // combo
}
export const RUSH_CAREER = Object.fromEntries(RUSH_LIDS.map((L) => [L, Array.from({ length: 20 }, (_, k) => {
  const goal = GOALS[k % GOALS.length];
  return { n: k + 1, goal, target: goalTarget(goal, L, k), amb: AMB[(k + RUSH_LIDS.indexOf(L) * 2) % AMB.length] };
})]));
export const rushGoalText = (e) => e.goal === 'score' ? `Marque ${e.target.toLocaleString('fr-FR')} points` : e.goal === 'dist' ? `Parcours ${String(e.target).replace('.', ',')} km` : e.goal === 'near' ? `Réussis ${e.target} frôlements` : `Atteins un combo ×${e.target}`;
export const rushGoalMet = (e, c) => e.goal === 'score' ? c.score >= e.target : e.goal === 'dist' ? c.dist >= e.target * 1000 : e.goal === 'near' ? c.near >= e.target : c.bestCombo >= e.target;
export const rushKey = (L, n) => `cev:rush:${L}:${n}`;
export const rushCount = (profile, L) => (RUSH_CAREER[L] || []).filter((e) => (profile.done || {})[rushKey(L, e.n)]).length;
/** Équilibrage 15/12 : sans réduction, l'Heure de pointe rapportait ≈ 60 crédits/min, deux fois la Course (≈ 30 cr/min
 *  pour une course de 3 tours à 65 s) ; avec le ÷3 de la Course (0,3) elle tombait à ≈ 18 cr/min. 0,5 ≈ même rythme que la Course. */
export const RUSH_CREDIT_RATE = 0.5;
/** Gains d'une partie : XP et crédits selon le score (et un bonus si l'objectif d'épreuve est atteint). */
export function rushGain(c, goalOk = false) {
  // Équilibrage 15/12 : crédits × RUSH_CREDIT_RATE (le mode est arrivé après le ÷3 des crédits de la Course)
  const k = RUSH_CREDIT_RATE;
  const lines = [{ label: `Distance : ${(c.dist / 1000).toFixed(1).replace('.', ',')} km`, xp: Math.round(c.dist / 40), cr: Math.round(c.dist / 90 * k) }];
  if (c.near) lines.push({ label: `Frôlements : ${c.near} (combo max ×${c.bestCombo})`, xp: Math.round(c.nearPts / 25), cr: Math.round(c.nearPts / 60 * k) });
  if (goalOk) lines.push({ label: 'Objectif réussi', xp: 150, cr: Math.round(100 * k) });
  return { lines, xp: lines.reduce((s, l) => s + l.xp, 0), cr: lines.reduce((s, l) => s + l.cr, 0) };
}

// ---------- En ligne (client) : état reçu du serveur, puis projeté au présent à chaque image ----------
/** rt : circulation [s, lat, v, voie, voie visée, clignotant, cap si accidenté] ; rs : score des voitures (même ordre que R.cars). */
export function rushApplyNet(R, rt, rs, at) {
  if (rt) rt.forEach((a, i) => {
    let o = R.traffic[i];
    if (!o) { const K = KINDS[kindOf(i)]; o = R.traffic[i] = { i, kind: kindOf(i), hw: K.hw, hl: K.hl, s: 0, lane: 0, tl: 0, lat: 0, v: 0, blink: 0, chg: 0, wreck: 0, x: 0, z: 0, h: 0, isTraffic: true }; }
    o.ns = a[0]; o.nlat = a[1]; o.v = a[2]; o.lane = a[3]; o.tl = a[4]; o.blink = a[5] ? 0.5 : 0; o.bdir = a[5] || o.bdir; o.nAt = at;
    if (a[6] != null) { o.wreck = 1; o.h = a[6]; } else o.wreck = 0;
  });
  if (rs) rs.forEach((a, i) => {
    const c = R.cars[i]; if (!c) return;
    c.score = a[0]; c.dist = a[1]; c.near = a[2]; c.combo = a[3]; c.comboT = a[4]; c.bestCombo = a[5]; c.rushT = a[7];
    if (a[6] && !c.crashed) { c.crashed = true; c.finished = true; c.finishTime = R.t; }
  });
}
/** Position affichée de la circulation à l'instant now (s), avec une avance « lead » (s) pour rejoindre ma voiture prédite. */
export function rushProject(R, now, lead = 0) {
  for (const o of R.traffic) {
    if (o.nAt == null) continue;
    const e = Math.max(0, Math.min(0.5, now - o.nAt)) + lead;
    o.s = modP(o.ns + TRAFFIC_DIR * o.v * e);
    let lat = o.nlat, chg = 0;
    if (o.tl !== o.lane && !o.blink && !o.wreck) { const d = laneLat(o.tl) - lat, st = Math.sign(d) * Math.min(Math.abs(d), 2.4 * e); lat += st; chg = Math.sign(d) * 2.4; }
    o.lat = lat; o.x = -lat; o.z = o.s;
    if (!o.wreck) o.h = trafficHeading(chg, o.v);
  }
}
