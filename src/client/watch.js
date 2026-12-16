// Regarder un ami en course solo (et être regardé).
// - Le spectateur ouvre /ws?watch=<clé> : WatchNet reçoit le départ et les états de l'ami, au même format que
//   les salons en ligne, ce qui réutilise tout le mode spectateur (interpolation, caméras, HUD).
// - L'ami (diffuseur) n'ouvre /ws?stream=<clé> que quand quelqu'un le regarde (prévenu par /api/notify),
//   envoie ~15 états par seconde, puis ferme 20 s après le départ du dernier spectateur.
import { NetClient, serverURL } from './net.js';
import { DT } from '../shared/physics.js';
import { r2, r3 } from '../shared/protocol.js';

export class WatchNet extends NetClient {
  constructor(key, handlers) { super(handlers); this.key = key; this.watch = true; }
  connect() {
    const url = serverURL();
    if (!url) { this.onClose('Regarder un ami fonctionne depuis la version en ligne du jeu.'); return; }
    this.open(url);
  }
  open(url) {
    let ws;
    try { ws = new WebSocket(url + '?watch=' + this.key); } catch { this.lost('Connexion impossible au serveur.'); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.opened = true; this.lastMsg = performance.now();
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        const now = performance.now(), gap = now - (this.tickAt || now); this.tickAt = now;
        if (gap > 3000) this.lastMsg = now; // page figée (chargement des shaders, onglet en arrière-plan) : pas une coupure
        if (now - this.lastMsg > 15000) { try { ws.close(4100); } catch {} ws.onclose({ code: 4100, reason: '' }); return; }
        if ((this.beat = (this.beat || 0) + 1) % 3 === 0) this.raw({ t: 'ping', c: performance.now() });
      }, 1000);
    };
    ws.onmessage = (e) => { this.lastMsg = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'snap') { if (!Array.isArray(m.c) || !Number.isFinite(m.f)) return; m.acks = {}; m.c = m.c.filter((c) => Array.isArray(c) && typeof c[0] === 'string'); } this.handle(m); };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer); this.ws = null; ws.onclose = null;
      this.lost(this.opened ? (e.code === 4001 ? e.reason : 'La diffusion s’est arrêtée.') : 'Serveur injoignable.');
    };
    ws.onerror = () => {};
  }
  send() {} // un spectateur ne transmet rien (pas de « prêt », pas de commandes)
}

// État d'une voiture, au format des salons en ligne (voir server/room.js snapshots)
export function packCar(c, R) {
  const a = [
    c.id, r2(c.x), r2(c.z), r3(c.h), r2(c.vx), r2(c.vz), r3(c.steer || 0), r3(c.boost || 0),
    (c.drifting ? 1 : 0) | (c.boosting ? 2 : 0) | (c.offroad ? 4 : 0) | (c.finished ? 8 : 0) | (c.driftDir < 0 ? 16 : 0) | (c.isAI ? 32 : 0) | (c.out ? 64 : 0),
    c.lap || 0, c.place || 0, r3(c.recover || 0), r3(c.autoT || 0), c.idx || 0, r3(c.lapStart || 0),
    Object.entries(c.pickupCd || {}).filter(([, t]) => t > R.t).map(([i]) => +i),
    r3(c.recoverDur || 0), r3(c.driftAmt || 0), r3(c.driftAxis || 0), r2(c.driftV || 0), r3(c.driftP || 0), r3(c.spin || 0), r3(c.stun || 0), r3(c.grassT || 0), r3(c.flipT || 0), r3(c.wreck || 0), r3(c.safe || 0),
  ];
  while (a.length > 16 && !a[a.length - 1]) a.pop();
  if (a.length === 16 && !a[15].length) a.pop();
  return a;
}
function trafficOf(R) {
  if (R.mode === 'rush' && R.traffic) return {
    rt: R.traffic.map((o) => [Math.round(o.s * 10) / 10, r2(o.lat), Math.round(o.v * 10) / 10, o.lane, o.tl, o.blink > 0 ? (o.bdir || 1) : 0, o.wreck > 0 ? r2(o.h) : null]),
    rs: R.cars.map((c) => [Math.round(c.score || 0), Math.round(c.dist || 0), c.near || 0, c.combo || 1, r2(c.comboT || 0), c.bestCombo || 1, c.crashed ? 1 : 0, r2(c.rushT || 0)]),
  };
  if (R.traffic) return { tr: R.traffic.map((o) => [r2(o.x), r2(o.z), r3(o.h)]), br: (R.barrels || []).map((b) => (b.alive ? 1 : 0)) };
  return {};
}

/** Diffuseur : get() rend { R, trackId, weather, entrants, live } quand je suis en course solo, sinon null. */
export class Streamer {
  constructor(get, onViewers) { this.get = get; this.onViewers = onViewers; this.ws = null; this.key = null; this.n = 0; this.names = []; }
  want(key, name) {
    if (name && !this.names.includes(name)) this.names = [...this.names, name].slice(-6);
    if (this.ws && this.key === key) return;
    this.stop(); this.key = key;
    const url = serverURL(); if (!url) return;
    let ws; try { ws = new WebSocket(url + '?stream=' + key); } catch { return; }
    this.ws = ws; this.R = null; this.t0 = performance.now(); this.lastSnap = 0; this.zeroAt = 0; this.lastMsg = performance.now();
    ws.onmessage = (e) => {
      this.lastMsg = performance.now();
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'wv') { const was = this.n; this.n = m.n | 0; if (!this.n && was) this.names = []; this.zeroAt = this.n ? 0 : performance.now(); this.onViewers(this.n, this.names); }
    };
    ws.onclose = () => { if (this.ws === ws) { this.ws = null; this.n = 0; this.names = []; this.onViewers(0, []); } };
    ws.onerror = () => {};
  }
  stop() { if (this.ws) { const w = this.ws; this.ws = null; try { w.close(1000); } catch {} } this.n = 0; this.R = null; this.onViewers(0, []); }
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  /** Appelé à chaque image. */
  tick() {
    if (!this.ws) return;
    const now = performance.now();
    if (this.zeroAt && now - this.zeroAt > 20000) { this.stop(); return; } // plus personne ne regarde
    if (this.ws.readyState !== 1) return;
    if (now - (this.pingAt || 0) > 6000) { this.pingAt = now; this.send({ t: 'ping', c: now }); } // garde la connexion vivante entre deux courses
    const s = this.get();
    if (!s) { if (this.R) { this.send({ t: 'wend', why: 'menu' }); this.R = null; } return; }
    if (s.R !== this.R) {
      this.R = s.R; this.ended = false;
      this.send({ t: 'start', track: s.trackId, weather: s.weather || null, mode: s.mode, laps: s.R.laps, rushL: s.R.rushL || null, entrants: s.entrants, f: 0 });
      this.t0 = now;
    }
    if (!s.live) { if (!this.ended) { this.ended = true; this.snap(s.R, now); this.send({ t: 'wend', why: 'res' }); } return; }
    if (now - this.lastSnap < 66) return; // ~15 états par seconde
    this.lastSnap = now; this.snap(s.R, now);
  }
  snap(R, now) {
    // numéro de trame sur l'horloge réelle (pas R.frame, figé pendant une pause) : l'interpolation reste régulière
    this.send({ t: 'snap', f: Math.floor((now - this.t0) / 1000 / DT), tt: r3(R.t), acks: {}, c: R.cars.map((c) => packCar(c, R)), ...trafficOf(R) });
  }
}
