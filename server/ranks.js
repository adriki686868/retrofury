// Classements permanents par mode et par carte (demande d'Adrien 14/12 : bouton Classement à côté de Amis).
// Stockage clé/valeur (le même que les comptes) :
//   rk:<mode>:<carte>  -> [{ uid, name, v }]  100 meilleurs de la carte dans ce mode (v = temps ou score)
//   rkme:<uid>         -> { '<mode>:<carte>': v }  records personnels (rang hors top 100, amis)
//   rkgen:<mode>       -> { <uid>: { n, p, w } }   classement général du mode (points, 1res places)
//   rkidx:<mode>       -> { <carte>: nombre de pilotes }  cartes où quelqu'un a déjà roulé
// Classement général : 25, 18, 15, 12, 10, 8, 6, 4, 2, 1 points pour les 10 premiers de chaque carte,
// tenu à jour à chaque changement d'un top 10 (aucun recalcul global).
import { LEVEL_IDS } from '../src/shared/progression.js';
import { DRIFT_TRACK, REF_PTS } from '../src/shared/drift.js';
import { totalStars } from '../src/shared/tour.js';

// kind : time = meilleur tour (plus petit = mieux), score = plus grand = mieux, stars = étoiles du Tour du monde
export const RANK_MODES = {
  race: { kind: 'time' }, elim: { kind: 'time' }, tt: { kind: 'time' }, champ: { kind: 'time' },
  endur: { kind: 'time' }, fracas: { kind: 'time' },
  rush: { kind: 'score', subs: LEVEL_IDS }, drift: { kind: 'score', subs: [DRIFT_TRACK] },
  tour: { kind: 'stars', subs: LEVEL_IDS },
};
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const TOP = 100;
const better = (kind, a, b) => (kind === 'time' ? a < b : a > b);
const ptsOf = (list) => { const m = new Map(); list.slice(0, POINTS.length).forEach((e, i) => m.set(e.uid, { p: POINTS[i], w: i === 0 ? 1 : 0, n: e.name })); return m; };

export class Ranks {
  constructor(store) { this.store = store; }

  // Enregistre un résultat ; renvoie { best, rank } (rank = place sur la carte, 0 si hors top 100)
  async submit(u, mode, sub, v) {
    const M = RANK_MODES[mode]; if (!M) return { best: false, rank: 0 };
    v = M.kind === 'time' ? +v.toFixed(3) : Math.round(v);
    const mk = `${mode}:${sub}`, me = (await this.store.get('rkme:' + u.id)) || {};
    if (me[mk] != null && !better(M.kind, v, me[mk])) return { best: false, rank: await this.rankOn(mode, sub, u.id) };
    me[mk] = v; await this.store.put('rkme:' + u.id, me);
    const key = `rk:${mode}:${sub}`, list = (await this.store.get(key)) || [];
    const before = ptsOf(list), i = list.findIndex((e) => e.uid === u.id);
    if (i >= 0) list.splice(i, 1);
    list.push({ uid: u.id, name: u.name, v });
    list.sort((a, b) => (M.kind === 'time' ? a.v - b.v : b.v - a.v));
    const kept = list.slice(0, TOP);
    await this.store.put(key, kept);
    const idx = (await this.store.get('rkidx:' + mode)) || {};
    if (i < 0) { idx[sub] = (idx[sub] || 0) + 1; await this.store.put('rkidx:' + mode, idx); }
    if (M.kind !== 'stars') await this.applyPoints(mode, before, ptsOf(kept));
    const r = kept.findIndex((e) => e.uid === u.id);
    return { best: true, rank: r + 1 };
  }
  async rankOn(mode, sub, uid) { const l = (await this.store.get(`rk:${mode}:${sub}`)) || []; return l.findIndex((e) => e.uid === uid) + 1; }
  // Différence des points d'un top 10 avant / après, reportée sur le classement général du mode
  async applyPoints(mode, before, after) {
    const ids = new Set([...before.keys(), ...after.keys()]);
    let changed = false;
    const gen = (await this.store.get('rkgen:' + mode)) || {};
    for (const id of ids) {
      const a = before.get(id) || { p: 0, w: 0 }, b = after.get(id) || { p: 0, w: 0 };
      if (a.p === b.p && a.w === b.w) continue;
      const g = gen[id] || (gen[id] = { n: b.n || a.n, p: 0, w: 0 });
      g.p += b.p - a.p; g.w += b.w - a.w; if (b.n) g.n = b.n; changed = true;
      if (g.p <= 0) delete gen[id];
    }
    if (changed) await this.store.put('rkgen:' + mode, gen);
  }
  // Étoiles du Tour du monde (recopiées depuis le profil fusionné côté serveur, donc jamais en baisse)
  async syncTour(u) {
    const tl = u.profile?.tourL || {};
    let all = 0;
    for (const L of LEVEL_IDS) { const n = totalStars(tl[L]); all += n; if (n > 0) await this.submit(u, 'tour', L, n); }
    if (!all) return;
    const gen = (await this.store.get('rkgen:tour')) || {};
    if (gen[u.id]?.p === all && gen[u.id]?.n === u.name) return;
    gen[u.id] = { n: u.name, p: all, w: 0 }; await this.store.put('rkgen:tour', gen);
  }
  // Suppression de compte (RGPD) : le joueur disparaît de tous les classements, les points du général sont recalculés
  async remove(u) {
    const me = (await this.store.get('rkme:' + u.id)) || {};
    for (const mk of Object.keys(me)) {
      const i = mk.indexOf(':'), mode = mk.slice(0, i), sub = mk.slice(i + 1), M = RANK_MODES[mode];
      const key = 'rk:' + mk, l = await this.store.get(key);
      if (!Array.isArray(l) || !l.some((e) => e.uid === u.id)) continue;
      const kept = l.filter((e) => e.uid !== u.id);
      await this.store.put(key, kept);
      if (M && M.kind !== 'stars') await this.applyPoints(mode, ptsOf(l), ptsOf(kept));
      const idx = (await this.store.get('rkidx:' + mode)) || {};
      if (idx[sub] > 0) { idx[sub]--; if (!idx[sub]) delete idx[sub]; await this.store.put('rkidx:' + mode, idx); }
    }
    for (const mode of Object.keys(RANK_MODES)) {
      const gen = await this.store.get('rkgen:' + mode);
      if (gen && gen[u.id]) { delete gen[u.id]; await this.store.put('rkgen:' + mode, gen); }
    }
    await this.store.delete('rkme:' + u.id);
  }
  // Changement de pseudo : recopié partout où il apparaît
  async rename(u) {
    const me = (await this.store.get('rkme:' + u.id)) || {};
    for (const mk of Object.keys(me)) {
      const key = 'rk:' + mk, l = await this.store.get(key);
      if (Array.isArray(l) && l.some((e) => e.uid === u.id)) { for (const e of l) if (e.uid === u.id) e.name = u.name; await this.store.put(key, l); }
    }
    for (const mode of Object.keys(RANK_MODES)) {
      const gen = await this.store.get('rkgen:' + mode);
      if (gen && gen[u.id]) { gen[u.id].n = u.name; await this.store.put('rkgen:' + mode, gen); }
    }
  }

  // Lecture : général du mode (sub vide) ou une carte. friendIds = amis du joueur.
  async view(u, mode, sub) {
    const M = RANK_MODES[mode];
    const idx = (await this.store.get('rkidx:' + mode)) || {};
    const subs = Object.entries(idx).map(([id, n]) => ({ id, n }));
    const fr = new Set([u.id, ...(u.friends || [])]);
    let rows;
    if (!sub) {
      const gen = (await this.store.get('rkgen:' + mode)) || {};
      rows = Object.entries(gen).map(([uid, g]) => ({ uid, name: g.n, v: g.p, w: g.w })).sort((a, b) => b.v - a.v || b.w - a.w);
    } else rows = (await this.store.get(`rk:${mode}:${sub}`)) || [];
    const pub = (e, k) => ({ rank: k + 1, name: e.name, v: e.v, ...(e.w != null && M.kind !== 'stars' ? { w: e.w } : {}), me: e.uid === u.id });
    const mi = rows.findIndex((e) => e.uid === u.id);
    let me = mi >= 0 ? pub(rows[mi], mi) : null;
    if (!me && sub) { const mine = ((await this.store.get('rkme:' + u.id)) || {})[`${mode}:${sub}`]; if (mine != null) me = { rank: 0, name: u.name, v: mine, me: true }; }
    // Tour du monde, vue Amis (demande d'Adrien 15/12) : toujours le total des étoiles des 4 niveaux réunis,
    // lu directement dans le profil de chaque ami (même s'il n'a rien sauvegardé depuis l'ouverture des classements),
    // et numéroté entre amis.
    if (mode === 'tour') {
      const all = (p) => LEVEL_IDS.reduce((s, L) => s + totalStars(p?.tourL?.[L]), 0);
      const fl = [{ name: u.name, v: all(u.profile), me: true }];
      for (const fid of u.friends || []) { const f = await this.store.get('user:' + fid); if (f) fl.push({ name: f.name, v: all(f.profile) }); }
      fl.sort((a, b) => b.v - a.v || (a.me ? -1 : b.me ? 1 : 0));
      fl.forEach((e, k) => { e.rank = k + 1; });
      return { mode, sub: sub || '', kind: 'stars', subs, count: rows.length, top: rows.slice(0, 50).map(pub), me, friends: fl };
    }
    // Amis : ceux du top, plus les records perso des autres (hors top 100) sur une carte
    const friends = rows.map(pub).filter((e, k) => fr.has(rows[k].uid));
    if (sub) {
      const seen = new Set(rows.filter((e) => fr.has(e.uid)).map((e) => e.uid));
      for (const fid of u.friends || []) {
        if (seen.has(fid)) continue;
        const p = ((await this.store.get('rkme:' + fid)) || {})[`${mode}:${sub}`];
        if (p == null) continue;
        const f = await this.store.get('user:' + fid); if (f) friends.push({ rank: 0, name: f.name, v: p });
      }
      if (me && !me.rank) friends.push(me);
      friends.sort((a, b) => (M.kind === 'time' ? a.v - b.v : b.v - a.v));
    }
    return { mode, sub: sub || '', kind: sub ? M.kind : M.kind === 'stars' ? 'stars' : 'pts', subs, count: rows.length, top: rows.slice(0, 50).map(pub), me, friends };
  }
}

// Validation d'un résultat envoyé par le client. Renvoie la valeur acceptée ou null.
export function checkRecord(mode, sub, v, { TRACKS, minLap }) {
  const M = RANK_MODES[mode];
  if (!M || M.kind === 'stars' || !Number.isFinite(v)) return null;
  if (M.kind === 'time') return TRACKS[sub] && !TRACKS[sub].drift && sub !== 'pointe' && v >= minLap(sub) && v <= 600 ? v : null;
  if (!M.subs.includes(sub)) return null;
  if (mode === 'drift') return v > 0 && v <= REF_PTS * 4 ? v : null; // un passage de 15 s
  return v > 0 && v <= 5e6 ? v : null; // Heure de pointe : score (distance + frôlements × combo)
}
