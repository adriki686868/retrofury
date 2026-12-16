// Comptes, amis et classements. Logique commune au serveur Node et au Worker Cloudflare.
// Stockage clé/valeur abstrait : store.get(k), store.put(k, v), store.delete(k) (asynchrones).
//   user:<uid>      -> { id, name, email, salt, hash, google, created, profile, friends: [uid], seen }
//   name:<nom>      -> uid      (nom en minuscules)
//   email:<mail>    -> uid
//   google:<sub>    -> uid
//   sess:<sha(tok)> -> { uid, exp }
//   pb:<uid>        -> { <circuit>: meilleur tour }
//   day:<date>:<circuit> -> [{ uid, name, t }] (classement mondial du jour, 100 meilleurs)
//   defiw:<semaine> -> [{ uid, name, t }] (défi de la semaine, 300 meilleurs) ; defiwin:<semaine> -> { uid, name, t, week } (gagnant, figé)
import { REF } from '../src/shared/tour.js';
import { cleanCustom, stickerId } from '../src/shared/custom.js';
import { TRACKS } from '../src/shared/track.js';
import { weeklyChallenge, weekOf, prevWeek, weekEnd, WEEK_CREDITS } from '../src/shared/daily.js';
import { Ranks, RANK_MODES, checkRecord } from './ranks.js';
import { guardProfile, CAP } from './profileGuard.js';
import { buildFullProfile, DEV_ACCOUNTS } from '../src/shared/fullProfile.js';
import { dimStars, DIM_MAX } from '../src/shared/dim.js';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hashPassword(pw, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  // 100 000 itérations : le maximum accepté par les Workers Cloudflare
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256));
}
const sameHex = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const SESSION_DAYS = 60;
const RENAME_MS = 24 * 3600e3; // délai entre deux changements de pseudo
const ONLINE_MS = 90_000;
const PRESENCE_MS = 150_000; // le salon rafraîchit la présence au moins chaque minute
const MODES_OK = ['race', 'elim', 'tt', 'champ', 'endur', 'fracas', 'drift', 'tour'];
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);
const int = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : 0);
function cleanRoomInfo(r) {
  return { code: /^[A-Z]{5}$/.test(r.code) ? r.code : '', host: str(r.host, 16) || '', mode: MODES_OK.includes(r.mode) ? r.mode : 'race', track: str(r.track, 32), tourEv: str(r.tourEv, 32), endurL: str(r.endurL, 16),
    n: int(r.n, 0, 99), max: int(r.max, 1, 99), state: r.state === 'racing' ? 'racing' : 'lobby', step: Array.isArray(r.step) ? [int(r.step[0], 0, 999), int(r.step[1], 0, 999)] : null, save: !!r.save };
}
// Activité visible par les amis (envoyée avec /api/notify) : écran du menu ou course en cours (mode, carte, cadre)
const ACT_MODES = [...MODES_OK, 'rush'];
const ACT_K = ['local', 'online', 'tour', 'space', 'dim', 'champ', 'defi', 'career'];
const ACT_W = ['watch', 'menu', 'garage', 'shop', 'tour', 'space', 'dim', 'lobby', 'career', 'ranks', 'opts', 'friends', 'stats'];
const ACT_L = ['debutant', 'intermediaire', 'expert', 'allstar'];
function cleanAct(raw) {
  let a; try { a = JSON.parse(String(raw || '').slice(0, 300)); } catch { return null; }
  if (!a || typeof a !== 'object') return null;
  if (a.s === 'race' || a.s === 'res') {
    if (!ACT_MODES.includes(a.m)) return null;
    return { s: a.s, m: a.m, t: TRACKS[a.t] ? a.t : null, k: ACT_K.includes(a.k) ? a.k : null, l: ACT_L.includes(a.l) ? a.l : null };
  }
  return { s: 'menu', w: ACT_W.includes(a.w) ? a.w : 'menu' };
}
const today = () => new Date().toISOString().slice(0, 10); // jour UTC
// Limite basse d'un tour crédible (anti-triche grossier : les tours solo sont envoyés par le client).
// Tour le plus rapide plausible : 82 % du meilleur tour d'une IA rapide (les meilleures voitures vont ~13 % plus vite).
const minLap = (track) => (TRACKS[track] ? Math.max(20, (REF[track] || 60) * 0.5) : Infinity);
// Code de récupération : 12 caractères lisibles, affiché une seule fois au joueur.
const recoveryCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(12)); return [...r].map((x, i) => A[x % A.length] + (i % 4 === 3 && i < 11 ? '-' : '')).join(''); };
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Semaine 51 (2026) : le circuit a changé en cours de semaine (Favela Express -> Forêt sans fin, 15/12 ~21 h, réparé le 16/12).
// Les temps d'avant ne disent pas sur quel circuit ils ont été faits. Choix d'Adrien (16/12) : les garder tous.
// Mettre une semaine ici écarterait (sans les supprimer) ses temps sans circuit.
export const DEFI_LEGACY_HIDDEN = new Set();
/** Trajectoire d'un tour (x, z, cap tous les 3 pas de physique, ~20 points/s) : nombres finis, taille cohérente avec le temps. null sinon. */
export function cleanGhost(pts, t) {
  if (!Array.isArray(pts) || pts.length % 3 || pts.length < 30 || pts.length > 9000 || pts.length > (Math.ceil(t * 20) + 60) * 3) return null;
  for (const v of pts) if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e5) return null;
  return pts.map((v) => Math.round(v * 1000) / 1000);
}
export class Accounts {
  constructor(store, { googleClientId = '', verifyGoogle = null } = {}) {
    this.store = store;
    this.ranks = new Ranks(store);
    this.googleClientId = googleClientId;
    this.verifyGoogle = verifyGoogle; // (credential) -> { sub, email, name } ou null
    this.tries = new Map(); // ip -> [horodatages d'échecs de connexion]
  }

  // ---- utilitaires ----
  limited(ip) {
    const now = Date.now(), t = (this.tries.get(ip) || []).filter((x) => now - x < 10 * 60_000);
    this.tries.set(ip, t);
    return t.length >= 10;
  }
  fail(ip) { this.tries.set(ip, [...(this.tries.get(ip) || []), Date.now()]); }
  publicSave(sv) { return { id: sv.id, name: sv.name, owner: sv.owner, members: sv.members.map((id) => ({ id, name: sv.names[id] || '?' })), tour: sv.tour, endur: sv.endur || {}, endurDone: sv.endurDone || {}, started: sv.started, played: sv.played }; }
  // ---- Accès interne pour les salons (jamais exposé sur /api) ----
  /** Bandeau du défi de la semaine : meilleur du moment, nombre de pilotes, fin de semaine, gagnant de la semaine passée. */
  /** Temps du défi d'une semaine : seuls ceux faits sur le circuit de la semaine comptent (e.k = circuit, ajouté le 16/12).
   *  Les temps sans circuit (avant le 16/12) comptent, sauf pour les semaines de DEFI_LEGACY_HIDDEN. Les autres restent stockés (rest). */
  async defiEntries(week) {
    const all = (await this.store.get(`defiw:${week}`)) || [], tr = weeklyChallenge(week).track;
    const ok = (e) => (e.k ? e.k === tr : !DEFI_LEGACY_HIDDEN.has(week));
    return { list: all.filter(ok), rest: all.filter((e) => !ok(e)) };
  }
  async defiTop() {
    const week = weekOf(), list = (await this.defiEntries(week)).list, last = await this.store.get(`defiwin:${prevWeek()}`);
    return { week, endsAt: weekEnd(), count: list.length, leader: list[0] ? { name: list[0].name, t: list[0].t } : null,
      champion: last?.uid ? { name: last.name, t: last.t, week: last.week } : null };
  }
  /** Fige le gagnant de la semaine passée (une seule fois) : trophée unique + crédits + notification. Renvoie true si un gagnant vient d'être récompensé. */
  async defiFinalize() {
    const pw = prevWeek();
    if (this.defiDone === pw) return false;
    if (await this.store.get(`defiwin:${pw}`)) { this.defiDone = pw; return false; }
    const win = (await this.defiEntries(pw)).list[0];
    await this.store.put(`defiwin:${pw}`, win ? { uid: win.uid, name: win.name, t: win.t, week: pw } : { week: pw });
    this.defiDone = pw;
    if (!win) return false;
    const w = await this.store.get('user:' + win.uid);
    if (!w || (w.trophies || []).includes(pw)) return false;
    w.trophies = [...(w.trophies || []), pw].slice(-300);
    w.bonusCr = (w.bonusCr || 0) + WEEK_CREDITS;
    note(w, { k: 'defiWin', week: pw, cr: WEEK_CREDITS });
    await this.store.put('user:' + w.id, w);
    return true;
  }
  async intWhoami(token) { const u = await this.userFromToken(token); return u ? { uid: u.id, name: u.name } : null; }
  async intGetSave(id) { return typeof id === 'string' && /^[0-9a-f]{16}$/.test(id) ? (await this.store.get('save:' + id)) || null : null; }
  // Fixe les membres au premier départ, enregistre les étoiles (jamais en baisse)
  async intUpdateSave(id, m) {
    const { members, names, tour } = m;
    const sv = await this.intGetSave(id); if (!sv) return null;
    if (members && !sv.started) {
      sv.members = [...new Set([sv.owner, ...members])].slice(0, 20); sv.started = true;
      for (const uid of sv.members) {
        sv.names[uid] = names?.[uid] || sv.names[uid] || '?';
        const mu = await this.store.get('user:' + uid);
        if (mu && !(mu.saves || []).includes(id)) { mu.saves = [...(mu.saves || []), id]; await this.store.put('user:' + uid, mu); }
      }
    }
    for (const [ev, n] of Object.entries(tour || {})) if (Number.isInteger(n) && n >= 0 && n <= 3 && /^[a-z]+\.[0-4]$/.test(ev)) sv.tour[ev] = Math.max(sv.tour[ev] || 0, n);
    for (const [L, run] of Object.entries(m.endur || {})) { // endurance de groupe : progression après chaque circuit
      if (!['debutant', 'intermediaire', 'expert', 'allstar'].includes(L)) continue;
      sv.endur = sv.endur || {};
      if (run === null) delete sv.endur[L];
      else if (run && Number.isInteger(run.idx) && run.idx >= 0 && run.idx < 400 && Array.isArray(run.table)) sv.endur[L] = { idx: run.idx, table: run.table.slice(0, 12).map((e) => ({ name: String(e.name || '').slice(0, 16), pts: Math.max(0, Math.min(99999, Math.round(+e.pts || 0))) })) };
    }
    if (['debutant', 'intermediaire', 'expert', 'allstar'].includes(m.endurDone)) sv.endurDone = { ...(sv.endurDone || {}), [m.endurDone]: 1 };
    sv.played = Date.now();
    await this.store.put('save:' + id, sv);
    return sv;
  }
  // Point d'entrée interne (Durable Object) : { op, ... }
  async internal(m) {
    if (m.op === 'whoami') return this.intWhoami(m.token);
    if (m.op === 'get') return this.intGetSave(m.id);
    if (m.op === 'update') return this.intUpdateSave(m.id, m);
    if (m.op === 'presence') return this.intPresence(m);
    return null;
  }
  // Salon où se trouve chaque compte (vu par ses amis) ; périmé après PRESENCE_MS sans nouvelle
  async intPresence(m) {
    if (!Array.isArray(m.uids)) return null;
    const r = m.room && typeof m.room === 'object' ? cleanRoomInfo(m.room) : null;
    for (const uid of m.uids.slice(0, 20)) {
      if (typeof uid !== 'string' || uid.length > 32) continue;
      if (r) await this.store.put('room:' + uid, { ...r, at: Date.now() }); else await this.store.delete('room:' + uid);
    }
    return { ok: true };
  }
  publicUser(u) { return { id: u.id, name: u.name, email: u.email || '', google: !!u.google, ...(DEV_ACCOUNTS.includes(String(u.name || '').toLowerCase()) ? { dev: true, devFull: !!u.devBackup } : {}), profile: u.profile ? { ...u.profile, trophies: u.trophies || [] } : null }; }
  async newSession(u) {
    const token = rand(32);
    await this.store.put('sess:' + await sha(token), { uid: u.id, exp: Date.now() + SESSION_DAYS * 864e5 });
    u.seen = Date.now(); await this.store.put('user:' + u.id, u);
    return { token, user: this.publicUser(u) };
  }
  async userFromToken(token) {
    if (typeof token !== 'string' || token.length !== 64) return null;
    const s = await this.store.get('sess:' + await sha(token));
    if (!s || s.exp < Date.now()) return null;
    return (await this.store.get('user:' + s.uid)) || null;
  }
  async uniqueName(base) {
    let n = (base || 'Pilote').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12) || 'Pilote';
    if (n.length < 3) n = 'Pilote';
    for (let k = 0; k < 50; k++) { const c = k ? n.slice(0, 12) + Math.floor(Math.random() * 9000 + 1000) : n; if (!(await this.store.get('name:' + c.toLowerCase()))) return c; }
    return 'Pilote' + rand(3);
  }

  // ---- API ----
  // Renvoie { status, body }. auth = jeton de session (ou ''), ip = adresse du client.
  async handle(method, path, body, auth, ip) {
    try {
      const r = await this.route(method, path, body || {}, auth, ip);
      return r.status ? r : { status: 200, body: r };
    } catch (e) {
      return { status: 500, body: { err: 'Erreur serveur' } };
    }
  }

  async route(method, path, b, auth, ip) {
    if (method === 'GET' && path === '/api/config') return { google: this.googleClientId || '' };

    if (method === 'POST' && path === '/api/register') {
      if (this.limited(ip)) return { status: 429, body: { err: 'Trop d’essais, attends quelques minutes.' } };
      const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
      if (!NAME_RE.test(name)) return { status: 400, body: { err: 'Pseudo : 3 à 16 caractères (lettres, chiffres, _ ou -).' } };
      if (email && !EMAIL_RE.test(email)) return { status: 400, body: { err: 'Adresse e-mail invalide.' } };
      if (pw.length < 8 || pw.length > 72) return { status: 400, body: { err: 'Mot de passe : 8 caractères minimum.' } };
      if (await this.store.get('name:' + name.toLowerCase())) return { status: 409, body: { err: 'Ce pseudo est déjà pris.' } };
      if (email && await this.store.get('email:' + email)) return { status: 409, body: { err: 'Cette adresse e-mail a déjà un compte.' } };
      this.fail(ip); // compte aussi les créations, pour limiter les créations en masse
      const salt = rand(16), u = { id: rand(8), name, email, salt, hash: await hashPassword(pw, salt), created: Date.now(), ...((g) => ({ profile: g?.profile || null, pmeta: g?.meta }))(newProfile(b.profile)), friends: [] };
      const recovery = recoveryCode(); u.recov = await sha(normCode(recovery));
      await this.store.put('name:' + name.toLowerCase(), u.id);
      if (email) await this.store.put('email:' + email, u.id);
      return { ...(await this.newSession(u)), recovery };
    }

    // Mot de passe oublié : pseudo (ou e-mail) + code de récupération -> nouveau mot de passe
    if (method === 'POST' && path === '/api/recover') {
      if (this.limited(ip)) return { status: 429, body: { err: 'Trop d’essais, attends quelques minutes.' } };
      const login = String(b.login || '').trim().toLowerCase(), pw = String(b.password || '');
      const uid = (await this.store.get('name:' + login)) || (await this.store.get('email:' + login));
      const u = uid && (await this.store.get('user:' + uid));
      if (!u || !u.recov || !sameHex(await sha(normCode(b.code)), u.recov)) { this.fail(ip); return { status: 401, body: { err: 'Pseudo ou code de récupération incorrect.' } }; }
      if (pw.length < 8 || pw.length > 72) return { status: 400, body: { err: 'Mot de passe : 8 caractères minimum.' } };
      u.salt = rand(16); u.hash = await hashPassword(pw, u.salt);
      const recovery = recoveryCode(); u.recov = await sha(normCode(recovery));
      return { ...(await this.newSession(u)), recovery };
    }

    if (method === 'POST' && path === '/api/login') {
      if (this.limited(ip)) return { status: 429, body: { err: 'Trop d’essais, attends quelques minutes.' } };
      const login = String(b.login || '').trim().toLowerCase(), pw = String(b.password || '');
      const uid = (await this.store.get('name:' + login)) || (await this.store.get('email:' + login));
      const u = uid && (await this.store.get('user:' + uid));
      if (!u || !u.hash || !sameHex(await hashPassword(pw, u.salt), u.hash)) { this.fail(ip); return { status: 401, body: { err: 'Identifiant ou mot de passe incorrect.' } }; }
      return this.newSession(u);
    }

    if (method === 'POST' && path === '/api/google') {
      if (!this.googleClientId || !this.verifyGoogle) return { status: 501, body: { err: 'Connexion Google pas encore activée.' } };
      const g = await this.verifyGoogle(String(b.credential || ''), this.googleClientId);
      if (!g) return { status: 401, body: { err: 'Connexion Google refusée.' } };
      let uid = await this.store.get('google:' + g.sub), u = uid && (await this.store.get('user:' + uid));
      if (!u) {
        const name = await this.uniqueName(g.name);
        u = { id: rand(8), name, email: '', google: g.sub, created: Date.now(), ...((g) => ({ profile: g?.profile || null, pmeta: g?.meta }))(newProfile(b.profile)), friends: [] };
        await this.store.put('google:' + g.sub, u.id);
        await this.store.put('name:' + name.toLowerCase(), u.id);
      }
      return this.newSession(u);
    }

    // ---- routes connectées ----
    // Défi de la semaine : meilleur du moment et gagnant de la semaine passée, visibles sans compte (bandeau du menu)
    if (method === 'GET' && path === '/api/defi/top') { await this.defiFinalize(); return await this.defiTop(); }
    // Fantôme du meilleur de la semaine (seulement s'il est toujours en tête)
    if (method === 'GET' && path === '/api/defi/ghost') {
      const week = weekOf(), g = await this.store.get(`defig:${week}`), lead = (await this.defiEntries(week)).list[0];
      // 16/12 : le fantôme doit avoir été fait sur le circuit de la semaine (sinon il roule hors de la piste)
      return g && g.k === weeklyChallenge(week).track && lead && lead.uid === g.uid && Math.abs(lead.t - g.t) < 0.002 ? { week, name: g.name, t: g.t, k: g.k, pts: g.pts } : { week, none: true };
    }
    const u = await this.userFromToken(auth);
    if (!u) return { status: 401, body: { err: 'Non connecté.' } };

    // Mon compte : changer de mot de passe, nouveau code de récupération
    if (method === 'POST' && path === '/api/password') {
      if (u.hash && !sameHex(await hashPassword(String(b.old || ''), u.salt), u.hash)) { this.fail(ip); return { status: 401, body: { err: 'Mot de passe actuel incorrect.' } }; }
      const pw = String(b.password || '');
      if (pw.length < 8 || pw.length > 72) return { status: 400, body: { err: 'Mot de passe : 8 caractères minimum.' } };
      u.salt = rand(16); u.hash = await hashPassword(pw, u.salt); await this.store.put('user:' + u.id, u);
      return { ok: true };
    }
    if (method === 'POST' && path === '/api/recovery') {
      const recovery = recoveryCode(); u.recov = await sha(normCode(recovery)); await this.store.put('user:' + u.id, u);
      return { recovery };
    }
    // Mon compte : changer de pseudo (unique, insensible à la casse ; 1 changement par 24 h sauf la casse)
    if (method === 'POST' && path === '/api/rename') {
      const name = String(b.name || '').trim();
      if (!NAME_RE.test(name)) return { status: 400, body: { err: 'Pseudo : 3 à 16 caractères (lettres, chiffres, _ ou -).' } };
      if (name === u.name) return { status: 400, body: { err: 'C’est déjà ton pseudo.' } };
      const caseOnly = name.toLowerCase() === u.name.toLowerCase();
      if (!caseOnly) {
        const left = RENAME_MS - (Date.now() - (u.renamed || 0));
        if (left > 0) return { status: 429, body: { err: `Un seul changement de pseudo par jour. Réessaie dans ${Math.ceil(left / 3600e3)} h.` } };
        const owner = await this.store.get('name:' + name.toLowerCase());
        if (owner && owner !== u.id) return { status: 409, body: { err: 'Ce pseudo est déjà pris.' } };
      }
      const old = u.name;
      await this.store.put('name:' + name.toLowerCase(), u.id);
      if (!caseOnly) { await this.store.delete('name:' + old.toLowerCase()); u.renamed = Date.now(); }
      u.name = name; await this.store.put('user:' + u.id, u);
      // Le pseudo est recopié dans les classements du jour et les sauvegardes de groupe : on les met à jour.
      // (Amis, demandes et notifications retrouvent le pseudo par l'identifiant : rien à faire.)
      const fix = async (key) => {
        const list = await this.store.get(key);
        if (Array.isArray(list) && list.some((e) => e.uid === u.id)) { for (const e of list) if (e.uid === u.id) e.name = name; await this.store.put(key, list); }
      };
      const d = today();
      for (const track of Object.keys(TRACKS)) await fix(`day:${d}:${track}`);
      await fix(`defiw:${weekOf()}`);
      await this.ranks.rename(u);
      for (const id of u.saves || []) { const sv = await this.store.get('save:' + id); if (sv?.names) { sv.names[u.id] = name; await this.store.put('save:' + id, sv); } }
      return { user: this.publicUser(u) };
    }
    // ---- Sauvegardes de groupe du Tour du monde ----
    if (method === 'GET' && path === '/api/saves') {
      const list = [];
      for (const id of u.saves || []) { const sv = await this.store.get('save:' + id); if (sv) list.push(this.publicSave(sv)); }
      return { saves: list.sort((x, y) => (y.played || 0) - (x.played || 0)) };
    }
    if (method === 'POST' && path === '/api/saves') {
      const name = String(b.name || '').replace(/[<>]/g, '').trim().slice(0, 24);
      if (name.length < 2) return { status: 400, body: { err: 'Donne un nom à la sauvegarde (2 caractères au moins).' } };
      if ((u.saves || []).length >= 20) return { status: 400, body: { err: '20 sauvegardes au maximum.' } };
      const sv = { id: rand(8), name, owner: u.id, members: [u.id], names: { [u.id]: u.name }, tour: {}, started: false, created: Date.now(), played: Date.now() };
      await this.store.put('save:' + sv.id, sv);
      u.saves = [...(u.saves || []), sv.id]; await this.store.put('user:' + u.id, u);
      return { save: this.publicSave(sv) };
    }
    if (method === 'POST' && path === '/api/logout') { await this.store.delete('sess:' + await sha(auth)); return { ok: true }; }
    if (method === 'GET' && path === '/api/me') { if (await this.defiFinalize()) Object.assign(u, await this.store.get('user:' + u.id)); u.seen = Date.now(); await this.store.put('user:' + u.id, u); return { user: this.publicUser(u) }; }
    if (method === 'POST' && path === '/api/heartbeat') { u.seen = Date.now(); await this.store.put('user:' + u.id, u); return { ok: true }; }
    if (method === 'PUT' && path === '/api/profile') {
      const inc = sanitizeProfile(b.profile);
      // crédits donnés par le serveur (gagnant du défi de la semaine) : ajoutés au profil reçu, que le jeu ne connaissait pas encore
      if (u.bonusCr > 0 && u.profile && inc) { u.profile.credits = (u.profile.credits || 0) + u.bonusCr; inc.credits += u.bonusCr; u.bonusCr = 0; }
      // compte de test remis à sa progression d'avant : un autre navigateur qui garde le profil « 100 % » ne le renvoie pas
      const incP = u.devRestored && Date.now() - u.devRestored < 30 * 864e5 && looksFull(inc, u.profile) ? null : inc;
      const g = guardProfile(u.profile, mergeProfile(u.profile, incP), u.pmeta); u.profile = g.profile; u.pmeta = g.meta; await this.store.put('user:' + u.id, u); if (!u.devBackup) await this.ranks.syncTour(u); return { profile: { ...u.profile, trophies: u.trophies || [] } }; }
    // Compte de test (Adrien 16/12, son compte Adrien) : jeu à 100 % pour tester les ères, puis retour à la progression gardée à part.
    // Hors classements tant que le 100 % est actif (syncTour sauté ci-dessus).
    if (method === 'POST' && (path === '/api/dev/full' || path === '/api/dev/restore')) {
      if (!DEV_ACCOUNTS.includes(String(u.name || '').toLowerCase())) return { status: 403, body: { err: 'Réservé aux comptes de test.' } };
      if (path === '/api/dev/full') {
        if (!u.devBackup) u.devBackup = { profile: u.profile || null, pmeta: u.pmeta || null, t: Date.now() };
        u.profile = buildFullProfile(u.profile || {}); delete u.devRestored;
      } else {
        if (!u.devBackup) return { status: 400, body: { err: 'Aucune progression gardée à remettre.' } };
        u.profile = u.devBackup.profile; u.pmeta = u.devBackup.pmeta; delete u.devBackup; u.devRestored = Date.now();
      }
      await this.store.put('user:' + u.id, u);
      if (path === '/api/dev/restore') await this.ranks.syncTour(u);
      return { profile: u.profile ? { ...u.profile, trophies: u.trophies || [] } : null, full: !!u.devBackup };
    }

    // Stickers importés par le joueur (choix d'Adrien 14/12 : visibles par lui et ses amis seulement)
    // stk:<uid> -> [{ id, data }] (4 au plus, image 256 px au plus, envoyée déjà réduite par le jeu)
    if (method === 'GET' && path === '/api/stickers') return { list: (await this.store.get('stk:' + u.id)) || [] };
    if (method === 'POST' && path === '/api/stickers') {
      const data = String(b.data || '');
      if (!/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 60000) return { status: 400, body: { err: 'Image refusée (format ou taille).' } };
      const id = stickerId(data);
      let list = ((await this.store.get('stk:' + u.id)) || []).filter((x) => x.id !== id);
      list = [...list, { id, data }].slice(-4);
      await this.store.put('stk:' + u.id, list);
      return { id, list: list.map((x) => x.id) };
    }
    if (method === 'POST' && path === '/api/stickers/del') {
      const list = ((await this.store.get('stk:' + u.id)) || []).filter((x) => x.id !== String(b.id || ''));
      await this.store.put('stk:' + u.id, list);
      return { ok: true };
    }
    if (method === 'GET' && path === '/api/sticker') {
      const oid = await this.store.get('name:' + String(b.owner || '').toLowerCase().slice(0, 24));
      const o = oid && (await this.store.get('user:' + oid));
      if (!o) return { status: 404, body: { err: 'Introuvable' } };
      // amis dans les deux sens (une simple demande ne suffit pas)
      if (o.id !== u.id && !((o.friends || []).includes(u.id) && (u.friends || []).includes(o.id))) return { status: 403, body: { err: 'Réservé aux amis' } };
      const x = ((await this.store.get('stk:' + o.id)) || []).find((q) => q.id === String(b.id || ''));
      return x ? { data: x.data } : { status: 404, body: { err: 'Introuvable' } };
    }

    if (method === 'GET' && path === '/api/friends') {
      const list = [];
      for (const fid of u.friends || []) {
        const f = await this.store.get('user:' + fid);
        if (!f) continue;
        const mutual = (f.friends || []).includes(u.id), rm = mutual ? await this.store.get('room:' + fid) : null; // salon visible seulement entre amis réciproques
        const room = rm && Date.now() - rm.at < PRESENCE_MS ? rm : null;
        const online = !!room || Date.now() - (f.seen || 0) < ONLINE_MS;
        const act = mutual && online && f.act && Date.now() - (f.act.at || 0) < ONLINE_MS ? { ...f.act, at: undefined } : null;
        list.push({ name: f.name, online, seen: f.seen || 0, mutual, room, act });
      }
      list.sort((a, b2) => b2.online - a.online || a.name.localeCompare(b2.name));
      const requests = [];
      for (const rid of u.requests || []) { const r = await this.store.get('user:' + rid); if (r) requests.push(r.name); }
      return { friends: list, requests };
    }
    // Amis : demande -> acceptation (les deux deviennent amis). Si l'autre m'avait déjà demandé, c'est accepté direct.
    if (method === 'POST' && path.startsWith('/api/friends/')) {
      const act = path.slice('/api/friends/'.length);
      if (!['add', 'accept', 'decline', 'remove'].includes(act)) return { status: 404, body: { err: 'Inconnu' } };
      const fid = await this.store.get('name:' + String(b.name || '').trim().toLowerCase());
      if (!fid) return { status: 404, body: { err: 'Aucun pilote avec ce pseudo.' } };
      if (fid === u.id) return { status: 400, body: { err: 'C’est toi !' } };
      const f = await this.store.get('user:' + fid);
      if (!f) return { status: 404, body: { err: 'Aucun pilote avec ce pseudo.' } };
      const mine = new Set(u.friends || []), theirs = new Set(f.friends || []);
      const hadReq = (u.requests || []).includes(fid);
      u.requests = (u.requests || []).filter((x) => x !== fid);
      const befriend = () => { mine.add(fid); theirs.add(u.id); f.requests = (f.requests || []).filter((x) => x !== u.id); note(f, { k: 'friend', name: u.name }); };
      let res = { ok: true };
      if (act === 'add') {
        if (mine.size >= 200) return { status: 400, body: { err: 'Liste d’amis pleine.' } };
        if (mine.has(fid) && theirs.has(u.id)) return { status: 400, body: { err: 'Vous êtes déjà amis.' } };
        if (hadReq) { befriend(); res = { added: true, name: f.name }; }
        else { f.requests = [...new Set([...(f.requests || []), u.id])].slice(-50); res = { pending: true, name: f.name }; }
      } else if (act === 'accept') { if (!hadReq) return { status: 400, body: { err: 'Pas de demande de ce pilote.' } }; befriend(); res = { added: true, name: f.name }; }
      else if (act === 'remove') { mine.delete(fid); theirs.delete(u.id); }
      u.friends = [...mine]; f.friends = [...theirs];
      await this.store.put('user:' + u.id, u); await this.store.put('user:' + f.id, f);
      return res;
    }
    // Invitation dans mon salon (seulement entre amis), reçue en notification par l'ami.
    // Regarder un ami en course : s'il est dans un salon, on renvoie le code ; en solo, une clé de diffusion
    // (secrète, renouvelée après 10 min sans usage) que son PC reçoit aussi, avec mon nom : « X te regarde ! »
    if (method === 'POST' && path === '/api/watch') {
      const fid = await this.store.get('name:' + String(b.name || '').trim().toLowerCase());
      const f = fid && await this.store.get('user:' + fid);
      if (!f || !(u.friends || []).includes(f.id) || !(f.friends || []).includes(u.id)) return { status: 403, body: { err: 'Tu ne peux regarder que tes amis.' } };
      const now = Date.now(), rm = await this.store.get('room:' + f.id);
      if (rm && rm.code && now - rm.at < PRESENCE_MS) return { room: rm.code, name: f.name };
      const a = f.act;
      if (!a || now - (a.at || 0) > ONLINE_MS || (a.s !== 'race' && a.s !== 'res')) return { status: 409, body: { err: `${f.name} n’est pas en course en ce moment.` } };
      if (!f.watch || now - f.watch.at > 600_000) f.watch = { key: rand(10), at: now };
      f.watch.at = now;
      if (!(f.notes || []).some((n) => n.k === 'watch' && n.name === u.name && now - n.t < 20000)) note(f, { k: 'watch', name: u.name, key: f.watch.key });
      await this.store.put('user:' + f.id, f);
      return { key: f.watch.key, name: f.name };
    }
    if (method === 'POST' && path === '/api/invite') {
      const code = String(b.code || '').toUpperCase();
      if (!/^[A-Z]{5}$/.test(code)) return { status: 400, body: { err: 'Salon invalide.' } };
      const fid = await this.store.get('name:' + String(b.name || '').trim().toLowerCase());
      const f = fid && await this.store.get('user:' + fid);
      if (!f || !(u.friends || []).includes(f.id)) return { status: 400, body: { err: 'Tu ne peux inviter que tes amis.' } };
      note(f, { k: 'invite', name: u.name, code });
      await this.store.put('user:' + f.id, f);
      return { ok: true };
    }
    // Notifications (appelé toutes les quelques secondes) : demandes d'ami, invitations, amis ajoutés.
    if (method === 'GET' && path === '/api/notify') {
      const now = Date.now();
      const notes = (u.notes || []).filter((n) => now - n.t < 120000);
      const requests = [];
      for (const rid of u.requests || []) { const r = await this.store.get('user:' + rid); if (r) requests.push(r.name); }
      let online = 0;
      for (const fid of u.friends || []) { const f = await this.store.get('user:' + fid); if (f && now - (f.seen || 0) < ONLINE_MS) online++; }
      const act = b.a ? cleanAct(b.a) : null, actNew = act && JSON.stringify(act) !== JSON.stringify({ ...(u.act || {}), at: undefined });
      const changed = (u.notes || []).length > 0 || now - (u.seen || 0) > 30000 || actNew;
      u.notes = []; u.seen = now;
      if (act && (actNew || changed)) u.act = { ...act, at: now };
      if (changed) await this.store.put('user:' + u.id, u);
      return { notes, requests, online };
    }

    if (method === 'POST' && path === '/api/laptime') {
      const track = String(b.track || ''), t = +b.time;
      if (!TRACKS[track] || !(t >= minLap(track)) || t > 600) return { status: 400, body: { err: 'Temps refusé.' } };
      // on ne peut pas boucler des tours plus vite que le temps qu'ils prennent
      const now = Date.now();
      if (u.lastLap && now - u.lastLap < t * 900) return { status: 429, body: { err: 'Trop de tours envoyés.' } };
      u.lastLap = now; await this.store.put('user:' + u.id, u);
      const pb = (await this.store.get('pb:' + u.id)) || {};
      const best = !pb[track] || t < pb[track];
      if (best) { pb[track] = +t.toFixed(3); await this.store.put('pb:' + u.id, pb); }
      const key = `day:${today()}:${track}`, day = (await this.store.get(key)) || [];
      const i = day.findIndex((e) => e.uid === u.id);
      if (i < 0 || t < day[i].t) {
        if (i >= 0) day.splice(i, 1);
        day.push({ uid: u.id, name: u.name, t: +t.toFixed(3) });
        day.sort((a, b2) => a.t - b2.t);
        await this.store.put(key, day.slice(0, 100));
      }
      // Classement permanent du mode (course, élimination, contre-la-montre, championnat, endurance, Fracas)
      const mode = String(b.mode || 'race');
      if (RANK_MODES[mode]?.kind === 'time' && checkRecord(mode, track, t, { TRACKS, minLap }) != null) { const r = await this.ranks.submit(u, mode, track, t); return { best, rank: r.best ? r.rank : 0 }; }
      return { best };
    }

    // Défi de la semaine (Adrien 15/12) : meilleur tour sur l'épreuve imposée (même circuit/voiture/météo pour tous),
    // tentatives illimitées, du lundi 0 h UTC au lundi suivant. Le meilleur gagne un trophée unique + des crédits.
    if (method === 'POST' && path === '/api/defi') {
      const ch = weeklyChallenge(weekOf()), t = +b.time;
      if (b.week !== ch.week || b.track !== ch.track) return { status: 400, body: { err: 'Le défi a changé, recharge la page.' } }; // 16/12 : circuit vérifié (ancienne page = autre circuit)
      if (!(t >= minLap(ch.track)) || t > 600) return { status: 400, body: { err: 'Temps refusé.' } };
      const now = Date.now();
      if (u.lastDefi && now - u.lastDefi < t * 900) return { status: 429, body: { err: 'Trop de tours envoyés.' } };
      u.lastDefi = now; await this.store.put('user:' + u.id, u);
      const key = `defiw:${ch.week}`, { list, rest } = await this.defiEntries(ch.week);
      const lead0 = list[0]?.uid;
      const i = list.findIndex((e) => e.uid === u.id), best = i < 0 || t < list[i].t;
      if (best) {
        if (i >= 0) list.splice(i, 1);
        list.push({ uid: u.id, name: u.name, t: +t.toFixed(3), k: ch.track });
        list.sort((a, b2) => a.t - b2.t);
        await this.store.put(key, [...list.slice(0, 300), ...rest.slice(0, 300)]); // les temps écartés (autre circuit) sont gardés à part
        // l'ancien meilleur de la semaine est prévenu qu'il vient d'être battu
        // Fantôme du défi (Adrien 15/12) : la trajectoire du tour du meilleur de la semaine, rejouée par les autres
        const pts = cleanGhost(b.pts, t);
        if (list[0].uid === u.id && pts) await this.store.put(`defig:${ch.week}`, { uid: u.id, name: u.name, t: +t.toFixed(3), k: ch.track, pts });
        if (lead0 && lead0 !== u.id && list[0].uid === u.id) { const f = await this.store.get('user:' + lead0); if (f) { note(f, { k: 'defiBeat', name: u.name }); await this.store.put('user:' + f.id, f); } }
      }
      const r = list.findIndex((e) => e.uid === u.id);
      return { best, rank: r + 1, count: list.length, lead: list[0].uid === u.id };
    }
    if (method === 'GET' && path === '/api/defi') {
      await this.defiFinalize();
      const ch = weeklyChallenge(weekOf()), list = (await this.defiEntries(ch.week)).list;
      const fr = new Set([u.id, ...(u.friends || [])]);
      const row = (e, k) => ({ rank: k + 1, name: e.name, t: e.t, me: e.uid === u.id });
      const mi = list.findIndex((e) => e.uid === u.id);
      return { ...(await this.defiTop()), me: mi >= 0 ? row(list[mi], mi) : null,
        top: list.slice(0, 10).map(row), friends: list.map(row).filter((e, k) => fr.has(list[k].uid)), trophies: u.trophies || [] };
    }

    // Scores (Heure de pointe par niveau, concours de drift) : envoyés par le client en fin de partie
    if (method === 'POST' && path === '/api/score') {
      const mode = String(b.mode || ''), sub = String(b.sub || ''), v = checkRecord(mode, sub, +b.v, { TRACKS, minLap });
      if (v == null || RANK_MODES[mode].kind !== 'score') return { status: 400, body: { err: 'Score refusé.' } };
      const now = Date.now();
      if (u.lastScore && now - u.lastScore < 8000) return { status: 429, body: { err: 'Trop de scores envoyés.' } };
      u.lastScore = now; await this.store.put('user:' + u.id, u);
      const r = await this.ranks.submit(u, mode, sub, v);
      return { best: r.best, rank: r.best ? r.rank : 0 };
    }
    // Classements permanents : ?mode=race (général du mode) ou ?mode=race&sub=<carte>
    if (method === 'GET' && path === '/api/ranks') {
      const mode = String(b.mode || ''), sub = String(b.sub || '');
      const M = RANK_MODES[mode];
      if (!M) return { status: 400, body: { err: 'Mode inconnu.' } };
      if (sub && !(M.subs ? M.subs.includes(sub) : TRACKS[sub])) return { status: 400, body: { err: 'Carte inconnue.' } };
      return this.ranks.view(u, mode, sub);
    }

    if (method === 'GET' && path === '/api/leaderboard') {
      const track = String(b.track || '');
      if (!TRACKS[track]) return { status: 400, body: { err: 'Circuit inconnu.' } };
      const day = (await this.store.get(`day:${today()}:${track}`)) || [];
      const mine = ((await this.store.get('pb:' + u.id)) || {})[track] || 0;
      const friends = [{ name: u.name, t: mine, me: true }];
      for (const fid of u.friends || []) {
        const f = await this.store.get('user:' + fid), p = (await this.store.get('pb:' + fid)) || {};
        if (f && p[track]) friends.push({ name: f.name, t: p[track] });
      }
      friends.sort((a, b2) => (a.t || 1e9) - (b2.t || 1e9));
      const di = day.findIndex((e) => e.uid === u.id);
      return {
        track, date: today(),
        me: { best: mine, dayRank: di >= 0 ? di + 1 : 0, dayTime: di >= 0 ? day[di].t : 0, dayCount: day.length },
        friends: friends.filter((f) => f.t || f.me),
        daily: day.slice(0, 20).map((e, k) => ({ rank: k + 1, name: e.name, t: e.t, me: e.uid === u.id })),
      };
    }
    return { status: 404, body: { err: 'Introuvable' } };
  }
}

// Profil envoyé par le client : on ne garde que les champs attendus, avec des bornes.
function note(user, n) { user.notes = [...(user.notes || []), { ...n, t: Date.now() }].slice(-20); }
function sanitizeProfile(p) {
  if (!p || typeof p !== 'object') return null;
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length < 32).slice(0, 64) : []);
  const tour = {};
  if (p.tour && typeof p.tour === 'object') for (const [k, v] of Object.entries(p.tour).slice(0, 400)) if (/^[a-z]+\.\d$/.test(k)) tour[k] = Math.max(0, Math.min(3, v | 0));
  const tourL = {};
  if (p.tourL && typeof p.tourL === 'object') for (const l of ['debutant', 'intermediaire', 'expert', 'allstar']) {
    const src = p.tourL[l], o = (tourL[l] = {});
    if (src && typeof src === 'object') for (const [k, v] of Object.entries(src).slice(0, 400)) if (/^[a-z_]+\.\d$/.test(k)) o[k] = Math.max(0, Math.min(3, v | 0));
  }
  const done = {}; // succès mode:niveau (et épreuves du Tour par niveau)
  // aussi les cartes de carrière (cev:mode:niveau:carte) et les voitures de la Course (race:niveau:1..3) : avant elles étaient perdues à la synchro
  if (p.done && typeof p.done === 'object') for (const k of Object.keys(p.done).slice(0, 2000)) if (k.length < 80 && /^[a-z]+(:[a-z0-9_.]+){1,3}$/.test(k)) done[k] = 1;
  const endur = {}; // Endurance en cours, par niveau : circuit suivant + points
  if (p.endur && typeof p.endur === 'object') for (const l of ['debutant', 'intermediaire', 'expert', 'allstar']) {
    const r = p.endur[l]; if (!r || typeof r !== 'object') continue;
    const pts = {}, names = {};
    for (const [id, v] of Object.entries(r.pts || {}).slice(0, 16)) if (/^[a-z0-9]{1,8}$/.test(id)) { pts[id] = Math.max(0, Math.min(1e5, v | 0)); names[id] = String((r.names || {})[id] || '').slice(0, 24); }
    endur[l] = { idx: Math.max(0, Math.min(1000, r.idx | 0)), pts, names };
  }
  const endurOn = {}; // Endurance en ligne de l'hôte : circuit suivant + points par nom
  if (p.endurOn && typeof p.endurOn === 'object') for (const l of ['debutant', 'intermediaire', 'expert', 'allstar']) {
    const r = p.endurOn[l]; if (!r || typeof r !== 'object' || !Array.isArray(r.table)) continue;
    endurOn[l] = { idx: Math.max(0, Math.min(1000, r.idx | 0)), table: r.table.slice(0, 12).map((e) => ({ name: String((e && e.name) || '').slice(0, 16), pts: Math.max(0, Math.min(1e5, (e && e.pts) | 0)) })) };
  }
  const ach = {};
  if (p.ach && typeof p.ach === 'object') for (const k of Object.keys(p.ach).slice(0, 200)) if (/^[a-zA-Z0-9_]{1,32}$/.test(k)) ach[k] = 1; // ids « full_tour_debutant »… (bug 14/12 : refusés, le succès revenait à chaque course)
  return {
    xp: Math.max(0, Math.min(1e8, +p.xp || 0)), credits: Math.max(0, Math.min(1e8, +p.credits || 0)),
    owned: { car: ids(p.owned?.car), track: ids(p.owned?.track), part: ids(p.owned?.part) }, tour, tourL, stats: cleanStats(p.stats), done, ach, custom: cleanCustom(p.custom), endur, endurOn,
  };
}
function cleanStats(st) {
  const out = {};
  if (st && typeof st === 'object') for (const m of ['race', 'elim', 'champ', 'online']) {
    const x = st[m]; if (!x) continue;
    const races = Math.max(0, Math.min(1e6, x.races | 0));
    out[m] = { races, wins: Math.max(0, Math.min(races, x.wins | 0)), podiums: Math.max(0, Math.min(races, x.podiums | 0)) };
  }
  return out;
}
// Garde le meilleur des deux (pas de perte de progression entre deux appareils).
// Nouveau compte : le profil du navigateur (partie en invité) est repris, mais vérifié comme une synchro
// avec une réserve pleine (3 h de jeu) : pas de compte créé avec des millions de crédits tapés dans la console.
function newProfile(raw) { const p = sanitizeProfile(raw); if (!p) return null; return guardProfile(sanitizeProfile({ xp: 0 }), p, { ...CAP, t: Date.now() }); }
// Profil envoyé qui contient l'ère dimensionnelle finie en All Star alors que le compte ne l'a pas (reste du profil de test)
function looksFull(inc, prev) {
  const n = (p) => dimStars(p?.tourL?.allstar);
  return !!inc && n(inc) >= DIM_MAX && n(prev) < DIM_MAX;
}
function mergeProfile(a, b) {
  if (!a) return b; if (!b) return a;
  const tour = { ...a.tour };
  for (const [k, v] of Object.entries(b.tour)) tour[k] = Math.max(tour[k] || 0, v);
  const tourL = {};
  for (const l of new Set([...Object.keys(a.tourL || {}), ...Object.keys(b.tourL || {})])) {
    tourL[l] = { ...((a.tourL || {})[l] || {}) };
    for (const [k, v] of Object.entries((b.tourL || {})[l] || {})) tourL[l][k] = Math.max(tourL[l][k] || 0, v);
  }
  return {
    done: { ...(a.done || {}), ...(b.done || {}) }, ach: { ...(a.ach || {}), ...(b.ach || {}) },
    xp: Math.max(a.xp, b.xp), credits: b.credits, // les crédits suivent le dernier appareil (achats)
    owned: { car: [...new Set([...a.owned.car, ...b.owned.car])], track: [...new Set([...a.owned.track, ...b.owned.track])], part: [...new Set([...(a.owned.part || []), ...(b.owned.part || [])])] }, tour, tourL,
    custom: { ...(a.custom || {}), ...(b.custom || {}) }, // la personnalisation suit le dernier appareil
    endurOn: b.endurOn || a.endurOn || {},
    endur: b.endur || a.endur || {}, // Endurance en cours (sauvegarde après chaque circuit) : le dernier appareil
    stats: Object.fromEntries([...new Set([...Object.keys(a.stats || {}), ...Object.keys(b.stats || {})])].map((m) => [m, ((a.stats || {})[m]?.races || 0) >= ((b.stats || {})[m]?.races || 0) ? a.stats[m] : b.stats[m]])),
  };
}

// Vérifie un jeton Google (connexion « Se connecter avec Google ») auprès de Google.
export async function verifyGoogleToken(credential, clientId, fetchFn = fetch) {
  if (!credential || credential.length > 4096) return null;
  const r = await fetchFn('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) return null;
  const j = await r.json();
  if (j.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(j.iss) || +j.exp * 1000 < Date.now()) return null;
  return { sub: j.sub, email: j.email || '', name: j.given_name || j.name || 'Pilote' };
}
