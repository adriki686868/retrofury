// Hébergement Cloudflare : le jeu (fichiers statiques) + un Durable Object par salon.
// Chaque salon est isolé et s'exécute près des joueurs ; on peut en ouvrir autant qu'on veut.
import { Room, makeCode } from './room.js';
import { DT } from '../src/shared/physics.js';
import { CODE_ALPHABET, CODE_LENGTH } from '../src/shared/protocol.js';
import { Accounts, verifyGoogleToken } from './accounts.js';
import { WatchHub, WATCH_KEY_RE } from './watch.js';

const validCode = (c) => c.length === CODE_LENGTH && [...c].every((ch) => CODE_ALPHABET.includes(ch));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // Comptes / amis / classements : un seul Durable Object (stockage SQLite intégré, gratuit)
    if (url.pathname.startsWith('/api/')) {
      const origin = req.headers.get('Origin');
      if (origin && new URL(origin).host !== url.host) return new Response('Origine refusée', { status: 403 });
      return env.ACCOUNTS.get(env.ACCOUNTS.idFromName('global')).fetch(req);
    }
    if (url.pathname !== '/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
    // Pas de connexion depuis un autre site (protège contre l'usage du serveur par des pages tierces)
    const origin = req.headers.get('Origin');
    if (origin && new URL(origin).host !== url.host) return new Response('Origine refusée', { status: 403 });

    // Regarder un ami en course solo : un relais par clé de diffusion (même classe de Durable Object, nom à part)
    const wk = url.searchParams.get('watch') || url.searchParams.get('stream');
    if (wk != null) {
      if (!WATCH_KEY_RE.test(wk)) return new Response('Clé invalide', { status: 400 });
      const role = url.searchParams.get('stream') != null ? 'stream' : 'watch';
      return env.ROOMS.get(env.ROOMS.idFromName('W:' + wk)).fetch(new Request(url.origin + '/ws?mode=' + role, req));
    }
    let code = (url.searchParams.get('code') || '').toUpperCase();
    if (code) {
      if (!validCode(code)) return new Response('Code invalide', { status: 400 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(req.url + '&mode=join&room=' + code, req));
    }
    // Création : on tire un code libre (le salon refuse s'il est déjà occupé)
    for (let k = 0; k < 6; k++) {
      code = makeCode(() => false);
      const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(req.url + '&mode=create&room=' + code, req));
      if (res.status !== 409) return res;
    }
    return new Response('Réessaie', { status: 503 });
  },
};

export class RoomDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sockets = new Map();
    this.room = null;
    this.nextId = 1;
    this.loop = null;
  }

  async fetch(req) {
    const url = new URL(req.url);
    const mode = url.searchParams.get('mode'), code = url.searchParams.get('room');
    const ip = req.headers.get('CF-Connecting-IP') || '?';
    if (mode === 'watch' || mode === 'stream') return this.watchSocket(mode, ip);
    if (mode === 'create' && this.room && !this.room.isEmpty()) return new Response('Occupé', { status: 409 });
    if ([...this.sockets.values()].filter((s) => s.ip === ip).length >= 24) return new Response('Trop de connexions', { status: 429 });

    const pair = new WebSocketPair();
    const [client, ws] = Object.values(pair);
    ws.accept();
    let id = 'p' + (this.nextId++).toString(36);
    this.sockets.set(id, { ws, ip });
    if (!this.room && mode === 'create') this.room = new Room(code, this.transport(), { saves: this.savesApi() });
    let joined = false;

    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string') return;
      if (joined) { if (this.room) this.room.onMessage(id, e.data); return; }
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m?.t !== 'hello') return;
      if (!this.room) { ws.send(JSON.stringify({ t: 'err', msg: 'Salon introuvable. Vérifie le code.' })); return; }
      // reconnexion après une coupure : le joueur reprend sa place (même id) au lieu d'arriver en nouveau
      const old = m.rj ? this.room.rejoin(m.rj, m.v, (oid) => {
        const prev = this.sockets.get(oid); if (prev && prev.ws !== ws) try { prev.ws.close(4003, 'Reconnecté ailleurs'); } catch {}
        this.sockets.delete(id); id = oid; this.sockets.set(id, { ws, ip });
      }) : null;
      if (!old) {
        const out = this.room.join(id, m.name, m.v);
        if (out.err) { ws.send(JSON.stringify({ t: 'err', msg: out.err })); return; }
      }
      joined = true;
      this.ensureLoop();
    });
    const bye = (e) => {
      const cur = this.sockets.get(id);
      if (cur && cur.ws !== ws) return; // ancienne connexion déjà remplacée par une reconnexion
      this.sockets.delete(id);
      // fermeture voulue (Quitter : 1000, onglet fermé : 1001) = départ ; coupure = place gardée quelques secondes
      if (joined && this.room) { if (e && (e.code === 1000 || e.code === 1001)) this.room.leave(id); else this.room.detach(id); if (this.room.isEmpty()) { this.room = null; this.stopLoop(); } }
    };
    ws.addEventListener('close', bye);
    ws.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client });
  }

  watchSocket(role, ip) {
    if ([...this.sockets.values()].filter((s) => s.ip === ip).length >= 24) return new Response('Trop de connexions', { status: 429 });
    const pair = new WebSocketPair();
    const [client, ws] = Object.values(pair);
    ws.accept();
    const id = 'w' + (this.nextId++).toString(36);
    this.sockets.set(id, { ws, ip });
    const hub = (this.hub ||= new WatchHub());
    const send = (s) => { try { ws.send(s); } catch { /* fermé */ } }, close = (c, r) => { try { ws.close(c, r); } catch {} };
    if (role === 'stream') hub.addStreamer(id, send, close); else hub.addViewer(id, send, close);
    ws.addEventListener('message', (e) => hub.onMessage(id, e.data));
    const bye = () => { if (!this.sockets.delete(id)) return; hub.remove(id); if (hub.isEmpty()) this.hub = null; };
    ws.addEventListener('close', bye);
    ws.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client });
  }

  // Sauvegardes de groupe : appel interne au Durable Object des comptes (chemin /int, jamais routé depuis Internet)
  savesApi() {
    return { call: async (m) => {
      const stub = this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('global'));
      const r = await stub.fetch('https://accounts.internal/int', { method: 'POST', body: JSON.stringify(m) });
      return r.ok ? r.json() : null;
    } };
  }

  transport() {
    return {
      send: (id, s) => { const x = this.sockets.get(id); if (x) try { x.ws.send(s); } catch { /* fermé */ } },
      close: (id, reason) => { const x = this.sockets.get(id); if (x) x.ws.close(4000, reason); },
    };
  }

  // Simulation à 60 Hz pendant les courses uniquement
  ensureLoop() {
    if (this.loop) return;
    let last = performance.now(), acc = 0;
    this.loop = setInterval(() => {
      if (!this.room) return;
      const now = performance.now();
      acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
      if (this.room.isEmpty()) { this.room = null; this.stopLoop(); return; } // derniers joueurs coupés jamais revenus
      if (!this.room.isRacing()) { acc = 0; return; }
      while (acc >= DT) { this.room.tick(); acc -= DT; }
    }, 8);
  }
  stopLoop() { clearInterval(this.loop); this.loop = null; }
}

export class AccountsDO {
  constructor(ctx, env) {
    const st = ctx.storage;
    this.accounts = new Accounts({ get: (k) => st.get(k), put: (k, v) => st.put(k, v), delete: (k) => st.delete(k) },
      { googleClientId: env.GOOGLE_CLIENT_ID || '', verifyGoogle: verifyGoogleToken });
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/int' && url.host === 'accounts.internal') return new Response(JSON.stringify(await this.accounts.internal(await req.json())), { headers: { 'Content-Type': 'application/json' } });
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') {
      const raw = await req.text();
      if (raw.length > 262144) return new Response('Trop gros', { status: 413 });
      try { body = JSON.parse(raw || '{}'); } catch { return new Response('JSON invalide', { status: 400 }); }
    } else body = Object.fromEntries(url.searchParams);
    const auth = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const ip = req.headers.get('CF-Connecting-IP') || '?';
    const r = await this.accounts.handle(req.method, url.pathname, body, auth, ip);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
}
