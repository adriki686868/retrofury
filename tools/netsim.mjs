// Banc d'essai réseau : un vrai salon (server/room.js) + plusieurs clients (src/client/net.js) en temps virtuel,
// avec latence, gigue, à-coups du serveur et des PC. Mesure ce que voit chaque joueur :
//  - corrections de SA voiture (écart entre la prédiction et le serveur, « retours en arrière »),
//  - à-coups visibles de sa voiture et des autres voitures à l'écran,
// séparément en ligne droite et au contact d'autres voitures.
// Usage : node tools/netsim.mjs [dossier du jeu] [--lag=40] [--jitter=15] [--players=6] [--ai=3] [--secs=60] [--seed=1]
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const ROOT = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || '.');
const LAG = +(args.lag ?? 40), JIT = +(args.jitter ?? 15), NP = +(args.players ?? 6), NAI = +(args.ai ?? 3), SECS = +(args.secs ?? 60);
const TRACK = args.track || 'corniche';

// Hasard reproductible
let seed = +(args.seed ?? 1);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
Math.random = rnd;

// Temps virtuel (ms)
let vt = 0;
Object.defineProperty(globalThis, 'performance', { value: { now: () => vt }, configurable: true, writable: true });
Date.now = () => 1.7e12 + vt;
globalThis.location = { search: '', protocol: 'http:', host: 'sim' };

const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { Room } = await imp('server/room.js');
const { NetClient, applyState } = await imp('src/client/net.js');
const { createRace } = await imp('src/shared/race.js');
const { collidePair, DT } = await imp('src/shared/physics.js');
const { carCfg } = await imp('src/shared/cars.js');
const { TRACKS, buildTrack } = await imp('src/shared/track.js');
const { createBrain, think } = await imp('src/shared/ai.js');
const { PROTOCOL_VERSION } = await imp('src/shared/protocol.js');

// File d'événements (livraisons de messages), ordre TCP par sens et par client
const queue = [];
const at = (t, fn) => { queue.push({ t, fn }); };
const lastUp = new Map(), lastDown = new Map();
const oneWay = (cl) => cl.lag / 2 + (rnd() < 0.1 ? rnd() * cl.jit * 2.5 : rnd() * cl.jit); // gigue avec quelques pics
// --stall=ms : le dernier joueur a une connexion qui « hoquette » (Wi-Fi, perte TCP) : toutes les 2 à 6 s,
// plus rien ne passe pendant ~stall ms, puis tout arrive d'un coup
const STALL = +(args.stall ?? 0);
const stallOf = (cl) => { if (!cl.stall) return 0; if (vt >= cl.nextStall) { cl.stallUntil = vt + STALL * (0.5 + rnd()); cl.nextStall = vt + 2000 + rnd() * 4000; } return vt < cl.stallUntil ? cl.stallUntil - vt : 0; };

const clients = [];
const transport = {
  send: (id, s) => { const cl = clients.find((c) => c.id === id); if (!cl) return; const t = Math.max(lastDown.get(id) || 0, vt + oneWay(cl) + stallOf(cl)); lastDown.set(id, t); cl.bytesDown += s.length; at(t, () => cl.net.handle(JSON.parse(s))); },
  close: (id, r) => { console.error('fermé', id, r); },
};
const room = new Room('SIMUL', transport, { maxPlayers: Math.max(NP, 10) });
let tickMs = 0, ticks = 0, bytesOut = 0;

// Serveur : setInterval 8 ms (comme le Durable Object), avec retards aléatoires et quelques gros à-coups
let srvNext = 0, srvLast = 0, srvAcc = 0;
function serverTimer() {
  const now = vt;
  srvAcc = Math.min(srvAcc + (now - srvLast) / 1000, 0.25); srvLast = now;
  if (!room.isRacing()) { srvAcc = 0; } else while (srvAcc >= DT) { const t0 = process.hrtime.bigint(); room.tick(); tickMs += Number(process.hrtime.bigint() - t0) / 1e6; ticks++; srvAcc -= DT; }
  srvNext = vt + 8 + rnd() * 4 + (rnd() < 0.004 ? 25 + rnd() * 40 : 0);
}

const T = buildTrack(TRACKS[TRACK]);
for (let i = 0; i < NP; i++) {
  const id = 'p' + i;
  const cl = { id, lag: i === NP - 1 && args.badlast ? LAG * 3 : LAG, jit: JIT, bytesDown: 0, bytesUp: 0, nextFrame: 0, fps: [144, 60, 165, 120, 144, 75][i % 6], acc: 0,
    brain: createBrain(0.9 + (i % 3) * 0.04, ((i % 3) - 1) * 2.5), aggressive: i % 2 === 1, R: null, me: null, prev: new Map(), stat: newStat(), shownPrev: new Map() };
  cl.net = new NetClient({ onMessage: (m) => onMsg(cl, m), onClose: () => {} });
  cl.stall = STALL > 0 && i === NP - 1; cl.nextStall = 3000; cl.stallUntil = 0;
  cl.net.ws = { readyState: 1, send: (s) => { const t = Math.max(lastUp.get(id) || 0, vt + oneWay(cl) + stallOf(cl)); lastUp.set(id, t); cl.bytesUp += s.length; cl.msgsUp = (cl.msgsUp || 0) + 1; at(t, () => room.onMessage(id, s)); } };
  clients.push(cl);
  room.join(id, 'Pilote' + i, PROTOCOL_VERSION);
}
function newStat() { return { corr: [], corrContact: [], jerkMe: [], jerkMeContact: [], jerkOther: [], jerkOtherContact: [], frames: 0 }; }

function onMsg(cl, m) {
  if (m.t === 'start') {
    const entrants = m.entrants.map((e) => ({ id: e.id, name: e.name, cfg: carCfg(e.car, e.color), ai: e.ai, skill: 0.9 }));
    cl.R = createRace(T, ['elim', 'tt', 'fracas'].includes(m.mode) ? m.mode : 'race', entrants);
    cl.me = cl.R.cars.find((c) => c.id === cl.id);
    cl.acc = 0; cl.loadAt = vt + 300 + rnd() * 2500; cl.net.raceGo = cl.R.goFrame; // temps de chargement du circuit, variable selon les PC
  }
  if (m.t === 'snap') cl.net.latestAt = vt / 1000;
  if (m.t === 'go' && room.raceStartAt == null) room.raceStartAt = vt;
}

function clientFrame(cl, dtMs) {
  const { net, R, me } = cl;
  if (!R) return;
  if (cl.loadAt && vt < cl.loadAt) return; // encore en chargement
  if (cl.loadAt) { cl.loadAt = 0; cl.loadedAtLog = vt; net.send({ t: 'loaded' }); }
  const dt = dtMs / 1000;
  cl.acc += dt;
  if (net.latest) R.t = net.latest.tt + (vt / 1000 - (net.latestAt || 0));
  // pilote : l'IA du jeu tient le volant (les agressifs ignorent les autres voitures => contacts)
  const others = R.cars;
  const inp = think(cl.brain, me, T, cl.aggressive ? [] : others, R.t);
  // reprise exacte de onlineStep (src/client/main.js)
  if (net.sampleRemote) { // version actuelle de onlineStep (src/client/main.js)
    if (net.latest && !net.latest.reconciled) net.reconcile(me, T);
    if (net.waiting) cl.acc = 0;
    for (const c of R.cars) {
      if (c === me) { const s = net.latest && net.latest.c.find((x) => x[0] === cl.id); if (s) { c.lap = s[9]; c.place = s[10]; c.finished = !!(s[8] & 8); } continue; }
      const s = net.sampleRemote(c.id, dtMs / 1000); if (!s) continue;
      applyState(c, s); cl.prev.set(c.id, [c.x, c.z, c.h]);
    }
    const obstacles = R.cars.filter((c) => c !== me && !c.out).map((c) => ({ id: c.id, x: c.x, z: c.z, h: c.h, vx: c.vx, vz: c.vz, cfg: c.cfg }));
    while (cl.acc >= DT) { cl.prev.set(me.id, [me.x, me.z, me.h]); net.predict(me, inp, T, net.phaseFor(me), obstacles); cl.acc -= DT; }
  } else {
    if (net.latest && !net.latest.reconciled) { const bx = me.x, bz = me.z; net.reconcile(me, T); net.stats = net.stats || { n: 0 }; net.stats.last = Math.hypot(bx - me.x, bz - me.z); net.stats.n = (net.stats.n || 0) + 1; }
    while (cl.acc >= DT) {
      cl.prev.set(me.id, [me.x, me.z, me.h]);
      net.predict(me, inp, T, R.t < 0 || me.finished);
      if (!me.out && R.mode !== 'tt') for (const c of R.cars) if (c !== me && !c.out) collidePair(me, c, true);
      cl.acc -= DT;
    }
    for (const c of R.cars) {
      if (c === me) { const s = net.latest && net.latest.c.find((x) => x[0] === cl.id); if (s) { c.lap = s[9]; c.place = s[10]; c.finished = !!(s[8] & 8); } continue; }
      const s = net.sampleNow(c.id); if (!s) continue;
      applyState(c, s); cl.prev.set(c.id, [c.x, c.z, c.h]);
    }
  }
  // rendu : position affichée (interpolation entre deux pas + lissage des corrections)
  const alpha = cl.acc / DT;
  const near = R.cars.some((c) => c !== me && Math.hypot(c.x - me.x, c.z - me.z) < 7);
  if (near) cl.nearUntil = vt + 400;
  const contact = vt < (cl.nearUntil || 0);
  const k = net.smooth(dt);
  const S = cl.stat; if (R.t > 0.5) S.frames++;
  for (const c of R.cars) {
    const p = cl.prev.get(c.id) || [c.x, c.z, c.h];
    let x = p[0] + (c.x - p[0]) * alpha, z = p[1] + (c.z - p[1]) * alpha;
    if (c === me) { x += k.x; z += k.z; }
    const last = cl.shownPrev.get(c.id);
    cl.shownPrev.set(c.id, { x, z, dt, px: last ? last.x : x, pz: last ? last.z : z });
    if (!last || R.t < 0.5) continue;
    // à-coup = écart entre là où la voiture s'affiche et là où son mouvement à l'écran (image précédente) l'emmenait (m)
    const r = dt / Math.max(1e-4, last.dt);
    const ex = x - (last.x + (last.x - last.px) * r), ez = z - (last.z + (last.z - last.pz) * r);
    const j = Math.hypot(ex, ez);
    if (c === me) (contact ? S.jerkMeContact : S.jerkMe).push(j);
    else { const nearC = Math.hypot(c.x - me.x, c.z - me.z) < 12; (nearC && contact ? S.jerkOtherContact : S.jerkOther).push(j); }
  }
  // corrections brutes de la prédiction
  if (net.stats && net.stats.n !== cl.lastN) { cl.lastN = net.stats.n; const e = net.stats.last ?? null; if (e != null && R.t > 0.5) (contact ? S.corrContact : S.corr).push(e); }
}

room.settings.ai = NAI; room.settings.laps = 3; room.settings.track = TRACK; room.settings.aiLevel = 'expert';
room.onMessage('p0', JSON.stringify({ t: 'start' }));

const END = SECS * 1000 + 8000;
for (vt = 0; vt < END; vt += 1) {
  queue.sort((a, b) => a.t - b.t);
  while (queue.length && queue[0].t <= vt) queue.shift().fn();
  if (vt >= srvNext) serverTimer();
  for (const cl of clients) if (vt >= cl.nextFrame) {
    const hitch = rnd() < 0.0015 ? 40 + rnd() * 40 : 0; // micro-gel du PC
    const iv = 1000 / cl.fps + (rnd() - 0.5) * 0.6 + hitch;
    clientFrame(cl, cl.lastFrame ? vt - cl.lastFrame : iv); cl.lastFrame = vt; cl.nextFrame = vt + iv;
  }
  if (room.state !== 'racing' && vt > 15000) break;
}

const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const agg = (key) => clients.flatMap((c) => c.stat[key]);
const fr = (a, th) => a.length ? (100 * a.filter((v) => v > th).length / a.length) : 0;
const row = (name, a, th) => `${name.padEnd(34)} n=${String(a.length).padStart(6)}  moy ${(a.reduce((s, v) => s + v, 0) / Math.max(1, a.length) * 100).toFixed(1).padStart(6)} cm  p95 ${(pct(a, 0.95) * 100).toFixed(1).padStart(6)} cm  p99 ${(pct(a, 0.99) * 100).toFixed(1).padStart(6)} cm  max ${(pct(a, 1) * 100).toFixed(0).padStart(5)} cm  >${th * 100}cm ${fr(a, th).toFixed(2)} %`;
const R0 = room.race || clients[0].R;
console.log(`\n=== ${path.basename(ROOT)} · ${NP} joueurs + ${NAI} IA · ping ${LAG} ms ± ${JIT} · ${TRACK} · ${(vt / 1000).toFixed(0)} s simulées ===`);
console.log(row('Corrections (ligne libre)', agg('corr'), 0.5));
console.log(row('Corrections (au contact)', agg('corrContact'), 0.5));
console.log(row('À-coups ma voiture (libre)', agg('jerkMe'), 0.15));
console.log(row('À-coups ma voiture (contact)', agg('jerkMeContact'), 0.15));
console.log(row('À-coups autres voitures (libre)', agg('jerkOther'), 0.15));
console.log(row('À-coups autres voitures (contact)', agg('jerkOtherContact'), 0.15));
const secs = Math.max(1, (vt - 3000) / 1000);
console.log(`Débit moyen par joueur : reçu ${(clients.reduce((s, c) => s + c.bytesDown, 0) / NP / secs / 1024).toFixed(1)} ko/s, envoyé ${(clients.reduce((s, c) => s + c.bytesUp, 0) / NP / secs / 1024).toFixed(2)} ko/s`);
const mps = clients.reduce((s, c) => s + (c.msgsUp || 0), 0) / NP / (vt / 1000);
console.log(`Messages envoyés au serveur : ${mps.toFixed(1)} /s par joueur → quota gratuit Cloudflare (2 M messages/jour) = ${(2e6 / (mps * NP) / 3600).toFixed(1)} h de course par jour à ${NP} joueurs`);
console.log(`Départ réel de la course : ${room.raceStartAt != null ? (room.raceStartAt / 1000).toFixed(2) + ' s' : '(immédiat)'} ; derniers chargés à ${(Math.max(...clients.map((c) => c.loadedAtLog || 0)) / 1000).toFixed(2)} s`);
console.log(`Serveur : ${(tickMs / Math.max(1, ticks)).toFixed(3)} ms CPU par pas (${(tickMs / Math.max(1, ticks) * 60 / 10).toFixed(1)} % d'un cœur), envoyé au total ${(clients.reduce((s, c) => s + c.bytesDown, 0) / secs / 1024).toFixed(0)} ko/s`);
if (args.json) console.log(JSON.stringify({ corr: pct(agg('corr'), 0.95), corrC: pct(agg('corrContact'), 0.95) }));
void R0;
