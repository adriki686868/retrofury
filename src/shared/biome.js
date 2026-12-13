// Décor propre à chaque pays du Tour : végétation, couleurs du sol, style des villes.
// Les circuits hors Tour gardent le décor d'origine (biome par défaut).
import { REGIONS } from './tour.js';

export const REGION_OF = {};
for (const r of REGIONS) for (const e of r.events) for (const t of [e.track, ...(e.tracks || [])]) if (t && !REGION_OF[t]) REGION_OF[t] = r.id;

// grass : 4 teintes du sol ; tuft : touffes ; hill : collines ; tree : arbre de bord de route (modèle 3D) ; bush : arbre/cactus intérieur
const G = {
  med:    { grass: [0x9db552, 0xa3b956, 0x95ad4c, 0xadbf5e], tuft: [0x8aa244, 0x9cae4e, 0x7f963c], hill: 0x8fa452 },
  dry:    { grass: [0xb8b46a, 0xc0b870, 0xb0aa62, 0xc6be78], tuft: [0xa8a25a, 0xbab06a, 0x9a944e], hill: 0xa8a066 },
  lush:   { grass: [0x5fa840, 0x66ad44, 0x58a03c, 0x6fb24a], tuft: [0x4f9a36, 0x5ca63e, 0x478f30], hill: 0x5a9a40 },
  temper: { grass: [0x78ac44, 0x7eb048, 0x72a640, 0x86b64e], tuft: [0x6aa03a, 0x76a842, 0x5e9634], hill: 0x6e9e44 },
  savane: { grass: [0xc8b060, 0xceb666, 0xc0a858, 0xd4bc6e], tuft: [0xb89e50, 0xc6aa5a, 0xa89048], hill: 0xb09a5a },
  moss:   { grass: [0x7a8a62, 0x80906a, 0x72825a, 0x889872], tuft: [0x6a7a54, 0x74845e, 0x60704c], hill: 0x6f7d5c },
};
const B = (g, tree, bush, extra = {}) => ({ ...G[g], tree, bush, ...extra });
// house : style des maisons du pays (cohérence voulue par Adrien 13/12 : pas de maisons modernes en Égypte,
// favelas à Rio…). 'eu' = maisons pastel à toit en pointe (modèle 3D Meshy), les autres sont faites en code.
export const BIOMES = {
  ambre: B('med', 'cypres', 'arbre', { house: 'eu' }),
  italie: B('med', 'cypres', 'arbre', { house: 'med' }),
  espagne: B('dry', 'palmier', 'arbre', { house: 'med' }),
  royaumeuni: B('lush', 'arbre', 'arbre', { house: 'brick' }),
  allemagne: B('temper', 'arbre', 'arbre', { house: 'eu' }), // sapin.glb est enneigé : réservé aux cartes froides
  boreal: B('moss', 'sapin', 'sapin', { house: 'nordic' }),
  egypte: B('dry', 'palmier', 'rocher', { house: 'mud' }) /* pas de cactus en Égypte (plante d'Amérique) */,
  madagascar: B('lush', 'palmier', 'arbre', { house: 'malagasy' }),
  afriquesud: B('savane', 'arbre', 'arbre', { treeFlat: true, house: 'cape' }),
  bresil: B('lush', 'palmier', 'arbre', { house: 'favela' }),
  argentine: B('dry', 'arbre', 'arbre', { house: 'med' }),
  mexique: B('dry', 'palmier', 'cactus', { house: 'adobe' }),
  canada: B('temper', 'sapin', 'sapin', { house: 'nordic' }),
  lumiere: B('temper', 'arbre', 'arbre', { blossom: true, house: 'japan' }),
  chine: B('lush', 'arbre', 'arbre', { house: 'chinese' }),
  inde: B('lush', 'palmier', 'arbre', { house: 'indian' }),
  australie: B('savane', 'arbre', 'arbre', { treeFlat: true, house: 'aussie' }),
  nz: B('lush', 'arbre', 'arbre', { house: 'aussie' }),
  islande: B('moss', null, 'rocher', { house: 'nordic' }),
  final: B('dry', 'palmier', 'cactus', { house: 'eu' }),
};
// Style des villes : vieille ville européenne (immeubles bas, façades crème, toits d'ardoise) ou néon moderne
const OLD_TOWN = new Set(['w_route_des_chateaux', 'w_colisee_express', 'w_canaux_de_venise', 'w_ramblas_de_minuit', 'w_plaza_flamenca', 'w_brouillard_de_londres', 'w_docks_de_liverpool', 'w_berlin_neon', 'w_vieux_quebec', 'w_tango_de_buenos_aires', 'w_bazar_du_caire', 'w_bazar_de_delhi']);
export const PARIS = 'w_route_des_chateaux';

// Favelas seulement à Rio : la jungle et les chutes ont des maisons rurales
const HOUSE_OF = { w_chutes_d_iguacu: 'med', l_circuit_de_l_amazonie: 'malagasy' };
export function biomeFor(def) {
  const reg = REGION_OF[def.id] || def.biome;
  const b = (reg && BIOMES[reg]) || null;
  return { region: reg || null, ...(b || {}), ...(HOUSE_OF[def.id.replace(/_inv$/, '')] ? { house: HOUSE_OF[def.id.replace(/_inv$/, '')] } : {}), oldTown: OLD_TOWN.has(def.id), paris: def.id === PARIS };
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
