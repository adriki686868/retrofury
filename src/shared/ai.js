// Pilotes IA : ils produisent des entrées comme un joueur (même physique => équitable,
// et réutilisable sur le serveur pour remplir les salons).
import { emptyInput } from './physics.js';

// real : pilote « de course » (grille avec plusieurs voitures) qui a un caractère et fait de petites erreurs.
// Sans (bancs d'essai à une voiture, joueur parti remplacé par l'IA), conduite propre et régulière.
export function createBrain(skill, laneBias, real = false) {
  const r = () => Math.random() * 2 - 1;
  const b = { skill, lane: laneBias, laneTarget: laneBias, wobble: Math.random() * 6.28, rb: 0, real };
  if (real) Object.assign(b, {
    corner: 1 + r() * 0.025, // un peu plus ou moins osé en virage
    line: r() * 1.8, // trajectoire préférée (intérieur / extérieur)
    sway: 0.8 + Math.random() * 1.6, // ampleur des changements de ligne
    boostEdge: 0.015 + Math.random() * 0.012, // ose le boost plus ou moins tôt en sortie de virage
    // erreurs : plus fréquentes chez les IA faibles (≈ toutes les 25 s en Débutant, 60 s en All Star)
    errEvery: 25 + Math.max(0, Math.min(1, (skill - 0.98) / 0.3)) * 35,
    errAt: 6 + Math.random() * 20, err: null,
    // drift (Adrien 16/12) : plus le niveau est haut, plus l'IA drifte (plus souvent, dès les virages moyens)
    dLvl: driftLevel(skill), dRoll: null, dHold: 0,
  });
  return b;
}

// Petites erreurs de pilotage : freinage trop tardif (on élargit), hésitation (lever le pied), mauvaise ligne.
function mistake(b, t, bendAhead, every = 1) {
  if (b.err && t > b.err.until) b.err = null;
  if (b.err || t < b.errAt) return b.err;
  b.errAt = t + b.errEvery * every * (0.6 + Math.random() * 0.8);
  const x = Math.random();
  if (x < 0.45 && bendAhead > 0.012) b.err = { kind: 'wide', until: t + 1 + Math.random() * 0.6 };
  else if (x < 0.75) b.err = { kind: 'lift', until: t + 0.35 + Math.random() * 0.45 };
  else b.err = { kind: 'line', until: t + 1.5 + Math.random(), off: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 1.5) };
  return b.err;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Penchant au drift selon la force de base : 0 ≈ Débutant, 1 = All Star. */
// comp : le drift coûte un peu de temps (glisse de sortie) ; l'IA le compense par une habileté un peu plus haute,
// pour garder les chronos cibles de chaque niveau (bancs aifield / diag) — le peloton va aussi vite qu'avant, mais en driftant.
export const AI_DRIFT = { prob0: 0.3, prob1: 0.95, bend0: 0.016, bend1: 0.007, comp0: 0, comp1: 0.03 };
export function driftLevel(skill) { return Math.max(0, Math.min(1, (skill - 0.97) / 0.31)); }
/** Probabilité de drifter un virage et courbure minimale, selon le niveau. */
export function driftStyle(dLvl) {
  const D = AI_DRIFT;
  if (dLvl < 0) return { prob: 0, bend: 1, comp: 0 };
  return { prob: D.prob0 + (D.prob1 - D.prob0) * dLvl, bend: D.bend0 + (D.bend1 - D.bend0) * dLvl, comp: D.comp0 + (D.comp1 - D.comp0) * dLvl };
}

export function think(brain, car, T, cars, t) {
  const inp = emptyInput();
  const k = car.cfg;
  const N = T.N;
  const vf = Math.max(0, car.vx * Math.sin(car.h) + car.vz * Math.cos(car.h));

  // Trafic : doubler par le côté le plus libre, garder ses distances sur les côtés,
  // et lever le pied si on ne peut pas passer (au lieu de percuter).
  const real = brain.real;
  // habileté du moment : base + rattrapage léger selon l'écart avec les joueurs (calculé dans race.js)
  const dComp = real && brain.dLvl >= 0 ? driftStyle(brain.dLvl).comp : 0;
  const skill = brain.skill * (1 + brain.rb) + dComp;
  brain.laneTarget = brain.lane + (real ? brain.line : 0) + Math.sin(t * 0.3 + brain.wobble) * (real ? brain.sway : 1.5);
  const gap = 10 + vf * 0.45; // distance de détection devant (m)
  let capV = Infinity;
  for (const o of cars) {
    if (o === car || o.out) continue;
    let ds = o.s - car.s;
    if (ds < -T.length / 2) ds += T.length; else if (ds > T.length / 2) ds -= T.length;
    const dl = o.lat - car.lat;
    const ovf = Math.max(0, o.vx * Math.sin(car.h) + o.vz * Math.cos(car.h));
    if (ds > 0 && ds < (o.isTraffic ? gap * 3.2 : gap) && Math.abs(dl) < (o.isTraffic ? 3.8 : 3)) {
      // côté le plus libre (en tenant compte des bords)
      const left = o.lat - 3.4, right = o.lat + 3.4;
      const roomL = left > -T.half + 1.5, roomR = right < T.half - 1.5;
      const goL = roomL && (!roomR || Math.abs(left - car.lat) <= Math.abs(right - car.lat));
      brain.laneTarget = goL ? left : roomR ? right : car.lat;
      // trop près et plus rapide que lui : on règle sa vitesse sur la sienne
      if (!o.isTraffic && ds < 7 + vf * 0.15 && vf > ovf) capV = Math.min(capV, ovf + ds * 0.35);
    } else if (Math.abs(ds) < 5.5 && Math.abs(dl) < 2.6) {
      // voiture à côté : on s'écarte au lieu de frotter
      brain.laneTarget = car.lat + (dl > 0 ? -1 : 1) * (2.8 - Math.abs(dl)) * 1.6;
    }
  }
  // Failles (Ère dimensionnelle) : l'IA vise l'anneau d'entrée quand il approche
  if (T.portals) for (const p of T.portals) {
    const d = ((p.a - car.idx + N) % N) * T.ds;
    if (d > 4 && d < 60 + vf * 2.2) { brain.laneTarget = p.lat; break; }
  }
  // Vitesse cible selon la courbure à venir
  let bend = 0;
  // Ère dimensionnelle (×1,45 à ×1,8) : on regarde plus loin pour freiner à temps
  const dimK = T.def.dim ? Math.max(1, (k.speedMul || 1) / 1.3) : 1;
  const span = Math.round((25 + vf * 1.4 * dimK) / T.ds);
  let ice = false;
  for (let i = 0; i < span; i++) { const j = (car.idx + i) % N; bend = Math.max(bend, Math.abs(T.curv[j])); if (T.surf && T.surf[j] === 1) ice = true; }
  const err = real && t > 0 ? mistake(brain, t, bend, (T.def.dim ? 1.55 : 1) * (1 + Math.max(0, brain.rb) * 5)) : null; // Ère dimensionnelle : moins d'erreurs (≈ 40 s → 90 s) ; IA poussée (rattrapage, niveau dynamique) : moins d'erreurs aussi
  if (err && err.kind === 'line') brain.laneTarget = Math.max(-T.half + 1.5, Math.min(T.half - 1.5, brain.laneTarget + err.off));
  // Point visé devant
  const look = 9 + vf * 0.55;
  const j = (car.idx + Math.round(look / T.ds)) % N;
  const tx = T.px[j] + T.rx[j] * brain.laneTarget;
  const tz = T.pz[j] + T.rz[j] * brain.laneTarget;
  const want = Math.atan2(tx - car.x, tz - car.z);
  const diff = wrap(want - car.h);
  inp.steer = Math.max(-1, Math.min(1, diff * 2.6));

  // vitesse de passage : dépend de la vitesse max et de la maniabilité de la voiture
  const base = 60 * (k.speedMul || 1); // circuits rapides : la référence de vitesse suit le multiplicateur
  // boost : décidé sur la courbure proche (les 30 prochains mètres), pas sur tout l'horizon de freinage
  let near = 0; for (let i = 0, n = Math.round(30 / T.ds); i < n; i++) near = Math.max(near, Math.abs(T.curv[(car.idx + i) % N]));
  const boostOn = car.boost > 0.08 && near < (real ? brain.boostEdge : 0.02);
  const cornerSkill = skill * (real ? brain.corner : 1) * (err && err.kind === 'wide' ? 1.12 : 1);
  const vTarget = Math.min(k.maxSpeed * (car.aiTop || 1) * Math.min(1, skill) * (boostOn ? k.boostMax : 1), base * Math.min(cornerSkill, 1.3 + dComp) * (boostOn ? k.boostMax : 1) / (1 + bend * 10 * Math.pow(2.15 / k.turnRate, 0.7)) * (k.maxSpeed / (k.aiPace || 1) / base) ** 0.3);
  const vCap = T.def.dim && bend > 0.002 ? Math.sqrt(DIM_ALAT * cornerSkill / bend) : Infinity; // adhérence latérale réelle à très haute vitesse
  const vT = Math.min(vTarget, vCap) * (ice ? 0.7 : 1) * (T.def.surface === 'snow' ? 0.86 : 1); // prudence sur neige et glace
  const vT2 = Math.min(vT, capV);
  if (err && err.kind === 'lift') inp.throttle = 0;
  else if (vf < vT2) inp.throttle = 1;
  else if (capV < vT && vf > capV + 1.5) inp.brake = Math.min(1, (vf - capV) / 8);
  else if (vf > vT + 5 && capV === Infinity) inp.brake = Math.min(1, (vf - vT) / (T.def.dim ? 6 : 12));
  // Les IA ne dérapent pas comme un joueur : on leur donne l'équivalent de la recharge de boost d'un drift
  // dans les virages (plus le niveau est haut, plus elles « driftent » bien), et elles l'utilisent en sortie de virage.
  const q = Math.min(1.6, Math.max(0.15, (skill - 0.8) * 2.4)) * (1 + Math.max(0, brain.rb) * 6); // à la traîne : elle se donne à fond (plus de boost)
  // Vrai drift (touche de drift, même physique que le joueur) : décidé une fois par virage, tenu tant que le virage dure.
  if (real && !T.straight && !T.def.dim && !ice && T.def.surface !== 'snow') { // pas sur glace/neige ni dans l'Ère dimensionnelle (vitesses ×1,5 à ×1,8)
    const st = driftStyle(brain.dLvl), sideOk = Math.sign(inp.steer) === Math.sign(diff);
    if (near < st.bend * 0.45 && !car.drifting) brain.dRoll = null; // sortie de virage : prochain virage, nouveau tirage
    else if (near >= st.bend && brain.dRoll == null) brain.dRoll = Math.random() < st.prob;
    const go = brain.dRoll && !(err && err.kind === 'lift') && vf > Math.max(18, k.maxSpeed * 0.45);
    if (car.drifting) {
      // on garde le drift tant que le virage continue et que la voiture ne sur-tourne pas (sinon on relâche)
      const over = Math.sign(diff) === -car.driftDir && Math.abs(diff) > 0.12;
      const edge = Math.abs(car.lat) > T.half - 6; // la glisse l'emmène vers le bord : on reprend l'adhérence avant l'herbe
      brain.dHold = go && near >= st.bend * 0.45 && !over ? 0 : brain.dHold + 1 / 60;
      inp.drift = brain.dHold < 0.05;
      if (inp.drift && Math.sign(inp.steer) === -car.driftDir) inp.steer *= 0.5; // pas de bascule involontaire de côté
      // en drift la vitesse d'entrée est gardée tant qu'on tient les gaz : on la règle sur la vitesse de passage du virage
      const v = Math.hypot(car.vx, car.vz);
      if (inp.drift && v > vT2 + 1) { inp.throttle = 0; if (v > vT2 + 6) inp.brake = Math.min(1, (v - vT2) / 12); }
      if (inp.drift && edge) inp.steer = car.driftDir; // près du bord : on serre le drift à fond (relâcher ferait glisser dans l'herbe)
    } else inp.drift = go && sideOk && Math.abs(inp.steer) > 0.35;
  }
  if (vf > 12 && !car.offroad && bend > 0.003) car.boost = Math.min(1, car.boost + (k.driftCharge || 0.5) * 1.2 * q * (1 / 60));
  inp.boost = boostOn && vf > k.maxSpeed * 0.5;
  // Antimatière : gardée pour une longue ligne droite (un mur touché pendant le mode = annihilation)
  if (car.anti >= 1 && !(car.antiT > 0)) {
    let far = 0; for (let i = 0, n = Math.round((brain.antiEager ? 150 : 260) / T.ds); i < n; i++) far = Math.max(far, Math.abs(T.curv[(car.idx + i) % N]));
    inp.boost = far < 0.006 && vf > k.maxSpeed * 0.4 && Math.abs(car.lat) < T.half - 2;
  }
  return inp;
}

/** Forces des n IA d'une grille (Adrien 15/12 : peloton plus éparpillé, ordre mélangé sur la grille).
 *  Tête un peu sous l'ancienne (base + 0,035) : avec le caractère en plus, le vainqueur garde le même chrono ; les autres s'étalent en dessous. */
const DIM_ALAT = +(globalThis.process?.env?.DIM_ALAT || 110);
/** Gardiens de l'Ère dimensionnelle : un caractère marqué. style : parfait (jamais d'erreur), agressif (ose plus),
 *  anti (fou d'antimatière), metronome (régulier et précis), reflet (suit un rythme imposé : paceLap secondes par tour). */
export function guardBrain(b, g) {
  if (!b.real) return;
  if (g.style === 'parfait' || g.style === 'metronome' || g.style === 'reflet') b.errEvery = 1e9;
  if (g.style === 'agressif') Object.assign(b, { corner: 1.035, boostEdge: 0.03, errEvery: b.errEvery * 0.8 });
  if (g.style === 'anti') b.antiEager = true;
  if (g.style === 'metronome') Object.assign(b, { sway: 0.3, line: 0, corner: 1.015 });
  if (g.style === 'reflet' && g.paceLap > 0) { b.paceLap = g.paceLap; b.corner = 1.03; }
}
export const AI_SPREAD = { top: 0.035, bottom: -0.065 };
// Adrien 15/12 : course à 20 voitures. Les 9 premières IA gardent l'étalement d'avant (la tête de course reste aussi dure
// qu'à 10 voitures) ; les suivantes forment le milieu et la queue de peloton (moitié basse de l'étalement), à doubler en route.
export const AI_FRONT = 9;
export function aiSkills(base, n) {
  const out = [], f = Math.min(n, AI_FRONT), { top, bottom } = AI_SPREAD, mid = (top + bottom) / 2;
  for (let i = 0; i < f; i++) out.push(base + (f < 2 ? top : top + (bottom - top) * i / (f - 1)));
  for (let i = 0; i < n - f; i++) out.push(base + mid + (bottom - mid) * (n - f < 2 ? 0.5 : i / (n - f - 1)));
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out.map((v) => +v.toFixed(4));
}

/** Rattrapage léger (Adrien 15/12 : « une IA, même derrière, revient un peu ») : selon l'écart avec le meilleur joueur humain,
 *  une IA à la traîne pousse un peu plus, une IA très loin devant lève un peu le pied. Sans joueur humain : rien (bancs d'essai). */
export const RUBBER = { behindFrom: 40, behindFull: 400, behindMax: 0.08, aheadFrom: 150, aheadFull: 700, aheadMax: 0.03 };
/** Niveau dynamique (Adrien 16/12 : « quel que soit le niveau, si la course est trop facile, ils reviennent près de moi ») :
 *  tant que le meilleur joueur mène la meilleure IA de plus de `from` m, toutes les IA montent peu à peu en habileté
 *  (jusqu'à +max) ; ce gain reste acquis tant que la course est serrée, et ne redescend que si le joueur se fait distancer. */
// top : au niveau dynamique maximal, vitesse de pointe des IA +top (sinon une IA de Débutant ne peut pas suivre une voiture bien plus rapide)
export const DYN = { from: 25, full: 250, up: 0.008, down: 0.004, max: 0.3, maxDim: 0.06, behind: 60, top: 0.12 };
export function dynLevel(R, best, bestAI) {
  if (R.dyn == null) R.dyn = 0;
  if (best === -Infinity || bestAI === -Infinity || !(R.t > 0)) return R.dyn;
  const lead = best - bestAI, G = DYN, max = R.T?.def?.dim ? G.maxDim : G.max;
  if (lead > G.from) R.dyn = Math.min(max, R.dyn + G.up * Math.min(1, (lead - G.from) / (G.full - G.from)));
  else if (-lead > G.behind) R.dyn = Math.max(0, R.dyn - G.down);
  return R.dyn;
}
export function rubberBand(R) {
  const L = R.T.length, prog = (c) => c.lap * L + c.s;
  let best = -Infinity, bestAI = -Infinity;
  for (const c of R.cars) if (!c.isAI && !c.out && !c.finished) best = Math.max(best, prog(c));
  for (const c of R.cars) if (c.isAI && c.brain && c.brain.real && !c.brain.paceLap && !c.out && !c.finished) bestAI = Math.max(bestAI, prog(c));
  const dyn = dynLevel(R, best, bestAI);
  for (const c of R.cars) {
    if (!c.isAI || !c.brain || !c.brain.real) continue;
    if (c.brain.paceLap) { // le Reflet : tient un rythme donné (ton meilleur tour − 3 %), en avance ou en retard
      if (c.brain.pace0 == null || R.t <= 0) c.brain.pace0 = prog(c);
      const ideal = c.brain.pace0 + Math.max(0, R.t - 1.5) / c.brain.paceLap * L, d = (ideal - prog(c)) / L; // 1,5 s de départ arrêté
      c.brain.rb = Math.max(-0.5, Math.min(0.12, d * 4 + 0.02));
      continue;
    }
    let target = 0;
    if (best > -Infinity && !c.finished && R.t > 0) {
      const gap = best - prog(c), G = RUBBER;
      if (gap > G.behindFrom) target = (R.T?.def?.dim ? 0.04 : G.behindMax) * Math.min(1, (gap - G.behindFrom) / (G.behindFull - G.behindFrom)); // Ère dimensionnelle : rattrapage plafonné à +4 %
      else if (-gap > G.aheadFrom) target = -G.aheadMax * Math.min(1, (-gap - G.aheadFrom) / (G.aheadFull - G.aheadFrom));
    }
    if (best > -Infinity && !c.finished) target += dyn;
    c.aiTop = 1 + DYN.top * (R.T?.def?.dim ? 0 : dyn / DYN.max);
    c.brain.rb += (target - c.brain.rb) * 0.15; // changement en douceur (appelé 2 fois par seconde)
  }
}
