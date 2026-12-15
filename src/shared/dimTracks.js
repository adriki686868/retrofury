// Ère dimensionnelle (Adrien 15/12) : circuit d'essai des nouvelles mécaniques (vrille, murs, plafond, failles, antimatière).
// Caché : visible dans le choix des circuits seulement avec #debug ou localStorage retrofury.dim = 1.
import { roundedPoly } from './track.js';
import { DIM_GEN_TRACKS } from './dimGen.js';

export const DIM_TEST_ID = 'x_faille_essai';
export const DIM_TRACKS = {
  [DIM_TEST_ID]: {
    id: DIM_TEST_ID, name: 'Faille d\'essai', region: 'Ère dimensionnelle', astre: 'faille', dim: true, space: true, hover: true,
    tourOnly: true, theme: 'space', width: 22, grassWidth: 6, edge: 'wall', laps: 3, scale: 0.85, speedMul: 1.45, weather: 'clear', flat: true,
    points: roundedPoly([[0, 0], [0, 900], [300, 1150], [700, 1150], [950, 900], [950, 450], [700, 300], [950, 100], [950, -250], [600, -400], [250, -300]],
      [70, 90, 80, 80, 90, 60, 60, 90, 90, 80, 80]),
    // Vrille complète sur la grande ligne droite, mur à gauche, passage au plafond
    twist: [[0.04, 0.18, Math.PI * 2, 'vrille'], [0.466, 0.547, Math.PI / 2, 'mur'], [0.847, 0.912, Math.PI, 'mur']],
    // Failles : [entrée, sortie, décalage latéral, rayon] — la 2e ressort juste avant un virage (risquée)
    portals: [[0.30, 0.392, 6, 4], [0.70, 0.764, -6, 4]],
    pickups: [[0.01, -4], [0.01, 4], [0.4, 0], [0.58, -4], [0.58, 4], [0.8, 0]],
    anti: [[0.215, -5], [0.24, 0], [0.265, 5], [0.635, -4], [0.66, 4], [0.93, -5], [0.95, 0], [0.97, 5]],
    da: { neon: 0xc47bff, neon2: 0x45f0ff, lamp: 0xe8d0ff, wet: 0.3, night: true },
  },
  ...DIM_GEN_TRACKS,
};
// Temps tordu : un puits par tour sur chaque circuit de l'Horizon Noir, placé hors vrilles et failles, avant l'univers miroir.
// Le puits allonge le tour d'environ 4,5 % : DIM_REF (dimGen.js) et TT_FLOOR (ttRef.js) de ces 3 cartes relevés d'autant (×1,044 / ×1,049 / ×1,049)
// — à refaire si gendim.mjs ou genttref.mjs sont relancés.
const WARP = { d_disque_d_accretion: [[0.55, 0.64]], d_lentille: [[0.68, 0.76]], d_singularite: [[0.67, 0.755]] };
for (const [id, w] of Object.entries(WARP)) if (DIM_TRACKS[id]) DIM_TRACKS[id] = { ...DIM_TRACKS[id], warp: w };
export { DIM_REF, DIM_MAPS } from './dimGen.js';
