// Mode « Concours de drift » (demande d'Adrien 14/12) : sur un parking (toit d'immeuble au coucher du soleil),
// chaque joueur drifte 15 s à tour de rôle pendant que les autres regardent, puis ils notent sa prestation.
// Note finale d'un passage = moitié moyenne des notes des joueurs (1 à 10), moitié score auto (angle, vitesse,
// durée de la glisse) ramené sur 10 (choix d'Adrien). Sans juge (solo), la note auto compte seule.
// Nombre de manches choisi par l'hôte (1 à 3) : la meilleure manche de chacun est gardée.
// Pur JS, sans DOM : tourne pareil côté serveur (salon en ligne), en local et en solo.
import { stepCar, emptyInput, DT } from './physics.js';
import { pointAt, queryTrack } from './track.js';

export const DRIFT_TRACK = 'toit_drift';
export const RUN_TIME = 15;      // s de drift par passage
export const INTRO_TIME = 3;     // décompte avant chaque passage
export const VOTE_TIME = 12;     // s pour noter (fini plus tôt si tout le monde a voté)
export const SHOW_TIME = 4;      // affichage de la note du passage
export const REF_PTS = 4200;     // score auto qui vaut 10/10
const MIN_ANG = 0.17;            // ≈ 10° : en dessous, ce n'est pas un drift
const START_SPEED = 16;          // m/s : départ lancé, la voiture roule déjà au « GO »
const CHAIN_GRACE = 0.6;         // s hors glisse sans perdre l'enchaînement

/** Note auto (0..10, au dixième) d'un score de passage. */
export const autoNote = (pts) => Math.round(Math.min(10, (10 * pts) / REF_PTS) * 10) / 10;
/** Note finale d'un passage (0..10, au dixième). */
export function runTotal(auto, vote) {
  return Math.round((vote == null ? auto : (auto + vote) / 2) * 10) / 10;
}

export function setupDrift(R, rounds = 2) {
  const D = {
    order: R.cars.map((c) => c.id), rounds: Math.max(1, Math.min(3, rounds | 0 || 2)), round: 0, turn: 0,
    phase: 'intro', pt: INTRO_TIME, // temps restant dans la phase
    pts: 0, combo: 1, chain: 0, gap: 0, maxAng: 0, maxSpd: 0, slideT: 0, hits: 0,
    runs: {}, votes: {}, last: null, over: false, judges: true,
  };
  for (const id of D.order) D.runs[id] = [];
  R.drift = D;
  R.t = 0; R.goFrame = 0; // pas de départ de course : chaque passage a son propre décompte
  R.laps = D.rounds;
  for (const c of R.cars) { c.out = true; c.finished = false; c.boost = 0; }
  placeDriver(R);
}

export const activeId = (R) => (R.drift ? R.drift.order[R.drift.turn] : null);
export const activeCar = (R) => R.cars.find((c) => c.id === activeId(R)) || null;

// Départ : sur la longue ligne droite, à l'arrêt pendant le décompte (vitesse donnée au GO)
function placeDriver(R) {
  const D = R.drift, T = R.T, c = activeCar(R);
  for (const o of R.cars) o.out = o !== c;
  if (!c) return;
  const p = pointAt(T, T.def.start || 0, 0);
  Object.assign(c, { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, steer: 0, spin: 0, stun: 0, boost: 0, boosting: false, drifting: false, driftAmt: 0, driftP: 0, recover: 0, hit: 0, wallVn: 0, out: false });
  c.idx = queryTrack(T, c.x, c.z).idx;
  Object.assign(D, { pts: 0, combo: 1, chain: 0, gap: 0, maxAng: 0, maxSpd: 0, slideT: 0, hits: 0, votes: {} });
}

/** Juges du passage en cours : tous les joueurs du concours sauf le pilote (et sauf ceux partis). */
export function judgesOf(R) {
  const id = activeId(R);
  return R.cars.filter((c) => c.id !== id && !c.left && !c.isAI).map((c) => c.id);
}

/** Note d'un juge (1 à 10, entier), seulement pendant le vote et pas pour soi-même. */
export function castVote(R, voter, v) {
  const D = R.drift;
  if (!D || D.phase !== 'vote' || !Number.isInteger(v) || v < 1 || v > 10) return false;
  if (!judgesOf(R).includes(voter) || voter in D.votes) return false;
  D.votes[voter] = v;
  R.events.push({ type: 'vote', car: voter });
  return true;
}

/** Un pas du concours. inputs : Map id -> entrée (ou liste d'entrées, en ligne). */
export function stepDrift(R, inputs) {
  const D = R.drift;
  R.t += DT; R.frame++;
  if (D.over) return;
  D.pt -= DT;
  const c = activeCar(R);
  if (!c || c.left) { nextTurn(R, true); return; }
  if (D.phase === 'intro') {
    stepCar(c, emptyInput(), R.T);
    if (D.pt <= 0) {
      D.phase = 'run'; D.pt = RUN_TIME;
      c.vx = Math.sin(c.h) * START_SPEED; c.vz = Math.cos(c.h) * START_SPEED; c.driftV = START_SPEED;
      R.events.push({ type: 'go', car: c.id });
    }
    return;
  }
  if (D.phase === 'run') {
    const got = inputs.get(c.id);
    for (const inp of Array.isArray(got) ? got : [got || emptyInput()]) { stepCar(c, inp, R.T); scoreStep(D, c); }
    if (D.pt <= 0) endRun(R, c);
    return;
  }
  // vote / affichage : la voiture finit sa glissade puis s'arrête
  stepCar(c, { ...emptyInput(), brake: 1 }, R.T);
  if (D.phase === 'vote') {
    const J = judgesOf(R);
    if (D.pt <= 0 || J.every((j) => j in D.votes)) closeVote(R, c);
  } else if (D.phase === 'show' && D.pt <= 0) nextTurn(R);
}

// Score auto : à chaque pas en glisse, points selon l'angle et la vitesse, multipliés par l'enchaînement
function scoreStep(D, c) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  const vf = c.vx * fx + c.vz * fz, vl = c.vx * -fz + c.vz * fx, v = Math.hypot(c.vx, c.vz);
  const ang = vf > 2 ? Math.abs(Math.atan2(vl, vf)) : 0;
  D.maxSpd = Math.max(D.maxSpd, v);
  if ((c.wallVn || 0) > 3) { // choc contre la rambarde : l'enchaînement est perdu
    D.combo = 1; D.chain = 0; D.hits++; D.gap = CHAIN_GRACE;
    c.wallVn = 0;
    return;
  }
  c.wallVn = 0;
  if (ang > MIN_ANG && v > 8 && ang < 1.45) {
    D.gap = 0; D.chain += DT; D.slideT += DT;
    D.maxAng = Math.max(D.maxAng, ang);
    D.combo = 1 + Math.min(2, D.chain / 3); // ×1 → ×3 en 6 s de glisse continue
    const angK = Math.min(1, (ang - MIN_ANG) / 0.55), spdK = Math.min(1.6, v / 25);
    D.pts += DT * 120 * angK * spdK * D.combo;
  } else if ((D.gap += DT) > CHAIN_GRACE) { D.chain = 0; D.combo = 1; }
}

function endRun(R, c) {
  const D = R.drift;
  D.pts = Math.round(D.pts);
  const auto = autoNote(D.pts);
  D.cur = { id: c.id, pts: D.pts, auto, maxAng: Math.round(D.maxAng * 57.3), maxSpd: Math.round(D.maxSpd * 3.6), slide: Math.round(D.slideT * 10) / 10, hits: D.hits };
  R.events.push({ type: 'runEnd', car: c.id, pts: D.pts, auto });
  if (D.judges && judgesOf(R).length) { D.phase = 'vote'; D.pt = VOTE_TIME; }
  else closeVote(R, c);
}

function closeVote(R, c) {
  const D = R.drift, vs = Object.values(D.votes);
  const vote = vs.length ? Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10 : null;
  const run = { ...D.cur, vote, n: vs.length, total: runTotal(D.cur.auto, vote) };
  D.runs[c.id].push(run);
  D.last = run;
  D.phase = 'show'; D.pt = SHOW_TIME;
  R.events.push({ type: 'runScore', car: c.id, total: run.total, vote, auto: run.auto });
  rank(R);
}

function nextTurn(R, skip = false) {
  const D = R.drift;
  if (skip && D.cur?.id !== activeId(R)) D.runs[activeId(R)]?.push({ pts: 0, auto: 0, vote: null, n: 0, total: 0, skip: true });
  D.turn++;
  if (D.turn >= D.order.length) { D.turn = 0; D.round++; }
  // les joueurs partis passent leur tour
  let guard = 0;
  while (D.round < D.rounds && R.cars.find((x) => x.id === activeId(R))?.left && guard++ < 40) { D.turn++; if (D.turn >= D.order.length) { D.turn = 0; D.round++; } }
  D.cur = null;
  if (D.round >= D.rounds) { D.over = true; R.over = true; rank(R); for (const x of R.cars) { x.finished = true; x.finishTime = R.t; } R.events.push({ type: 'driftOver' }); return; }
  D.phase = 'intro'; D.pt = INTRO_TIME;
  placeDriver(R);
}

/** Meilleure manche de chaque joueur. */
export function bestOf(R, id) {
  const runs = (R.drift && R.drift.runs[id]) || [];
  return runs.reduce((b, r) => (!b || r.total > b.total ? r : b), null);
}

/** Classement : meilleure note, puis meilleur score auto. */
export function rank(R) {
  const key = (c) => { const b = bestOf(R, c.id); return b ? b.total * 1e5 + b.pts : -1; };
  [...R.cars].sort((a, b) => key(b) - key(a)).forEach((c, i) => { c.place = i + 1; });
}

/** État public du concours (envoyé aux joueurs avec chaque instantané). */
export function driftView(R) {
  const D = R.drift;
  return {
    ph: D.phase, pt: Math.round(D.pt * 100) / 100, id: activeId(R), rd: D.round, rds: D.rounds, tn: D.turn,
    pts: Math.round(D.pts), cb: Math.round(D.combo * 100) / 100, cur: D.cur || null, last: D.last, nv: Object.keys(D.votes), over: D.over,
    best: Object.fromEntries(D.order.map((id) => { const b = bestOf(R, id); return [id, b ? b.total : null]; })),
  };
}
