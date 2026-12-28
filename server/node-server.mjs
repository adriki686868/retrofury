// Serveur Node : sert le jeu et héberge les salons (WebSocket sur /ws).
// Sert au développement local, et peut être déployé tel quel sur n'importe quel hébergeur Node.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, makeCode } from './room.js';
import { DT } from '../src/shared/physics.js';
import { CODE_ALPHABET, CODE_LENGTH } from '../src/shared/protocol.js';
import { Accounts, verifyGoogleToken } from './accounts.js';
import { WatchHub, WATCH_KEY_RE } from './watch.js';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = +process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.woff2': 'font/woff2' };
const PUBLIC = [/^\/index\.html$/, /^\/manifest\.webmanifest$/, /^\/src\/(shared|client|net)\/([\w-]+\/)*[\w-]+\.js$/, /^\/assets\/[\w/-]+\.(glb|gltf|bin|png|jpe?g|webp|ktx2|ogg|mp3|wav|flac|woff2)$/];

// Comptes : stockage clé/valeur dans un fichier JSON (DATA_FILE), suffisant en local et pour un petit serveur.
const DATA_FILE = process.env.DATA_FILE || join(ROOT, 'data', 'accounts.json');
const kv = new Map(Object.entries((() => { try { return JSON.parse(readFileSync(DATA_FILE, 'utf8')); } catch { return {}; } })()));
let saveTimer = null;
const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { mkdirSync(join(DATA_FILE, '..'), { recursive: true }); writeFileSync(DATA_FILE, JSON.stringify(Object.fromEntries(kv))); } catch (e) { console.error(e); } }, 300); };
const accounts = new Accounts({
  get: async (k) => kv.get(k), put: async (k, v) => { kv.set(k, structuredClone(v)); persist(); }, delete: async (k) => { kv.delete(k); persist(); },
}, { googleClientId: process.env.GOOGLE_CLIENT_ID || '', verifyGoogle: verifyGoogleToken });

async function api(req, res, url) {
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 262144) { res.writeHead(413).end(); return; } }
    try { body = JSON.parse(raw || '{}'); } catch { res.writeHead(400).end(); return; }
  } else body = Object.fromEntries(url.searchParams);
  const auth = (req.headers.authorization || '').replace(/^Bearer /, '');
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  const r = await accounts.handle(req.method, url.pathname, body, auth, ip);
  res.writeHead(r.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(r.body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let path = normalize(decodeURIComponent(url.pathname));
  if (path === '/') path = '/index.html';
  // Option de dev hors ligne : THREE_DIR=chemin/vers/three sert Three.js en local
  if (process.env.THREE_DIR && path.startsWith('/three/') && /^\/three\/[\w/.-]+\.js$/.test(path) && !path.includes('..')) {
    try { res.writeHead(200, { 'Content-Type': TYPES['.js'] }).end(await readFile(join(process.env.THREE_DIR, path.slice(7)))); } catch { res.writeHead(404).end(); }
    return;
  }
  if (!PUBLIC.some((r) => r.test(path))) { res.writeHead(404).end('Introuvable'); return; }
  try {
    let body = await readFile(join(ROOT, path));
    if (process.env.THREE_DIR && path === '/index.html') body = body.toString().replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/', '/three/');
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  } catch { res.writeHead(404).end('Introuvable'); }
});

const rooms = new Map();
const hubs = new Map(); // clé de diffusion -> WatchHub (regarder un ami en course solo)
const perIp = new Map(); // ip -> { sockets, creates: [timestamps] }
const ipInfo = (ip) => perIp.get(ip) || (perIp.set(ip, { sockets: 0, creates: [] }), perIp.get(ip));
let nextId = 1;
const sockets = new Map(); // id -> ws

const transport = {
  send(id, s) { const ws = sockets.get(id); if (ws && ws.readyState === 1) ws.send(s); },
  close(id, reason) { const ws = sockets.get(id); if (ws) ws.close(4000, reason); },
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 49152 });
wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  const info = ipInfo(ip);
  if (info.sockets >= 24) { ws.close(4001, 'Trop de connexions'); return; }
  info.sockets++;
  const q = new URL(req.url, 'http://x').searchParams, wk = q.get('watch') ?? q.get('stream');
  if (wk != null) { // regarder un ami : relais seul, pas de salon
    const wid = 'w' + (nextId++).toString(36);
    if (!WATCH_KEY_RE.test(wk)) { info.sockets--; ws.close(4001, 'Clé invalide'); return; }
    const hub = hubs.get(wk) || (hubs.set(wk, new WatchHub()), hubs.get(wk));
    const send = (s) => { if (ws.readyState === 1) ws.send(s); }, close = (c, r) => ws.close(c, r);
    if (q.get('stream') != null) hub.addStreamer(wid, send, close); else hub.addViewer(wid, send, close);
    ws.on('message', (d, bin) => { if (!bin) hub.onMessage(wid, d.toString()); });
    ws.on('close', () => { info.sockets--; hub.remove(wid); if (hub.isEmpty() && hubs.get(wk) === hub) hubs.delete(wk); });
    return;
  }
  let id = 'p' + (nextId++).toString(36);
  sockets.set(id, ws);
  let room = null;
  const helloTimer = setTimeout(() => { if (!room) ws.close(4002, 'Pas de salon'); }, 5000);

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    const raw = data.toString();
    if (room) { room.onMessage(id, raw); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m?.t !== 'hello') return;
    let code = typeof m.code === 'string' ? m.code.toUpperCase() : '';
    if (!code) {
      const now = Date.now();
      info.creates = info.creates.filter((t) => now - t < 60000);
      if (info.creates.length >= 5) { transport.send(id, JSON.stringify({ t: 'err', msg: 'Trop de salons créés, attends une minute.' })); return; }
      info.creates.push(now);
      code = makeCode((c) => rooms.has(c));
      rooms.set(code, new Room(code, transport, { saves: { call: (x) => accounts.internal(x) } }));
    } else if (code.length !== CODE_LENGTH || [...code].some((ch) => !CODE_ALPHABET.includes(ch)) || !rooms.has(code)) {
      transport.send(id, JSON.stringify({ t: 'err', msg: 'Salon introuvable. Vérifie le code.' })); return;
    }
    const r = rooms.get(code);
    // reconnexion après une coupure : même place, même voiture
    const old = m.rj ? r.rejoin(m.rj, m.v, (oid) => {
      const prev = sockets.get(oid); if (prev && prev !== ws) try { prev.close(4003, 'Reconnecté ailleurs'); } catch {}
      sockets.delete(id); id = oid; sockets.set(id, ws);
    }) : null;
    if (!old) {
      const out = r.join(id, m.name, m.v);
      if (out.err) { transport.send(id, JSON.stringify({ t: 'err', msg: out.err })); return; }
    }
    room = r; clearTimeout(helloTimer);
  });
  ws.on('close', (code) => {
    clearTimeout(helloTimer);
    info.sockets--;
    if (sockets.get(id) !== ws) return; // remplacée par une reconnexion
    sockets.delete(id);
    if (room) { if (code === 1000 || code === 1001) room.leave(id); else room.detach(id); if (room.isEmpty()) rooms.delete(room.code); }
  });
});

// Boucle de simulation : pas fixe de 60 Hz pour tous les salons en course
let last = performance.now(), acc = 0;
setInterval(() => {
  const now = performance.now();
  acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
  while (acc >= DT) { for (const r of rooms.values()) if (r.isRacing()) r.tick(); acc -= DT; }
  for (const [c, r] of rooms) if (r.isEmpty()) rooms.delete(c); // joueurs coupés jamais revenus
}, 4).unref();

server.listen(PORT, () => console.log(`Retrofury : http://localhost:${PORT}  (salons : ws://localhost:${PORT}/ws)`));
export { server, rooms };
