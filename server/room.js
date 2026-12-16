import { rewardsForRace, champBonus, CREDIT_RATE } from '../src/shared/progression.js';
// Un salon de jeu. Indépendant du transport : le même code sert au serveur Node de dev
// et à l'hébergement final (Cloudflare Durable Object ou Node). Un salon = un objet isolé,
// donc on monte en charge en ajoutant des salons, pas en compliquant celui-ci.
import { TRACKS, TRACK_IDS, tracksFor, buildTrack } from '../src/shared/track.js';
import { CHAMP_POINTS, champTracks, EVENTS, REGIONS, eventStars, regionOpen } from '../src/shared/tour.js';
import { AI_LEVELS, CARS, CAR_IDS, AI_CAR_IDS, carCfg, aiCarCfg, AI_LIVERIES, AI_NAMES, spaceAiLook, aiLooks, aiCfgLook } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { DRIFT_TRACK, setupDrift, castVote, driftView, bestOf } from '../src/shared/drift.js';
import { ENDUR_LEVELS, endurTracks, endurAiLevel, endurAiBase, endurAiSkill } from '../src/shared/endurance.js';
import { createBrain, aiSkills } from '../src/shared/ai.js';
import { emptyInput } from '../src/shared/physics.js';
// Trou dans les commandes d'un joueur (PC figé) : au-delà de COAST_AFTER pas sans rien recevoir,
// jusqu'à COAST_MAX pas joués avec sa dernière commande
const COAST_AFTER = 8, COAST_MAX = 30;
// Au-delà de cette distance (m) de ma voiture, une autre voiture n'est envoyée qu'à 15 Hz (elle fait quelques pixels)
const FAR_M = 180;
// Coupure réseau en pleine course : la place du joueur est gardée REJOIN_MS (l'IA conduit sa voiture en attendant)
export const REJOIN_MS = 20000;
const token = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
import { MAX_PLAYERS, MAX_CARS, inputBatch, SNAPSHOT_EVERY, PROTOCOL_VERSION, LOAD_TIMEOUT, unpackInput, cleanName, r2, r3 } from '../src/shared/protocol.js';
import { cleanLook } from '../src/shared/custom.js';
import { rushGain, RUSH_LIDS } from '../src/shared/rush.js';

const PLAYER_COLORS = [0xff5a3c, 0x2ec4b6, 0xffc93c, 0x6a4cff, 0xf72585, 0x3a86ff, 0x8ac926, 0xff924c, 0xc77dff, 0xf1faee,
  0x00d1ff, 0xff006e, 0xb5e48c, 0xffd6a5, 0x9b5de5, 0x00f5d4, 0xfee440, 0xef476f, 0x06d6a0, 0xa0c4ff]; // 20 joueurs
const tracks = {};
const getTrack = (id) => (tracks[id] ||= buildTrack(TRACKS[id]));

export class Room {
  constructor(code, transport, opts = {}) {
    this.code = code;
    this.io = transport;          // { send(id, msg), close(id, reason) }
    this.maxPlayers = opts.maxPlayers || MAX_PLAYERS;
    this.loadWait = opts.loadWait !== false; // attendre que chacun ait chargé le circuit avant le décompte
    this.saves = opts.saves || null; // { call({ op, ... }) } : accès aux sauvegardes de groupe
    this.save = null;               // sauvegarde de groupe chargée
    this.view = null;               // vue du globe partagée par le chef : { c: pays ouvert ou null }
    this.players = new Map();     // id -> joueur
    this.state = 'lobby';
    this.settings = { track: 'corniche', mode: 'race', ai: 3, laps: 3, aiLevel: 'intermediaire', races: 4, rounds: 2, endurL: 'debutant', tourEv: REGIONS[0].events[0].id, cars: 'real' }; // cars : 'real' = voitures débloquées de chacun, 'arcade' = toutes
    this.endurRes = null; // reprise d'endurance envoyée par l'hôte (sa sauvegarde perso)
    this.champ = null; // championnat / endurance en cours
    this.race = null;
    this.finishDeadline = 0;
  }

  get size() { return this.players.size; }
  isEmpty() { return this.players.size === 0; }
  isRacing() { return this.state === 'racing'; }

  join(id, name, version) {
    if (version !== PROTOCOL_VERSION) return { err: 'Version du jeu différente : recharge la page.' };
    if (this.players.size >= this.maxPlayers) return { err: 'Salon complet.' };
    const used = new Set([...this.players.values()].map((p) => p.color));
    const color = PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[0];
    const p = {
      id, name: cleanName(name), color, car: 'solstice', ready: false, host: this.players.size === 0,
      input: emptyInput(), seq: 0, q: [], ack: 0, owed: 0, gap: 0, minQ: Infinity, win: 0, bucket: 240, lastRefill: Date.now(), spectator: this.state !== 'lobby',
    };
    this.players.set(id, p);
    p.rj = token(); // jeton de reconnexion (connu de ce seul joueur)
    this.sendTo(id, { t: 'welcome', id, code: this.code, max: this.maxPlayers, rj: p.rj });
    this.broadcastLobby();
    if (this.race) {
      this.sendTo(id, this.startMsg()); // arrive en cours : spectateur
      // les pilotes en piste sont prévenus : « X vous regarde ! »
      if (this.state === 'racing') for (const o of this.players.values()) if (o.id !== id && !o.spectator) this.sendTo(o.id, { t: 'watcher', name: p.name });
    }
    if (this.view && !this.race) this.sendTo(id, { t: 'view', ...this.view });
    return { ok: true };
  }

  /** Connexion coupée (pas un départ volontaire) : en pleine course, la place est gardée REJOIN_MS et l'IA conduit ;
   *  sinon, départ normal. */
  detach(id) {
    const p = this.players.get(id);
    if (!p) return;
    const c = this.race && this.state === 'racing' && !this.race.drift && this.race.cars.find((c) => c.id === id);
    if (!c || c.finished || c.out) { this.leave(id); return; }
    p.away = Date.now();
    if (!c.isAI) { c.isAI = true; c.awayAI = true; c.brain = createBrain(0.92, c.lat); }
  }

  /** Reconnexion avec le jeton reçu à l'arrivée : rend au joueur sa place (et sa voiture). Renvoie son id, ou null. */
  rejoin(rj, version, attach = () => {}) {
    if (typeof rj !== 'string' || version !== PROTOCOL_VERSION) return null;
    const p = [...this.players.values()].find((x) => x.rj === rj);
    if (!p) return null;
    attach(p.id); // l'hébergeur relie d'abord la nouvelle connexion à cet id (sinon l'accueil partirait sur l'ancienne)
    p.away = 0; p.q = []; p.seq = 0; p.ack = 0; p.owed = 0; p.gap = 0; p.minQ = Infinity; p.win = 0; p.input = emptyInput(); p.resync = true;
    const c = this.race && this.race.cars.find((c) => c.id === p.id);
    if (c && c.awayAI) { c.isAI = false; c.awayAI = false; c.brain = null; }
    p.rj = token();
    this.sendTo(p.id, { t: 'welcome', id: p.id, code: this.code, max: this.maxPlayers, rj: p.rj, re: !!(this.race && this.state === 'racing' && c) });
    if (this.race && this.state === 'racing' && !c) this.sendTo(p.id, this.startMsg());
    else if (this.race && this.state === 'racing') { if (this.race.wait) this.sendWait(); else this.sendTo(p.id, { t: 'go', f: this.race.frame }); } // départ donné pendant la coupure
    this.broadcastLobby();
    return p.id;
  }

  /** Joueurs partis depuis trop longtemps : départ définitif. */
  dropAway(force = false) {
    const now = Date.now();
    for (const p of [...this.players.values()]) if (p.away && (force || now - p.away > REJOIN_MS)) this.leave(p.id);
  }

  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (p.host && this.players.size) this.players.values().next().value.host = true;
    // En course : sa voiture est reprise par l'IA pour ne pas fausser la course
    if (this.race) {
      const c = this.race.cars.find((c) => c.id === id);
      if (c && this.race.drift) c.left = true; // concours de drift : il passe ses tours, on ne l'attend plus pour voter
      else if (c && !c.finished) { c.isAI = true; c.awayAI = false; c.brain = c.brain || createBrain(0.92, c.lat); c.name += ' (IA)'; }
    }
    this.broadcastLobby();
  }

  // Limiteur de débit par joueur (seau à jetons) : protège le salon du spam.
  allow(p) {
    const now = Date.now();
    p.bucket = Math.min(240, p.bucket + ((now - p.lastRefill) / 1000) * 120);
    p.lastRefill = now;
    if (p.bucket < 1) return false;
    p.bucket -= 1;
    return true;
  }

  onMessage(id, raw) {
    const p = this.players.get(id);
    if (!p) return;
    if (!this.allow(p)) { if (p.bucket < -50) this.io.close(id, 'Trop de messages'); p.bucket -= 1; return; }
    if (typeof raw !== 'string' || raw.length > 2048) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    switch (m.t) {
      case 'in': { // commandes des pas s-n+1 … s : [[bits, volant, gaz, frein], …]
        // Chaque pas de simulation du PC a sa commande, numérotée : le serveur les applique une par une,
        // dans l'ordre, et rejoue donc exactement la prédiction du joueur (fini les recalages dus au réseau).
        if (!this.race || this.race.wait || !Number.isInteger(m.s) || !Array.isArray(m.i) || !m.i.length || m.i.length > 8) break;
        if (p.resync) { p.seq = m.s - m.i.length; p.resync = false; } // reconnexion : le PC a continué de compter ses pas
        if (m.s <= p.seq || m.s > p.seq + 600) break;
        const n = m.i.length;
        for (let k = 0; k < n; k++) { const tick = m.s - n + 1 + k; if (tick > p.seq && tick > p.ack) p.q.push({ k: tick, i: unpackInput(m.i[k]) }); }
        p.seq = m.s;
        if (p.q.length > 40) { p.q.splice(0, p.q.length - 40); } // PC bloqué puis rafale : on ne garde que le plus récent
        break;
      }
      case 'loaded': // circuit chargé : le départ attend tout le monde (ou LOAD_TIMEOUT)
        if (this.race && this.race.wait && this.race.cars.some((c) => c.id === id)) { this.race.wait.loaded.add(id); this.sendWait(); }
        break;
      case 'vote': // concours de drift : note du passage (1 à 10), vérifiée par castVote (juge, phase, une seule fois)
        if (this.race && this.race.drift && castVote(this.race, id, m.v)) this.broadcast({ t: 'dr', d: driftView(this.race) });
        break;
      case 'ping':
        if (typeof m.c === 'number') this.sendTo(id, { t: 'pong', c: m.c, f: this.race ? this.race.frame : 0 });
        break;
      case 'ready':
        if (this.state !== 'racing') { p.ready = !!m.v; this.broadcastLobby(); }
        break;
      case 'name':
        p.name = cleanName(m.v); this.broadcastLobby();
        break;
      case 'car': // choix de voiture (seulement hors course, id validé)
        if (this.state !== 'racing' && typeof m.v === 'string' && CARS[m.v]) { p.car = m.v; if ('look' in m) p.look = cleanLook(m.look); this.broadcastLobby(); }
        break;
      case 'settings':
        if (!p.host || this.state === 'racing' || this.champ?.waiting) return; // réglages figés pendant un championnat
        if (typeof m.track === 'string' && TRACKS[m.track]) this.settings.track = m.track;
        if ((this.save ? ['tour', 'endur'] : ['race', 'elim', 'tt', 'champ', 'endur', 'fracas', 'drift', 'tour', 'rush']).includes(m.mode)) this.settings.mode = m.mode;
        if (m.cars === 'real' || m.cars === 'arcade') this.settings.cars = m.cars;
        if (ENDUR_LEVELS.includes(m.endurL)) this.settings.endurL = m.endurL;
        if (typeof m.endurFresh === 'boolean') this.endurFresh = m.endurFresh;
        if ('endurRes' in m) this.endurRes = cleanEndur(m.endurRes, this.settings.endurL);
        if (typeof m.tourEv === 'string' && Object.hasOwn(EVENTS, m.tourEv)) this.settings.tourEv = m.tourEv;
        if (Number.isInteger(m.races)) this.settings.races = Math.max(0, Math.min(90, m.races));
        if (Number.isInteger(m.rounds)) this.settings.rounds = Math.max(1, Math.min(3, m.rounds));
        if (Number.isInteger(m.laps)) this.settings.laps = Math.max(1, Math.min(10, m.laps));
        if (Number.isInteger(m.ai)) this.settings.ai = Math.max(0, Math.min(5, m.ai));
        if (typeof m.aiLevel === 'string' && Object.hasOwn(AI_LEVELS, m.aiLevel)) this.settings.aiLevel = m.aiLevel;
        this.broadcastLobby();
        break;
      case 'start':
        if (p.host && this.state !== 'racing') {
          const why = this.saveBlock();
          if (why) { this.sendTo(id, { t: 'note', msg: why }); break; }
          if (this.champ && this.champ.waiting) { this.champ.waiting = false; this.champ.idx++; this.startRace(); break; } // championnat : course suivante
          this.champ = null; this.startRace();
        }
        break;
      case 'auth': // jeton de session : identifie le compte du joueur (sauvegardes de groupe)
        if (this.saves && typeof m.tok === 'string' && !p.authP) p.authP = this.saves.call({ op: 'whoami', token: m.tok }).then((w) => { if (w && this.players.get(id)) { p.uid = w.uid; p.uname = w.name; this.broadcastLobby(); } }).catch(() => {});
        break;
      case 'saveLoad': // le chef charge une sauvegarde dont il est membre
        if (p.host && this.saves && this.state === 'lobby' && typeof m.id === 'string') this.loadSave(p, m.id);
        break;
      case 'view': // le chef ouvre/ferme le globe ou un pays : les autres voient sa vue
        if (p.host && this.state !== 'racing' && (m.c === null || m.c === false || (typeof m.c === 'string' && REGIONS.some((r) => r.country === m.c)) || m.c === '')) {
          this.view = m.c === false ? null : { c: m.c || null };
          this.broadcast({ t: 'view', c: m.c === false ? false : m.c || null });
        }
        break;
      case 'next': // championnat : course suivante
        if (p.host && this.state === 'results' && this.champ && this.champ.idx < this.champ.tracks.length - 1) { this.champ.idx++; this.startRace(); }
        break;
      case 'champLobby': // championnat : l'hôte ramène tout le monde au salon entre deux courses (classement gardé)
        if (p.host && this.state === 'results' && this.champ && this.champ.idx < this.champ.tracks.length - 1) { this.state = 'lobby'; this.race = null; this.champ.waiting = true; this.broadcastLobby(); }
        break;
      case 'lobby': // l'hôte ramène tout le monde au salon
        if (p.host && this.state === 'results') { this.state = 'lobby'; this.race = null; this.champ = null; this.broadcastLobby(); }
        break;
    }
  }

  startRace() {
    const S = this.settings;
    // Tour du monde : l'épreuve choisie fixe le mode, le(s) circuit(s), les tours et les IA
    const ev = S.mode === 'tour' ? EVENTS[S.tourEv] || REGIONS[0].events[0] : null;
    if (ev && ev.mode === 'champ' && !this.champ) this.champ = { tracks: [...ev.tracks], idx: 0, pts: {}, names: {}, endur: false };
    const M = ev ? ev.mode : S.mode;
    const multi = M === 'champ' || M === 'endur';
    if (M === 'endur' && !this.champ) { // Endurance : circuits fixes selon le niveau, reprise possible (sauvegarde de groupe ou de l'hôte)
      const L = S.endurL, tracks = endurTracks(L);
      const res = this.endurFresh ? null : (this.save && this.save.endur && this.save.endur[L]) || (this.endurRes && this.endurRes.L === L ? this.endurRes : null);
      this.champ = { tracks, idx: 0, pts: {}, names: {}, endur: true, L };
      if (res && res.idx > 0 && res.idx < tracks.length) {
        this.champ.idx = res.idx;
        const humans = [...this.players.values()];
        for (const e of res.table) { // points remis sur les mêmes noms (joueurs ou IA)
          const h = humans.find((p) => p.name === e.name), ai = AI_NAMES.indexOf(e.name);
          const id = h ? h.id : ai >= 0 && ai < S.ai ? 'ai' + ai : 'x:' + e.name;
          this.champ.pts[id] = e.pts; this.champ.names[id] = e.name;
        }
      }
    }
    if (multi && !this.champ) {
      const n = S.mode === 'endur' ? S.races : Math.max(2, Math.min(8, S.races || 4));
      this.champ = { tracks: champTracks(tracksFor(S.mode).includes(S.track) ? S.track : tracksFor(S.mode)[0], tracksFor(S.mode), n), idx: 0, pts: {}, names: {}, endur: S.mode === 'endur' };
    }
    const drift = M === 'drift' && !this.champ;
    const trackId = M === 'rush' ? 'pointe' : drift ? DRIFT_TRACK : this.champ ? this.champ.tracks[this.champ.idx] : ev ? ev.track : S.track;
    const T = getTrack(trackId);
    const humans = [...this.players.values()];
    const entrants = [];
    const nAI = Math.max(0, Math.min(MAX_CARS - humans.length, M === 'tt' || drift || M === 'rush' ? 0 : ev ? (ev.cars ? ev.cars - humans.length : Math.min(9 - humans.length, Math.max(S.ai, 3))) : S.ai)); // Tour (Adrien 15/12) : course 20 voitures, élimination 8
    const off = 0; // même force d'IA dans tous les modes
    const tier = this.champ && this.champ.endur && this.champ.L ? endurAiLevel(this.champ.L, this.champ.idx, this.champ.tracks.length) : null;
    const lvl = tier ? endurAiBase(tier) : this.settings.aiLevel, skill0 = tier ? endurAiSkill(tier) : AI_LEVELS[lvl].skill;
    const sk = aiSkills(skill0 + off, nAI), looks = aiLooks(lvl, sk); // peloton éparpillé, voitures variées selon le niveau (même chose que hors ligne)
    for (let i = 0; i < nAI; i++) entrants.push({ id: 'ai' + i, name: AI_NAMES[i % AI_NAMES.length], cfg: { ...aiCfgLook(AI_CAR_IDS[(i + 1) % AI_CAR_IDS.length], looks[i], AI_LIVERIES[i % AI_LIVERIES.length]), ...spaceAiLook(T.def, i) }, ai: true, skill: sk[i] });
    for (const h of humans) { entrants.push({ id: h.id, name: h.name, cfg: carCfg(h.car, h.color), look: h.look || null, ai: false }); h.spectator = false; h.ready = false; h.seq = 0; h.ack = 0; h.q = []; h.owed = 0; h.gap = 0; h.minQ = Infinity; h.win = 0; h.input = emptyInput(); }
    const elim = M === 'elim', tt = M === 'tt';
    const rushL = RUSH_LIDS.includes(S.aiLevel) ? S.aiLevel : 'expert'; // Heure de pointe : niveau = niveau choisi (All Star = Expert)
    this.race = createRace(T, M === 'rush' ? 'rush' : drift ? 'drift' : elim ? 'elim' : tt ? 'tt' : M === 'fracas' && !this.champ ? 'fracas' : 'race', entrants, { rushL, elimPer: ev && ev.elimPer });
    if (drift) setupDrift(this.race, S.rounds);
    else if (!elim && M !== 'rush') this.race.laps = ev ? (tt ? 3 : ev.laps) : this.champ ? (this.champ.endur ? 2 : Math.min(S.laps, 3)) : tt ? 3 : S.laps;
    this.race.tourEv = ev ? ev.id : null;
    this.race.ib = inputBatch(humans.length);
    this.race.trackId = trackId;
    if (nAI) this.race.aiLevel = AI_LEVELS[lvl];
    this.race.aiLvl = lvl; this.race.nAI = nAI;
    this.race.entrants = entrants.map((e) => ({ id: e.id, name: e.name, color: e.cfg.color, car: e.cfg.id, ai: e.ai, ...(e.ai ? { base: e.cfg.aiBase || 'solstice' } : {}), ...(e.look ? { look: e.look } : {}) }));
    this.state = 'racing'; this.raceFrames = 0; this.pushPresence();
    this.finishDeadline = 0;
    // Attente des joueurs : la course (et son décompte 3, 2, 1) ne démarre qu'une fois tout le monde chargé
    if (this.loadWait) this.race.wait = { until: Date.now() + LOAD_TIMEOUT * 1000, loaded: new Set(), sent: 0 };
    this.broadcast(this.startMsg());
    this.sendWait();
  }

  sendWait() {
    const W = this.race && this.race.wait; if (!W) return;
    const ids = this.race.cars.filter((c) => !c.isAI && this.players.has(c.id)).map((c) => c.id);
    W.sent = Date.now();
    this.broadcast({ t: 'wait', n: ids.filter((i) => W.loaded.has(i)).length, of: ids.length, left: Math.max(0, Math.ceil((W.until - Date.now()) / 1000)),
      missing: ids.filter((i) => !W.loaded.has(i)).map((i) => this.players.get(i).name) });
  }

  /** Commande(s) d'un joueur pour ce pas : la suivante de sa file (0 si son paquet est en retard, 2 pour rattraper un retard accumulé). */
  consume(p) {
    const q = p.q;
    const out = [];
    if (q.length) {
      const e = q.shift(); p.ack = e.k; p.input = e.i; out.push(e.i); p.gap = 0;
      // pas déjà joués en roue libre pendant un trou : leurs vraies commandes arrivent en retard, on les saute
      while (p.owed > 0 && q.length) { const d = q.shift(); p.ack = d.k; p.input = d.i; p.owed--; }
    } else if (p.ack && ++p.gap > COAST_AFTER + 2 * ((this.race.ib || 2) - 2) && p.owed < COAST_MAX) { // paquets plus gros = trous normaux plus longs
      // plus rien depuis 8 pas (PC du joueur figé, bien au-delà de la gigue normale) : la voiture continue
      // avec sa dernière commande au lieu de s'arrêter net chez les autres (0,5 s au plus)
      p.owed++; out.push(p.input);
    }
    // file restée trop pleine pendant 2 s (gigue passée, horloge du PC un peu rapide) : un pas de rattrapage
    p.minQ = Math.min(p.minQ, q.length);
    if (++p.win >= 120) { if (p.minQ >= 3 && q.length) { const e = q.shift(); p.ack = e.k; p.input = e.i; out.push(e.i); } p.minQ = Infinity; p.win = 0; }
    return p.ack ? out : [p.input]; // avant la 1re commande reçue : entrée neutre
  }

  startMsg() {
    const ch = this.champ ? { idx: this.champ.idx, total: this.champ.tracks.length, endur: this.champ.endur, L: this.champ.L || null } : null;
    return { t: 'start', ib: this.race.ib || 2, rushL: this.race.rushL || null, wait: !!this.race.wait, track: this.race.trackId, mode: this.race.mode, champ: ch, laps: this.race.laps, entrants: this.race.entrants, f: this.race.frame, tourEv: this.race.tourEv || null, elimPer: this.race.elimPer || 1, ...(this.race.drift ? { dr: driftView(this.race) } : {}), aiLevel: this.race.aiLvl || this.settings.aiLevel };
  }

  /** Un pas de simulation (60 Hz). Appelé par l'hébergeur uniquement pendant une course. */
  tick() {
    if (this.state !== 'racing' || !this.race) return;
    if (++this.raceFrames % 3600 === 0) this.pushPresence();
    if (this.raceFrames % 30 === 0) this.dropAway(); // course longue : présence rafraîchie chaque minute
    const R = this.race;
    if (R.wait) { // chargement : tout le monde prêt, ou délai dépassé (les retardataires partent en retard)
      const W = R.wait, now = Date.now();
      const ids = R.cars.filter((c) => !c.isAI && this.players.has(c.id)).map((c) => c.id);
      if (ids.every((i) => W.loaded.has(i)) || now > W.until) { R.wait = null; this.broadcast({ t: 'go', f: R.frame }); }
      else if (now - W.sent > 1000) this.sendWait();
      return;
    }
    const inputs = new Map();
    for (const p of this.players.values()) inputs.set(p.id, this.consume(p));
    stepRace(R, inputs);

    const hadEv = R.events.length > 0;
    if (R.events.length) { this.broadcast({ t: 'ev', f: R.frame, l: R.events.map((e) => ({ ...e, time: e.time != null ? r3(e.time) : undefined })) }); R.events.length = 0; }
    if (R.frame % SNAPSHOT_EVERY === 0) this.snapshots();

    // Fin : tous les humains arrivés, ou 30 s après le premier arrivé
    const humans = R.cars.filter((c) => !c.isAI);
    const first = R.cars.find((c) => c.finished);
    if (R.mode === 'rush') { // Heure de pointe : fin 3 s après le crash du dernier joueur
      if (R.over && !this.finishDeadline) this.finishDeadline = R.t + 3;
      if ((this.finishDeadline && R.t > this.finishDeadline) || !humans.length) this.endRace();
      return;
    }
    if (R.drift) { // concours de drift : fin 2 s après le dernier passage (ou si plus aucun joueur)
      if (R.frame % 6 === 0 || hadEv) this.broadcast({ t: 'dr', d: driftView(R) });
      if (R.over && !this.finishDeadline) this.finishDeadline = R.t + 2;
      if ((this.finishDeadline && R.t > this.finishDeadline) || !humans.some((c) => this.players.has(c.id))) this.endRace();
      return;
    }
    if (R.mode === 'elim') {
      // Élimination : les éliminés regardent la suite ; fin 3 s après la victoire du dernier survivant
      if (R.over && !this.finishDeadline) this.finishDeadline = R.t + 3;
      if ((this.finishDeadline && R.t > this.finishDeadline) || !humans.length) this.endRace();
      return;
    }
    if (first && !this.finishDeadline) this.finishDeadline = R.t + 30;
    if ((humans.length && humans.every((c) => c.finished)) || (this.finishDeadline && R.t > this.finishDeadline) || !humans.length) this.endRace();
  }

  /** État de la course, une fois par envoi (30 Hz). Chaque voiture est sérialisée une seule fois, puis chaque
   *  joueur reçoit son message : son propre n° de pas confirmé (acks) et les voitures lointaines (à plus de
   *  FAR_M de la sienne) une fois sur deux seulement. À 20 joueurs, ça divise le débit par ~2. */
  snapshots() {
    const R = this.race;
    const cars = R.cars.map((c) => {
      const a = [
        c.id, r2(c.x), r2(c.z), r3(c.h), r2(c.vx), r2(c.vz), r3(c.steer), r3(c.boost),
        (c.drifting ? 1 : 0) | (c.boosting ? 2 : 0) | (c.offroad ? 4 : 0) | (c.finished ? 8 : 0) | (c.driftDir < 0 ? 16 : 0) | (c.isAI ? 32 : 0) | (c.out ? 64 : 0),
        c.lap, c.place, r3(c.recover), r3(c.autoT), c.idx, r3(c.lapStart),
        Object.entries(c.pickupCd).filter(([, t]) => t > R.t).map(([i]) => (Number.isNaN(+i) ? i : +i)), // 'a3' = cristal d'antimatière
        r3(c.recoverDur), r3(c.driftAmt), r3(c.driftAxis), r2(c.driftV), r3(c.driftP), r3(c.spin), r3(c.stun), r3(c.grassT), r3(c.flipT || 0), r3(c.wreck || 0), r3(c.safe || 0),
        r3(c.anti || 0), r3(c.antiT || 0), r3(c.annT || 0), r3(c.ghostT || 0), // Ère dimensionnelle : antimatière, annihilation
      ];
      // valeurs nulles en fin de liste retirées (le client les remet à 0) : -40 % sur une voiture qui roule normalement
      while (a.length > 16 && !a[a.length - 1]) a.pop();
      if (a.length === 16 && !a[15].length) a.pop();
      return { c, s: JSON.stringify(a) };
    });
    const extra = JSON.stringify({
      // mode Fracas : circulation et barils
      ...(R.mode === 'rush' ? { // Heure de pointe : circulation (position, voie, vitesse, clignotant, accident) et score de chacun
        rt: R.traffic.map((o) => [Math.round(o.s * 10) / 10, r2(o.lat), Math.round(o.v * 10) / 10, o.lane, o.tl, o.blink > 0 ? (o.bdir || 1) : 0, o.wreck > 0 ? r2(o.h) : null]),
        rs: R.cars.map((c) => [Math.round(c.score || 0), Math.round(c.dist || 0), c.near || 0, c.combo || 1, r2(c.comboT || 0), c.bestCombo || 1, c.crashed ? 1 : 0, r2(c.rushT || 0)]),
      } : R.traffic ? { tr: R.traffic.map((o) => [r2(o.x), r2(o.z), r3(o.h)]), br: R.barrels.map((b) => (b.alive ? 1 : 0)) } : {}),
    }).slice(1);
    const head = `{"t":"snap","f":${R.frame},"tt":${r3(R.t)},`;
    const thin = (R.frame / SNAPSHOT_EVERY) % 2 === 1 && !R.drift && R.mode !== 'rush'; // une fois sur deux : voitures lointaines omises
    const byId = new Map(cars.map((e) => [e.c.id, e.c]));
    const all = cars.map((e) => e.s).join(',');
    for (const p of this.players.values()) {
      // n° du dernier pas du joueur appliqué (exact) : le client repart de cet état et rejoue la suite
      const acks = p.ack ? `{"${p.id}":${p.ack}}` : '{}';
      const me = byId.get(p.id);
      let list = all;
      if (thin && me && !me.out) list = cars.filter((e) => e.c === me || (e.c.x - me.x) ** 2 + (e.c.z - me.z) ** 2 < FAR_M * FAR_M).map((e) => e.s).join(',');
      this.io.send(p.id, `${head}"acks":${acks},"c":[${list}]${extra.length > 1 ? ',' + extra : '}'}`);
    }
  }

  endRace() {
    const R = this.race;
    this.state = 'results';
    const rw = R.mode === 'rush' ? Object.fromEntries(R.cars.map((c) => { const g = rushGain(c); if (R.cars.length > 1 && c.place === 1) { const cr = Math.round(150 * CREDIT_RATE); g.lines.push({ label: 'Meilleur score du salon', xp: 200, cr }); g.xp += 200; g.cr += cr; } return [c.id, g]; })) : rewardsForRace(R);
    const res = [...R.cars].sort((a, b) => a.place - b.place).map((c) => ({
      id: c.id, name: c.name, place: c.place, finished: c.finished, time: c.finished ? r3(c.finishTime) : null,
      best: c.lapTimes.length ? r3(Math.min(...c.lapTimes)) : null, ai: c.isAI, out: c.out && !R.drift,
      gain: c.isAI ? null : rw[c.id],
      ...(R.mode === 'rush' ? { score: Math.round(c.score || 0), dist: Math.round(c.dist || 0), near: c.near || 0, combo: c.bestCombo || 1 } : {}),
      ...(R.drift ? { drift: { best: bestOf(R, c.id), runs: R.drift.runs[c.id] } } : {}),
    }));
    let champ = null;
    if (this.champ) {
      const C = this.champ;
      for (const c of R.cars) { C.pts[c.id] = (C.pts[c.id] || 0) + (CHAMP_POINTS[c.place - 1] || 0); C.names[c.id] = c.name; }
      const standings = Object.keys(C.pts).sort((a, b) => C.pts[b] - C.pts[a]).map((id) => ({ id, name: C.names[id], pts: C.pts[id] }));
      const last = C.idx === C.tracks.length - 1;
      if (last) standings.forEach((s, i) => { // bonus de fin de championnat (podium)
        const r = res.find((x) => x.id === s.id), bonus = champBonus(i + 1);
        if (r && r.gain && bonus) { r.gain.lines.push({ label: `${C.endur ? 'Endurance' : 'Championnat'} : ${i + 1}${i ? 'e' : 'er'}`, xp: bonus.xp, cr: bonus.cr }); r.gain.xp += bonus.xp; r.gain.cr += bonus.cr; }
      });
      champ = { idx: C.idx, total: C.tracks.length, standings, last, endur: C.endur, L: C.L || null, next: last ? null : C.tracks[C.idx + 1] };
      if (C.endur) { // vainqueur humain = niveau gagné pour tous les humains du salon
        const top = standings[0], hum = top && this.players.has(top.id);
        champ.won = !!(last && hum && (R.nAI || 0) >= 3); // sans au moins 3 IA, aucune récompense (gagnée d'office)
      }
    }
    const group = this.saveResult(res, champ);
    this.broadcast({ t: 'results', res, champ, group });
    this.dropAway(true); // course finie sans eux : ceux qui n'ont pas pu revenir quittent le salon
    this.broadcastLobby();
  }

  async loadSave(p, id) {
    await p.authP;
    if (!p.uid) { this.sendTo(p.id, { t: 'note', msg: 'Connecte-toi à ton compte pour jouer une sauvegarde de groupe.' }); return; }
    const sv = await this.saves.call({ op: 'get', id }).catch(() => null);
    if (!sv || !(sv.owner === p.uid || sv.members.includes(p.uid))) { this.sendTo(p.id, { t: 'note', msg: 'Sauvegarde introuvable.' }); return; }
    this.save = structuredClone(sv); this.settings.mode = 'tour';
    // épreuve par défaut : le premier pays de la sauvegarde
    const ev = EVENTS[this.settings.tourEv];
    if (!ev || !regionOpen(sv.tour, REGIONS.find((r) => r.id === ev.region))) this.settings.tourEv = REGIONS[0].events[0].id;
    this.broadcastLobby();
  }

  // Sauvegarde de groupe : tous les membres doivent être là (après la 1re course) et le pays doit être ouvert
  saveBlock() {
    if (!this.save || (this.settings.mode !== 'tour' && this.settings.mode !== 'endur')) return '';
    const here = new Set([...this.players.values()].map((p) => p.uid).filter(Boolean));
    if (this.save.started) {
      const miss = this.save.members.filter((u) => !here.has(u)).map((u) => this.save.names[u] || '?');
      if (miss.length) return `Il manque ${miss.join(', ')} pour lancer cette sauvegarde.`;
    } else if (!here.has(this.save.owner)) return 'Le créateur de la sauvegarde doit être dans le salon.';
    if (this.settings.mode === 'endur') return '';
    const ev = EVENTS[this.settings.tourEv];
    if (!ev || !regionOpen(this.save.tour, REGIONS.find((r) => r.id === ev.region))) return 'Ce pays n’est pas encore ouvert dans cette sauvegarde.';
    return '';
  }

  // Fin d'épreuve d'une sauvegarde : étoiles du groupe = meilleur résultat parmi les membres
  saveResult(res, champ) {
    const R = this.race, ev = R && R.tourEv && EVENTS[R.tourEv];
    if (this.save && champ && champ.endur && champ.L) { // Endurance de groupe : sauvegarde automatique après chaque circuit
      const S = this.save, run = champ.last ? null : { idx: champ.idx + 1, table: champ.standings.map((s) => ({ name: s.name, pts: s.pts })) };
      S.endur = { ...(S.endur || {}), [champ.L]: run };
      if (champ.won) S.endurDone = { ...(S.endurDone || {}), [champ.L]: 1 };
      const upd = { op: 'update', id: S.id, endur: { [champ.L]: run }, endurDone: champ.won ? champ.L : undefined };
      if (!S.started) { // 1re course : les joueurs connectés présents deviennent membres
        const names = {}; for (const p of this.players.values()) if (p.uid && R.cars.some((c) => c.id === p.id)) names[p.uid] = p.uname || p.name;
        S.members = [...new Set([S.owner, ...Object.keys(names)])].slice(0, MAX_PLAYERS); Object.assign(S.names, names); S.started = true;
        upd.members = S.members; upd.names = names;
      }
      this.saves.call(upd).catch(() => {});
      return null;
    }
    if (!this.save || !ev || (ev.mode === 'champ' && !(champ && champ.last))) return null;
    const S = this.save, uidOf = new Map([...this.players.values()].map((p) => [p.id, p.uid]));
    const upd = { op: 'update', id: S.id };
    if (!S.started) { // 1re course : les joueurs connectés présents deviennent membres
      const names = {}; for (const p of this.players.values()) if (p.uid && R.cars.some((c) => c.id === p.id)) names[p.uid] = p.uname || p.name;
      S.members = [...new Set([S.owner, ...Object.keys(names)])].slice(0, MAX_PLAYERS); Object.assign(S.names, names); S.started = true;
      upd.members = S.members; upd.names = names;
    }
    const isMember = (id) => S.members.includes(uidOf.get(id));
    let n = 0;
    if (ev.mode === 'champ') champ.standings.forEach((s, i) => { if (isMember(s.id)) n = Math.max(n, eventStars(ev, { place: i + 1 })); });
    else for (const r of res) if (!r.ai && isMember(r.id)) n = Math.max(n, eventStars(ev, { place: r.place, bestLap: r.best }, this.settings.aiLevel));
    const prev = S.tour[ev.id] || 0;
    if (n > prev) { S.tour[ev.id] = n; upd.tour = { [ev.id]: n }; }
    this.saves.call(upd).catch(() => {});
    return { ev: ev.id, n, prev, tour: S.tour };
  }

  // Présence pour les amis : chaque compte connecté du salon est noté « dans le salon X » côté comptes
  // (mode, circuit, joueurs, état). Envoyé seulement si ça change, sinon rafraîchi toutes les 60 s.
  pushPresence(force = false) {
    if (!this.saves) return;
    const uids = [...new Set([...this.players.values()].map((p) => p.uid).filter(Boolean))].slice(0, MAX_PLAYERS);
    const gone = [...(this.presUids || [])].filter((u) => !uids.includes(u));
    const host = [...this.players.values()].find((p) => p.host), S = this.settings, C = this.champ;
    const info = uids.length ? { code: this.code, host: host ? host.name : '', mode: S.mode, track: S.track, tourEv: S.mode === 'tour' ? S.tourEv : null, endurL: S.mode === 'endur' ? S.endurL : null,
      n: this.players.size, max: this.maxPlayers, state: this.state === 'racing' ? 'racing' : 'lobby', step: C ? [C.idx + 1, C.tracks.length] : null, save: !!this.save } : null;
    const sig = JSON.stringify([uids, info && { ...info }]), now = Date.now();
    if (gone.length) this.saves.call({ op: 'presence', uids: gone, room: null }).catch(() => {});
    this.presUids = new Set(uids);
    if (!force && sig === this.presSig && now - (this.presAt || 0) < 60000) return;
    if (!uids.length) { this.presSig = sig; return; }
    this.presSig = sig; this.presAt = now;
    this.saves.call({ op: 'presence', uids, room: info }).catch(() => {});
  }

  broadcastLobby() {
    this.pushPresence();
    const here = new Set([...this.players.values()].map((p) => p.uid).filter(Boolean));
    const S = this.save;
    this.broadcast({
      t: 'lobby', state: this.state, settings: this.settings, max: this.maxPlayers,
      champ: this.champ && this.champ.waiting ? { idx: this.champ.idx, total: this.champ.tracks.length, next: this.champ.tracks[this.champ.idx + 1], endur: this.champ.endur,
        table: Object.keys(this.champ.pts).sort((a, b) => this.champ.pts[b] - this.champ.pts[a]).map((k) => ({ name: this.champ.names[k], pts: this.champ.pts[k] })) } : null,
      save: S ? { id: S.id, name: S.name, started: S.started, tour: S.tour, endur: S.endur || {}, endurDone: S.endurDone || {}, members: (S.started ? S.members : [S.owner]).map((u) => ({ name: S.names[u] || '?', here: here.has(u) })) } : null,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color, car: p.car, ready: p.ready, host: p.host, spec: p.spectator, acc: !!p.uid })),
    });
  }

  sendTo(id, msg) { this.io.send(id, JSON.stringify(msg)); }

  broadcast(msg) {
    const s = JSON.stringify(msg);
    for (const id of this.players.keys()) this.io.send(id, s);
  }
}

/** Code de salon aléatoire (crypto), sans lettres ambiguës. */
export function makeCode(exists) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let k = 0; k < 50; k++) {
    const b = new Uint8Array(5);
    crypto.getRandomValues(b);
    const code = [...b].map((x) => A[x % A.length]).join('');
    if (!exists(code)) return code;
  }
  throw new Error('Plus de codes disponibles');
}

// Reprise d'endurance (envoyée par l'hôte) : { idx, table: [{ name, pts }] }, validée
function cleanEndur(r, L) {
  if (!r || typeof r !== 'object' || !Number.isInteger(r.idx) || r.idx < 0 || r.idx > 400 || !Array.isArray(r.table)) return null;
  const table = r.table.slice(0, 12).filter((e) => e && typeof e.name === 'string' && Number.isFinite(e.pts)).map((e) => ({ name: cleanName(e.name), pts: Math.max(0, Math.min(99999, Math.round(e.pts))) }));
  return { L, idx: r.idx, table };
}
