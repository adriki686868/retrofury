// Toutes les constantes de conduite, une entrée par voiture.
// Unités : mètres, secondes, radians. Régler ici, jamais ailleurs.

export const CARS = {
  solstice: {
    id: 'solstice', hw: 0.97, hl: 2.28, // demi-largeur / demi-longueur pour les collisions
    name: 'Solstice R',
    style: 'Sportive moderne',
    color: 0xff5a3c,
    maxSpeed: 60,        // m/s en ligne droite (≈ 216 km/h)
    accel: 22,           // m/s² à bas régime
    brake: 46,
    reverseMax: 14,
    turnRate: 2.15,      // rad/s à vitesse moyenne
    highSpeedTurn: 0.42, // perte de braquage à vitesse max (0 = aucune)
    grip: 8.5,           // vitesse d'amortissement du glissement latéral (adhérence)
    driftGrip: 1.7,      // adhérence pendant un drift
    driftTurn: 1.4,      // braquage supplémentaire en drift
    driftRecoverMin: 0.35, // durée (s) de glisse après un drift, à basse vitesse
    driftRecoverMax: 1.8,  // durée (s) de glisse après un drift, à vitesse max (proportionnelle entre les deux)
    driftMaxAngle: 0.6,  // angle de drift maximal (rad, ≈ 35°)
    driftScrub: 0,       // perte de vitesse due à la glisse (0 : le drift ne freine pas)
    driftDrag: 0,        // inutilisé : le drift conserve la vitesse d'entrée, sans la dépasser
    driftCharge: 0.5,    // jauge de boost gagnée par seconde de drift bien glissé (0..1)
    offroadMax: 0.55,    // vitesse max hors piste (fraction) : l'herbe ralentit fort
    boostMax: 1.3,       // vitesse max en boost (fraction)
    boostAccel: 22,
    boostDrain: 0.42,    // jauge consommée par seconde (remplie par les drifts et les cristaux)
    gears: 6,
    stats: { vitesse: 4, acceleration: 4, maniabilite: 4, drift: 3 },
  },
  tempete: {
    id: 'tempete', hw: 1.0, hl: 2.5, // demi-largeur / demi-longueur pour les collisions
    name: 'Tempête GT',
    style: 'Grand tourisme',
    color: 0x2ec4b6,
    maxSpeed: 63, accel: 19, brake: 42, reverseMax: 13,
    turnRate: 1.95, highSpeedTurn: 0.4,
    grip: 7.6, driftGrip: 1.45, driftTurn: 1.5,
    driftRecoverMin: 0.4, driftRecoverMax: 2.0, driftMaxAngle: 0.66,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.58,
    offroadMax: 0.53, boostMax: 1.28, boostAccel: 20, boostDrain: 0.4,
    gears: 6,
    stats: { vitesse: 5, acceleration: 3, maniabilite: 3, drift: 5 },
  },
  lynx: {
    id: 'lynx', hw: 0.93, hl: 2.0, // demi-largeur / demi-longueur pour les collisions
    name: 'Lynx S',
    style: 'Compacte nerveuse',
    color: 0xffc93c,
    maxSpeed: 57.5, accel: 27, brake: 50, reverseMax: 15,
    turnRate: 2.45, highSpeedTurn: 0.38,
    grip: 9.8, driftGrip: 2.0, driftTurn: 1.3,
    driftRecoverMin: 0.3, driftRecoverMax: 1.5, driftMaxAngle: 0.55,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.46,
    offroadMax: 0.58, boostMax: 1.33, boostAccel: 24, boostDrain: 0.45,
    gears: 5,
    stats: { vitesse: 3, acceleration: 5, maniabilite: 5, drift: 3 },
  },
  // ---- Voitures exclusives au Tour du monde (une par mode) ----
  mistral: {
    id: 'mistral', hw: 0.95, hl: 2.2, // demi-largeur / demi-longueur pour les collisions name: 'Mistral Spyder', style: 'Roadster · Tour du monde, courses', color: 0x3a86ff, tour: 'race',
    maxSpeed: 61.5, accel: 24, brake: 48, reverseMax: 14, turnRate: 2.3, highSpeedTurn: 0.4,
    grip: 9.2, driftGrip: 1.8, driftTurn: 1.45, driftRecoverMin: 0.32, driftRecoverMax: 1.7, driftMaxAngle: 0.6,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.52, offroadMax: 0.55, boostMax: 1.3, boostAccel: 23, boostDrain: 0.42,
    gears: 6, stats: { vitesse: 4, acceleration: 4, maniabilite: 5, drift: 4 },
  },
  kodiak: {
    id: 'kodiak', hw: 0.98, hl: 2.1, // demi-largeur / demi-longueur pour les collisions name: 'Kodiak Rallye', style: 'Tout-terrain · Tour du monde, élimination', color: 0x8ac926, tour: 'elim',
    maxSpeed: 59, accel: 25, brake: 48, reverseMax: 15, turnRate: 2.25, highSpeedTurn: 0.4,
    grip: 9.0, driftGrip: 2.1, driftTurn: 1.5, driftRecoverMin: 0.35, driftRecoverMax: 1.6, driftMaxAngle: 0.62,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.54, offroadMax: 0.78, snowGrip: 1.45, boostMax: 1.3, boostAccel: 23, boostDrain: 0.43,
    gears: 5, stats: { vitesse: 3, acceleration: 4, maniabilite: 4, drift: 4 },
  },
  phenix: {
    id: 'phenix', hw: 1.02, hl: 2.43, // demi-largeur / demi-longueur pour les collisions name: 'Phénix X', style: 'Hypercar · Tour du monde, contre-la-montre', color: 0xf72585, tour: 'tt',
    maxSpeed: 65, accel: 25, brake: 50, reverseMax: 14, turnRate: 2.2, highSpeedTurn: 0.44,
    grip: 8.8, driftGrip: 1.7, driftTurn: 1.45, driftRecoverMin: 0.35, driftRecoverMax: 1.9, driftMaxAngle: 0.62,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.56, offroadMax: 0.52, boostMax: 1.32, boostAccel: 24, boostDrain: 0.42,
    gears: 7, stats: { vitesse: 5, acceleration: 4, maniabilite: 4, drift: 4 },
  },
  comete: {
    id: 'comete', hw: 0.98, hl: 2.3, // demi-largeur / demi-longueur pour les collisions name: 'Comète 77', style: 'Coupé rétro · Tour du monde, championnats', color: 0xff9f1c, tour: 'champ',
    maxSpeed: 62.5, accel: 23, brake: 46, reverseMax: 14, turnRate: 2.25, highSpeedTurn: 0.42,
    grip: 8.6, driftGrip: 1.55, driftTurn: 1.6, driftRecoverMin: 0.4, driftRecoverMax: 2.0, driftMaxAngle: 0.68,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.62, offroadMax: 0.55, boostMax: 1.32, boostAccel: 22, boostDrain: 0.38,
    gears: 5, stats: { vitesse: 4, acceleration: 4, maniabilite: 4, drift: 5 },
  },
};
export const CAR_IDS = Object.keys(CARS);
// Voitures prises par les adversaires IA (pas les exclusives du Tour).
export const AI_CAR_IDS = CAR_IDS.filter((id) => !CARS[id].tour);
export const carCfg = (id, color) => ({ ...(CARS[id] || CARS.solstice), ...(color != null ? { color } : {}) });

// Couleurs des adversaires IA.
export const AI_LIVERIES = [0x2ec4b6, 0xffc93c, 0x6a4cff, 0xf72585, 0x3a86ff];
// Niveaux des IA (habileté de base ; chaque IA a un petit écart en plus)
export const AI_LEVELS = {
  debutant: { name: 'Débutant', skill: 0.8, reward: 0.7 },
  intermediaire: { name: 'Intermédiaire', skill: 0.88, reward: 1 },
  expert: { name: 'Expert', skill: 0.95, reward: 1.25 },
  allstar: { name: 'All Star', skill: 1.0, reward: 1.5 },
};
export const AI_NAMES = ['Nova', 'Brisa', 'Kito', 'Mara', 'Oskar'];
