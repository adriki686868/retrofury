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
    driftKeep: 0.8,      // part du glissement reconvertie en vitesse (garde l'élan)
    driftRecoverMin: 0.35, // durée (s) de glisse après un drift, à basse vitesse
    driftRecoverMax: 1.8,  // durée (s) de glisse après un drift, à vitesse max (proportionnelle entre les deux)
    driftExitKeep: 0.9,  // part du glissement reconvertie en vitesse pendant la sortie de drift
    driftDrag: 0.02,     // freinage pendant un drift
    offroadMax: 0.55,    // vitesse max hors piste (fraction)
    boostMax: 1.3,       // vitesse max en boost (fraction)
    boostAccel: 22,
    boostDrain: 0.42,    // jauge consommée par seconde
    gears: 6,
    stats: { vitesse: 4, acceleration: 4, maniabilite: 4, drift: 3 },
  },
};

// Couleurs des adversaires IA (même modèle, livrées différentes pour ce prototype).
export const AI_LIVERIES = [0x2ec4b6, 0xffc93c, 0x6a4cff, 0xf72585, 0x3a86ff];
export const AI_NAMES = ['Nova', 'Brisa', 'Kito', 'Mara', 'Oskar'];
