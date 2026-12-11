// Toutes les constantes de conduite, une entrée par voiture.
// Unités : mètres, secondes, radians. Régler ici, jamais ailleurs.

export const CARS = {
  solstice: {
    id: 'solstice',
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
    driftCharge: 0.3,    // jauge de boost gagnée par seconde de drift bien glissé (0..1)
    offroadMax: 0.55,    // vitesse max hors piste (fraction)
    boostMax: 1.3,       // vitesse max en boost (fraction)
    boostAccel: 22,
    boostDrain: 0.42,    // jauge consommée par seconde (remplie par les drifts et les cristaux)
    gears: 6,
    stats: { vitesse: 4, acceleration: 4, maniabilite: 4, drift: 3 },
  },
};

// Couleurs des adversaires IA (même modèle, livrées différentes pour ce prototype).
export const AI_LIVERIES = [0x2ec4b6, 0xffc93c, 0x6a4cff, 0xf72585, 0x3a86ff];
export const AI_NAMES = ['Nova', 'Brisa', 'Kito', 'Mara', 'Oskar'];
