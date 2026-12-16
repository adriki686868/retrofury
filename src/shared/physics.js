// Physique arcade déterministe, pas fixe (1/60 s). Aucun accès au DOM ni à Three.js :
// ce module tournera tel quel sur le serveur autoritaire du multijoueur.
import { weatherFor, WEATHER_FX, windDir } from './weather.js';
import { queryTrack, warpAt } from './track.js';
import { rushVmin } from './rush.js';

export const DT = 1 / 60;

export function createCar(id, cfg, x, z, h) {
  return {
    id, cfg, x, z, h, vx: 0, vz: 0, steer: 0,
    boost: 0, boosting: false, drifting: false, driftDir: 0, autoT: 0, recover: 0, recoverDur: 1, driftAmt: 0, driftAxis: 0, driftV: 0, driftP: 0,
    idx: -1, s: 0, lat: 0, offroad: false, grassT: 0, ice: false, slip: 0, hit: 0, spin: 0, stun: 0,
    pickupCd: {}, // cooldown des bonus ramassés (par index)
    anti: 0, antiT: 0, annT: 0, // Ère dimensionnelle : jauge d'antimatière, mode antimatière (s), annihilation (s)
  };
}

/** Entrées normalisées : throttle/brake 0..1, steer -1..1 (+ = gauche), drift/boost booléens. */
export const emptyInput = () => ({ throttle: 0, brake: 0, steer: 0, drift: false, boost: false, autoDrift: false });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Antimatière (Ère dimensionnelle, Adrien 15/12) : jauge pleine + touche de boost = 4 s de mode antimatière
// (vitesse +20 %, on traverse les autres en les éjectant). Un mur touché pendant ces 4 s = annihilation,
// la voiture réapparaît 2 s plus tard au milieu de la piste.
export const ANTI = { dur: 4, speed: 1.2, accel: 1.3, annihil: 2, wallVn: 2.5, respawn: 0.45 };

export function stepCar(c, inp, T, dt = DT) {
  const k = c.cfg;
  if (T.def?.warp && c.s != null) dt *= warpAt(T, c.s); // temps tordu : la voiture vit plus lentement dans le puits
  if (c.annT > 0) { // annihilée : immobile et invisible, puis réapparition au centre de la piste
    c.annT -= dt; c.vx = c.vz = 0; c.drifting = false; c.boosting = false;
    if (c.annT <= 0) {
      c.annT = 0;
      const i = c.idx >= 0 ? c.idx : queryTrack(T, c.x, c.z).idx;
      c.x = T.px[i]; c.z = T.pz[i]; c.h = T.heading[i];
      const v = k.maxSpeed * ANTI.respawn; c.vx = Math.sin(c.h) * v; c.vz = Math.cos(c.h) * v;
      c.spin = 0; c.stun = 0; c.recover = 0; c.ghostT = 1.2; // court instant sans contact pour ne pas être percutée à la réapparition
    }
    return;
  }
  if (c.ghostT > 0) c.ghostT -= dt;
  if (c.antiT > 0) c.antiT = Math.max(0, c.antiT - dt);
  else if (c.anti >= 1 && inp.boost) { c.antiT = ANTI.dur; c.anti = 0; }
  const anti = c.antiT > 0;
  // Direction de la voiture
  let fx = Math.sin(c.h), fz = Math.cos(c.h);
  let vf = c.vx * fx + c.vz * fz;
  const speed = Math.abs(vf);

  // Volant lissé : plus réactif au retour au centre
  const target = clamp(inp.steer, -1, 1);
  const rate = Math.abs(target) < Math.abs(c.steer) ? 14 : 11; // plus réactif (≈ 90 ms pour braquer)
  c.steer += (target - c.steer) * Math.min(1, rate * dt);

  // Drift : touche dédiée, ou automatique si braquage fort à haute vitesse
  const wantsAuto = inp.autoDrift && Math.abs(inp.steer) > 0.85 && vf > k.maxSpeed * 0.55 && inp.throttle > 0;
  c.autoT = wantsAuto ? c.autoT + dt : 0;
  const driftKey = inp.drift || c.autoT > 0.18;
  // touches pressées en même temps (drift + direction) : on lit l'intention, pas le volant encore en train de tourner
  const steerIn = Math.abs(target) > Math.abs(c.steer) ? target : c.steer;
  if (!c.drifting && driftKey && vf > 15 && Math.abs(steerIn) > 0.2) {
    c.drifting = true; c.driftDir = Math.sign(steerIn); if (c.driftAmt < 0.1) c.driftAxis = c.driftDir;
    c.driftV = Math.hypot(c.vx, c.vz); // vitesse d'entrée : le drift ne pourra ni la dépasser ni freiner
  }
  // Changement de côté sans relâcher le drift : braquer franchement de l'autre côté
  // pendant un court instant fait basculer le drift (enchaînement gauche/droite).
  if (c.drifting && Math.sign(c.steer) === -c.driftDir && Math.abs(c.steer) > 0.55) {
    c.flipT = (c.flipT || 0) + dt;
    if (c.flipT > 0.1) { c.driftDir = -c.driftDir; c.flipT = 0; }
  } else c.flipT = 0;
  if (c.drifting && (!driftKey || vf < 9)) {
    // Glisse de sortie proportionnelle à la vitesse : plus on va vite, plus elle dure
    c.drifting = false;
    const f = Math.max(0, Math.min(1, vf / k.maxSpeed));
    c.recoverDur = c.recover = k.driftRecoverMin + (k.driftRecoverMax - k.driftRecoverMin) * f;
  }
  c.recover = Math.max(0, c.recover - dt);

  // Fluidité : l'intensité du drift (0..1) et son côté (-1..1) évoluent progressivement,
  // pour des entrées, sorties et changements de côté sans à-coup.
  c.driftAmt += ((c.drifting ? 1 : 0) - c.driftAmt) * Math.min(1, dt * (c.drifting ? 9 : 6));
  if (c.drifting) c.driftAxis += (c.driftDir - c.driftAxis) * Math.min(1, dt * 7);
  const a = c.driftAmt;

  // Braquage
  // Drift progressif : l'angle suit l'inclinaison du stick vers le côté du drift.
  // Stick neutre = l'arrière décroche à peine ; stick à fond = drift maximal. Ajustable en continu.
  const push = clamp(c.steer * Math.sign(c.driftAxis || c.driftDir || 1), 0, 1);
  c.driftP += ((c.drifting ? push : 0) - c.driftP) * Math.min(1, dt * 5);
  const driftEff = c.driftAxis * (0.1 + 0.95 * c.driftP);
  const eff = c.steer + (driftEff - c.steer) * a;
  const turn = k.turnRate * (1 + (k.driftTurn - 1) * a);
  const sf = clamp(vf / 7, -1, 1) * (1 - k.highSpeedTurn * Math.min(1, speed / k.maxSpeed));
  // Après un choc : la voiture tourne sur elle-même un instant et répond moins bien (vrai accident)
  c.stun = Math.max(0, c.stun - dt);
  const ctl = 1 - Math.min(0.7, c.stun * 1.4);
  // En l'air (saut lunaire) : plus de braquage ni de moteur jusqu'à la réception
  const air = c.air > 0;
  if (air) c.air = Math.max(0, c.air - dt);
  c.h += eff * turn * sf * ctl * (air ? 0.35 : 1) * dt + c.spin * dt;
  c.spin *= Math.exp(-3.5 * dt);
  if (Math.abs(c.spin) < 0.01) c.spin = 0;

  // Nouveau repère après rotation (la vitesse monde est conservée => glissement naturel)
  fx = Math.sin(c.h); fz = Math.cos(c.h);
  const rx = -fz, rz = fx;
  vf = c.vx * fx + c.vz * fz;
  let vl = c.vx * rx + c.vz * rz;

  // Surface
  const q = queryTrack(T, c.x, c.z, c.idx);
  c.idx = q.idx; c.s = q.s; c.lat = q.lat;
  // Hors piste quand le centre de la voiture dépasse le bord extérieur du vibreur (moitié de la voiture dehors)
  c.offroad = Math.abs(q.lat) > T.half + 1.5;
  // Le freinage de l'herbe monte progressivement : un passage bref coûte peu, y rester coûte cher
  c.grassT = c.offroad ? Math.min(1, c.grassT + dt / 0.8) : Math.max(0, c.grassT - dt * 3);
  const gk = c.grassT * c.grassT;
  const sf2 = T.surf ? T.surf[q.idx] : 0;
  c.ice = !c.offroad && sf2 === 1;  // glace vive : on dérape
  c.snow = sf2 === 2 || (c.offroad && T.def.edge === 'snow'); // neige : adhérence réduite
  c.beam = !c.offroad && sf2 === 4;
  if (sf2 === 3 && !c.offroad && !c.boosting) c.boost = Math.min(1, c.boost + 0.09 * dt); // côté jour : la lumière recharge le boost
  // Relief : la pente freine en montée et pousse en descente (gravité arcade, le long du tracé)
  // montée : léger ralentissement seulement (voulu par Adrien) ; descente : petit gain
  if (T.jumpAt && !air && T.jumpAt[q.idx] && !c.offroad && vf > 20 && !(c.airCd > 0)) {
    c.airMax = c.air = Math.min(1.5, Math.max(0.7, vf * 0.03)); c.airCd = c.air + 1;
  }
  if (c.airCd > 0) c.airCd -= dt;
  if (T.slope && !air) { const sl = T.slope[q.idx], ga = -(sl > 0 ? 1.5 : 2.5) * sl * dt; c.vx += T.tx[q.idx] * ga; c.vz += T.tz[q.idx] * ga; }

  // Boost (jauge rechargée par les drifts et les bonus)
  c.boosting = !anti && inp.boost && c.boost > 0 && vf > 2;
  if (c.boosting) c.boost = Math.max(0, c.boost - k.boostDrain * dt);

  // aiTop : IA poussée par le niveau dynamique (ai.js, rubberBand) ; 1 pour les joueurs
  let top = k.maxSpeed * (c.aiTop || 1) * (anti ? k.boostMax * ANTI.speed : c.boosting ? k.boostMax : 1) * (1 - (1 - k.offroadMax) * gk);

  // Adhérence latérale. Après un drift, l'adhérence revient progressivement : la voiture continue de glisser
  // et l'essentiel du glissement est rendu en vitesse (on ne « plante » pas en sortie).
  const r = c.recover / (c.recoverDur || 1);
  const gripNormal = k.driftGrip + (k.grip - k.driftGrip) * (1 - r) ** 2;
  let grip = gripNormal + (k.driftGrip - gripNormal) * a;
  // Herbe/brousse : les pneus accrochent mal ; glace : presque plus d'adhérence, on dérape
  if (c.offroad) grip *= 1 - 0.35 * gk;
  if (c.ice) grip *= 0.16;
  else if (c.snow) grip *= Math.min(1, 0.6 * (k.snowGrip || 1));
  // Météo : pluie/orage = route mouillée (moins d'adhérence) ; tempête = rafales de vent latérales
  if (T.def && !T.wx) { const w = WEATHER_FX[weatherFor(T.def)] || WEATHER_FX.clear, d = windDir(T.def); T.wx = { ...w, wx: Math.sin(d), wz: Math.cos(d) }; }
  const WX = T.wx;
  if (WX && !c.ice && !c.snow) grip *= WX.grip;
  if (T.def && T.def.grip) grip *= T.def.grip; // Lune : gravité basse, la voiture glisse plus
  const keep = Math.exp(-grip * dt);
  // Le glissement se traite comme un angle entre le nez de la voiture et sa trajectoire :
  // l'adhérence ramène la trajectoire vers le nez (la voiture « carve »), le frottement des pneus
  // en travers fait perdre de la vitesse. La norme de la vitesse ne peut que baisser : le drift
  // n'offre jamais de vitesse.
  const spd = Math.hypot(vf, vl);
  if (vf > 3) {
    let ang = Math.atan2(vl, vf) * keep;
    // Limite d'angle douce : au-delà de l'angle max, l'adhérence augmente progressivement
    // (pas de tête-à-queue, et pas de blocage sec qui saccade)
    // L'angle autorisé dépend de l'inclinaison du stick : relâcher le stick referme le drift en douceur.
    const maxAng = k.driftMaxAngle * (1 - a * (1 - (0.2 + 0.8 * c.driftP)));
    const over = Math.abs(ang) - maxAng;
    if (over > 0) ang = Math.sign(ang) * (maxAng + over * Math.exp(-10 * dt));
    const scrub = Math.max(0, 1 - Math.abs(Math.sin(ang)) * k.driftScrub * dt);
    vf = spd * scrub * Math.cos(ang);
    vl = spd * scrub * Math.sin(ang);
  } else vl *= keep;
  if (WX && WX.wind && speed > 6) {
    const gust = 0.35 + 0.65 * Math.max(0, Math.sin((c.s || 0) / 70) * Math.sin((c.s || 0) / 23 + 1.3));
    vl += (WX.wx * rx + WX.wz * rz) * WX.wind * gust * Math.min(1, speed / 30) * dt;
  }
  c.slip = Math.abs(vl);

  // Le drift recharge la jauge de boost, proportionnellement à la glisse
  // Le boost vient du dérapage réel (angle entre le nez et la trajectoire), pas de la touche :
  // drift avec stick neutre (arrière qui décroche à peine) = presque rien ; vraie glisse = jauge qui monte.
  const slipAng = Math.abs(Math.atan2(vl, Math.max(vf, 0.1)));
  const slideK = Math.max(0, Math.min(1, (slipAng - 0.14) / 0.35));
  // Glace / neige : la voiture glisse toute seule ; seul un vrai drift (touche) recharge, et bien moins vite
  // (sinon la jauge se remplissait en continu et le boost devenait gratuit — retour d'Adrien 13/12).
  const surfK = c.ice ? (a > 0.3 ? 0.22 : 0) : c.snow ? (a > 0.3 ? 0.4 : 0) : 1;
  if (vf > 12 && !c.offroad && slideK > 0 && surfK > 0) c.boost = Math.min(1, c.boost + k.driftCharge * 1.2 * slideK * surfK * dt);

  // Moteur / freins
  if (inp.throttle > 0 && vf >= -0.5 && !air) {
    const grip2 = 1;
    const surf = c.ice ? 0.45 : c.offroad ? 1 - 0.3 * gk : c.snow ? 0.85 : 1; // les roues patinent sur la glace et l'herbe
    if (vf < top) vf += (k.accel * grip2 * surf * ctl * (1 - 0.72 * (vf / top) ** 2) + (anti ? k.boostAccel * ANTI.accel : c.boosting ? k.boostAccel : 0)) * inp.throttle * dt;
  }
  if (inp.brake > 0) {
    if (vf > 0.5) vf -= k.brake * inp.brake * (c.ice ? 0.3 : c.offroad ? 0.7 : c.snow ? 0.75 : 1) * dt;
    else vf = Math.max(vf - k.accel * 0.6 * inp.brake * dt, -k.reverseMax);
  } else if (inp.throttle > 0 && vf < -0.5) {
    vf += k.brake * dt; // remettre les gaz en marche arrière freine
  }
  if (inp.throttle === 0 && inp.brake === 0) vf -= vf * 0.28 * dt + Math.sign(vf) * Math.min(Math.abs(vf), 1.5 * dt);
  if (vf > top) vf -= (vf - top) * (c.offroad ? 1.5 : 0.9) * dt; // retour vers la vitesse max (sortie de boost, herbe)
  // Drift neutre en vitesse : il ne freine pas et ne fait pas gagner de vitesse.
  // Gaz tenus : la vitesse d'entrée est conservée. Gaz relâchés ou frein : on ralentit normalement.
  if (c.drifting) {
    const v = Math.hypot(vf, vl);
    if (c.boosting || anti) c.driftV = v; // le boost (gagné en driftant) peut, lui, accélérer
    else if (inp.throttle > 0 && inp.brake === 0 && !c.offroad && v > 0.01) { const f = c.driftV / v; vf *= f; vl *= f; }
    else c.driftV = Math.min(c.driftV, v);
  }

  // Heure de pointe : vitesse minimale imposée (paliers), on ne peut pas freiner en dessous
  if (T.straight) { const vm = rushVmin(c); if (vm > 0 && vf < vm) vf = Math.min(vm, vf + 30 * dt); }
  c.vx = fx * vf + rx * vl;
  c.vz = fz * vf + rz * vl;
  const idx0 = c.idx;
  c.x += c.vx * dt; c.z += c.vz * dt;

  // Barrière au bout de l'herbe
  c.hit = Math.max(0, c.hit - dt);
  const q2 = queryTrack(T, c.x, c.z, c.idx);
  if (Math.abs(q2.lat) > T.limit) {
    const side = Math.sign(q2.lat), over = Math.abs(q2.lat) - T.limit;
    c.x -= q2.rx * side * over; c.z -= q2.rz * side * over;
    const nx = q2.rx * side, nz = q2.rz * side; // normale vers le mur
    const vn = c.vx * nx + c.vz * nz;
    if (vn > ANTI.wallVn && anti) { c.annT = ANTI.annihil; c.antiT = 0; c.annX = c.x; c.annZ = c.z; c.vx = c.vz = 0; return; } // annihilation
    if (vn > 0) {
      // Choc : rebond (la voiture est projetée), perte de vitesse selon la violence de l'impact,
      // rotation qui écarte le nez du mur et perte de contrôle brève.
      const tx = c.vx - nx * vn, tz = c.vz - nz * vn;
      const loss = Math.max(0.62, 1 - vn * 0.022);
      c.vx = tx * loss - nx * vn * 0.35; c.vz = tz * loss - nz * vn * 0.35;
      if (vn > 2) {
        const fxw = Math.sin(c.h), fzw = Math.cos(c.h);
        const wallRight = (nx * -fzw + nz * fxw) > 0;
        c.spin += (wallRight ? 1 : -1) * Math.min(1.4, vn * 0.08);
        c.stun = Math.max(c.stun, Math.min(0.35, vn * 0.02));
        c.drifting = false; c.recover = 0;
      }
      if (vn > 4) c.hit = Math.min(0.6, 0.2 + vn * 0.02);
      c.wallVn = Math.max(c.wallVn || 0, vn);
      // animation du choc (client) : vitesse perdue et point de contact (côté de la voiture contre le mur)
      if (vn > 1.5) jolt(c, -nx * vn * 1.35, -nz * vn * 1.35, c.x + nx * (c.cfg.hw || 1), c.z + nz * (c.cfg.hw || 1), vn);
    }
    c.vx *= 0.995; c.vz *= 0.995;
    // Anti-blocage : nez planté dans le mur à basse vitesse -> la voiture pivote d'elle-même
    // vers la direction du mur la plus proche de la course et se décolle un peu.
    const fxw = Math.sin(c.h), fzw = Math.cos(c.h);
    const into = fxw * nx + fzw * nz;
    const spd = Math.hypot(c.vx, c.vz);
    if (into > 0.15 && spd < 14) {
      const tx = q2.fx ?? Math.sin(T.heading[q2.idx ?? c.idx]), tz = q2.fz ?? Math.cos(T.heading[q2.idx ?? c.idx]);
      const fwd = fxw * tx + fzw * tz >= -0.3 ? 1 : -1;
      const target = Math.atan2(tx * fwd, tz * fwd);
      let d = target - c.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.h += Math.sign(d) * Math.min(Math.abs(d), 4.2 * dt);
      c.spin *= 0.5;
      c.x -= nx * 0.04; c.z -= nz * 0.04;
    }
  }
  if (T.portals) portal(c, T, idx0, q2);
}

/** Faille (portail) : la voiture qui passe dans l'anneau d'entrée ressort par celui de sortie, même vitesse,
 *  même décalage latéral, orientée selon la piste à la sortie. */
function portal(c, T, idx0, q) {
  const N = T.N;
  for (const p of T.portals) {
    const before = (p.a - idx0 + N) % N, after = (q.idx - p.a + N) % N;
    if (!(before > 0 && before < 8 && after < 8)) continue; // l'index d'entrée vient d'être franchi en avançant
    if (Math.abs(q.lat - p.lat) > p.r) continue;
    const dh = T.heading[p.b] - T.heading[p.a], cs = Math.cos(dh), sn = Math.sin(dh);
    const vx = c.vx * cs + c.vz * sn, vz = -c.vx * sn + c.vz * cs; // rotation de la vitesse (cap = atan2(x, z))
    c.vx = vx; c.vz = vz; c.h += dh;
    c.x = T.px[p.b] + T.rx[p.b] * q.lat; c.z = T.pz[p.b] + T.rz[p.b] * q.lat;
    c.idx = p.b; c.s = p.b * T.ds; c.lat = q.lat;
    if ('half' in c && p.a * T.ds < T.length * 0.5 && p.b * T.ds > T.length * 0.45) c.half = true; // mi-tour sauté : le tour compte
    c.warp = (c.warp || 0) + 1; c.warpAt = p.i; // trace pour le rendu (flash, son, pas d'interpolation)
    return;
  }
}

/** Collisions voiture/voiture (cercles), réponse douce et symétrique. */
// Collisions entre voitures : boîtes orientées (longueur et largeur réelles de chaque voiture),
// séparation sur l'axe de moindre pénétration, choc élastique amorti et rotation selon le point d'impact.
const HW = 1.0, HL = 2.25; // demi-largeur, demi-longueur par défaut (m)
function corners(c) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
  const hw = c.cfg.hw || HW, hl = c.cfg.hl || HL;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([f, r]) => [c.x + fx * hl * f + rx * hw * r, c.z + fz * hl * f + rz * hw * r]);
}
// Masse approchée (kg) : empreinte au sol (gabarit) ; cfg.mass prioritaire si défini.
const massOf = (c) => c.cfg.mass || 1350 * ((c.cfg.hw || HW) * (c.cfg.hl || HL)) / (0.97 * 2.28);
/** Trace d'un choc pour l'animation (caisse qui tangue, étincelles, son) : variation de vitesse (monde)
 *  et point de contact. Purement visuel : le client le consomme puis le remet à zéro, le serveur l'ignore. */
function jolt(c, dvx, dvz, px, pz, k) {
  c.jx = (c.jx || 0) + dvx; c.jz = (c.jz || 0) + dvz;
  if (k > (c.jk || 0)) { c.jk = k; c.jpx = px; c.jpz = pz; }
}
export function collidePair(a, b, onlyA = false) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx * dx + dz * dz > 36) return false; // trop loin (rayon englobant ~2,5 m chacun)
  if (a.annT > 0 || b.annT > 0 || a.ghostT > 0 || b.ghostT > 0) return false; // annihilée ou qui vient de réapparaître
  if ((a.antiT > 0) !== (b.antiT > 0)) return antiHit(a.antiT > 0 ? a : b, a.antiT > 0 ? b : a, onlyA ? (a.antiT > 0 ? 'atk' : 'vic') : '');
  const ca = corners(a), cb = corners(b);
  const axes = [[Math.sin(a.h), Math.cos(a.h)], [-Math.cos(a.h), Math.sin(a.h)], [Math.sin(b.h), Math.cos(b.h)], [-Math.cos(b.h), Math.sin(b.h)]];
  let pen = Infinity, nx = 0, nz = 0;
  for (const [ax, az] of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of ca) { const p = x * ax + z * az; a0 = Math.min(a0, p); a1 = Math.max(a1, p); }
    for (const [x, z] of cb) { const p = x * ax + z * az; b0 = Math.min(b0, p); b1 = Math.max(b1, p); }
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return false; // axe séparateur : pas de contact
    if (o < pen) { pen = o; const sgn = (dx * ax + dz * az) >= 0 ? 1 : -1; nx = ax * sgn; nz = az * sgn; }
  }
  // Séparation (n va de a vers b)
  // la plus lourde bouge moins (Adrien 13/12 : réalisme selon gabarit et poids)
  const sa = onlyA ? 1 : massOf(b) / (massOf(a) + massOf(b)), sb = onlyA ? 0 : 1 - sa;
  a.x -= nx * pen * sa; a.z -= nz * pen * sa; b.x += nx * pen * sb; b.z += nz * pen * sb;
  // Point de contact approché : coin de b le plus enfoncé vers a (ou l'inverse)
  let px = 0, pz = 0, best = Infinity;
  for (const [x, z] of cb) { const p = x * nx + z * nz; if (p < best) { best = p; px = x; pz = z; } }
  const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  // Côte à côte sans se rapprocher (tôles qui se frottent) : légère poussée qui les écarte, selon le poids
  const sideNow = Math.abs(Math.sin(a.h) * nx + Math.cos(a.h) * nz) < 0.5 && Math.abs(Math.sin(b.h) * nx + Math.cos(b.h) * nz) < 0.5;
  if (rv >= 0 && sideNow && rv < 1.2) {
    const ma = massOf(a), mb = onlyA ? Infinity : massOf(b), push = 0.05 + Math.min(0.08, pen * 0.5);
    const wa = onlyA ? 1 : mb / (ma + mb), wb = 1 - wa;
    a.vx -= nx * push * wa; a.vz -= nz * push * wa;
    if (!onlyA) { b.vx += nx * push * wb; b.vz += nz * push * wb; }
    a.rub = 0.2; if (!onlyA) b.rub = 0.2; // frottement en cours (étincelles, son)
    a.jpx = b.jpx = px; a.jpz = b.jpz = pz;
  }
  if (rv < 0) {
    const a0x = a.vx, a0z = a.vz, b0x = b.vx, b0z = b.vz;
    // Masses (Adrien 13/12 : réalisme selon gabarit et poids) : proportionnelles à l'empreinte au sol
    const ma = massOf(a), mb = massOf(b), ia = 1 / ma, ib = onlyA ? 0 : 1 / mb;
    const fax = Math.sin(a.h), faz = Math.cos(a.h), fbx = Math.sin(b.h), fbz = Math.cos(b.h);
    const la = fax * nx + faz * nz, lb = fbx * nx + fbz * nz; // alignement de n avec chaque voiture
    const longi = Math.abs(la) > 0.7 && Math.abs(lb) > 0.7, side = Math.abs(la) < 0.5 && Math.abs(lb) < 0.5;
    // tamponnage : choc mou (tôle qui absorbe) ; côte à côte : léger rebond
    const e = longi ? 0.1 : side ? 0.45 : 0.3;
    const j = -(1 + e) * rv / (ia + ib);
    // qui a percuté qui (mode Fracas) : la voiture qui fonçait le plus vers l'autre
    const va = a.vx * nx + a.vz * nz, vb = -(b.vx * nx + b.vz * nz);
    const [atk, vic] = va >= vb ? [a, b] : [b, a];
    const jn = j / 1300; // impulsion ramenée à une voiture moyenne (seuils du Fracas)
    if (jn > (vic.impactJ || 0)) { vic.impactJ = jn; vic.impactBy = atk.id; }
    if (longi) {
      // Tamponnage : celui de DERRIÈRE encaisse (il perd sa vitesse), celui de devant n'est que poussé
      // (une partie de l'énergie part dans la tôle). Derrière = celui dont l'avant fait face à l'autre.
      const aBehind = la > 0; // n va de a vers b : a regarde vers b
      const kA = aBehind ? 1 : 0.42, kB = aBehind ? 0.42 : 1; // celui de devant est poussé, sans être catapulté
      a.vx -= nx * j * ia * kA; a.vz -= nz * j * ia * kA;
      if (!onlyA) { b.vx += nx * j * ib * kB; b.vz += nz * j * ib * kB; }
      const back = aBehind ? a : (onlyA ? null : b);
      // celui de derrière perd nettement de la vitesse (Adrien 13/12) : capot froissé, il lâche l'accélération un instant
      if (back) {
        const loss = Math.min(0.3, 0.038 * -rv); back.vx *= 1 - loss; back.vz *= 1 - loss;
        back.boosting = false; back.stun = Math.max(back.stun || 0, Math.min(0.3, 0.03 * -rv));
      }
      // celui de derrière ne doit jamais rester plus rapide que celui de devant (sinon il le « traverse ») :
      // il repart avec un petit écart qui l'éloigne de l'arrière de l'autre
      const gap = Math.min(3, 1.5 + 0.12 * -rv);
      const rv2 = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv2 < gap) { const d = gap - rv2; if (aBehind || onlyA) { a.vx -= nx * d; a.vz -= nz * d; } else { b.vx += nx * d; b.vz += nz * d; } }
    } else {
      a.vx -= nx * j * ia; a.vz -= nz * j * ia;
      if (!onlyA) { b.vx += nx * j * ib; b.vz += nz * j * ib; }
      if (side) {
        // côte à côte : les deux s'écartent un peu, la plus légère davantage ; vitesse vers l'avant presque gardée
        const kick = Math.min(2.6, 0.7 + 0.18 * -rv), tot = ma + (onlyA ? ma : mb);
        a.vx -= nx * kick * (onlyA ? 1 : mb / tot) ; a.vz -= nz * kick * (onlyA ? 1 : mb / tot);
        if (!onlyA) { b.vx += nx * kick * ma / tot; b.vz += nz * kick * ma / tot; }
      }
    }
    // frottement tangentiel (les tôles se « frottent ») : plus fort côte à côte
    const tx = -nz, tz = nx, rt = (b.vx - a.vx) * tx + (b.vz - a.vz) * tz, mu = side ? 0.18 : 0.3;
    const f = Math.max(-j * mu, Math.min(j * mu, rt * 0.25 * (ma * (onlyA ? 1 : mb) / (ma + (onlyA ? 0 : mb)))));
    a.vx += tx * f * ia; a.vz += tz * f * ia;
    if (!onlyA) { b.vx -= tx * f * ib; b.vz -= tz * f * ib; }
    // rotation : un choc décentré fait pivoter, une voiture légère pivote plus
    const spinOf = (c, sign, inv) => { const rx = px - c.x, rz = pz - c.z; return sign * (rx * nz - rz * nx) * j * inv * 0.05 * (side ? 0.5 : longi ? 0.4 : 1); };
    const sm = longi ? 0.5 : 1.2; // un tamponnage dans l'axe fait peu pivoter
    if (-rv > 1.5) { a.spin += Math.max(-sm, Math.min(sm, spinOf(a, 1, ia * 1300))); if (!onlyA) b.spin += Math.max(-sm, Math.min(sm, spinOf(b, -1, ib * 1300))); }
    if (-rv > 3) { a.hit = Math.max(a.hit, 0.25); if (!onlyA) b.hit = Math.max(b.hit, 0.25); }
    if (-rv > 6) { a.drifting = false; if (!onlyA) b.drifting = false; }
    jolt(a, a.vx - a0x, a.vz - a0z, px, pz, -rv);
    if (!onlyA) jolt(b, b.vx - b0x, b.vz - b0z, px, pz, -rv);
  }
  return true;
}
/** Voiture en antimatière contre voiture normale : elle passe au travers et éjecte l'autre sur le côté (côté où elle se trouve). */
function antiHit(atk, vic, only) {
  const dx = vic.x - atk.x, dz = vic.z - atk.z;
  const fx = Math.sin(atk.h), fz = Math.cos(atk.h), rx = -fz, rz = fx;
  const side = dx * rx + dz * rz >= 0 ? 1 : -1;
  if (vic.antiHitT > 0) return true; // déjà éjectée par ce passage
  if (only !== 'atk') {
    const kick = 11 + Math.hypot(atk.vx, atk.vz) * 0.12;
    vic.vx = vic.vx * 0.82 + rx * side * kick; vic.vz = vic.vz * 0.82 + rz * side * kick;
    vic.spin += side * 2.2; vic.stun = Math.max(vic.stun || 0, 0.45); vic.drifting = false; vic.boosting = false;
    vic.hit = Math.max(vic.hit || 0, 0.5); vic.antiHitT = 0.6;
    jolt(vic, rx * side * kick, rz * side * kick, vic.x - rx * side, vic.z - rz * side, kick);
    vic.impactJ = Math.max(vic.impactJ || 0, 3); vic.impactBy = atk.id;
  }
  return true;
}
export function collideCars(cars) {
  for (const c of cars) if (c.antiHitT > 0) c.antiHitT -= 1 / 60;
  // deux passes : un carambolage à plusieurs se résout mieux
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) collidePair(cars[i], cars[j]);
}

/** Régime moteur et rapport, pour le son et le HUD (dérivé, non simulé). */
export function engineInfo(c) {
  const k = c.cfg;
  const v = Math.max(0, c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h));
  const r = Math.min(1.25, v / k.maxSpeed);
  // rapports plus longs en haut de boîte
  const edges = [0, 0.14, 0.3, 0.47, 0.64, 0.82, 1.3];
  let g = 1;
  while (g < k.gears && r > edges[g]) g++;
  const lo = edges[g - 1], hi = edges[g];
  const rpm = 0.28 + 0.72 * Math.min(1, (r - lo) / (hi - lo));
  return { gear: g, rpm, speed: v };
}
