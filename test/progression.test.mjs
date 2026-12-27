import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, xpForLevel, isUnlocked, raceRewards, rewardsForRace } from '../src/shared/progression.js';
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { carCfg } from '../src/shared/cars.js';

test('niveaux et déblocages', () => {
  assert.equal(levelOf(0), 1); assert.equal(levelOf(xpForLevel(2)), 2); assert.equal(levelOf(xpForLevel(6) - 1), 5);
  const p = { xp: 0, credits: 0, owned: { car: [], track: [] } };
  assert.ok(isUnlocked(p, 'car', 'solstice')); assert.ok(!isUnlocked(p, 'car', 'tempete')); assert.ok(!isUnlocked(p, 'track', 'neon'));
  p.owned.track.push('neon'); assert.ok(isUnlocked(p, 'track', 'neon'));
  assert.ok(isUnlocked({ ...p, xp: xpForLevel(6) }, 'track', 'cristal'));
});

test('gains : le premier gagne plus que le dernier, le drift rapporte', () => {
  const a = raceRewards('race', { place: 1, total: 6, finished: true, laps: 3 });
  const b = raceRewards('race', { place: 6, total: 6, finished: true, laps: 3 });
  const c = raceRewards('race', { place: 6, total: 6, finished: true, laps: 3, driftTime: 20 });
  assert.ok(a.xp > b.xp && a.cr > b.cr); assert.ok(c.xp > b.xp);
  assert.ok(a.xp > 300 && a.xp < 700, 'une victoire ≈ un niveau au début : ' + a.xp);
});

test('gains calculés pour une vraie course IA', () => {
  const T = buildTrack(TRACKS.corniche);
  const R = createRace(T, 'race', [0, 1, 2].map((i) => ({ id: 'a' + i, name: 'IA' + i, cfg: carCfg('solstice', i), ai: true, skill: 0.9 })));
  R.laps = 1;
  for (let k = 0; k < 60 * 120 && !R.cars.every((c) => c.finished); k++) stepRace(R, new Map());
  const g = rewardsForRace(R);
  assert.equal(Object.keys(g).length, 3);
  const first = R.cars.find((c) => c.place === 1);
  assert.ok(g[first.id].lines.some((l) => l.label === 'Victoire'));
});

test('Tour Débutant à 100 % : ni La flèche ni Constellation (bug 14/12) ; victoire libre = aucune voiture', async () => {
  const { isUnlocked } = await import('../src/shared/progression.js');
  const { EVENTS, TOUR_LEVELS } = await import('../src/shared/tour.js');
  const { newAchievements } = await import('../src/shared/achievements.js');
  const all = Object.fromEntries(Object.keys(EVENTS).map((id) => [id, 3]));
  const p = { xp: 0, owned: { car: [] }, tour: {}, tourL: { debutant: all }, done: { 'tour:debutant': 1, 'free:elim:debutant': 1, 'free:tt:debutant': 1, 'free:champ:debutant': 1 }, ach: {}, stats: {} };
  assert.equal(isUnlocked(p, 'car', 'globetrotter'), true);
  for (const id of ['apex', 'rempart', 'seconde', 'laurier']) assert.equal(isUnlocked(p, 'car', id), false, id);
  assert.ok(!newAchievements(p).some((a) => a.id === 's240'));
  for (const L of TOUR_LEVELS) p.tourL[L] = all;
  assert.equal(isUnlocked(p, 'car', 'apex'), true);
  assert.ok(newAchievements(p).some((a) => a.id === 's240'));
});

test('équilibrage : tous les crédits suivent CREDIT_RATE (Heure de pointe, bonus de championnat)', async () => {
  const { CREDIT_RATE, champBonus } = await import('../src/shared/progression.js');
  const { RUSH_CREDIT_RATE, rushGain } = await import('../src/shared/rush.js');
  assert.ok(RUSH_CREDIT_RATE > CREDIT_RATE && RUSH_CREDIT_RATE < 1);
  assert.deepEqual(champBonus(1), { xp: 400, cr: Math.round(300 * CREDIT_RATE) });
  assert.equal(champBonus(4), null);
  const g = rushGain({ dist: 9000, near: 10, nearPts: 6000, bestCombo: 4 }, true);
  assert.equal(g.cr, 3 * Math.round(100 * RUSH_CREDIT_RATE));
});

test('voitures de niveau (3), boutique uniquement, voitures gardées par les anciens joueurs (Adrien 15/12)', async () => {
  const { UNLOCKS, isUnlocked, xpForLevel, grandfatherShopCars } = await import('../src/shared/progression.js');
  const { CARS, AI_CFG, aiCarCfg } = await import('../src/shared/cars.js');
  const lv = Object.entries(UNLOCKS.car).filter(([, u]) => u.level > 1).map(([id]) => id);
  assert.deepEqual(lv.sort(), ['lynx', 'tempete', 'vivace']);
  const p = { xp: xpForLevel(30), credits: 0, owned: { car: [], track: [] }, done: { 'mig:shop1': 1 } };
  assert.ok(isUnlocked(p, 'car', 'vivace')); assert.ok(!isUnlocked(p, 'car', 'orbite')); assert.ok(!isUnlocked(p, 'car', 'fulgur'));
  const old = { xp: xpForLevel(13), owned: { car: [], track: [] }, done: {} };
  assert.deepEqual(grandfatherShopCars(old).sort(), ['orbite', 'saphir']);
  assert.deepEqual(grandfatherShopCars(old), []); // une seule fois
  // les IA gardent leurs réglages ; la Tempête du joueur est plus rapide
  assert.ok(CARS.tempete.maxSpeed > AI_CFG.tempete.maxSpeed);
  assert.equal(aiCarCfg('tempete').maxSpeed, AI_CFG.tempete.maxSpeed);
  // La flèche (Apex) : vitesse max au-dessus de la Fulgur
  assert.ok(CARS.apex.maxSpeed > CARS.fulgur.maxSpeed);
});

test('boutique : chaque voiture plus chère est plus rapide (indice du garage), indice pour toutes les voitures', async () => {
  const { UNLOCKS } = await import('../src/shared/progression.js');
  const { CAR_IDS, AI_CFG } = await import('../src/shared/cars.js');
  const { CAR_PERF } = await import('../src/shared/carPerf.js');
  for (const id of CAR_IDS) assert.ok(CAR_PERF[id] > 0, 'indice manquant (node tools/genperf.mjs) : ' + id);
  const shop = Object.entries(UNLOCKS.car).filter(([, u]) => u.price > 0 && u.level == null).sort((a, b) => a[1].price - b[1].price).map(([id]) => id);
  assert.ok(shop.length >= 8);
  for (let i = 1; i < shop.length; i++) assert.ok(CAR_PERF[shop[i]] > CAR_PERF[shop[i - 1]], `${shop[i]} doit battre ${shop[i - 1]}`);
  assert.equal(AI_CFG.lynx.boostAccel, 26.5); // IA inchangées
});

test('Tour sans Championnat (15/12) : 12 étoiles par pays, voiture de pays à 10, anciennes étoiles gardées', async () => {
  const { REGIONS, TOUR_MAX, totalStars } = await import('../src/shared/tour.js');
  const { countryDone, countryFull, COUNTRY_STARS_NEEDED } = await import('../src/shared/progression.js');
  assert.equal(TOUR_MAX, REGIONS.length * 12);
  assert.equal(COUNTRY_STARS_NEEDED, 10);
  const L = (o) => ({ tour: {}, tourL: { debutant: o }, owned: { car: [] }, done: {} });
  assert.equal(countryDone(L({ 'ambre.0': 3, 'ambre.1': 3, 'ambre.2': 3 }), 'ambre'), false);
  assert.equal(countryDone(L({ 'ambre.0': 3, 'ambre.1': 3, 'ambre.2': 3, 'ambre.4': 1 }), 'ambre'), true);
  // ancienne règle remplie avec le Championnat (3 + 3 + 3 + 3 sur 15) : la voiture reste gagnée
  assert.equal(countryDone(L({ 'ambre.0': 3, 'ambre.1': 3, 'ambre.2': 2, 'ambre.3': 3, 'ambre.4': 1 }), 'ambre'), true);
  // mais l'ancien Championnat ne compte ni dans le total ni pour le 100 %
  assert.equal(totalStars({ 'ambre.3': 3, 'ambre.0': 2 }), 2);
  assert.equal(countryFull(L({ 'ambre.0': 3, 'ambre.1': 3, 'ambre.2': 3, 'ambre.3': 3, 'ambre.4': 2 }), 'ambre'), false);
});

test('équilibrage 27/12 : suites en ordre, S et SX au-dessus des voitures de pays, ères au-dessus du Tour, La flèche en tête', async () => {
  const { CARS, CAR_IDS, COUNTRY_CARS, TOP_SPEED, AI_CFG } = await import('../src/shared/cars.js');
  const { CAR_PERF: P } = await import('../src/shared/carPerf.js');
  const { STEP_CARS, RUSH_CARS } = await import('../src/shared/progression.js');
  const v = (ids) => ids.map((id) => P[id]), max = (ids) => Math.max(...v(ids)), min = (ids) => Math.min(...v(ids));
  const up = (ids, tol = 0) => { for (let i = 1; i < ids.length; i++) assert.ok(P[ids[i]] >= P[ids[i - 1]] - tol, `${ids[i]} (${P[ids[i]]}) doit suivre ${ids[i - 1]} (${P[ids[i - 1]]})`); };
  up(['solstice', 'lynx', 'tempete', 'vivace']);
  for (const lv of Object.values(STEP_CARS)) up(Object.values(lv).flat());
  up(Object.values(RUSH_CARS));
  for (const ids of [['globetrotter', 'escale', 'meridien', 'equateur'], ['laurier', 'podium', 'comete', 'couronne'], ['marathon', 'relais', 'sentinelle', 'infini']]) up(ids);
  const s = COUNTRY_CARS.map((id) => id + '_s'), sx = COUNTRY_CARS.map((id) => id + '_sx'), eres = ['vespera', 'monolithe', 'aerolys', 'prisme', 'seraphin'];
  for (const ids of [COUNTRY_CARS, s, sx]) up(ids, 3); // voisins à 1 ou 2 points près : la mesure bouge d'autant
  assert.ok(min(s) > max(COUNTRY_CARS)); assert.ok(min(sx) > max(s));
  up(eres);
  assert.ok(min(eres) > max(CAR_IDS.filter((id) => !CARS[id].space && id !== 'apex')), 'une voiture du Tour bat une voiture des ères');
  assert.ok(P.apex > max(CAR_IDS.filter((id) => id !== 'apex')));
  for (const id of CAR_IDS) if (id !== 'solstice') assert.equal(CARS[id].maxSpeed, TOP_SPEED[id], 'voiture non calée (tools/calibrate.mjs) : ' + id);
  assert.deepEqual([AI_CFG.solstice.maxSpeed, AI_CFG.lynx.maxSpeed], [60, 57.5]); // IA inchangées
});
