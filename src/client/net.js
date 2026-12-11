// Client réseau : connexion au salon, envoi des commandes, prédiction de SA voiture,
// réconciliation avec le serveur, interpolation des autres voitures.
import { PROTOCOL_VERSION, packInput } from '../shared/protocol.js';
import { stepCar, DT, emptyInput } from '../shared/physics.js';

// Les autres voitures sont affichées un peu dans le passé ; ce délai s'adapte à la gigue mesurée
// (60 ms sur une bonne connexion, jusqu'à 200 ms si les paquets arrivent irrégulièrement).
const DELAY_MIN = 0.06, DELAY_MAX = 0.2;

export function serverURL() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

export class NetClient {
  constructor({ onMessage, onClose }) {
    this.onMessage = onMessage; this.onClose = onClose;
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
  }

  connect(name, code) {
    const url = serverURL();
    if (!url) { this.onClose('Le multijoueur fonctionne depuis la version en ligne du jeu.'); return; }
    let ws;
    try { ws = new WebSocket(url + '?code=' + encodeURIComponent(code || '')); } catch { this.onClose('Connexion impossible au serveur.'); return; }
    this.ws = ws;
    ws.onopen = () => { this.opened = true; this.raw({ t: 'hello', name, code: code || '', v: PROTOCOL_VERSION }); this.pingTimer = setInterval(() => this.raw({ t: 'ping', c: performance.now() }), 2000); };
    ws.onmessage = (e) => {
      const deliver = () => { let m; try { m = JSON.parse(e.data); } catch { return; } this.handle(m); };
      this.fakeLag ? setTimeout(deliver, this.fakeLag * 500) : deliver();
    };
    ws.onclose = (e) => {
      clearInterval(this.pingTimer); this.ws = null;
      this.onClose(this.opened ? e.reason || 'Connexion perdue.' : 'Serveur injoignable. Le multijoueur fonctionne depuis l’adresse en ligne du jeu, pas depuis l’aperçu.');
    };
    ws.onerror = () => {};
  }
  close() { if (this.ws) { this.ws.onclose = null; this.ws.close(); this.ws = null; clearInterval(this.pingTimer); } }
  raw(m) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const s = JSON.stringify(m);
    this.fakeLag ? setTimeout(() => this.ws && this.ws.send(s), this.fakeLag * 500) : this.ws.send(s);
  }
  send(m) { this.raw(m); }

  handle(m) {
    if (m.t === 'welcome') { this.id = m.id; this.code = m.code; }
    if (m.t === 'pong') this.rtt = this.rtt * 0.7 + ((performance.now() - m.c) / 1000) * 0.3;
    if (m.t === 'start') { this.history = []; this.buffers.clear(); this.latest = null; this.tick = 0; this.lastSent = null; }
    if (m.t === 'snap') {
      const now = performance.now() / 1000;
      this.latest = m;
      // Horodatage par la trame serveur (régulière), pas par l'heure d'arrivée (irrégulière) :
      // c'est ce qui supprime les petites saccades des autres voitures.
      const off = now - m.f * DT;
      if (this.clockOff == null || off < this.clockOff) this.clockOff = off;
      else this.clockOff += Math.min(off - this.clockOff, 0.0005); // dérive lente (horloges différentes)
      this.jitter = this.jitter * 0.95 + (off - this.clockOff) * 0.05;
      this.delay = Math.max(DELAY_MIN, Math.min(DELAY_MAX, 2 * DT + this.jitter * 2.5));
      const ts = m.f * DT + this.clockOff;
      for (const c of m.c) {
        let b = this.buffers.get(c[0]);
        if (!b) this.buffers.set(c[0], (b = []));
        b.push({ t: ts, s: c });
        while (b.length > 30) b.shift();
      }
    }
    this.onMessage(m);
  }

  /** Avance la prédiction locale d'un pas et envoie les commandes si elles ont changé. */
  predict(car, input, T, frozen = false) {
    this.tick++;
    const packed = packInput(input);
    const key = packed.join(',');
    const now = performance.now();
    // Envoi dès que les commandes changent (au même pas que la prédiction : sinon le serveur applique
    // le changement en retard et la voiture est recalée = saccade), sinon rappel toutes les 500 ms.
    if (key !== this.lastSent || now - this.lastSentAt > 500) {
      this.raw({ t: 'in', s: this.tick, i: packed });
      this.lastSent = key; this.lastSentAt = now;
    }
    const sim = frozen ? emptyInput() : input; // avant le départ / après l'arrivée : le serveur ignore les gaz
    this.history.push({ tick: this.tick, input: sim });
    if (this.history.length > 240) this.history.shift();
    stepCar(car, sim, T, DT);
  }

  /** Réconciliation : repart de l'état serveur et rejoue les commandes non encore prises en compte. */
  reconcile(car, T) {
    const m = this.latest;
    if (!m || m.reconciled) return;
    m.reconciled = true;
    const s = m.c.find((c) => c[0] === this.id);
    const ack = m.acks[this.id];
    if (!s || ack == null) return;
    const before = { x: car.x, z: car.z, h: car.h };
    applyState(car, s);
    for (const h of this.history) if (h.tick > ack) stepCar(car, h.input, T, DT);
    this.history = this.history.filter((h) => h.tick > ack);
    const dx = before.x - car.x, dz = before.z - car.z;
    let dh = before.h - car.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.stats = this.stats || { n: 0, sum: 0, max: 0 };
    const err = Math.hypot(dx, dz); this.stats.n++; this.stats.sum += err; this.stats.max = Math.max(this.stats.max, err);
    if (dx * dx + dz * dz > 64) { this.correction = { x: 0, z: 0, h: 0 }; return; } // trop loin : on recale net
    this.correction.x += dx; this.correction.z += dz; this.correction.h += dh;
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
    const t = performance.now() / 1000 - this.delay;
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
    out[1] = a[1] + (c[1] - a[1]) * f; out[2] = a[2] + (c[2] - a[2]) * f;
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
    const lead = Math.min(0.3, this.delay + this.rtt);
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
}
