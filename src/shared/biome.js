// Décor propre à chaque pays du Tour : végétation, couleurs du sol, style des villes.
// Les circuits hors Tour gardent le décor d'origine (biome par défaut).
import { REGIONS } from './tour.js';
import { TREE_MODELS, COUNTRY_TREES } from './credits.js';

export const REGION_OF = {};
// tous les circuits du pays (le 4e n'était relié au pays que par l'ancienne épreuve Championnat du Tour)
for (const r of REGIONS) for (const t of [...r.maps.map((m) => m.track), ...r.events.flatMap((e) => [e.track, ...(e.tracks || [])])]) if (t && !REGION_OF[t]) REGION_OF[t] = r.id;

// grass : 4 teintes du sol ; tuft : touffes ; hill : collines ; tree : arbre de bord de route (modèle 3D) ; bush : arbre/cactus intérieur
const G = {
  med:    { grass: [0x9db552, 0xa3b956, 0x95ad4c, 0xadbf5e], tuft: [0x8aa244, 0x9cae4e, 0x7f963c], hill: 0x8fa452 },
  dry:    { grass: [0xb8b46a, 0xc0b870, 0xb0aa62, 0xc6be78], tuft: [0xa8a25a, 0xbab06a, 0x9a944e], hill: 0xa8a066 },
  lush:   { grass: [0x5fa840, 0x66ad44, 0x58a03c, 0x6fb24a], tuft: [0x4f9a36, 0x5ca63e, 0x478f30], hill: 0x5a9a40 },
  temper: { grass: [0x78ac44, 0x7eb048, 0x72a640, 0x86b64e], tuft: [0x6aa03a, 0x76a842, 0x5e9634], hill: 0x6e9e44 },
  savane: { grass: [0xc8b060, 0xceb666, 0xc0a858, 0xd4bc6e], tuft: [0xb89e50, 0xc6aa5a, 0xa89048], hill: 0xb09a5a },
  moss:   { grass: [0x7a8a62, 0x80906a, 0x72825a, 0x889872], tuft: [0x6a7a54, 0x74845e, 0x60704c], hill: 0x6f7d5c },
};
// Un biome UNIQUE par pays (Adrien 13/12) : sol, touffes et collines propres. g = groupe de base OU [herbe, colline, touffe?]
const sh = (h, k) => { const r = Math.min(255, Math.round(((h >> 16) & 255) * k)), g = Math.min(255, Math.round(((h >> 8) & 255) * k)), b = Math.min(255, Math.round((h & 255) * k)); return (r << 16) | (g << 8) | b; };
const P = (grass, hill, tuft = sh(grass, 0.86)) => ({ grass: [grass, sh(grass, 1.04), sh(grass, 0.95), sh(grass, 1.09)], tuft: [tuft, sh(tuft, 1.08), sh(tuft, 0.9)], hill });
const B = (g, tree, bush, extra = {}) => ({ ...(Array.isArray(g) ? P(...g) : G[g]), tree, bush, ...extra });
// house : style des maisons du pays (cohérence voulue par Adrien 13/12 : pas de maisons modernes en Égypte,
// favelas à Rio…). 'eu' = maisons pastel à toit en pointe (modèle 3D Meshy), les autres sont faites en code.
export const BIOMES = {
  ambre: B([0x9cb85a, 0x8ea858], 'cypres', 'arbre', { house: 'eu' }),
  italie: B([0xacb262, 0x8c9a52], 'cypres', 'arbre', { house: 'med' }),
  espagne: B([0xc4b274, 0xb89862], 'palmier', 'arbre', { house: 'med' }),
  royaumeuni: B([0x4f9e48, 0x4a8a44], 'arbre', 'arbre', { house: 'brick' }),
  allemagne: B([0x5e9440, 0x3c6a38], 'arbre', 'arbre', { house: 'eu' }), // sapin.glb est enneigé : réservé aux cartes froides
  boreal: B([0x6f8a66, 0x5c7260], 'sapin', 'sapin', { house: 'nordic' }),
  egypte: B([0xd2b87a, 0xc6a466], 'palmier', 'rocher', { house: 'mud' }) /* pas de cactus en Égypte (plante d'Amérique) */,
  madagascar: B([0x86a448, 0x9a5e3a, 0xa8603c], 'palmier', 'arbre', { house: 'malagasy' }),
  afriquesud: B([0xc8b060, 0xa89458], 'arbre', 'arbre', { treeFlat: true, house: 'cape' }),
  bresil: B([0x3fa03c, 0x2e8838], 'palmier', 'arbre', { house: 'favela' }),
  argentine: B([0xa8b87a, 0x96a070], 'arbre', 'arbre', { house: 'med' }),
  mexique: B([0xb4a25a, 0x9e8650], 'palmier', 'cactus', { house: 'adobe' }),
  canada: B([0x6a9c54, 0x56824a], 'sapin', 'sapin', { house: 'nordic' }),
  lumiere: B([0x88ba52, 0x6a9a48], 'arbre', 'arbre', { blossom: true, house: 'japan' }),
  chine: B([0x6aae6c, 0x4c8e5c], 'arbre', 'arbre', { house: 'chinese' }),
  inde: B([0x9aa852, 0x86884a], 'palmier', 'arbre', { house: 'indian' }),
  australie: B([0xc89c58, 0xac7646], 'arbre', 'arbre', { treeFlat: true, house: 'aussie' }),
  nz: B([0x58b050, 0x3c9244], 'arbre', 'arbre', { house: 'aussie' }),
  islande: B([0x7a8a62, 0x5a6052], null, 'rocher', { house: 'nordic' }),
  final: B([0xbcae6a, 0xa68e5e], 'palmier', 'cactus', { house: 'eu' }),
};
// Style des villes : vieille ville européenne (immeubles bas, façades crème, toits d'ardoise) ou néon moderne
const OLD_TOWN = new Set(['w_route_des_chateaux', 'w_colisee_express', 'w_canaux_de_venise', 'w_ramblas_de_minuit', 'w_plaza_flamenca', 'w_brouillard_de_londres', 'w_docks_de_liverpool', 'w_berlin_neon', 'w_vieux_quebec', 'w_tango_de_buenos_aires', 'w_bazar_du_caire', 'w_bazar_de_delhi']);
export const PARIS = 'w_route_des_chateaux';

// Favelas seulement à Rio : la jungle et les chutes ont des maisons rurales
const HOUSE_OF = { w_chutes_d_iguacu: 'med', l_circuit_de_l_amazonie: 'malagasy' };
export function biomeFor(def) {
  const reg = REGION_OF[def.id] || def.biome;
  const b = (reg && BIOMES[reg]) || null;
  const ct = reg && COUNTRY_TREES[reg], tm = (k) => (k && TREE_MODELS[k]) || null;
  // ctree / cbush : modèle d'arbre propre au pays (repli sur l'arbre générique s'il n'est pas encore téléchargé)
  const own = ct ? { ctree: tm(ct.tree), cbush: 'bush' in ct ? tm(ct.bush) : tm(ct.tree), tree: (b && b.tree) || 'arbre' } : {};
  return { region: reg || null, ...(b || {}), ...own, ...(HOUSE_OF[def.id.replace(/_inv$/, '')] ? { house: HOUSE_OF[def.id.replace(/_inv$/, '')] } : {}), oldTown: OLD_TOWN.has(def.id), paris: def.id === PARIS };
}

// Villes : chaque carte a son style d'immeubles et des enseignes dans la langue du pays
const CITY = {
  w_route_des_chateaux: ['paris', ['CAFÉ', 'BOULANGERIE', 'BISTROT', 'HÔTEL', 'BRASSERIE']],
  w_brouillard_de_londres: ['old', ['PUB', 'THEATRE', 'TEA ROOM', 'HOTEL']],
  w_docks_de_liverpool: ['old', ['PUB', 'DOCKS', 'FISH & CHIPS', 'HOTEL']],
  w_berlin_neon: ['old', ['BIER', 'KNEIPE', 'U-BAHN', 'IMBISS']],
  w_vieux_quebec: ['old', ['CAFÉ', 'DÉPANNEUR', 'ÉPICERIE', 'POUTINE']],
  w_colisee_express: ['tile', ['TRATTORIA', 'GELATO', 'CAFFÈ', 'PIZZERIA']],
  w_canaux_de_venise: ['tile', ['GELATO', 'OSTERIA', 'VAPORETTO', 'CAFFÈ']],
  w_ramblas_de_minuit: ['tile', ['TAPAS', 'BAR', 'FARMACIA', 'HOSTAL']],
  w_plaza_flamenca: ['tile', ['TAPAS', 'FLAMENCO', 'BAR', 'CAFÉ']],
  w_tango_de_buenos_aires: ['color', ['PARRILLA', 'TANGO', 'CAFÉ', 'MILONGA']],
  w_dia_de_los_muertos: ['color', ['TAQUERÍA', 'CANTINA', 'MERCADO', 'MEZCAL']],
  carnaval: ['color', ['SAMBA', 'LANCHONETE', 'BAR', 'AÇAÍ']],
  carnaval_inv: ['color', ['SAMBA', 'LANCHONETE', 'BAR', 'AÇAÍ']],
  w_bazar_du_caire: ['bazaar', ['سوق', 'قهوة', 'فندق', 'مطعم']],
  w_bazar_de_delhi: ['bazaar', ['चाय', 'बाज़ार', 'होटल', 'मसाला']],
  w_palais_de_marbre: ['bazaar', ['चाय', 'होटल', 'मिठाई', 'बाज़ार']],
  w_tsingy_de_pierre: ['bazaar', ['HOTELY', 'TSENA', 'CAFÉ', 'LEMURIA']],
  w_manhattan: ['tower', ['HOTEL', 'DINER', 'PIZZA', 'DELI', 'BROADWAY']],
  w_las_vegas_strip: ['tower', ['CASINO', 'JACKPOT', 'HOTEL', 'WEDDING', 'POKER']],
  w_shanghai_de_nuit: ['tower', ['上海', '饭店', '银行', '茶馆', '龙']],
  w_carrefour_de_tokyo: ['tower', ['東京', 'ラーメン', '寿司', 'カラオケ', '居酒屋']],
  c_labyrinthe_des_lanternes: ['chinaold', ['茶馆', '饭店', '灯笼', '龙']],
  c_circuit_imperial: ['chinaold', ['茶馆', '饭店', '宫', '龙']],
  neon: ['neon', ['ラーメン', '寿司', 'カラオケ', 'ネオン']],
  neon_inv: ['neon', ['ラーメン', '寿司', 'カラオケ', 'ネオン']],
};
// Circuits de carrière : style de ville selon le pays de leur décor (cohérence)
const CITY_OF_REGION = {
  ambre: ['paris', ['CAFÉ', 'BOULANGERIE', 'BISTROT', 'HÔTEL']], italie: ['tile', ['TRATTORIA', 'GELATO', 'CAFFÈ', 'PIZZERIA']],
  espagne: ['tile', ['TAPAS', 'BAR', 'FARMACIA', 'HOSTAL']], royaumeuni: ['old', ['PUB', 'THEATRE', 'TEA ROOM', 'HOTEL']],
  allemagne: ['old', ['BIER', 'KNEIPE', 'U-BAHN', 'IMBISS']], canada: ['old', ['CAFÉ', 'DÉPANNEUR', 'ÉPICERIE', 'POUTINE']],
  bresil: ['color', ['SAMBA', 'LANCHONETE', 'BAR', 'AÇAÍ']], mexique: ['color', ['TAQUERÍA', 'CANTINA', 'MERCADO', 'MEZCAL']],
  argentine: ['color', ['PARRILLA', 'TANGO', 'CAFÉ', 'MILONGA']], egypte: ['bazaar', ['سوق', 'قهوة', 'فندق', 'مطعم']],
  inde: ['bazaar', ['चाय', 'बाज़ार', 'होटल', 'मसाला']], madagascar: ['bazaar', ['HOTELY', 'TSENA', 'CAFÉ', 'LEMURIA']],
  chine: ['tower', ['上海', '饭店', '银行', '茶馆', '龙']], lumiere: ['tower', ['東京', 'ラーメン', '寿司', 'カラオケ']],
  final: ['tower', ['HOTEL', 'DINER', 'PIZZA', 'CASINO', 'MOTEL']], royaume: null,
};
export function cityStyle(def) {
  const c = CITY[def.id] || CITY_OF_REGION[REGION_OF[def.id] || def.biome];
  return c ? { style: c[0], words: c[1] } : { style: 'neon', words: null };
}
