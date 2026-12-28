// Réglages des sons moteur (garage : « Sons moteur »), lus par engineWorklet.js. bankId = moteur simulé à l'avance
// (assets/sfx/engines), bankGain = son volume ; idle et red sont ceux de la banque. Le reste règle la synthèse directe
// (électrique, ou banque pas encore chargée) et ce qui s'ajoute dans les deux cas : turbo, boîte, pétarades.
// Angles d'allumage en degrés sur un cycle de 720° (2 tours).
// pipes = aller-retour dans chaque ligne d'échappement (ms) ; bank = rangée de chaque allumage.
const even = (n) => Array.from({ length: n }, (_, i) => (720 / n) * i);
const alt = (n) => Array.from({ length: n }, (_, i) => i % 2);

export const ENGINE_SOUNDS = {
  // V8 à vilebrequin croisé : ordre 1-8-4-3-6-5-7-2, rangées G D D G D G G D -> le « glouglou » des muscle cars
  v8: { lope: 0.035, cyl: 8, fire: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], pipes: [3.3, 4.7], refl: -0.58, damp: 0.3, pulse: 1.7, rough: 0.34, imbalance: 0.16,
    body: [[90, 1.3, 0.9], [240, 1.5, 0.5], [650, 2, 0.18]], cut: 2300, drive: 1.7, intake: 0.22, intakeF: 1300, mech: 0.07, crackle: 0.75,
    bankId: 'v8', bankGain: 1.2, idle: 680, red: 6600, gain: 0.57, seed: 81 },
  // V6 à 60° (allumages réguliers, une rangée sur deux) : rauque et nerveux
  v6: { lope: 0.012, cyl: 6, fire: even(6), bank: alt(6), pipes: [2.9, 3.4], refl: -0.52, damp: 0.33, pulse: 1.35, rough: 0.26, imbalance: 0.12,
    body: [[125, 1.2, 0.7], [400, 1.6, 0.45], [1100, 2, 0.16]], cut: 3000, drive: 1.5, intake: 0.3, intakeF: 1600, mech: 0.1, crackle: 0.45,
    bankId: 'v6', bankGain: 0.71, idle: 750, red: 7500, gain: 0.72, seed: 62 },
  // 4 cylindres en ligne turbo : bourdonnement aigu, sifflement du turbo et « pschitt » au lever de pied
  turbo4: { lope: 0.01, cyl: 4, fire: even(4), bank: [0, 0, 0, 0], pipes: [2.5, 2.5], refl: -0.46, damp: 0.38, pulse: 1.15, rough: 0.3, imbalance: 0.1,
    body: [[150, 1.1, 0.6], [500, 1.4, 0.5], [1450, 2, 0.25]], cut: 3300, drive: 1.9, intake: 0.45, intakeF: 2000, mech: 0.14, turbo: 1, crackle: 0.9,
    bankId: 'turbo4', bankGain: 0.8, idle: 800, red: 6800, gain: 0.78, seed: 44 },
  // V12 : douze petites explosions très rapprochées, son lisse qui hurle en haut
  v12: { lope: 0.006, cyl: 12, fire: even(12), bank: alt(12), pipes: [2.3, 2.45], refl: -0.5, damp: 0.4, pulse: 0.95, rough: 0.12, imbalance: 0.06,
    body: [[170, 1, 0.45], [580, 1.3, 0.5], [1750, 1.8, 0.32]], cut: 4800, drive: 1.35, intake: 0.35, intakeF: 2300, mech: 0.12, crackle: 0.3,
    bankId: 'v12', bankGain: 0.73, idle: 900, red: 8700, gain: 0.66, seed: 12 },
  // 6 à plat : collecteurs de longueurs inégales -> râpeux et métallique
  flat6: { lope: 0.015, cyl: 6, fire: even(6), bank: alt(6), pipes: [2.6, 3.7], refl: -0.55, damp: 0.36, pulse: 1.05, rough: 0.22, imbalance: 0.1,
    body: [[145, 1.2, 0.55], [470, 1.5, 0.55], [1380, 2, 0.3]], cut: 4200, drive: 1.65, intake: 0.42, intakeF: 2100, mech: 0.2, crackle: 0.5,
    bankId: 'flat6', bankGain: 1.01, idle: 850, red: 7600, gain: 0.74, seed: 66 },
  // V10 : aigu et rageur
  v10: { lope: 0.008, cyl: 10, fire: even(10), bank: alt(10), pipes: [2.1, 2.3], refl: -0.5, damp: 0.42, pulse: 0.85, rough: 0.18, imbalance: 0.09,
    body: [[200, 1, 0.45], [690, 1.4, 0.55], [2050, 1.8, 0.36]], cut: 5200, drive: 1.75, intake: 0.36, intakeF: 2500, mech: 0.18, crackle: 0.5,
    bankId: 'v10', bankGain: 0.78, idle: 900, red: 8700, gain: 0.61, seed: 10 },
  // Gros diesel 6 cylindres : grave, cliquetis de combustion, turbo qui siffle
  diesel: { lope: 0.012, cyl: 6, fire: even(6), bank: [0, 0, 0, 0, 0, 0], pipes: [5.6, 5.6], refl: -0.6, damp: 0.25, pulse: 2.5, rough: 0.45, imbalance: 0.18, knock: 0.55,
    body: [[70, 1.2, 1], [205, 1.4, 0.6], [580, 1.8, 0.22]], cut: 1500, drive: 2.1, intake: 0.2, intakeF: 1100, mech: 0.05, turbo: 0.8, crackle: 0,
    bankId: 'diesel', bankGain: 0.97, idle: 600, red: 2150, gain: 0.45, seed: 33 },
  // Monoplace : V10 très haut régime, échappements courts, boîte qui siffle
  f1: { lope: 0.004, cyl: 10, fire: even(10), bank: alt(10), pipes: [1.35, 1.4], refl: -0.48, damp: 0.5, pulse: 0.5, rough: 0.1, imbalance: 0.05,
    body: [[300, 1, 0.4], [900, 1.3, 0.6], [2600, 1.6, 0.42]], cut: 7500, drive: 1.5, intake: 0.5, intakeF: 3000, mech: 0.15, whine: 0.35, whineMul: 11, crackle: 0.2,
    bankId: 'f1', bankGain: 0.59, idle: 4200, red: 18500, gain: 0.62, seed: 1 },
  electrique: { elec: true, cyl: 1, fire: [0], bank: [0], pipes: [1, 1], refl: 0, body: [], cut: 9000, drive: 1, intake: 0, mech: 0, whine: 0.6, whineMul: 7, crackle: 0,
    idle: 300, red: 16000, gain: 0.45, seed: 5 },
};

/** Réglages d'un moteur avec le régime propre au modèle (pitch 0,9 à 1,1 : petit moteur = plus aigu). */
export function engineCfg(id, pitch = 1) {
  const b = ENGINE_SOUNDS[id] || ENGINE_SOUNDS.v8;
  return { ...b, id: ENGINE_SOUNDS[id] ? id : 'v8', pitch, idle: b.idle * pitch, red: b.red * pitch, pipes: b.pipes.map((p) => p / pitch), cut: b.cut * Math.sqrt(pitch) };
}
/** Régime réel (tr/min) à partir du régime du jeu (0,28 en bas de rapport, 1 en haut). */
export const realRpm = (cfg, r) => cfg.idle + (cfg.red * 0.94 - cfg.idle) * Math.max(0, Math.min(1.05, (r - 0.12) / 0.88));
