// Client réseau : connexion au salon, envoi des commandes, prédiction de SA voiture,
// réconciliation avec le serveur, interpolation des autres voitures.
import { PROTOCOL_VERSION, INPUT_BATCH, packInput, unpackInput } from '../shared/protocol.js';
import { stepCar, collidePair, DT, emptyInput } from '../shared/physics.js';

// Les autres voitures sont affichées un peu dans le passé ; ce délai s'adapte à la gigue mesurée
// (60 ms sur une bonne connexion, jusqu'à 200 ms si les paquets arrivent irrégulièrement).
const DELAY_MIN = 0.06, DELAY_MAX = 0.2;

export function serverURL() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

export class NetClient {
  constructor({ onMessage, onClose, onStatus }) {
    this.onMessage = onMessage; this.onClose = onClose; this.onStatus = onStatus; // onStatus : reconnexion en cours / réussie
    this.ws = null; this.id = null; this.code = null;
    this.rtt = 0.1; this.tick = 0; this.lastSent = null; this.lastSentAt = 0;
    this.history = [];           // [{ tick, input }] commandes locales non confirmées
    this.buffers = new Map();    // id -> [{ t, s }] états reçus (autres voitures)
    this.latest = null;          // dernier état serveur
    this.correction = { x: 0, z: 0, h: 0 }; // décalage visuel qui se résorbe
    this.fakeLag = +(new URLSearchParams(location.search).get('lag') || 0) / 1000; // test : ?lag=150
    this.clockOff = null;  // horloge locale - horloge serveur (s), estimée sur les instantanés
    this.jitter = 0.01;    // gigue d'arrivée des paquets (s)
    this.delay = 0.1;
    this.pend = [];        // commandes pas encore envoyées (paquet de INPUT_BATCH pas)
    this.jolts = new Map(); // animation des chocs que j'ai donnés (par voiture), lue par l'affichage
    this.hits = [];        // chocs que j'ai donnés aux autres voitures, en attendant que le serveur les confirme
    this.vis = new Map();  // id -> lissage visuel des autres voitures
    this.waiting = false;  // départ en attente du chargement de tous les joueurs
  }

  connect(name, code) {
    const url = serverURL();
    if (!url) { this.onClose('Le multijoueur fonctionne depuis la version en ligne du jeu.'); return; }
    this.name = name; this.wantCode = code || '';
    this.open(url);
  }
  open(url) {
    let ws;
    const code = this.code || this.wantCode; // reconnexion : le salon déjà rejoint
    try { ws = new WebSocket(url + '?code=' + encodeURIComponent(code)); } catch { this.lost('Connexion impossible au serveur.'); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.opened = true; this.lastMsg = performance.now();
      this.raw({ t: 'hello', name: this.name, code, v: PROTOCOL_VERSION, ...(this.rj ? { rj: this.rj } : {}) });
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        // connexion morte sans fermeture (Wi-Fi coupé, box qui redémarre) : plus rien depuis 3 s en course, 7 s au salon
        const now = performance.now(), racing = now - (this.snapAt || -1e9) < 5000;
        if (now - this.lastMsg > (racing ? 3000 : 7000)) { try { ws.close(4100); } catch {} ws.onclose({ code: 4100, reason: '' }); return; }
        if ((this.beat = (this.beat || 0) + 1) % 2 === 0) this.raw({ t: 'ping', c: now }); // un ping toutes les 2 s (chaque message compte dans le quota)
      }, 1000);
    };
    ws.onmessage = (e) => {
      this.lastMsg = performance.now();
      const deliver = () => { let m; try { m = JSON.parse(e.data); } catch { return; } this.handle(m); };
      this.fakeLag ? setTimeout(deliver, this.fakeLag * 500) : deliver();
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer); this.ws = null; ws.onclose = null;
      // coupure réseau (pas un renvoi du serveur : codes 4000-4003) : on se reconnecte tout seul, la place est gardée 20 s
      const kicked = e.code >= 4000 && e.code < 4100;
      if (this.opened && this.rj && !kicked && (this.tries || 0) < 8) {
        this.tries = (this.tries || 0) + 1;
        if (this.onStatus) this.onStatus('reconnecting', this.tries);
        setTimeout(() => { if (!this.closed) this.open(url); }, Math.min(4000, 400 * this.tries));
        return;
      }
      this.lost(this.opened ? e.reason || 'Connexion perdue.' : 'Serveur injoignable. Le multijoueur fonctionne depuis l’adresse en ligne du jeu, pas depuis l’aperçu.');
    };
    ws.onerror = () => {};
  }
  lost(msg) { clearInterval(this.pingTimer); this.closed = true; this.onClose(msg); }
  close() { this.closed = true; clearInterval(this.pingTimer); if (this.ws) { this.ws.onclose = null; this.ws.close(1000); this.ws = null; } }
  raw(m) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const s = JSON.stringify(m);
    this.fakeLag ? setTimeout(() => this.ws && this.ws.send(s), this.fakeLag * 500) : this.ws.send(s);
  }
  send(m) { if (m.t === 'loaded') this.loadedSent = true; this.raw(m); }

  handle(m) {
    if (m.t === 'welcome') {
      if (this.rj && this.onStatus) this.onStatus(m.re ? 'back' : 'rejoined');
      this.id = m.id; this.code = m.code; this.rj = m.rj; this.tries = 0;
      // retour en pleine course : on garde la course affichée, on repart de l'état du serveur (la voiture a roulé sans nous)
      if (m.re && this.loadedSent) this.raw({ t: 'loaded' }); // coupé pendant le chargement : le serveur n'a peut-être pas reçu « prêt »
      if (m.re) { this.history = []; this.latest = null; this.pend = []; this.hits = []; this.correction = { x: 0, z: 0, h: 0 }; this.leadS = null; }
    }
    if (m.t === 'pong') this.rtt = this.rtt * 0.7 + ((performance.now() - m.c) / 1000) * 0.3;
    if (m.t === 'start') {
      this.history = []; this.buffers.clear(); this.latest = null; this.tick = 0; this.lastSent = null;
      this.pend = []; this.loadedSent = false; this.hits = []; this.vis.clear(); this.correction = { x: 0, z: 0, h: 0 };
      this.leadS = null; this.clockOff = null; // les trames repartent de 0 à chaque course (sinon les autres voitures saccadaient dès la 2e course)
      this.waiting = !!m.wait;
      this.batch = Math.max(1, Math.min(8, m.ib || INPUT_BATCH)); // taille des paquets de commandes fixée par le serveur
    }
    if (m.t === 'go') this.waiting = false;
    if (m.t === 'snap') {
      const now = performance.now() / 1000;
      this.snapAt = now * 1000;
      this.latest = m;
      // Horodatage par la trame serveur (régulière), pas par l'heure d'arrivée (irrégulière) :
      // c'est ce qui supprime les petites saccades des autres voitures.
      const off = now - m.f * DT;
      // décalage d'horloge = les paquets les plus rapides. Il bouge doucement (avant : sauts de plusieurs ms
      // à chaque paquet rapide, qui faisaient trembler toutes les autres voitures)
      if (this.clockOff == null || off < this.clockOff - 0.25) this.clockOff = off;
      else if (off < this.clockOff) this.clockOff += (off - this.clockOff) * 0.1;
      else this.clockOff += Math.min(off - this.clockOff, 0.00002); // dérive lente (horloges différentes)
      this.jitter = this.jitter * 0.95 + (off - this.clockOff) * 0.05;
      this.delay = Math.max(DELAY_MIN, Math.min(DELAY_MAX, 2 * DT + this.jitter * 2.5));
      const ts = m.f * DT; // temps serveur : l'horloge locale n'intervient qu'à la lecture
      for (const c of m.c) {
        let b = this.buffers.get(c[0]);
        if (!b) this.buffers.set(c[0], (b = []));
        b.push({ t: ts, s: c });
        while (b.length > 30) b.shift();
      }
    }
    this.onMessage(m);
  }

  /** Avance la prédiction locale d'un pas. phase : 'pre' (avant le départ), 'fin' (arrivé), 'still' (épave) ou ''.
   *  obstacles : autres voitures au présent (sampleRemote), avec lesquelles ma voiture se cogne localement. */
  predict(car, input, T, phase = '', obstacles = null) {
    this.tick++;
    const packed = packInput(input);
    // Une commande par pas, envoyées par paquets : le serveur les rejoue toutes, dans l'ordre
    this.pend.push(packed);
    if (this.pend.length >= (this.batch || INPUT_BATCH)) { this.raw({ t: 'in', s: this.tick, i: this.pend }); this.pend = []; }
    // On simule avec la commande telle que le serveur la décodera (volant arrondi au centième, etc.)
    const q = unpackInput(packed);
    const sim = phase === 'pre' || phase === 'still' ? emptyInput() : phase === 'fin' ? { ...emptyInput(), steer: q.steer } : q;
    const obs = obstacles ? obstacles.filter((o) => (o.x - car.x) ** 2 + (o.z - car.z) ** 2 < 144) : [];
    this.history.push({ tick: this.tick, input: sim, obs });
    if (this.history.length > 240) this.history.shift();
    stepCar(car, sim, T, DT);
    if (phase !== 'still') for (const o of obs) this.bump(car, o, true);
  }

  /** Choc entre ma voiture et une autre : calculé comme sur le serveur (les deux bougent, selon leur masse).
   *  Ma voiture encaisse sa part ; la part de l'autre est gardée (hits) et ajoutée à son affichage
   *  jusqu'à ce que le serveur renvoie le choc. Sans ça, ma voiture rebondissait comme sur un mur (2× trop). */
  bump(car, o, record) {
    const b = { ...o, spin: o.spin || 0, hit: 0 };
    if (!collidePair(car, b)) return;
    if (!record) return;
    const dvx = b.vx - o.vx, dvz = b.vz - o.vz, dx = b.x - o.x, dz = b.z - o.z;
    if (Math.abs(dvx) + Math.abs(dvz) + Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    // l'obstacle de ce pas encaisse aussi le choc (sinon le pas suivant recommencerait le même choc)
    o.x = b.x; o.z = b.z; o.vx = b.vx; o.vz = b.vz;
    this.hits.push({ id: o.id, t: performance.now() / 1000, life: this.lead(), dx, dz, dvx, dvz });
    // animation du choc chez l'autre voiture (sa caisse tangue aussi, tout de suite)
    if (b.jk) { const j = this.jolts.get(o.id) || { jx: 0, jz: 0, jk: 0 }; j.jx += b.jx; j.jz += b.jz; if (b.jk > j.jk) { j.jk = b.jk; j.jpx = b.jpx; j.jpz = b.jpz; } this.jolts.set(o.id, j); }
    if (b.rub) this.jolts.set(o.id, { ...(this.jolts.get(o.id) || { jx: 0, jz: 0, jk: 0 }), rub: b.rub, jpx: b.jpx, jpz: b.jpz });
  }

  /** Réconciliation : repart de l'état serveur et rejoue les commandes non encore prises en compte
   *  (avec les mêmes chocs qu'à la prédiction). */
  reconcile(car, T) {
    const m = this.latest;
    if (!m || m.reconciled) return;
    m.reconciled = true;
    const s = m.c.find((c) => c[0] === this.id);
    const ack = m.acks[this.id];
    if (!s || ack == null) return;
    const before = { x: car.x, z: car.z, h: car.h };
    applyState(car, s);
    this.history = this.history.filter((h) => h.tick > ack);
    const jv = [car.jx, car.jz, car.jk, car.jpx, car.jpz, car.rub]; // l'animation des chocs ne doit pas rejouer les chocs déjà montrés
    for (const h of this.history) {
      stepCar(car, h.input, T, DT);
      for (const o of h.obs) this.bump(car, o, false);
    }
    [car.jx, car.jz, car.jk, car.jpx, car.jpz, car.rub] = jv;
    const dx = before.x - car.x, dz = before.z - car.z;
    let dh = before.h - car.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.stats = this.stats || { n: 0, sum: 0, max: 0 };
    const err = Math.hypot(dx, dz); this.stats.n++; this.stats.sum += err; this.stats.max = Math.max(this.stats.max, err); this.stats.last = err;
    if (dx * dx + dz * dz > 64) { this.correction = { x: 0, z: 0, h: 0 }; return; } // trop loin : on recale net
    this.correction.x += dx; this.correction.z += dz; this.correction.h += dh;
  }

  /** Phase du pas suivant vue par le serveur : avant le départ, le serveur ignore les gaz. */
  phaseFor(car) {
    const m = this.latest, R = this.raceGo;
    if (this.waiting || !m || R == null) return 'pre';
    const ack = m.acks[this.id];
    // trame serveur où sera appliqué le prochain pas
    const f = ack == null ? m.f + 1 : m.f + (this.tick + 1 - ack);
    if (f < R) return 'pre';
    return car.finished ? 'fin' : '';
  }

  /** Avance à donner aux autres voitures (s) : de l'état affiché (passé) jusqu'au pas serveur où ma commande sera appliquée. */
  lead() {
    const m = this.latest;
    if (!m || this.clockOff == null) return Math.min(0.3, this.delay + this.rtt);
    const ack = m.acks[this.id];
    const f = ack == null ? m.f : m.f + (this.tick - ack);
    const now = performance.now() / 1000;
    const raw = Math.max(this.delay, Math.min(0.35, f * DT + this.clockOff - now + this.delay));
    // valeur lissée : la valeur brute fait des marches de 16 ms (un pas) qui faisaient trembler les autres voitures
    if (this.leadS == null || Math.abs(raw - this.leadS) > 0.15) this.leadS = raw;
    else if (now !== this.leadT) this.leadS += (raw - this.leadS) * (1 - Math.exp(-(now - (this.leadT ?? now)) / 0.4));
    this.leadT = now;
    return this.leadS;
  }

  /** Autre voiture, au présent, telle qu'on l'affiche et qu'on la percute : projetée (sampleNow),
   *  plus les chocs que je lui ai donnés et pas encore confirmés, plus un lissage qui efface les sauts
   *  quand un nouvel état serveur corrige la projection. À appeler une fois par image et par voiture. */
  sampleRemote(id, dt) {
    const out = this.sampleNow(id);
    if (!out) return null;
    const now = performance.now() / 1000;
    if (this.hits.length) this.hits = this.hits.filter((h) => now - h.t < h.life);
    for (const h of this.hits) if (h.id === id) { const a = now - h.t; out[1] += h.dx + h.dvx * a; out[2] += h.dz + h.dvz * a; out[4] += h.dvx; out[5] += h.dvz; }
    let v = this.vis.get(id);
    if (!v) { v = { x: out[1], z: out[2], h: out[3], vx: out[4], vz: out[5], yaw: out.yaw || 0, ox: 0, oz: 0, oh: 0 }; this.vis.set(id, v); }
    else {
      // là où la cible aurait dû être d'après son mouvement : l'écart avec la nouvelle cible est un saut, qu'on lisse
      const ex = v.x + v.vx * dt - out[1], ez = v.z + v.vz * dt - out[2];
      let eh = v.h + v.yaw * dt - out[3]; eh = Math.atan2(Math.sin(eh), Math.cos(eh));
      if (ex * ex + ez * ez < 16) { v.ox += ex; v.oz += ez; v.oh += eh; } else { v.ox = v.oz = v.oh = 0; } // replacée sur la piste : net
      const k = Math.exp(-dt / 0.1);
      v.ox *= k; v.oz *= k; v.oh *= k;
      Object.assign(v, { x: out[1], z: out[2], h: out[3], vx: out[4], vz: out[5], yaw: out.yaw || 0 });
    }
    out[1] += v.ox; out[2] += v.oz; out[3] += v.oh;
    return out;
  }

  /** Décalage visuel restant (se résorbe en ~120 ms). */
  smooth(dt) {
    const k = Math.exp(-dt / 0.12);
    this.correction.x *= k; this.correction.z *= k; this.correction.h *= k;
    return this.correction;
  }

  /** État interpolé d'une autre voiture, affiché légèrement dans le passé. */
  sample(id) {
    const b = this.buffers.get(id);
    if (!b || !b.length) return null;
    const t = performance.now() / 1000 - (this.clockOff || 0) - this.delay;
    let i = b.length - 1;
    while (i > 0 && b[i - 1].t > t) i--;
    const A = b[Math.max(0, i - 1)], B = b[i];
    if (!A || A === B || t >= B.t) {
      // Paquet en retard : on prolonge le mouvement (au plus 120 ms) au lieu de figer la voiture
      const e = Math.max(0, Math.min(0.12, t - B.t)), out = B.s.slice();
      out[1] += B.s[4] * e; out[2] += B.s[5] * e;
      return out;
    }
    const f = Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t)));
    const a = A.s, c = B.s, out = c.slice();
    // courbe d'Hermite (positions ET vitesses des deux états) : trajectoire sans cassure à chaque nouvel état
    const T = B.t - A.t, f2 = f * f, f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1, h10 = (f3 - 2 * f2 + f) * T, h01 = -2 * f3 + 3 * f2, h11 = (f3 - f2) * T;
    out[1] = h00 * a[1] + h10 * a[4] + h01 * c[1] + h11 * c[4];
    out[2] = h00 * a[2] + h10 * a[5] + h01 * c[2] + h11 * c[5];
    out[4] = a[4] + (c[4] - a[4]) * f; out[5] = a[5] + (c[5] - a[5]) * f;
    let dh = c[3] - a[3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    out[3] = a[3] + dh * f;
    out.yaw = dh / Math.max(DT, B.t - A.t);
    return out;
  }

  /** Autre voiture projetée au présent (là où elle est par rapport à ma voiture prédite) :
   *  on part de l'état interpolé (lisse) et on prolonge son mouvement du retard d'affichage + du ping.
   *  Les chocs touchent donc la voiture là où on la voit, au lieu d'une position vieille de 100-200 ms. */
  sampleNow(id) {
    const out = this.sample(id);
    if (!out) return null;
    const lead = this.lead();
    // trajectoire en arc (la voiture qui tourne continue de tourner) : pas de raccourci dans les virages
    const ang = Math.max(-0.6, Math.min(0.6, (out.yaw || 0) * lead)), m = -ang / 2;
    const vx = out[4] * Math.cos(m) - out[5] * Math.sin(m), vz = out[4] * Math.sin(m) + out[5] * Math.cos(m);
    out[1] += vx * lead; out[2] += vz * lead; out[3] += ang;
    return out;
  }
}

/** Copie un état serveur compressé dans une voiture. */
export function applyState(car, s) {
  [, car.x, car.z, car.h, car.vx, car.vz, car.steer, car.boost] = s;
  const f = s[8];
  car.drifting = !!(f & 1); car.boosting = !!(f & 2); car.offroad = !!(f & 4); car.finished = !!(f & 8);
  car.driftDir = f & 16 ? -1 : 1; car.isAI = !!(f & 32); car.out = !!(f & 64);
  car.lap = s[9]; car.place = s[10]; car.recover = s[11]; car.autoT = s[12]; car.idx = s[13]; car.lapStart = s[14];
  car.pickupList = s[15]; car.recoverDur = s[16] || 1; car.driftAmt = s[17] || 0; car.driftAxis = s[18] || 0; car.driftV = s[19] || 0; car.driftP = s[20] || 0; car.spin = s[21] || 0; car.stun = s[22] || 0; car.grassT = s[23] || 0; car.flipT = s[24] || 0; car.wreck = s[25] || 0; car.safe = s[26] || 0;
  car.anti = s[27] || 0; car.antiT = s[28] || 0; car.annT = s[29] || 0; car.ghostT = s[30] || 0;
}
