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

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = +process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PUBLIC = [/^\/index\.html$/, /^\/src\/(shared|client|net)\/[\w-]+\.js$/];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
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
const perIp = new Map(); // ip -> { sockets, creates: [timestamps] }
const ipInfo = (ip) => perIp.get(ip) || (perIp.set(ip, { sockets: 0, creates: [] }), perIp.get(ip));
let nextId = 1;
const sockets = new Map(); // id -> ws

const transport = {
  send(id, s) { const ws = sockets.get(id); if (ws && ws.readyState === 1) ws.send(s); },
  close(id, reason) { const ws = sockets.get(id); if (ws) ws.close(4000, reason); },
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  const info = ipInfo(ip);
  if (info.sockets >= 12) { ws.close(4001, 'Trop de connexions'); return; }
  info.sockets++;
  const id = 'p' + (nextId++).toString(36);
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
      rooms.set(code, new Room(code, transport));
    } else if (code.length !== CODE_LENGTH || [...code].some((ch) => !CODE_ALPHABET.includes(ch)) || !rooms.has(code)) {
      transport.send(id, JSON.stringify({ t: 'err', msg: 'Salon introuvable. Vérifie le code.' })); return;
    }
    const r = rooms.get(code);
    const out = r.join(id, m.name, m.v);
    if (out.err) { transport.send(id, JSON.stringify({ t: 'err', msg: out.err })); return; }
    room = r; clearTimeout(helloTimer);
  });
  ws.on('close', () => {
    clearTimeout(helloTimer);
    sockets.delete(id); info.sockets--;
    if (room) { room.leave(id); if (room.isEmpty()) rooms.delete(room.code); }
  });
});

// Boucle de simulation : pas fixe de 60 Hz pour tous les salons en course
let last = performance.now(), acc = 0;
setInterval(() => {
  const now = performance.now();
  acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
  while (acc >= DT) { for (const r of rooms.values()) if (r.isRacing()) r.tick(); acc -= DT; }
}, 4).unref();

server.listen(PORT, () => console.log(`Retrofury : http://localhost:${PORT}  (salons : ws://localhost:${PORT}/ws)`));
export { server, rooms };
