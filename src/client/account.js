// Compte joueur côté navigateur : session gardée (jeton dans le navigateur), appels à l'API /api/.
import * as prof from './profile.js';

const TOKEN_KEY = 'retrofury.token';
// « Rester connecté » : jeton gardé dans le navigateur ; sinon seulement jusqu'à la fermeture de l'onglet.
let token = (() => { try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } })();
let remember = true;
export const setRemember = (v) => { remember = !!v; };
export const getToken = () => token;
export const account = { user: null }; // { id, name, email, google }

export async function api(method, path, body) {
  const opt = { method, headers: {} };
  if (token) opt.headers.Authorization = 'Bearer ' + token;
  let url = path;
  if (body && method === 'GET') url += '?' + new URLSearchParams(body);
  else if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  try {
    const r = await fetch(url, opt);
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && token && !path.includes('login')) { setToken(''); account.user = null; }
    return r.ok ? j : { err: j.err || `Serveur indisponible (${r.status})` };
  } catch { return { err: 'Serveur injoignable. Vérifie ta connexion.' }; }
}
const setToken = (t) => {
  token = t;
  try { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t); } catch {}
};

// Profil : envoyé au serveur (fusion « meilleur des deux ») peu après chaque changement.
let pushTimer = null;
function pushProfile() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => { const r = await api('PUT', '/api/profile', { profile: prof.profile }); if (r.profile) prof.replaceProfile(r.profile); }, 800);
}
/** Envoi immédiat (récompense donnée par le serveur : trophée et crédits reviennent avec la réponse). */
export const pushProfileNow = () => { if (account.user) pushProfile(); };
async function signedIn(r) {
  setToken(r.token); account.user = r.user;
  // La progression de ce navigateur (invité) est fusionnée dans le compte.
  const m = await api('PUT', '/api/profile', { profile: prof.profile });
  if (m.profile) prof.replaceProfile(m.profile);
  prof.setSaveHook(pushProfile);
  startHeartbeat();
  return { ok: true, recovery: r.recovery };
}

export const isLoggedIn = () => !!account.user;
export async function restore() {
  if (!token) return false;
  const r = await api('GET', '/api/me');
  if (!r.user) return false;
  account.user = r.user;
  if (r.user.profile) { const m = await api('PUT', '/api/profile', { profile: prof.profile }); if (m.profile) prof.replaceProfile(m.profile); }
  prof.setSaveHook(pushProfile);
  startHeartbeat();
  return true;
}
export async function register(name, email, password) {
  const r = await api('POST', '/api/register', { name, email, password, profile: prof.profile });
  return r.token ? signedIn(r) : r;
}
export async function login(loginId, password) {
  const r = await api('POST', '/api/login', { login: loginId, password });
  return r.token ? signedIn(r) : r;
}
export async function loginGoogle(credential) {
  const r = await api('POST', '/api/google', { credential, profile: prof.profile });
  return r.token ? signedIn(r) : r;
}
export async function recover(loginId, code, password) {
  const r = await api('POST', '/api/recover', { login: loginId, code, password });
  if (!r.recovery) return r;
  const l = await login(loginId, password);
  return l.ok ? { ok: true, recovery: r.recovery } : l;
}
export async function changePassword(old, password) { return api('POST', '/api/password', { old, password }); }
export async function rename(name) {
  const r = await api('POST', '/api/rename', { name });
  if (r.user) account.user = { ...account.user, ...r.user };
  return r;
}
export const exportData = () => api('GET', '/api/export');
export async function deleteAccount(secret) {
  const r = await api('POST', '/api/delete', { password: secret, confirm: secret });
  if (r.ok) { setToken(''); account.user = null; prof.setSaveHook(null); stopHeartbeat(); }
  return r;
}
export async function newRecovery() { return api('POST', '/api/recovery'); }
export async function logout() {
  await api('POST', '/api/logout');
  setToken(''); account.user = null; prof.setSaveHook(null); stopHeartbeat();
}

// Présence « en ligne » pour les amis
let hb = null;
// Notifications : interrogées toutes les 30 s (sert aussi de signal « en ligne », périmé après 90 s côté serveur),
// et tout de suite quand on revient sur l'onglet. Avant : 5 s = 720 requêtes/h par joueur, le quota Cloudflare gratuit fondait.
let onNotify = null;
export const setNotifyHandler = (fn) => { onNotify = fn; };
// Ce que je fais en ce moment (mode, carte…), montré à mes amis : fourni par main.js
let actOf = null;
export const setActivityProvider = (fn) => { actOf = fn; };
async function poll() {
  if (document.hidden || !account.user) return;
  let a = null; try { a = actOf && actOf(); } catch {}
  const r = await api('GET', '/api/notify', a ? { a: JSON.stringify(a) } : undefined);
  if (!r.err && onNotify) onNotify(r);
}
export const NOTIFY_MS = 30000;
let lastPoll = 0;
const pollSoon = () => { if (Date.now() - lastPoll > 3000) { lastPoll = Date.now(); poll(); } };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && hb) pollSoon(); });
function startHeartbeat() { stopHeartbeat(); pollSoon(); hb = setInterval(() => { lastPoll = Date.now(); poll(); }, NOTIFY_MS); }
function stopHeartbeat() { clearInterval(hb); hb = null; }

export const friends = () => api('GET', '/api/friends');
export const addFriend = (name) => api('POST', '/api/friends/add', { name });
export const watchFriend = (name) => api('POST', '/api/watch', { name });
export const removeFriend = (name) => api('POST', '/api/friends/remove', { name });
export const acceptFriend = (name) => api('POST', '/api/friends/accept', { name });
export const declineFriend = (name) => api('POST', '/api/friends/decline', { name });
export const invite = (name, code) => api('POST', '/api/invite', { name, code });
export const leaderboard = (track) => api('GET', '/api/leaderboard', { track });
export const defiBoard = () => api('GET', '/api/defi');
export const defiTime = (time, week) => api('POST', '/api/defi', { time, week });
export const defiTop = () => api('GET', '/api/defi/top');
export function submitLap(track, time, mode) { if (account.user) api('POST', '/api/laptime', { track, time, mode }); }
// Classements permanents : score d'Heure de pointe (sub = niveau) ou de concours de drift (sub = circuit)
export function submitScore(mode, sub, v) { if (account.user && v > 0) api('POST', '/api/score', { mode, sub, v }); }
export const ranks = (mode, sub = '') => api('GET', '/api/ranks', sub ? { mode, sub } : { mode });
export const config = () => api('GET', '/api/config');
