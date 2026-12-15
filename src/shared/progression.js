import { REGIONS, COUNTRY_LIST, bestTour, EVENTS, TOUR_LEVELS, OLD_CHAMP_ID } from './tour.js';
import { COUNTRY_CARS } from './cars.js';
import { ASTRES, SPACE_CAR_OF, astreStars } from './space.js';
import { DESTS, DIM_CAR_OF } from './dim.js';
// Progression : XP, niveaux, crédits et déblocages. Logique pure, partagée client/serveur.
// Les gains en ligne sont calculés par le serveur à partir de la course qu'il a simulée.

// Seuil d'XP pour atteindre le niveau n : 300 * n * (n - 1)  (niv 2 = 600, niv 3 = 1800, niv 6 = 9000)
export const xpForLevel = (n) => 300 * n * (n - 1);
export function levelOf(xp) { let n = 1; while (xp >= xpForLevel(n + 1)) n++; return n; }

// Niveaux de difficulté (identifiants des niveaux des IA, sans le dire au joueur)
export const LEVEL_IDS = ['debutant', 'intermediaire', 'expert', 'allstar'];
export const LEVEL_NAMES = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert', allstar: 'All Star' };
const MODE_CARS = {
  race: ['etincelle', 'fleche', 'mistral', 'zenith'],
  elim: ['rempart', 'belier', 'kodiak', 'titan'],
  tt: ['seconde', 'chrono', 'metronome', 'phenix'],
  champ: ['laurier', 'podium', 'comete', 'couronne'],
  tour: ['globetrotter', 'escale', 'meridien', 'equateur'],
  endur: ['marathon', 'relais', 'sentinelle', 'infini'],
};
const MODE_LABEL = { race: 'Course', elim: 'Élimination', tt: 'Contre-la-montre', champ: 'Championnat', endur: 'Endurance', fracas: 'Fracas' };
export const MODE_DONE_TEXT = {
  race: 'Gagne une course', elim: 'Sois le dernier survivant d’une élimination', tt: 'Décroche l’or en contre-la-montre',
  champ: 'Gagne un championnat', tour: 'Finis le Tour du monde à 100 %', endur: 'Gagne une endurance',
};
// Voitures : niveau / achat, ou condition (done = mode:niveau, country = pays du Tour, final = toutes les autres).
export const UNLOCKS = {
  car: {
    // Adrien 15/12 : 3 voitures de niveau seulement (gagnées au niveau, pas achetables) ; les autres = boutique uniquement,
    // et plus fortes. oldLevel = ancien niveau de déblocage : ceux qui l'avaient déjà atteint gardent la voiture (profile.js).
    solstice: { level: 1, price: 0 }, lynx: { level: 3 }, tempete: { level: 5 }, vivace: { level: 6 },
    // Prix 15/12 (Adrien) : ≈ 120 crédits par course → de ≈ 15 à ≈ 125 courses ; chaque voiture plus chère est plus rapide.
    orbite: { price: 2000, oldLevel: 8 }, tournee: { price: 3000 }, saphir: { price: 4500, oldLevel: 12 }, taxi90: { price: 6000 },
    vortex: { price: 8000, oldLevel: 16 }, corbeau: { price: 9500 }, patrouille: { price: 11000 }, intercepteur: { price: 13000 }, fulgur: { price: 15000, oldLevel: 20 },
  },
  track: { corniche: { level: 1, price: 0 }, autobahn: { level: 1, price: 0 }, neon: { level: 2, price: 1200 }, givre: { level: 4, price: 2800 }, cristal: { level: 6, price: 4200 }, oktoberfest: { level: 3, price: 2000 }, pyramides: { level: 5, price: 3500 }, carnaval: { level: 7, price: 5000 }, fjord: { level: 9, price: 6500 } },
};
for (const [m, ids] of Object.entries(MODE_CARS)) ids.forEach((id, i) => { UNLOCKS.car[id] = { done: `${m}:${LEVEL_IDS[i]}` }; });
// Course (Adrien 13/12) : 3 voitures par niveau (3 niveaux), gagnées à la 7e, 14e et 20e épreuve réussie.
// alt = ancienne condition : une voiture déjà gagnée n'est jamais reprise.
export const COURSE_CARS = { debutant: ['etincelle', 'milano', 'ace'], intermediaire: ['fleche', 'kiri', 'asti'], expert: ['mistral', 'zenith', 'saba'] };
// Élimination, Contre-la-montre, Fracas : même principe (3 voitures par niveau, à 7/14/20 épreuves) ; modèles Sketchfab CC-BY (Crédits)
export const STEP_CARS = {
  race: COURSE_CARS,
  elim: { debutant: ['rempart', 'colby', 'fairheaven'], intermediaire: ['belier', 'negotiator', 'duke'], expert: ['kodiak', 'titan', 'phoenix455'] },
  tt: { debutant: ['seconde', 'kiri94', 'sanremo'], intermediaire: ['chrono', 'tiara', 'hazer'], expert: ['metronome', 'phenix', 'libeccio'] },
  fracas: { debutant: ['bokaroo', 'lasley', 'canyon'], intermediaire: ['rancher', 'elalamo', 'cheetah'], expert: ['exterminator', 'lightbody', 'conquer'] },
};
for (const [m, lv] of Object.entries(STEP_CARS)) for (const [L, ids] of Object.entries(lv)) ids.forEach((id, k) => { if (id) UNLOCKS.car[id] = { done: `${m}:${L}:${k + 1}`, alt: UNLOCKS.car[id]?.done }; });
// Heure de pointe (Adrien 14/12) : 1 voiture par niveau, gagnée à 20 épreuves sur 20 (copies fidèles, sans logo ; modèles Sketchfab CC-BY)
export const RUSH_CARS = { debutant: 'tetard', intermediaire: 'navette', expert: 'stampede' };
for (const [L, id] of Object.entries(RUSH_CARS)) UNLOCKS.car[id] = { done: `rush:${L}` };
COUNTRY_CARS.forEach((id, i) => { UNLOCKS.car[id] = { country: COUNTRY_LIST[i][0] }; });
COUNTRY_CARS.forEach((id, i) => { UNLOCKS.car[id + '_s'] = { countryS: COUNTRY_LIST[i][0] }; UNLOCKS.car[id + '_sx'] = { countrySX: COUNTRY_LIST[i][0] }; });
UNLOCKS.car.apex = { final: true };
// Étape spatiale : 1re voiture de l'astre à 9 étoiles sur 15, 2e à 15 sur 15 (meilleur résultat tous niveaux)
export const SPACE_STARS_NEEDED = [6];
for (const [a, ids] of Object.entries(SPACE_CAR_OF)) ids.forEach((id, k) => { if (id) UNLOCKS.car[id] = { astre: a, k }; });
// Ère dimensionnelle : le glisseur d'une destination se gagne en battant son gardien (tous niveaux confondus)
for (const [d, id] of Object.entries(DIM_CAR_OF)) UNLOCKS.car[id] = { dest: d };
const guardBeaten = (profile, d) => { const D = DESTS.find((x) => x.id === d), B = bestTour(profile), ev = D && D.events.find((e) => e.duel && !e.reflet); return !!ev && (B[ev.id] || 0) >= 3; };
const astreBest = (profile, a) => { const A = ASTRES.find((x) => x.id === a), B = bestTour(profile); return A ? astreStars(B, A) : 0; };

// Tour du monde : la voiture d'un pays se gagne avec au moins 10 étoiles sur 12 dans ce pays ; 12/12 = pays à 100 %.
// (15/12 : l'épreuve Championnat est retirée du Tour ; avant, 12 sur 15. Les étoiles déjà prises dans l'ancien Championnat
// comptent encore pour ces seuils, pour que personne ne perde une voiture de pays déjà gagnée.)
// La flèche (Adrien 14/12 : la gagner en finissant le Tour Débutant était un bug) = le Tour à 100 % dans les 4 niveaux.
export const COUNTRY_STARS_NEEDED = 10;
const countryStars = (r, get) => r.events.reduce((s, e) => s + Math.min(3, get(e.id) || 0), 0);
const countryStarsOld = (r, get) => countryStars(r, get) + Math.min(3, get(OLD_CHAMP_ID(r.id)) || 0); // seuils seulement
export const countryStarsOf = (profile, countryId) => { const r = REGIONS.find((x) => x.id === countryId), B = bestTour(profile); return r ? countryStars(r, (id) => B[id]) : 0; };
export const countryDone = (profile, countryId) => { const r = REGIONS.find((x) => x.id === countryId), B = bestTour(profile); return !!r && countryStarsOld(r, (id) => B[id]) >= COUNTRY_STARS_NEEDED; };
export const countryFull = (profile, countryId) => { const r = REGIONS.find((x) => x.id === countryId); return !!r && countryStarsOf(profile, countryId) >= r.events.length * 3; };
// Version SX : 10 étoiles sur 12 dans le pays en All Star.
export const countryDoneAllstar = (profile, countryId) => {
  const r = REGIONS.find((x) => x.id === countryId), L = (profile.tourL || {}).allstar || {};
  return !!r && countryStarsOld(r, (id) => L[id]) >= COUNTRY_STARS_NEEDED;
};
// Version S : 10 étoiles sur 12 dans le pays en Expert ou All Star (meilleur des deux par épreuve).
export const countryDoneExpert = (profile, countryId) => {
  const r = REGIONS.find((x) => x.id === countryId), L = profile.tourL || {};
  return !!r && countryStarsOld(r, (id) => Math.max((L.expert || {})[id] || 0, (L.allstar || {})[id] || 0)) >= COUNTRY_STARS_NEEDED;
};
/** Niveau du Tour fini à 100 % : 3 étoiles sur chaque épreuve, à CE niveau. */
export const tourLevelFull = (profile, L) => Object.keys(EVENTS).every((id) => (((profile.tourL || {})[L] || {})[id] || 0) >= 3);
export const tourFull = (profile) => TOUR_LEVELS.every((L) => tourLevelFull(profile, L));

export function isUnlocked(profile, kind, id) {
  const u = UNLOCKS[kind][id];
  if (!u) return true;
  if ((profile.owned?.[kind] || []).includes(id)) return true;
  if (u.done) return !!profile.done?.[u.done] || (!!u.alt && !!profile.done?.[u.alt]);
  if (u.country) return countryDone(profile, u.country);
  if (u.countryS) return countryDoneExpert(profile, u.countryS);
  if (u.countrySX) return countryDoneAllstar(profile, u.countrySX);
  if (u.final) return tourFull(profile);
  if (u.astre) return astreBest(profile, u.astre) >= SPACE_STARS_NEEDED[u.k];
  if (u.dest) return guardBeaten(profile, u.dest);
  if (u.level == null) return false; // boutique uniquement
  return levelOf(profile.xp) >= u.level;
}
// Texte affiché à côté d'une voiture verrouillée.
export function unlockHint(kind, id) {
  const u = UNLOCKS[kind][id];
  if (!u) return '';
  if (u.done && u.done.split(':').length === 3) { const [m, l, k] = u.done.split(':'); return `Réussis ${[7, 14, 20][k - 1]} épreuves du niveau ${LEVEL_NAMES[l]} en ${MODE_LABEL[m]}.`; }
  if (u.done && u.done.startsWith('rush:')) return `Réussis les 20 épreuves du niveau ${LEVEL_NAMES[u.done.split(':')[1]]} en Heure de pointe.`;
  if (u.done && u.done.startsWith('champ:')) return `Gagne les 2 coupes du niveau ${LEVEL_NAMES[u.done.split(':')[1]]} en Championnat.`;
  if (u.done && u.done.startsWith('endur:')) return `Gagne l’Endurance du niveau ${LEVEL_NAMES[u.done.split(':')[1]]}.`;
  if (u.done) { const [m, l] = u.done.split(':'); return m === 'tour' ? `${MODE_DONE_TEXT[m]} en ${LEVEL_NAMES[l]} (3 étoiles sur chaque épreuve).` : `Réussis les 6 cartes du niveau ${LEVEL_NAMES[l]} en ${MODE_LABEL[m]}.`; }
  // Harmonisation 15/12 : même tournure pour la voiture du pays et ses versions S / SX (S = Expert OU All Star, cf. countryDoneExpert)
  const pays = (id) => COUNTRY_LIST.find((c) => c[0] === id)[2];
  if (u.countryS) return `Tour du monde, ${pays(u.countryS)} : ${COUNTRY_STARS_NEEDED} étoiles sur 12 en Expert ou All Star.`;
  if (u.countrySX) return `Tour du monde, ${pays(u.countrySX)} : ${COUNTRY_STARS_NEEDED} étoiles sur 12 en All Star.`;
  if (u.country) return `Tour du monde, ${pays(u.country)} : ${COUNTRY_STARS_NEEDED} étoiles sur 12 (tous niveaux confondus).`;
  if (u.dest) { const D = DESTS.find((x) => x.id === u.dest), g = D.events.find((e) => e.duel && !e.reflet).guard; return `Ère dimensionnelle, ${D.name} : bats le gardien ${g.name} en duel.`; }
  if (u.astre) return `Étape spatiale : prends ${SPACE_STARS_NEEDED[u.k]} étoiles sur 9 sur ${ASTRES.find((x) => x.id === u.astre).name}.`;
  if (u.final) return 'Finis le Tour du monde à 100 % dans les 4 niveaux (Débutant, Intermédiaire, Expert et All Star).';
  if (u.level == null) return `En vente à la boutique : ${u.price.toLocaleString('fr-FR')} crédits.`;
  return u.price > 0 ? `Niveau ${u.level}, ou ${u.price.toLocaleString('fr-FR')} crédits.` : `Atteins le niveau ${u.level}.`;
}

// Crédits gagnés en course divisés par ~3 (Adrien, 13/12 : « on gagne beaucoup trop de crédits »).
export const CREDIT_RATE = 0.3;
// Gains de fin de course pour une voiture. entry : { place, total, finished, out, best, fastest, driftTime, laps }
export function raceRewards(mode, e) {
  const lines = [];
  const add = (label, xp, cr) => { if (xp || cr) lines.push({ label, xp: Math.round(xp), cr: Math.round(cr * CREDIT_RATE) }); };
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

// Bonus de fin de Championnat / Endurance (podium), partagé hors ligne et en ligne.
// Équilibrage 15/12 : les crédits suivent CREDIT_RATE comme tous les autres gains (le bonus avait été oublié lors du ÷3).
const CHAMP_BONUS = [[400, 300], [250, 180], [150, 100]];
export function champBonus(place) { const b = CHAMP_BONUS[place - 1]; return b ? { xp: b[0], cr: Math.round(b[1] * CREDIT_RATE) } : null; }

/** Voitures passées en boutique uniquement le 15/12 : rendues à ceux qui avaient déjà atteint leur ancien niveau (une seule fois). */
export function grandfatherShopCars(p) {
  if (!p || (p.done || {})['mig:shop1']) return [];
  p.done = p.done || {}; p.owned = p.owned || { car: [], track: [] }; p.owned.car = p.owned.car || [];
  const got = Object.entries(UNLOCKS.car).filter(([id, u]) => u.oldLevel && levelOf(p.xp || 0) >= u.oldLevel && !p.owned.car.includes(id)).map(([id]) => id);
  p.owned.car.push(...got); p.done['mig:shop1'] = 1;
  return got;
}

// Gains d'un tour en contre-la-montre (donnés à chaque tour terminé).
export function lapRewards(isPersonalBest) {
  const lines = [{ label: 'Tour bouclé', xp: 30, cr: Math.round(20 * CREDIT_RATE) }];
  if (isPersonalBest) lines.push({ label: 'Record personnel', xp: 80, cr: Math.round(60 * CREDIT_RATE) });
  return { lines, xp: lines.reduce((s, l) => s + l.xp, 0), cr: lines.reduce((s, l) => s + l.cr, 0) };
}

// Résultats d'une course terminée -> gains pour chaque voiture (par id).
// Concours de drift : participation selon le nombre de passages, place (s'il y a des adversaires) et meilleure note
export function driftRewards(R) {
  const out = {}, total = R.cars.length, n = Math.max(2, total);
  for (const c of R.cars) {
    const lines = [], add = (label, xp, cr) => { if (xp || cr) lines.push({ label, xp: Math.round(xp), cr: Math.round(cr * CREDIT_RATE) }); };
    const runs = (R.drift.runs[c.id] || []).filter((r) => !r.skip), best = runs.reduce((b, r) => (!b || r.total > b.total ? r : b), null);
    add(`Passages : ${runs.length}`, 40 * runs.length, 25 * runs.length);
    if (total > 1) { const rank = (n - c.place) / (n - 1); add(c.place === 1 ? 'Concours gagné' : `Concours : ${c.place}e`, 60 + 240 * rank, 50 + 200 * rank); }
    if (best && best.total > 0) add(`Meilleure note : ${best.total.toFixed(1).replace('.', ',')} / 10`, 25 * best.total, 20 * best.total);
    out[c.id] = { lines, xp: lines.reduce((s, l) => s + l.xp, 0), cr: lines.reduce((s, l) => s + l.cr, 0) };
  }
  return out;
}
export function rewardsForRace(R) {
  if (R.drift) return driftRewards(R);
  const total = R.cars.length;
  let fastId = null, fast = Infinity;
  for (const c of R.cars) for (const t of c.lapTimes) if (t < fast) { fast = t; fastId = c.id; }
  const out = {};
  for (const c of R.cars) {
    out[c.id] = raceRewards(R.mode === 'elim' ? 'elim' : 'race', {
      place: c.place, total, finished: c.finished && !c.out, out: c.out, fastest: c.id === fastId,
      driftTime: c.driftTime || 0, laps: R.mode === 'elim' ? total - 1 : R.laps,
    });
    if (c.takedowns) { const g0 = out[c.id]; g0.lines.push({ label: `Takedowns : ${c.takedowns}`, xp: 40 * c.takedowns, cr: Math.round(30 * CREDIT_RATE) * c.takedowns }); g0.xp += 40 * c.takedowns; g0.cr += Math.round(30 * CREDIT_RATE) * c.takedowns; }
    // Niveau des IA : gains multipliés (moins en Débutant, plus en Expert et All Star)
    const lv = R.aiLevel, g = out[c.id];
    if (lv && lv.reward !== 1 && total > 1) {
      const dx = Math.round(g.xp * (lv.reward - 1)), dc = Math.round(g.cr * (lv.reward - 1));
      g.lines.push({ label: `Niveau des IA : ${lv.name}`, xp: dx, cr: dc }); g.xp += dx; g.cr += dc;
    }
  }
  return out;
}
