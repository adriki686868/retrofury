import { TOUR_CARS, modeStars } from './tour.js';
// Progression : XP, niveaux, crédits et déblocages. Logique pure, partagée client/serveur.
// Les gains en ligne sont calculés par le serveur à partir de la course qu'il a simulée.

// Seuil d'XP pour atteindre le niveau n : 300 * n * (n - 1)  (niv 2 = 600, niv 3 = 1800, niv 6 = 9000)
export const xpForLevel = (n) => 300 * n * (n - 1);
export function levelOf(xp) { let n = 1; while (xp >= xpForLevel(n + 1)) n++; return n; }

// Chaque voiture et circuit : débloqué automatiquement au niveau indiqué, ou achetable avant avec des crédits.
export const UNLOCKS = {
  car: { solstice: { level: 1, price: 0 }, lynx: { level: 3, price: 2500 }, tempete: { level: 5, price: 4500 } },
  track: { corniche: { level: 1, price: 0 }, autobahn: { level: 1, price: 0 }, neon: { level: 2, price: 1200 }, givre: { level: 4, price: 2800 }, cristal: { level: 6, price: 4200 } },
};

export function isUnlocked(profile, kind, id) {
  if (kind === 'car') { // voitures du Tour du monde : seulement avec les étoiles de leur mode
    const tc = Object.entries(TOUR_CARS).find(([, v]) => v.car === id);
    if (tc) return modeStars(profile.tour, tc[0]) >= tc[1].stars;
  }
  const u = UNLOCKS[kind][id];
  if (!u) return true;
  return levelOf(profile.xp) >= u.level || (profile.owned?.[kind] || []).includes(id);
}

// Gains de fin de course pour une voiture. entry : { place, total, finished, out, best, fastest, driftTime, laps }
export function raceRewards(mode, e) {
  const lines = [];
  const add = (label, xp, cr) => { if (xp || cr) lines.push({ label, xp: Math.round(xp), cr: Math.round(cr) }); };
  const n = Math.max(2, e.total);
  const rank = (n - e.place) / (n - 1); // 1 pour le premier, 0 pour le dernier
  if (mode === 'elim') {
    add('Participation', 60, 40);
    add(e.place === 1 ? 'Dernier survivant' : `Classement : ${e.place}e`, 80 + 320 * rank, 60 + 240 * rank);
  } else {
    add('Participation', 60 + 15 * e.laps, 40 + 10 * e.laps);
    if (e.finished) add(e.place === 1 ? 'Victoire' : `Arrivée : ${e.place}e`, (60 + 240 * rank) * (0.7 + 0.1 * e.laps), (50 + 200 * rank) * (0.7 + 0.1 * e.laps));
  }
  if (e.fastest) add('Meilleur tour de la course', 60, 50);
  const d = Math.min(60, e.driftTime || 0);
  if (d >= 2) add(`Drift : ${d.toFixed(0)} s`, d * 4, d * 3);
  return { lines, xp: lines.reduce((s, l) => s + l.xp, 0), cr: lines.reduce((s, l) => s + l.cr, 0) };
}

// Gains d'un tour en contre-la-montre (donnés à chaque tour terminé).
export function lapRewards(isPersonalBest) {
  const lines = [{ label: 'Tour bouclé', xp: 30, cr: 20 }];
  if (isPersonalBest) lines.push({ label: 'Record personnel', xp: 80, cr: 60 });
  return { lines, xp: lines.reduce((s, l) => s + l.xp, 0), cr: lines.reduce((s, l) => s + l.cr, 0) };
}

// Résultats d'une course terminée -> gains pour chaque voiture (par id).
export function rewardsForRace(R) {
  const total = R.cars.length;
  let fastId = null, fast = Infinity;
  for (const c of R.cars) for (const t of c.lapTimes) if (t < fast) { fast = t; fastId = c.id; }
  const out = {};
  for (const c of R.cars) {
    out[c.id] = raceRewards(R.mode === 'elim' ? 'elim' : 'race', {
      place: c.place, total, finished: c.finished && !c.out, out: c.out, fastest: c.id === fastId,
      driftTime: c.driftTime || 0, laps: R.mode === 'elim' ? total - 1 : R.laps,
    });
    // Niveau des IA : gains multipliés (moins en Débutant, plus en Expert et All Star)
    const lv = R.aiLevel, g = out[c.id];
    if (lv && lv.reward !== 1 && total > 1) {
      const dx = Math.round(g.xp * (lv.reward - 1)), dc = Math.round(g.cr * (lv.reward - 1));
      g.lines.push({ label: `Niveau des IA : ${lv.name}`, xp: dx, cr: dc }); g.xp += dx; g.cr += dc;
    }
  }
  return out;
}
