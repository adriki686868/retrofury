// Logique de course : grille, compte à rebours, tours, positions, bonus.
// Indépendant du rendu => sera exécuté par le serveur en multijoueur.
// Les modes (course, contre-la-montre, élimination, et plus tard endurance) réagissent
// aux mêmes événements : 'lap', 'finish', 'pickup', 'go'.
import { createCar, stepCar, collideCars, DT, emptyInput } from './physics.js';
import { pointAt, queryTrack } from './track.js';
import { createBrain, think, rubberBand, guardBrain } from './ai.js';
import { setupFracas, fracasBefore, fracasAfter } from './fracas.js';
import { setupRush, rushBefore, rushAfter, rushPlaces } from './rush.js';
import { stepDrift } from './drift.js';

export const COUNTDOWN = 3;

export function createRace(T, mode, entrants, opts = {}) {
  // entrants : [{ id, name, cfg, ai: bool, skill }]
  const real = entrants.length > 1; // vraie course (plusieurs voitures) : IA avec caractère et petites erreurs
  const gap = entrants.length > 10 ? 7.5 : 10; // grille de 20 (Adrien 15/12) : rangées plus serrées, le dernier ne part pas 100 m derrière
  const cars = entrants.map((e, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
    // Heure de pointe : les joueurs partent côte à côte, un par voie (6 voies, puis une 2e rangée)
    const p = mode === 'rush' ? pointAt(T, -6 - Math.floor(i / 6) * 12, (2.5 - [2, 3, 1, 4, 0, 5][i % 6]) * 3.6) : pointAt(T, -8 - row * gap - (i % 2) * 4, side * 3.6);
    // Sur neige et glace, l'IA trace des trajectoires parfaites alors que le joueur glisse : on la ralentit un peu
    // pour garder le même écart qu'ailleurs (équilibre voulu par Adrien)
    const slick = T.def.theme === 'snow' || (T.def.ice || []).length > 0;
    // circuits rapides : vitesses multipliées ; IA de haut niveau (force > 1) : moteur un peu plus puissant (style arcade)
    const pace = e.ai && e.skill > 1 ? 1 + (e.skill - 1) * 0.55 : 1, m = (T.def.speedMul || 1) * pace * (e.ai && slick ? 0.93 : 1);
    const base0 = pace === 1 ? e.cfg : { ...e.cfg, grip: e.cfg.grip * pace * pace, turnRate: e.cfg.turnRate * pace, highSpeedTurn: e.cfg.highSpeedTurn / pace };
    const cfg = m === 1 ? base0 : { ...base0, speedMul: m, aiPace: pace, maxSpeed: e.cfg.maxSpeed * m, accel: e.cfg.accel * m, boostAccel: e.cfg.boostAccel * m, brake: e.cfg.brake * m };
    const c = createCar(e.id, cfg, p.x, p.z, p.h);
    c.idx = queryTrack(T, p.x, p.z).idx;
    c.boost = 1; // Adrien 13/12 : tout le monde part avec la jauge de boost pleine (solo, local, en ligne, IA comprises)
    Object.assign(c, {
      name: e.name, isAI: !!e.ai, brain: e.ai ? createBrain(e.skill, side * 2.5, real) : null,
      lap: 0, lapStart: 0, lapTimes: [], half: false, finished: false, finishTime: 0, prevS: c.s, place: i + 1, out: false, outAt: 0,
    });
    if (e.ai && e.guard) guardBrain(c.brain, e.guard);
    return c;
  });
  const R = {
    T, mode, cars, t: -COUNTDOWN, frame: 0, events: [],
    // Élimination : le dernier de chaque tour sort (ou les elimPer derniers, Tour du monde : 2), jusqu'au duel final.
    laps: mode === 'race' || mode === 'fracas' ? T.def.laps : mode === 'elim' ? elimLaps(cars.length, opts.elimPer) : 3, // contre-la-montre : 3 tours
    elimLap: 1, elimPer: Math.max(1, opts.elimPer || 1),
    pickups: T.def.pickups.map(([f, lat], i) => {
      const p = pointAt(T, f * T.length, lat);
      return { i, x: p.x, z: p.z };
    }),
    // Ère dimensionnelle : bonus d'antimatière (un tiers de jauge chacun)
    antis: (T.def.anti || []).map(([f, lat], i) => { const p = pointAt(T, f * T.length, lat); return { i, x: p.x, z: p.z }; }),
    over: false,
  };
  // pas de simulation où le départ est donné (même calcul que stepRace, arrondis compris) : sert à la prédiction en ligne
  { let t = R.t, f = 0; while (t < 0) { t += DT; f++; } R.goFrame = f; }
  if (mode === 'fracas') setupFracas(R);
  if (mode === 'rush') setupRush(R, opts.rushL);
  return R;
}

/** Avance la course d'un pas fixe. inputs : Map id -> entrée du joueur. */
export function stepRace(R, inputs) {
  if (R.drift) { stepDrift(R, inputs); return; } // concours de drift : passages à tour de rôle (drift.js)
  const { T } = R;
  R.t += DT; R.frame++;
  const started = R.t >= 0;
  if (started && R.t - DT < 0) R.events.push({ type: 'go' });
  if (T.def.pulse && started && (R.t % T.def.pulse) < DT) R.events.push({ type: 'pulse' });

  const fracas = R.mode === 'fracas', rush = R.mode === 'rush';
  const others = fracas ? R.cars.concat(R.traffic) : R.cars;
  if (R.frame % 30 === 0) rubberBand(R);
  for (const c of R.cars) {
    if (fracas && fracasBefore(R, c)) continue; // épave : immobile
    if (rush && rushBefore(R, c)) continue; // accident : la voiture glisse jusqu'à l'arrêt
    // En ligne, un joueur peut fournir 0 commande (paquet en retard : sa voiture attend un pas) ou 2 (rattrapage)
    const got = c.isAI ? think(c.brain, c, T, others, R.t) : inputs.get(c.id);
    if (c.out) { c.vx *= 0.9; c.vz *= 0.9; continue; } // éliminée : rangée, hors jeu
    for (let inp of Array.isArray(got) ? got : [got || emptyInput()]) {
      if (!started || c.finished) {
        inp = { ...emptyInput(), steer: c.finished ? inp.steer : 0 };
        if (c.finished && c.isAI) inp.throttle = 0.3;
      }
      stepCar(c, inp, T);
      if (started && c.drifting && !c.offroad && Math.hypot(c.vx, c.vz) > 12) c.driftTime = (c.driftTime || 0) + DT;
    }
  }
  if (R.mode !== 'tt' && !rush) collideCars(R.mode === 'elim' ? R.cars.filter((c) => !c.out) : fracas ? R.cars.filter((c) => !(c.wreck > 0) && !(c.safe > 0)) : R.cars); // contre-la-montre à plusieurs : pas de contact
  if (fracas) fracasAfter(R, started);
  if (rush) { collideCars(R.cars.filter((c) => !c.crashed)); rushAfter(R, started); rushPlaces(R); return; } // pas de tours ni de bonus

  for (const c of R.cars) {
    // Bonus de boost
    for (const p of R.pickups) {
      const cd = c.pickupCd[p.i] || 0;
      if (cd > R.t) continue;
      if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 3.2 * 3.2) {
        c.boost = Math.min(1, c.boost + 0.34);
        c.pickupCd[p.i] = R.t + 4;
        R.events.push({ type: 'pickup', car: c.id, i: p.i });
      }
    }
    for (const p of R.antis) {
      const key = 'a' + p.i, cd = c.pickupCd[key] || 0;
      if (cd > R.t || c.annT > 0) continue;
      if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 3.4 * 3.4) {
        c.anti = Math.min(1, (c.anti || 0) + 0.34);
        c.pickupCd[key] = R.t + 5;
        R.events.push({ type: 'anti', car: c.id, i: p.i });
      }
    }
    // Pulsar : à chaque battement (def.pulse secondes), le faisceau remplit le boost de ceux qui sont dessus
    if (T.def.pulse && started && c.beam && !c.finished && (R.t % T.def.pulse) < 0.5) c.boost = Math.min(1, c.boost + 1.1 * DT);
    if (c.annT > 0 && !c._annEv) { c._annEv = true; R.events.push({ type: 'annihil', car: c.id, x: c.annX, z: c.annZ }); }
    else if (!(c.annT > 0)) c._annEv = false;
    // Ligne d'arrivée : passage de la fin du tour au début
    const L = T.length;
    if (c.s > L * 0.45 && c.s < L * 0.55) c.half = true;
    const crossed = c.prevS > L * 0.8 && c.s < L * 0.2;
    const back = c.prevS < L * 0.2 && c.s > L * 0.8;
    c.prevS = c.s;
    // Recul sur la ligne (choc, tête-à-queue) : on retire le tour, et le prochain passage
    // le rend simplement, sans compter un faux tour éclair.
    if (back && c.lap > 0 && !c.finished) { c.lap--; c.undo = (c.undo || 0) + 1; }
    if (!crossed || !started || c.finished) continue;
    if (c.undo) { c.undo--; c.lap++; continue; }
    if (c.lap === 0) { c.lap = 1; c.lapStart = R.t; c.half = false; continue; }
    if (!c.half) continue;
    const time = R.t - c.lapStart;
    c.lapTimes.push(time);
    c.lapStart = R.t; c.half = false;
    R.events.push({ type: 'lap', car: c.id, lap: c.lap, time });
    c.lap++;
    if (R.mode !== 'elim' && c.lap > R.laps) {
      c.finished = true; c.finishTime = R.t;
      R.events.push({ type: 'finish', car: c.id, time: R.t });
    }
  }

  if (R.mode === 'elim' && started && !R.over) stepElimination(R);

  // Classement : arrivés par temps, puis par progression ; les éliminés derrière, par ordre de sortie
  const prog = (c) => (c.out ? -1e9 + c.outAt : c.finished ? 1e9 - c.finishTime : (c.lap - (c.s > T.length * 0.8 && c.lap <= 1 && !c.half ? 1 : 0)) * T.length + c.s);
  // contre-la-montre : classement au meilleur tour
  const key = R.mode === 'tt' ? (c) => (c.lapTimes.length ? 2e9 - Math.min(...c.lapTimes) : prog(c)) : prog;
  [...R.cars].sort((a, b) => key(b) - key(a)).forEach((c, i) => { c.place = i + 1; });
}

/** Nombre de tours d'une élimination : n voitures, per éliminées par tour, et toujours un duel (1 contre 1) à la fin. */
export function elimLaps(n, per = 1) {
  per = Math.max(1, per || 1);
  return per === 1 ? Math.max(1, n - 1) : Math.max(1, Math.ceil(Math.max(0, n - 2) / per) + 1);
}

// Mode élimination : quand tous les pilotes encore en course sauf k ont bouclé le tour en cours,
// les k derniers sont éliminés (k = 1, ou R.elimPer, sans jamais descendre sous 2 avant le duel). Le dernier survivant gagne.
function stepElimination(R) {
  const active = R.cars.filter((c) => !c.out);
  if (active.length <= 1) return;
  const k = active.length === 2 ? 1 : Math.min(R.elimPer || 1, active.length - 2);
  const done = active.filter((c) => c.lap > R.elimLap);
  if (done.length < active.length - k) return;
  const prog = (c) => c.lap * R.T.length + c.s;
  const losers = active.filter((c) => c.lap <= R.elimLap).sort((a, b) => prog(b) - prog(a)); // le moins mal placé d'abord
  if (!losers.length) { R.elimLap++; return; }
  // ordre de sortie : le plus en retard sort « en premier » (outAt plus petit = classé derrière)
  losers.forEach((c, i) => {
    c.out = true; c.finished = true; c.outAt = R.t - i * 1e-3; c.finishTime = R.t;
    R.events.push({ type: 'elim', car: c.id, lap: R.elimLap, left: active.length - losers.length, place: active.length - losers.length + 1 + i });
  });
  R.elimLap++;
  if (active.length - losers.length === 1) {
    const w = active.find((c) => !c.out);
    w.finished = true; w.finishTime = R.t;
    R.over = true;
    R.events.push({ type: 'finish', car: w.id, time: R.t, winner: true });
  }
}
