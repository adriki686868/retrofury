// Toutes les constantes de conduite, une entrée par voiture.
// Unités : mètres, secondes, radians. Régler ici, jamais ailleurs.
import { CAR_PERF } from './carPerf.js';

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
    id: 'mistral', hw: 0.95, hl: 2.2, name: 'Mistral Spyder', style: 'Roadster', color: 0x3a86ff, tour: 'race',
    maxSpeed: 61.5, accel: 24, brake: 48, reverseMax: 14, turnRate: 2.3, highSpeedTurn: 0.4,
    grip: 9.2, driftGrip: 1.8, driftTurn: 1.45, driftRecoverMin: 0.32, driftRecoverMax: 1.7, driftMaxAngle: 0.6,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.52, offroadMax: 0.55, boostMax: 1.3, boostAccel: 23, boostDrain: 0.42,
    gears: 6, stats: { vitesse: 4, acceleration: 4, maniabilite: 5, drift: 4 },
  },
  kodiak: {
    id: 'kodiak', hw: 0.98, hl: 2.1, name: 'Kodiak Rallye', style: 'Tout-terrain', color: 0x8ac926, tour: 'elim',
    maxSpeed: 59, accel: 25, brake: 48, reverseMax: 15, turnRate: 2.25, highSpeedTurn: 0.4,
    grip: 9.0, driftGrip: 2.1, driftTurn: 1.5, driftRecoverMin: 0.35, driftRecoverMax: 1.6, driftMaxAngle: 0.62,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.54, offroadMax: 0.78, snowGrip: 1.45, boostMax: 1.3, boostAccel: 23, boostDrain: 0.43,
    gears: 5, stats: { vitesse: 3, acceleration: 4, maniabilite: 4, drift: 4 },
  },
  phenix: {
    id: 'phenix', hw: 1.02, hl: 2.43, name: 'Phénix X', style: 'Hypercar', color: 0xf72585, tour: 'tt',
    maxSpeed: 65, accel: 25, brake: 50, reverseMax: 14, turnRate: 2.2, highSpeedTurn: 0.44,
    grip: 8.8, driftGrip: 1.7, driftTurn: 1.45, driftRecoverMin: 0.35, driftRecoverMax: 1.9, driftMaxAngle: 0.62,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.56, offroadMax: 0.52, boostMax: 1.32, boostAccel: 24, boostDrain: 0.42,
    gears: 7, stats: { vitesse: 5, acceleration: 4, maniabilite: 4, drift: 4 },
  },
  comete: {
    id: 'comete', hw: 0.98, hl: 2.3, name: 'Comète 77', style: 'Coupé rétro', color: 0xff9f1c, tour: 'champ',
    maxSpeed: 62.5, accel: 23, brake: 46, reverseMax: 14, turnRate: 2.25, highSpeedTurn: 0.42,
    grip: 8.6, driftGrip: 1.55, driftTurn: 1.6, driftRecoverMin: 0.4, driftRecoverMax: 2.0, driftMaxAngle: 0.68,
    driftScrub: 0, driftDrag: 0, driftCharge: 0.62, offroadMax: 0.55, boostMax: 1.32, boostAccel: 22, boostDrain: 0.38,
    gears: 5, stats: { vitesse: 4, acceleration: 4, maniabilite: 4, drift: 5 },
  },
};
// ---- Voitures à débloquer (variantes sur les silhouettes existantes ; modèles définitifs lors du travail graphique) ----
// tier 0..1 : plus la voiture est difficile à obtenir, plus elle est rapide (écart volontairement modéré).
function variant(id, shape, name, style, color, tier, tweak = {}) {
  const b = CARS[shape];
  const t = tier;
  const c = {
    ...b, id, shape, name, style, color,
    maxSpeed: +(b.maxSpeed + 3.5 * t).toFixed(1), accel: +(b.accel + 2.5 * t).toFixed(1), boostAccel: +(b.boostAccel + 1.5 * t).toFixed(1),
    turnRate: +(b.turnRate + 0.12 * t).toFixed(2), grip: +(b.grip + 0.5 * t).toFixed(2), ...tweak,
  };
  const bar = (v, lo, hi) => Math.max(1, Math.min(5, Math.round(1 + 4 * (v - lo) / (hi - lo))));
  c.stats = { vitesse: bar(c.maxSpeed, 56, 68), acceleration: bar(c.accel, 18, 29), maniabilite: bar(c.turnRate, 1.9, 2.6), drift: bar(c.driftCharge, 0.44, 0.64) };
  delete c.tour;
  CARS[id] = c;
}
for (const id of ['solstice', 'tempete', 'lynx', 'mistral', 'kodiak', 'phenix', 'comete']) CARS[id].shape = id;
// Par niveau (achetables avant avec des crédits)
variant('orbite', 'solstice', 'Orbite', 'Sportive affûtée', 0x9b5de5, 0.35);
variant('saphir', 'tempete', 'Saphir GT', 'Grand tourisme', 0x277da1, 0.5);
variant('vortex', 'phenix', 'Vortex', 'Supercar', 0xe63946, 0.65);
// Boutique uniquement (Adrien 15/12 : « originales et utiles, assez rapides ») ; silhouettes existantes, réglages propres
// boutique (15/12, modèles Sketchfab choisis par Adrien) : véhicules de service, proportions réalistes
variant('tournee', 'tempete', 'Tournée H', 'Fourgon de livraison', 0xb8c0c8, 0.6, { hw: 0.98, hl: 2.1 });
variant('taxi90', 'tempete', 'Taxi 90', 'Taxi new-yorkais', 0xf5c400, 0.6, { hl: 2.55 });
variant('corbeau', 'tempete', 'Corbeau 92', 'Van noir', 0x16161a, 0.8, { hw: 1.05, hl: 2.5 });
variant('patrouille', 'tempete', 'Patrouille 80', 'Voiture de police', 0xf2f2f2, 0.9);
variant('intercepteur', 'tempete', 'Intercepteur 96', 'Police sportive', 0x101014, 0.9, { hl: 2.2 });
// Par mode × niveau (Débutant, Intermédiaire, Expert, All Star)
variant('etincelle', 'lynx', 'Étincelle', 'Compacte', 0xffd166, 0.1);
variant('fleche', 'solstice', 'Flèche', 'Sportive', 0x06d6a0, 0.3);
variant('zenith', 'phenix', 'Zénith R', 'Hypercar', 0xf1fa3c, 0.9);
// Compacte vive (Adrien 14/12, copie fidèle sans marque) : modèle Sketchfab CC-BY de tonielpro520 (Crédits)
variant('vivace', 'lynx', 'Vivace 85', 'Petite bombe', 0xc8102e, 0.22);
// Course hors ligne (Adrien 13/12) : 3 voitures par niveau ; modèles Sketchfab CC-BY (D. Zhabotinsky, voir Crédits)
variant('milano', 'lynx', 'Milano 95', 'Citadine', 0x2a9d8f, 0.05);
variant('ace', 'lynx', 'Ace 11', 'Compacte', 0xf4b400, 0.15);
variant('kiri', 'solstice', 'Kiri 86', 'Berline sport', 0xc1121f, 0.3);
variant('asti', 'kodiak', 'Asti Stradale', 'Rallye', 0x8b1e1e, 0.4, { offroadMax: 0.72 });
variant('saba', 'phenix', 'Saba V12', 'Supercar', 0xf2b705, 0.95);
// Élimination, CLM, Fracas (Adrien 13/12) : tiers calés en simulation pour que chaque voiture soit un peu plus rapide que la précédente du mode
variant('colby', 'lynx', 'Colby 80', 'Compacte robuste', 0xf4b400, 0.13);
variant('fairheaven', 'tempete', 'Fairheaven LT', 'Berline lourde', 0x7b1e2b, 0.73);
variant('negotiator', 'tempete', 'Negotiator 80', 'Berline costaude', 0x1f5f3f, 1.02);
variant('duke', 'tempete', 'Duke 69', 'Muscle car', 0x222222, 1.09);
variant('phoenix455', 'phenix', 'Phoenix 455', 'Muscle car', 0x111111, -0.1);
// Heure de pointe (Adrien 14/12) : copies fidèles d'un monospace, d'un petit utilitaire et d'une muscle car, sans logo, noms originaux
variant('tetard', 'lynx', 'Têtard 99', 'Monospace', 0xe8b400, 0.25, { hw: 0.95, hl: 2.0 });
variant('navette', 'tempete', 'Navette 1.5', 'Petit utilitaire', 0x2a7de1, 0.6, { hw: 0.95, hl: 2.0 });
variant('stampede', 'tempete', 'Stampède GT', 'Muscle car', 0xb3121b, 1.15, { hw: 0.98, hl: 2.4 });
variant('kiri94', 'lynx', 'Kiri 94', 'Berline vive', 0x1d5c7a, 0.17);
variant('sanremo', 'lynx', 'Sanremo 70', 'Coupé', 0xd62828, 0.27);
variant('tiara', 'solstice', 'Tiara GT', 'Coupé sport', 0xc1121f, 0.68);
variant('hazer', 'solstice', 'Hazer Turbo', 'Sportive', 0x8d99ae, 0.84);
variant('libeccio', 'mistral', 'Libeccio V6', 'Sportive précise', 0x7a1f4a, 1.07);
variant('bokaroo', 'kodiak', 'Bokaroo 67', 'Tout-terrain', 0x3a9bd9, 0.15, { offroadMax: 0.72 });
variant('lasley', 'lynx', 'Lasley 67', 'Mini', 0x1a1a1a, 0.13);
variant('canyon', 'tempete', 'Canyon Custom', 'Berline lourde', 0x9ad1c0, 0.81);
variant('rancher', 'kodiak', 'Rancher Lifted', 'Pick-up surélevé', 0xf29e1f, 0.46, { offroadMax: 0.72 });
variant('elalamo', 'tempete', 'El Alamo 78', 'Coupé utilitaire', 0x111111, 1.02);
variant('cheetah', 'solstice', 'Cheetah 84', 'Supercar', 0xd90429, 0.87);
variant('exterminator', 'tempete', 'Exterminator', 'Muscle car', 0xd00000, 1.31);
variant('lightbody', 'kodiak', 'Lightbody Lifted', 'Pick-up blindé', 0x14213d, 1.06, { offroadMax: 0.72 });
variant('conquer', 'kodiak', 'Conquer Pickup', 'Pick-up', 0xe9e4d4, 1.27, { offroadMax: 0.72 });
variant('rempart', 'comete', 'Rempart', 'Coupé costaud', 0x8d99ae, 0.1);
variant('belier', 'kodiak', 'Bélier', 'Tout-terrain', 0xbc6c25, 0.3, { offroadMax: 0.72 });
variant('titan', 'tempete', 'Titan X', 'GT lourde', 0x343a40, 0.9);
variant('seconde', 'lynx', 'Seconde', 'Compacte', 0x48cae4, 0.1);
variant('chrono', 'mistral', 'Chrono S', 'Roadster', 0xff70a6, 0.3);
variant('metronome', 'solstice', 'Métronome', 'Sportive précise', 0x80ed99, 0.6);
variant('laurier', 'comete', 'Laurier', 'Coupé rétro', 0x2a9d8f, 0.1);
variant('podium', 'tempete', 'Podium GT', 'Grand tourisme', 0xe9c46a, 0.3);
variant('couronne', 'phenix', 'Couronne', 'Hypercar', 0xffb703, 0.9);
variant('globetrotter', 'kodiak', 'Globe-trotter', 'Rallye', 0x52b788, 0.15, { offroadMax: 0.74 });
variant('escale', 'mistral', 'Escale', 'Roadster', 0x4cc9f0, 0.35);
variant('meridien', 'tempete', 'Méridien', 'Grand tourisme', 0x7209b7, 0.6);
variant('equateur', 'phenix', 'Équateur RS', 'Hypercar', 0xff006e, 1);
variant('marathon', 'comete', 'Marathon', 'Coupé endurant', 0x6c757d, 0.15);
variant('relais', 'solstice', 'Relais', 'Sportive', 0x00b4d8, 0.35);
variant('sentinelle', 'tempete', 'Sentinelle', 'Grand tourisme', 0x2b2d42, 0.6);
variant('infini', 'phenix', 'Infini', 'Hypercar', 0xc77dff, 1);
// Une par pays du Tour du monde
const PAYS = [
  ['riviera', 'comete', 'Riviera 2C', 0x4ea8de], ['vesuvio', 'phenix', 'Vesuvio Stradale', 0xd00000], ['sierra', 'tempete', 'Sierra Seca', 0xf4a261],
  ['brume', 'mistral', 'Brume Sixty', 0x2d6a4f], ['bahn', 'tempete', 'Bahnkreuzer', 0xadb5bd], ['polaris', 'kodiak', 'Fjord Polaris', 0xcaf0f8, { snowGrip: 1.45 }],
  ['scarabee', 'solstice', 'Scarabée Turbo', 0xe9d8a6], ['baobab', 'kodiak', 'Baobab Trail', 0x99582a, { offroadMax: 0.76 }], ['springbok', 'lynx', 'Springbok RS', 0xffb703],
  ['samba', 'solstice', 'Samba Veloz', 0x38b000], ['pampa', 'comete', 'Pampa Gaucha', 0x90e0ef], ['cactus', 'lynx', 'Cactus Loco', 0x70e000],
  ['erable', 'kodiak', 'Érable Nord', 0xc1121f, { snowGrip: 1.4 }], ['kaze', 'lynx', 'Kaze Lumière', 0xf8f9fa], ['jade', 'phenix', 'Dragon de Jade', 0x2a9d8f],
  ['mousson', 'comete', 'Mousson 108', 0xff9e00], ['dingo', 'kodiak', 'Outback Dingo', 0xd4a373, { offroadMax: 0.78 }], ['kiwi', 'mistral', 'Kiwi Volt', 0x80b918],
  ['geysir', 'tempete', 'Geysir Blanc', 0xedf6f9, { snowGrip: 1.4 }], ['liberty', 'tempete', 'Liberty V8', 0x1d3557],
];
export const COUNTRY_CARS = PAYS.map(([id]) => id);
// même ordre que les pays du Tour du monde
const PAYS_NOMS = ['France', 'Italie', 'Espagne', 'Royaume-Uni', 'Allemagne', 'Norvège', 'Égypte', 'Madagascar', 'Afrique du Sud', 'Brésil', 'Argentine', 'Mexique', 'Canada', 'Japon', 'Chine', 'Inde', 'Australie', 'Nouvelle-Zélande', 'Islande', 'États-Unis'];
PAYS.forEach(([id, shape, name, color, tw], i) => variant(id, shape, name, `Voiture ${PAYS_NOMS[i]}`, color, 0.15 + 0.85 * i / 19, tw));
// Monoplace (voulue par Adrien, niveau 20) : la plus rapide sur route, collée au sol, mais pas faite pour le hors-piste ni le drift
variant('fulgur', 'phenix', 'Fulgur Monoplace', 'Monoplace', 0xe10600, 1.25, { grip: 10.6, turnRate: 2.6, highSpeedTurn: 0.5, driftCharge: 0.46, driftMaxAngle: 0.5, offroadMax: 0.4, snowGrip: 0.9 });
variant('apex', 'phenix', 'Apex Légende', 'La voiture ultime', 0xffd700, 1.15);
// Étape spatiale (Adrien 14/12) : voitures futuristes faites en code (src/client/spaceCars.js), roues ou vol
const SPACE = [
  ['selene', 'Sélène R', 'Bolide lunaire', 0xbfe8ff, 1.2, { hw: 1.2, hl: 2.35 }], ['orbiteur', 'Orbiteur 6', 'Rover de course', 0x7fd0ff, 1.25, { hw: 1.2, hl: 2.6, offroadMax: 0.74 }],
  ['rubis', 'Rubis Dune', 'Tout-terrain martien', 0xff7a1f, 1.3, { hw: 1.3, hl: 2.25, offroadMax: 0.8 }], ['fournaise', 'Fournaise', 'Bolide martien', 0xffb030, 1.35, { hw: 1.1, hl: 2.5 }],
  ['halo', 'Halo', 'Voiture volante', 0xffe08a, 1.38, { hw: 1.15, hl: 2.3, hover: true }], ['cassini', 'Cassini', 'Voiture volante', 0xc59bff, 1.42, { hw: 1.15, hl: 2.55, hover: true }],
  ['orage', 'Orage Pourpre', 'Voiture volante', 0xff3fb4, 1.46, { hw: 1.25, hl: 2.4, hover: true }], ['io', 'Io', 'Voiture volante', 0xffd23a, 1.5, { hw: 1.25, hl: 2.6, hover: true }],
  ['nova', 'Nova Absolue', 'La voiture des étoiles', 0xffc860, 1.6, { hw: 1.0, hl: 2.55, hover: true }],
  // Voitures gagnées sur chaque planète (modèles Sketchfab, noms maison)
  ['vespera', 'Vespera', 'Coupé néon lunaire', 0x5fe0ff, 1.3, { hw: 1.0, hl: 2.3 }], ['monolithe', 'Monolithe', 'Bolide martien', 0xff6a2a, 1.4, { hw: 1.05, hl: 2.45 }],
  ['aerolys', 'Aérolys', 'Voiture volante', 0xffe08a, 1.5, { hw: 1.05, hl: 2.4, hover: true }], ['prisme', 'Prisme', 'Voiture volante', 0xc26bff, 1.6, { hw: 1.05, hl: 2.4, hover: true }],
  ['seraphin', 'Séraphin', "Voiture d'antimatière", 0xffd27a, 1.7, { hw: 0.95, hl: 2.7, hover: true }],
];
// Les 9 carrosseries en code (selene … nova) ne servent plus qu'aux IA de l'espace : absentes du garage (aiOnly)
const SPACE_AI_ONLY = ['selene', 'orbiteur', 'rubis', 'fournaise', 'halo', 'cassini', 'orage', 'io', 'nova'];
SPACE.forEach(([id, name, style, color, tier, tw]) => variant(id, 'phenix', name, style, color, tier, { space: true, ...tw, ...(SPACE_AI_ONLY.includes(id) ? { aiOnly: true } : {}) }));
export const SPACE_CAR_IDS = SPACE.map(([id]) => id);
/** Adversaires IA sur les pistes de l'espace : même réglage que d'habitude, mais carrosserie futuriste (roues ou vol). */
export function spaceAiLook(def, i) {
  if (!def || !def.space) return null;
  // Adrien 15/12 : les IA roulent toujours en voitures de l'ère spatiale (en code + modèles des planètes), avec leur gabarit
  const ids = def.dim ? ['seraphin', 'nova', 'prisme', 'aerolys', 'orage', 'halo'] : def.hover ? (def.astre === 'soleil' ? ['nova', 'halo', 'cassini', 'aerolys', 'orage', 'prisme'] : ['halo', 'aerolys', 'cassini', 'orage', 'prisme', 'io'])
    : ['selene', 'vespera', 'orbiteur', 'rubis', 'monolithe', 'fournaise'];
  const id = ids[i % ids.length], c = CARS[id];
  return { id, space: true, hover: !!c.hover, ...(c.hw != null ? { hw: c.hw } : {}), ...(c.hl != null ? { hl: c.hl } : {}) };
}
export const CAR_IDS = []; // rempli en fin de fichier (versions S rangées juste après leur voiture de pays)
// Voitures prises par les adversaires IA : les trois de base.
export const AI_CAR_IDS = ['solstice', 'tempete', 'lynx'];
export const carCfg = (id, color) => ({ ...(CARS[id] || CARS.solstice), ...(color != null ? { color } : {}) });

// Couleurs des adversaires IA.
export const AI_LIVERIES = [0x2ec4b6, 0xffc93c, 0x6a4cff, 0xf72585, 0x3a86ff, 0xff7b00, 0x80ffdb, 0xb5179e, 0xe0e1dd,
  0x06d6a0, 0xef476f, 0x118ab2, 0xffd166, 0x8338ec, 0xfb5607, 0x00f5d4, 0xff006e, 0x9ef01a, 0xc77dff];
// Niveaux des IA (habileté de base ; chaque IA a un petit écart en plus)
export const AI_LEVELS = {
  debutant: { name: 'Débutant', skill: 0.995, reward: 0.7 }, // 0,97 → 0,995 (Adrien 13/12 : Débutant plus dur, ≈ 1:41 à Oktoberfest)
  intermediaire: { name: 'Intermédiaire', skill: 1.02, reward: 1 },
  expert: { name: 'Expert', skill: 1.12, reward: 1.25 },
  allstar: { name: 'All Star', skill: 1.28, reward: 1.5 },
};
// Adrien 15/12 : course contre les IA = 20 voitures (19 IA) ; élimination et Fracas hors ligne gardent 9 IA (les 9 premiers noms)
export const AI_NAMES = ['Nova', 'Brisa', 'Kito', 'Mara', 'Oskar', 'Zéphyr', 'Lina', 'Tao', 'Rocco',
  'Iris', 'Bastien', 'Yuki', 'Selma', 'Dario', 'Ondine', 'Malik', 'Pia', 'Soren', 'Talia'];
export const RACE_AI = 19, OTHER_AI = 9;

// top : vitesse max de référence figée (15/12), pour que recaler une voiture rapide ne change pas le boost de toutes les autres (IA comprises)
export const BOOST_COMP = { max: 0.04, accel: 2.5, top: 71.73 };
// Réglage fin (Adrien 13/12) : écart de « tier » par voiture, calé en simulation pour que, dans chaque mode,
// chaque voiture gagnée soit un peu plus rapide que la précédente.
// Équilibrage 15/12 : recalculé par tools/calibrate.mjs (banc tools/balance.mjs, 12 circuits) pour TOUTES les suites :
// carrières, Heure de pointe, Tour/Championnat/Endurance, voitures de niveau et voitures de pays (France → États-Unis).
// Solstice, Tempête et Lynx (voitures des IA) ne sont jamais recalées.
export const TUNE = { etincelle: -0.06, milano: 0.13, ace: 0.17, fleche: 0.85, kiri: 1.04, asti: 0.85, mistral: 1.14, zenith: -0.38, saba: -0.26, rempart: -1.51, colby: 0.05, fairheaven: 0.2, belier: 0.55, negotiator: 0.74, duke: 0.89, kodiak: 1.64, titan: 1.68, phoenix455: 0.76, seconde: -0.05, kiri94: 0.02, sanremo: 0.05, chrono: 0.05, tiara: 0.65, hazer: 0.74, metronome: 1.36, phenix: 0.54, libeccio: 0.46, bokaroo: -0.27, lasley: 0.05, canyon: 0.13, rancher: 0.38, elalamo: 0.74, cheetah: 0.72, exterminator: 1.03, lightbody: 0.82, conquer: 0.78, tetard: 0.06, navette: 1.3, stampede: 1.5, globetrotter: 0.02, escale: 0.07, meridien: 1.66, equateur: 0, laurier: -1.2, podium: 1.23, comete: 0.17, couronne: 0.09, marathon: -1.24, relais: 0.83, sentinelle: 1.66, infini: 0, vivace: 0.31, orbite: 0.87, saphir: 1.62, vortex: -0.01, riviera: -1.24, vesuvio: -1.16, sierra: 0.73, brume: -0.3, bahn: 0.83, polaris: 0.28, scarabee: 0.6, baobab: 0.38, springbok: 0.28, samba: 0.76, pampa: -0.82, cactus: 0.4, erable: 0.67, kaze: 0.48, jade: -0.5, mousson: -0.58, dingo: 0.92, kiwi: 0.49, geysir: 1.66, liberty: 1.74, fulgur: -0.19, apex: 1.12, tournee: 1.27, taxi90: 1.81, corbeau: 2.04, patrouille: 2.06, intercepteur: 2.15 };
export function tierShift(c, t) {
  c.maxSpeed = +(c.maxSpeed + 3.5 * t).toFixed(2); c.accel = +(c.accel + 2.5 * t).toFixed(2); c.boostAccel = +(c.boostAccel + 1.5 * t).toFixed(2);
  c.turnRate = +(c.turnRate + 0.12 * t).toFixed(3); c.grip = +(c.grip + 0.5 * t).toFixed(3);
}
// Noms choisis par Adrien dans le document récap (12/12)
const RENAME = { fleche: 'Velocidad', laurier: 'Birdie', podium: 'Famillemobile', escale: 'Tangmobile', marathon: 'Reichmobile', riviera: 'Aircrotte Turbo', vesuvio: 'La Terri-fiante', baobab: 'Manahmobile', samba: 'Samba Samba', kaze: 'Microtte GT', apex: 'La flèche' };
for (const [id, n] of Object.entries(RENAME)) if (CARS[id]) CARS[id].name = n;
if (CARS.laurier) CARS.laurier.style = 'Voiture de golf';
if (CARS.apex) CARS.apex.style = 'La voiture ultime';

for (const [id, t] of Object.entries(TUNE)) if (CARS[id]) {
  const c = CARS[id]; tierShift(c, t);
  const bar = (v, lo, hi) => Math.max(1, Math.min(5, Math.round(1 + 4 * (v - lo) / (hi - lo))));
  c.stats = { ...c.stats, vitesse: bar(c.maxSpeed, 56, 68), acceleration: bar(c.accel, 18, 29), maniabilite: bar(c.turnRate, 1.9, 2.6) };
}
// Compensation (Adrien 13/12) : plus une voiture est lente, plus son boost est puissant (vitesse max en boost
// et poussée), sans rattraper les voitures rapides : les voitures de départ ne suffisent pas pour Expert et All Star.
{
  const vs = Object.values(CARS).map((c) => c.maxSpeed), top = BOOST_COMP.top, low = Math.min(...vs);
  for (const c of Object.values(CARS)) {
    const k = Math.max(0, (top - c.maxSpeed) / (top - low || 1)); // 0 = la plus rapide, 1 = la plus lente
    c.boostMax = +((c.boostMax ?? 1.3) + BOOST_COMP.max * k).toFixed(3);
    c.boostAccel = +((c.boostAccel ?? 22) + BOOST_COMP.accel * k).toFixed(2);
  }
}
// Versions S des voitures de pays (voulu par Adrien) : gagnées en finissant le pays en Expert (ou All Star),
// vitesse max relevée d'environ 11 km/h ; le « S » rose est ajouté à l'affichage (sVer).
export const S_CARS = {};
for (const id of COUNTRY_CARS) {
  const b = CARS[id], sid = id + '_s', maxSpeed = +(b.maxSpeed + 3).toFixed(1);
  CARS[sid] = { ...b, id: sid, base: id, sVer: true, maxSpeed, stats: { ...b.stats, vitesse: Math.max(1, Math.min(5, Math.round(1 + 4 * (maxSpeed - 56) / 12))) } };
  S_CARS[sid] = id;
  // Version SX (Adrien 13/12) : gagnée en finissant le pays en All Star, encore +3 m/s (≈ +11 km/h)
  const xid = id + '_sx', xs = +(maxSpeed + 3).toFixed(1);
  CARS[xid] = { ...b, id: xid, base: id, sVer: 'SX', maxSpeed: xs, stats: { ...b.stats, vitesse: Math.max(1, Math.min(5, Math.round(1 + 4 * (xs - 56) / 12))) } };
  S_CARS[xid] = id;
}
for (const id of Object.keys(CARS)) if (!CARS[id].sVer && !CARS[id].aiOnly) { CAR_IDS.push(id); if (CARS[id + '_s']) CAR_IDS.push(id + '_s'); if (CARS[id + '_sx']) CAR_IDS.push(id + '_sx'); }

// 5e caractéristique « Nitro » (Adrien 13/12) : puissance réelle du boost de la voiture,
// = gain de vitesse max en boost + poussée du boost, ramenés sur 1..5 entre la plus faible et la plus forte.
{
  const pw = (c) => ((c.boostMax ?? 1.3) - 1) * 100 + (c.boostAccel ?? 22) * 0.8;
  const all = Object.values(CARS).map(pw), lo = Math.min(...all), hi = Math.max(...all);
  for (const c of Object.values(CARS)) c.stats = { ...(c.stats || {}), nitro: Math.max(1, Math.min(5, Math.round(1 + 4 * (pw(c) - lo) / (hi - lo || 1)))) };
}

// Poids (Adrien 13/12 : chocs réalistes selon le gabarit ET le poids) : empreinte au sol × densité selon le type.
// Un pick-up ou une berline lourde pousse plus qu'il n'est poussé ; une citadine ou une monoplace est chahutée.
{
  const DENS = [[/pick-up|blindé/i, 1.5], [/tout-terrain|rallye|lourde|costaud|muscle|utilitaire/i, 1.18], [/grand tourisme|gt lourde/i, 1.08],
    [/monoplace|golf/i, 0.62], [/mini|citadine/i, 0.85], [/compacte|roadster/i, 0.92]];
  for (const c of Object.values(CARS)) {
    const st = String(c.style || ''), d = (DENS.find(([re]) => re.test(st)) || [0, 1])[1];
    c.mass = Math.round(1350 * d * ((c.hw || 1) * (c.hl || 2.25)) / (0.97 * 2.28));
  }
}

// Voitures des IA figées (équilibrage 15/12, Adrien : « chaque voiture déverrouillée dans l'ordre est meilleure ») :
// les IA gardent ces réglages (chronos des IA et du contre-la-montre inchangés), tandis que la Lynx S et la Tempête GT
// du JOUEUR sont relevées pour être meilleures que la voiture de départ, puis l'une que l'autre (PLAYER_TUNE).
// Drift des IA (Adrien 16/12) : elles driftent pour de vrai, avec un peu plus d'adhérence en glisse qu'un joueur
// (elles ne savent pas doser au contre-braquage) ; sans ça, chaque drift les envoyait dans l'herbe.
// Ne change rien hors drift : les chronos des niveaux restent ceux d'avant.
export const AI_DRIFT_GRIP = 2.5, AI_DRIFT_RECOVER = 0.5;
export const AI_CFG = Object.fromEntries(AI_CAR_IDS.map((id) => [id, { ...CARS[id], stats: { ...CARS[id].stats },
  driftGrip: CARS[id].driftGrip * AI_DRIFT_GRIP, driftRecoverMin: CARS[id].driftRecoverMin * AI_DRIFT_RECOVER, driftRecoverMax: CARS[id].driftRecoverMax * AI_DRIFT_RECOVER }]));
export const aiCarCfg = (id, color) => ({ ...(AI_CFG[id] || AI_CFG.solstice), ...(color != null ? { color } : {}) });
export const PLAYER_TUNE = { lynx: 0.16, tempete: 0.81 }; // recalculé par tools/calibrate.mjs
for (const [id, t] of Object.entries(PLAYER_TUNE)) {
  const c = CARS[id]; tierShift(c, t);
  const bar = (v, lo, hi) => Math.max(1, Math.min(5, Math.round(1 + 4 * (v - lo) / (hi - lo))));
  c.stats = { ...c.stats, vitesse: bar(c.maxSpeed, 56, 68), acceleration: bar(c.accel, 18, 29), maniabilite: bar(c.turnRate, 1.9, 2.6) };
}

// Vitesse max finale de chaque voiture du joueur (équilibrage du 27/12, Adrien : « toutes les voitures doivent servir », et aucune
// voiture du Tour ne doit battre celles des ères). Calculée par tools/calibrate.mjs au banc « bon joueur » ; la Solstice
// (référence) et les voitures des IA (AI_CFG, plus haut) ne bougent pas.
export const TOP_SPEED = { tempete: 65.54, etincelle: 63.45, lynx: 60.21, vivace: 62.7, milano: 63.91, ace: 64.41, asti: 66.52, fleche: 69.25, kiri: 69.49, mistral: 68.27, saba: 73.08, rempart: 65.91, zenith: 72.8, fairheaven: 69.35, colby: 63.96, belier: 65.94, negotiator: 70.46, duke: 70.68, titan: 71.41, kodiak: 67.38, seconde: 63.48, phoenix455: 73.35, sanremo: 64.4, chrono: 67.01, kiri94: 63.97, tiara: 69.65, hazer: 69.75, metronome: 70.52, phenix: 72.81, libeccio: 68.76, bokaroo: 63.69, canyon: 69.34, lasley: 63.96, elalamo: 70.46, rancher: 65.62, cheetah: 69.76, exterminator: 71.2, conquer: 68.1, tetard: 64.26, navette: 71.04, lightbody: 67.61, stampede: 71.72, escale: 67.49, meridien: 72.51, laurier: 66.03, globetrotter: 64.23, equateur: 74.66, podium: 71.01, comete: 69.84, relais: 70.28, marathon: 65.91, couronne: 74.81, sentinelle: 72.51, saphir: 70.47, orbite: 67.65, taxi90: 71.43, infini: 74.66, tournee: 69.84, corbeau: 72.58, vortex: 73.09, intercepteur: 73.25, patrouille: 72.98, fulgur: 74.73, vesuvio: 74.06, sierra: 73.12, riviera: 70.22, brume: 68.67, polaris: 67.78, baobab: 67.8, bahn: 73.15, scarabee: 71.73, springbok: 67.69, pampa: 70.14, erable: 68.43, cactus: 67.82, samba: 71.75, dingo: 68.71, kaze: 68.03, mousson: 70.2, geysir: 72.84, jade: 73.92, liberty: 72.59, kiwi: 69.22, brume_s: 72.97, vesuvio_s: 79.06, riviera_s: 75.07, sierra_s: 77.82, baobab_s: 71.36, bahn_s: 77.24, polaris_s: 71.39, scarabee_s: 75.82, springbok_s: 70.94, samba_s: 75.56, pampa_s: 73.89, erable_s: 71, cactus_s: 70.73, kaze_s: 70.81, mousson_s: 73.67, jade_s: 77.7, dingo_s: 71.45, kiwi_s: 72.27, geysir_s: 75.86, liberty_s: 75.58, sierra_sx: 81.31, vesuvio_sx: 82.48, riviera_sx: 78.54, brume_sx: 75.71, baobab_sx: 73.64, polaris_sx: 74.17, bahn_sx: 80.97, springbok_sx: 73.27, scarabee_sx: 78.86, pampa_sx: 76.49, samba_sx: 78.21, cactus_sx: 73.05, kaze_sx: 73.04, erable_sx: 73.81, jade_sx: 80.04, mousson_sx: 76.05, dingo_sx: 73.04, geysir_sx: 78.36, kiwi_sx: 74.47, monolithe: 79.32, vespera: 79, liberty_sx: 77.9, aerolys: 79.75, prisme: 80.27, seraphin: 80.59, apex: 80.15 };
for (const [id, v] of Object.entries(TOP_SPEED)) CARS[id].maxSpeed = v;
// Barre « Vitesse » du garage : 1 = 56 m/s, 5 = 80 m/s (l'ancienne échelle s'arrêtait à 68 : presque tout était à 5)
for (const c of Object.values(CARS)) c.stats = { ...c.stats, vitesse: Math.max(1, Math.min(5, Math.round(1 + 4 * (c.maxSpeed - 56) / 24))) };

// Carrosseries des IA (Adrien 15/12 : « des voitures différentes, pas toujours les mêmes, qui s'adaptent au niveau »).
// Seule l'apparence change (modèle, gabarit de choc) : la conduite reste celle des 3 voitures d'IA (AI_CFG),
// pour garder les chronos cibles de chaque niveau. Plus le niveau est haut, plus les voitures sont rapides au garage (CAR_PERF).
const LOOK_BANDS = { debutant: [0, 0.4], intermediaire: [0.25, 0.65], expert: [0.55, 0.9], allstar: [0.75, 1] };
export const AI_LOOK_MAX = 6; // modèles différents au plus par course (mémoire graphique), les autres IA en reprennent un avec une autre couleur
let lookPool = null;
export function aiLookPool(level) {
  lookPool = lookPool || CAR_IDS.filter((id) => !CARS[id].space && !CARS[id].hover && !CARS[id].sVer && !CARS[id].aiOnly && CAR_PERF[id] != null).sort((a, b) => CAR_PERF[a] - CAR_PERF[b]);
  const [lo, hi] = LOOK_BANDS[level] || LOOK_BANDS.intermediaire, n = lookPool.length;
  return lookPool.slice(Math.floor(lo * n), Math.ceil(hi * n));
}
/** Une carrosserie par IA, tirée au hasard dans celles du niveau ; la plus forte IA a la voiture la plus rapide du tirage. */
export function aiLooks(level, skills) {
  const pool = aiLookPool(level).slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const pick = pool.slice(0, Math.min(AI_LOOK_MAX, skills.length)).sort((a, b) => CAR_PERF[a] - CAR_PERF[b]);
  const order = skills.map((s, i) => i).sort((a, b) => skills[a] - skills[b]), out = new Array(skills.length);
  order.forEach((ai, r) => { out[ai] = pick[Math.min(pick.length - 1, Math.floor(r * pick.length / skills.length))]; });
  return out;
}
/** Réglage d'une IA : conduite de la voiture d'IA phys, apparence de la voiture look. */
export function aiCfgLook(phys, look, color) {
  const c = { ...aiCarCfg(phys, color) }; c.aiBase = c.id;
  if (!look || !CARS[look] || look === c.id) return c;
  return { ...c, id: look, aiBase: c.id, hw: CARS[look].hw ?? c.hw, hl: CARS[look].hl ?? c.hl };
}
/** Niveau des IA le plus proche d'une habileté (Tour du monde, championnat : on reçoit une habileté, pas un niveau). */
export const levelOfSkill = (s) => Object.keys(AI_LEVELS).reduce((a, k) => (Math.abs(AI_LEVELS[k].skill - s) < Math.abs(AI_LEVELS[a].skill - s) ? k : a), 'intermediaire');
