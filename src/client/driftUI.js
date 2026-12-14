// Interface du concours de drift : bandeau (manche, pilote, chrono), score en direct avec l'enchaînement,
// panneau de vote (notes 1 à 10 : clic, touches 1-9 et 0, ou gauche/droite + drift pour valider),
// note du passage et classement provisoire. Purement affichage : les notes passent par onVote.
import { RUN_TIME } from '../shared/drift.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const f1 = (v) => (v == null ? '—' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ','));

let el = null, voteSel = 7, voted = new Set(), lastKey = '', onVote = null, curVoter = null;

function ensure() {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'driftHud';
  el.innerHTML = `<div class="dTop"></div><div class="dScore"><b></b><span></span></div><div class="dBoard"></div>
    <div class="dVote" hidden><h3></h3><div class="dNotes"></div><small>Touches 1 à 9 et 0 (= 10) · ← → puis Drift pour valider</small><p class="dWait"></p></div>
    <div class="dCard" hidden></div>`;
  document.body.appendChild(el);
  el.querySelector('.dNotes').innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-v="${i + 1}">${i + 1}</button>`).join('');
  el.querySelector('.dNotes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(+b.dataset.v); });
  addEventListener('keydown', (e) => {
    if (!voteOpen() || e.repeat) return;
    const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (d) { e.preventDefault(); send(+d[1] === 0 ? 10 : +d[1]); }
  });
  return el;
}
const voteOpen = () => el && !el.querySelector('.dVote').hidden && el.dataset.canVote === '1';
function send(v) { if (!onVote || !voteOpen()) return; voteSel = v; voted.add(curVoter); onVote(v, curVoter); }

export function hideDriftHud() { if (el) el.style.display = 'none'; voted.clear(); lastKey = ''; }

/** Navigation manette/clavier dans le vote (appelée par la boucle de jeu avec les appuis du joueur). */
export function driftVoteNav(left, right, ok) {
  if (!voteOpen()) return;
  if (left) voteSel = Math.max(1, voteSel - 1);
  if (right) voteSel = Math.min(10, voteSel + 1);
  if (ok) send(voteSel);
  markSel();
}
function markSel() { for (const b of el.querySelectorAll('.dNotes button')) b.classList.toggle('sel', +b.dataset.v === voteSel); }

/**
 * Met à jour l'interface. V = vue du concours (driftView), names = id -> nom, me = mes identifiants
 * (un seul en ligne et en solo, plusieurs en écran partagé), cb(v, voterId) = envoi d'une note.
 * voterIds : les juges qui votent depuis ce PC (en local : tous ceux qui n'ont pas encore noté).
 */
export function updateDriftHud(V, names, me, cb, voterIds = me) {
  ensure(); el.style.display = ''; onVote = cb;
  const name = (id) => esc(names[id] || '?');
  const mine = me.includes(V.id);
  el.querySelector('.dTop').innerHTML = `<span>Manche ${Math.min(V.rd + 1, V.rds)} / ${V.rds}</span><b>${mine && me.length === 1 ? 'À toi de drifter !' : name(V.id)}</b>`
    + `<span class="num">${V.ph === 'run' ? f1(Math.max(0, V.pt)) + ' s' : V.ph === 'intro' ? 'Prépare-toi' : V.ph === 'vote' ? 'Notes' : ''}</span>`;
  // Score en direct (pendant le passage) ou score final du passage
  const sc = el.querySelector('.dScore');
  const showScore = V.ph === 'run' || V.ph === 'vote';
  sc.style.display = showScore ? '' : 'none';
  if (showScore) {
    sc.querySelector('b').textContent = String(V.ph === 'vote' && V.cur ? V.cur.pts : V.pts);
    sc.querySelector('span').textContent = V.ph === 'run' ? (V.cb > 1.05 ? `enchaînement ×${f1(V.cb)}` : 'drifte pour marquer') : `note auto ${f1(V.cur?.auto)} / 10`;
    sc.classList.toggle('hot', V.ph === 'run' && V.cb > 2);
  }
  // Barre de temps du passage
  el.style.setProperty('--dRun', V.ph === 'run' ? (Math.max(0, V.pt) / RUN_TIME).toFixed(3) : V.ph === 'intro' ? 1 : 0);
  // Vote
  const vb = el.querySelector('.dVote');
  const key = V.ph + ':' + V.rd + ':' + V.tn;
  if (key !== lastKey) { lastKey = key; voted.clear(); voteSel = 7; }
  for (const id of V.nv || []) voted.add(id);
  const canVote = V.ph === 'vote' && voterIds.some((id) => id !== V.id && !voted.has(id));
  vb.hidden = V.ph !== 'vote';
  el.dataset.canVote = canVote ? '1' : '0';
  if (V.ph === 'vote') {
    const who = voterIds.find((id) => id !== V.id && !voted.has(id)); curVoter = who;
    vb.querySelector('h3').innerHTML = canVote ? `${me.length > 1 ? name(who) + ', note' : 'Note'} le drift de ${name(V.id)}` : mine ? 'Les autres notent ton drift…' : 'Note envoyée ✓';
    vb.querySelector('.dNotes').style.display = canVote ? '' : 'none';
    vb.querySelector('small').style.display = canVote ? '' : 'none';
    vb.querySelector('.dWait').textContent = `${(V.nv || []).length} note${(V.nv || []).length > 1 ? 's' : ''} reçue${(V.nv || []).length > 1 ? 's' : ''} · ${Math.max(0, Math.ceil(V.pt))} s`;
    markSel();
  }
  // Note du passage
  const card = el.querySelector('.dCard');
  card.hidden = V.ph !== 'show' || !V.last;
  if (!card.hidden) {
    const L = V.last;
    card.innerHTML = `<small>${name(L.id)}</small><b>${f1(L.total)}<i> / 10</i></b>`
      + `<span>${L.vote != null ? `Juges ${f1(L.vote)} (${L.n} note${L.n > 1 ? 's' : ''}) · ` : ''}Auto ${f1(L.auto)} · ${L.pts} pts</span>`
      + `<span>Angle max ${L.maxAng}° · ${L.maxSpd} km/h · ${f1(L.slide)} s en glisse${L.hits ? ` · ${L.hits} choc${L.hits > 1 ? 's' : ''}` : ''}</span>`;
  }
  // Classement provisoire (meilleure manche)
  const rows = Object.entries(V.best || {}).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
  el.querySelector('.dBoard').innerHTML = rows.length > 1 || V.rds > 1 ? `<div class="lbl">Meilleure note</div>` + rows.map(([id, v], i) =>
    `<div class="${me.includes(id) ? 'me' : ''} ${id === V.id ? 'on' : ''}"><span class="num">${i + 1}</span><span>${name(id)}</span><span class="num">${f1(v)}</span></div>`).join('') : '';
}
