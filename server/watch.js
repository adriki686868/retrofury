// Regarder un ami en course SOLO : relais entre le PC de l'ami (diffuseur) et ceux qui le regardent.
// Une instance par clé de diffusion (clé secrète donnée par /api/watch aux seuls amis réciproques).
// Le diffuseur envoie le départ ('start') et les états ('snap', 'ev', 'wend') ; on les relaie tels quels.
// Les spectateurs n'envoient rien d'utile (ping seulement) : aucune de leurs données n'atteint le diffuseur.
export const WATCH_KEY_RE = /^[a-z0-9]{20}$/;
export const MAX_VIEWERS = 19;
const MAX_MSG = 48_000;           // octets par message relayé
const RELAY_TYPES = new Set(['start', 'snap', 'ev', 'wend']);

export class WatchHub {
  constructor() { this.streamer = null; this.viewers = new Map(); this.start = null; this.budget = 60; this.at = Date.now(); }
  isEmpty() { return !this.streamer && !this.viewers.size; }
  addStreamer(id, send, close) {
    if (this.streamer) try { this.streamer.close(4003, 'Diffusion reprise ailleurs'); } catch {}
    this.streamer = { id, send, close }; this.start = null;
    this.count();
  }
  addViewer(id, send, close) {
    if (this.viewers.size >= MAX_VIEWERS) { close(4001, 'Trop de spectateurs'); return false; }
    this.viewers.set(id, { send, close });
    send(JSON.stringify({ t: 'wwait', live: !!this.streamer }));
    if (this.start) send(this.start); // arrive en pleine course : départ tout de suite
    this.count();
    return true;
  }
  count() { if (this.streamer) this.streamer.send(JSON.stringify({ t: 'wv', n: this.viewers.size })); }
  remove(id) {
    if (this.streamer && this.streamer.id === id) {
      this.streamer = null; this.start = null;
      for (const v of this.viewers.values()) v.send('{"t":"wend","why":"off"}');
      return;
    }
    if (this.viewers.delete(id)) this.count();
  }
  onMessage(id, data) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'ping') { const t = this.streamer && this.streamer.id === id ? this.streamer : this.viewers.get(id); if (t) t.send(JSON.stringify({ t: 'pong', c: +m.c || 0 })); return; }
    if (!this.streamer || this.streamer.id !== id || !RELAY_TYPES.has(m.t)) return;
    // débit limité (~40 messages/s en moyenne) : un PC ne peut pas inonder les autres
    const now = Date.now(); this.budget = Math.min(80, this.budget + (now - this.at) * 0.04); this.at = now;
    if (this.budget < 1) return;
    this.budget--;
    if (m.t === 'start') this.start = data;
    if (m.t === 'wend') this.start = null;
    for (const v of this.viewers.values()) v.send(data);
  }
}
