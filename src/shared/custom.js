// Personnalisation des voitures (garage) : peinture, jantes, sticker, son du moteur.
// Chaque élément se débloque avec le nombre total de victoires (tous modes confondus), ou un niveau, ou un succès,
// ou s'achète à la boutique (price > 0, sauf noShop).
import { levelOf } from './progression.js';
import { guardBeaten } from './dim.js';
import { trophyWeeks, weekLabel } from './week.js';

// 4 couleurs de base (noir, blanc, jaune, rouge, voulu par Adrien) ; les autres s'achètent en crédits à la boutique
const SHOP_ONLY = 1e9;
export const PAINTS = [
  { id: 'origine', name: 'Couleur d’origine', color: null, wins: 0, price: 0 },
  { id: 'noir', name: 'Noir profond', color: 0x15131a, wins: 0, price: 0 },
  { id: 'blanc', name: 'Blanc nacré', color: 0xf2f0ea, wins: 0, price: 0 },
  { id: 'jaune', name: 'Jaune soleil', color: 0xffc21a, wins: 0, price: 0 },
  { id: 'rouge', name: 'Rouge course', color: 0xd81e2c, wins: 0, price: 0 },
  { id: 'bleu', name: 'Bleu électrique', color: 0x1f5bff, wins: SHOP_ONLY, price: 800 },
  { id: 'vert', name: 'Vert acide', color: 0x6fe01c, wins: SHOP_ONLY, price: 800 },
  { id: 'orange', name: 'Orange brûlé', color: 0xff6a13, wins: SHOP_ONLY, price: 1000 },
  { id: 'argent', name: 'Argent liquide', color: 0xb9bfcc, wins: SHOP_ONLY, price: 1500 },
  { id: 'or', name: 'Or', color: 0xd9a92a, wins: SHOP_ONLY, price: 3000 },
  { id: 'perso', name: 'Couleur personnalisée', color: null, wins: SHOP_ONLY, price: 5000 },
];
export const RIM_LIST = [
  { id: 'auto', name: 'Jantes d’origine', wins: 0, price: 0 },
  { id: 'sport5', name: 'Sport 5 branches', wins: 1, price: 600 },
  { id: 'mesh', name: 'Croisillons', wins: 2, price: 900 },
  { id: 'deep', name: 'Jante creuse', wins: 5, price: 1400 },
  { id: 'turbine', name: 'Turbine', wins: 10, price: 2200 },
  { id: 'rally', name: 'Rallye', wins: 15, price: 3000 },
  { id: 'aero', name: 'Aéro', wins: 25, price: 4200 },
];
// Stickers (dessins dans src/client/stickers.js) : victoires, niveau, succès ou boutique
export const STICKERS = [
  { id: 'aucun', name: 'Aucun', wins: 0, price: 0 },
  { id: 'numero', name: 'Numéro de course', wins: 1, price: 400 },
  { id: 'chevrons', name: 'Chevrons vitesse', wins: 2, price: 600 },
  { id: 'bandes', name: 'Bandes racing', wins: 3, price: 700 },
  { id: 'vague', name: 'Vague néon', wins: 4, price: 900 },
  { id: 'flammes', name: 'Flammes', wins: 6, price: 1100 },
  { id: 'eclair', name: 'Éclair', wins: 8, price: 1300 },
  { id: 'griffes', name: 'Griffes néon', wins: 10, price: 1500 },
  { id: 'etoile', name: 'Étoile', wins: 12, price: 1700 },
  { id: 'circuit', name: 'Circuit imprimé', wins: 15, price: 2000 },
  { id: 'soleil', name: 'Soleil rétro', wins: 18, price: 2300 },
  { id: 'eclats', name: 'Éclats de prisme', wins: 22, price: 2800 },
  { id: 'damier', name: 'Damier', wins: 30, price: 3200 },
  { id: 'filets', name: 'Double filet néon', wins: 40, price: 3500 },
  { id: 'palmiers', name: 'Palmiers au couchant', wins: SHOP_ONLY, level: 5, price: 1200 },
  { id: 'horizon', name: 'Horizon synthwave', wins: SHOP_ONLY, level: 10, price: 2500 },
  { id: 'capot', name: 'Soleil sur le capot', wins: SHOP_ONLY, level: 15, price: 3000 },
  { id: 'num88', name: 'Numéro 88 néon', wins: SHOP_ONLY, level: 25, price: 4000 },
  { id: 'idole', name: 'Idole du rock', wins: 20, price: 2500 },
  { id: 'logo', name: 'Logo Retrofury', wins: SHOP_ONLY, ach: 'champ', achName: 'Champion', price: 0, noShop: true },
  { id: 'etoiles', name: 'Pluie d’étoiles', wins: SHOP_ONLY, ach: 's60', achName: 'Pluie d’étoiles', price: 0, noShop: true },
  { id: 'livree', name: 'Livrée Fury complète', wins: SHOP_ONLY, ach: 'car15', achName: 'Collectionneur', price: 0, noShop: true },
  // Trophées du défi de la semaine (Adrien 15/12) : un sticker unique par semaine, réservé au meilleur de cette semaine.
  // Donnés par le serveur seulement (profile.trophies) ; cachés au garage tant qu'on ne les a pas gagnés.
  ...trophyWeeks().map((w) => ({ id: 'sem' + w.replace('-', '_'), name: `Trophée ${weekLabel(w)}`, wins: SHOP_ONLY, week: w, price: 0, noShop: true })),
];
/** Semaine d'un sticker trophée (« 2026-51 »), ou null. */
export const trophyWeekOf = (id) => (/^sem\d{4}_\d{2}$/.test(id || '') ? id.slice(3).replace('_', '-') : null);
export const ENGINES = [
  { id: 'auto', name: 'Moteur d’origine', wins: 0, price: 0 },
  { id: 'v8', name: 'V8 rageur', wins: 0, price: 0 },
  { id: 'v6', name: 'V6 nerveux', wins: 4, price: 900 },
  { id: 'turbo4', name: '4 cylindres turbo', wins: 9, price: 1600 },
  { id: 'v12', name: 'V12 hurlant', wins: 20, price: 3200 },
  { id: 'electrique', name: 'Électrique', wins: 35, price: 4500 },
  { id: 'diesel', name: 'Gros diesel', wins: 1e9, price: 1000 },
  { id: 'flat6', name: '6 à plat', wins: 1e9, price: 1800 },
  { id: 'v10', name: 'V10 aigu', wins: 1e9, price: 3800 },
  { id: 'f1', name: 'Monoplace', wins: 1e9, price: 6000 },
];
// Finitions (voulu par Adrien 13/12) : effets calculés par le rendu, posés par-dessus la peinture choisie.
// type = numéro d'effet dans le shader (src/client/finishes.js) ; two = utilise une 2e couleur.
export const FINISHES = [
  { id: 'usine', name: 'Finition d’origine', type: 0, wins: 0, price: 0 },
  { id: 'brillant', name: 'Vernis miroir', type: 1, wins: 0, price: 0 },
  { id: 'mat', name: 'Mat velours', type: 2, wins: 0, price: 0 },
  { id: 'satin', name: 'Satiné', type: 3, wins: 0, price: 0 },
  { id: 'metal', name: 'Métallisé pailleté', type: 4, wins: 3, price: 1200 },
  { id: 'nacre', name: 'Nacré', type: 5, wins: 10, price: 2000 },
  { id: 'brosse', name: 'Alu brossé', type: 7, wins: SHOP_ONLY, level: 8, price: 2500 },
  { id: 'chrome', name: 'Chrome teinté', type: 6, wins: SHOP_ONLY, level: 20, price: 6000 },
  { id: 'degrade', name: 'Dégradé avant-arrière', type: 8, two: true, wins: SHOP_ONLY, price: 1500 },
  { id: 'couchant', name: 'Dégradé couchant', type: 9, two: true, wins: SHOP_ONLY, price: 2000 },
  { id: 'grille', name: 'Grille rétro', type: 12, two: true, wins: SHOP_ONLY, price: 3500 },
  { id: 'carbone', name: 'Carbone', type: 11, wins: SHOP_ONLY, ach: 'exp', achName: 'Pilote expert', price: 0, noShop: true },
  { id: 'camo', name: 'Camo néon', type: 13, two: true, wins: SHOP_ONLY, ach: 'c5', achName: 'Globe-trotteur', price: 0, noShop: true },
  { id: 'cameleon', name: 'Caméléon néon', type: 10, wins: SHOP_ONLY, ach: 'star', achName: 'All Star', price: 0, noShop: true },
  // Peaux de l'Ère dimensionnelle (doc validé par Adrien 15/12) : une par destination, gagnée en battant son gardien en duel
  { id: 'cristal', name: 'Cristal givré', type: 14, wins: SHOP_ONLY, dest: 'oort', guard: 'Sentinelle Givre', price: 0, noShop: true },
  { id: 'lavegivre', name: 'Lave et givre', type: 15, wins: SHOP_ONLY, dest: 'proxima', guard: 'Braise', price: 0, noShop: true },
  { id: 'holo', name: 'Holographique', type: 16, wins: SHOP_ONLY, dest: 'nebuleuse', guard: 'Prisma', price: 0, noShop: true },
  { id: 'plasma', name: 'Plasma', type: 17, wins: SHOP_ONLY, dest: 'pulsar', guard: 'Tempo', price: 0, noShop: true },
  { id: 'vide', name: 'Vide absolu', type: 18, wins: SHOP_ONLY, dest: 'horizon', guard: 'Néant', price: 0, noShop: true },
];
// Tuning (onglet Tuning du garage, voulu par Adrien 14/12) : pièces générées en code qui s'ajustent à TOUTES les voitures
// (src/client/tuning.js). v = niveau de la pièce (0 = aucune) ; neon : couleur ; drop : rabaissement.
const T = (id, name, v, wins, price, extra = {}) => ({ id, name, v, wins, price, ...extra });
export const TUNING = {
  skirt: [T('aucun', 'D’origine', 0, 0, 0), T('fine', 'Jupes fines', 1, 2, 700), T('lame', 'Jupes à lame', 2, 6, 1400), T('marche', 'Marchepieds course', 3, 12, 2200)],
  front: [T('aucun', 'D’origine', 0, 0, 0), T('levre', 'Lèvre fine', 1, 1, 500), T('ailettes', 'Lame à ailettes', 2, 5, 1300), T('course', 'Lame course', 3, 10, 2000), T('parebuffle', 'Pare-buffle', 4, 7, 1500)],
  rear: [T('aucun', 'D’origine', 0, 0, 0), T('simple', 'Diffuseur simple', 1, 1, 500), T('lames5', 'Diffuseur 5 lames', 2, 5, 1300), T('lames7', 'Diffuseur 7 lames', 3, 10, 2000)],
  wing: [T('aucun', 'Aucun', 0, 0, 0), T('becquet', 'Becquet', 1, 3, 800), T('gt', 'Aileron GT', 2, 8, 1800), T('grand', 'Grand aileron', 3, 15, 3000),
    T('canard', 'Queue de canard', 4, 5, 1100), T('double', 'Aileron double étage', 5, 18, 3200),
    T('cygne', 'Aileron col de cygne', 6, 12, 2600), T('drift', 'Aileron drift géant', 7, 22, 3600)],
  hood: [T('aucun', 'D’origine', 0, 0, 0), T('prise', 'Prise d’air', 1, 2, 700), T('ouies', 'Ouïes', 2, 6, 1200), T('shaker', 'Écope « shaker »', 3, 14, 2600),
    T('bossage', 'Capot bossé', 5, 4, 900), T('compresseur', 'Compresseur apparent', 4, 16, 2800)],
  flare: [T('aucun', 'D’origine', 0, 0, 0), T('leger', 'Ailes élargies', 1, 9, 2000), T('large', 'Kit large', 2, 20, 3500)],
  tmat: [T('caisse', 'Couleur carrosserie', 'paint', 0, 0), T('noir', 'Noir mat', 'dark', 0, 0), T('carbone', 'Carbone', 'carbon', SHOP_ONLY, 2500, { level: 10 })],
  neon: [T('aucun', 'Aucun', null, 0, 0), T('rose', 'Rose', 0xff2bd6, 4, 1500), T('cyan', 'Cyan', 0x22e6ff, 4, 1500), T('vert', 'Vert', 0x57ff3a, 7, 1800),
    T('violet', 'Violet', 0x8f4dff, 7, 1800), T('orange', 'Orange', 0xff8a1f, 12, 2200), T('rouge', 'Rouge', 0xff2a3a, 12, 2200), T('blanc', 'Blanc', 0xe8f4ff, 18, 2600)],
  drop: [T('origine', 'Hauteur d’origine', 0, 0, 0), T('bas', 'Rabaissée', 1, 0, 0), T('tresbas', 'Très basse', 2, 6, 1000), T('haute', 'Surélevée (tout-terrain)', 3, 3, 600)],
  camber: [T('aucun', 'D’origine', 0, 0, 0), T('leger', 'Léger (3°)', 3, 2, 600), T('stance', 'Stance (6°)', 6, 8, 1500), T('extreme', 'Extrême (10°)', 10, 16, 2800)],
  stripe: [T('aucun', 'Aucun', null, 0, 0), T('blanc', 'Blanc', 0xf2f0ea, 1, 400), T('rouge', 'Rouge', 0xe8202e, 3, 700), T('jaune', 'Jaune', 0xffc21a, 3, 700),
    T('cyan', 'Cyan', 0x22e6ff, 6, 1000), T('rose', 'Rose', 0xff2bd6, 6, 1000),
    // nouveautés 15/12 (choix d'Adrien) : lettrage du flanc et double liseré lumineux
    T('lettrage', 'Lettrage RETROFURY', 0xf4f2ea, 5, 1200, { style: 'text' }), T('neoncyan', 'Double néon cyan', 0x22e6ff, 12, 2200, { style: 'neon' }),
    T('neonrose', 'Double néon rose', 0xff2bd6, 12, 2200, { style: 'neon' })],
  // pièces ajoutées le 15/12 (planche validée par Adrien) : persiennes, écope, canards, sorties latérales
  louvre: [T('aucun', 'Aucune', 0, 0, 0), T('persiennes', 'Persiennes de lunette', 1, 8, 1500)],
  scoop: [T('aucun', 'Aucune', 0, 0, 0), T('ecope', 'Écope de toit', 1, 6, 1200)],
  canard: [T('aucun', 'Aucun', 0, 0, 0), T('canards', 'Canards avant', 1, 4, 900)],
  pipes: [T('aucun', 'D’origine', 0, 0, 0), T('laterales', 'Sorties latérales', 1, 10, 1800),
    T('centrale', 'Double sortie centrale', 2, 6, 1200), T('quatre', 'Quatre sorties', 3, 14, 2200)],
  // « plein de tuning » (Adrien 15/12 soir) : accessoires, vitres, étriers, pétarades, néons animés
  roof: [T('aucun', 'Rien', 0, 0, 0), T('barres', 'Barres de toit', 1, 2, 600), T('coffre', 'Coffre de toit', 4, 4, 1100),
    T('galerie', 'Galerie + roue de secours', 2, 5, 1300), T('led', 'Rampe à LED', 3, 9, 1900)],
  lights: [T('aucun', 'Aucun', 0, 0, 0), T('antibrouillards', 'Antibrouillards jaunes', 2, 3, 800), T('rallye', 'Quatre longues-portées', 1, 8, 1800)],
  antenna: [T('aucun', 'D’origine', 0, 0, 0), T('requin', 'Antenne requin', 1, 1, 300), T('fouet', 'Fouet à fanion', 2, 6, 700)],
  flaps: [T('aucun', 'Aucune', null, 0, 0), T('noir', 'Noires', 0x1a1a1e, 1, 400), T('rouge', 'Rouges', 0xd81e2a, 2, 600), T('bleu', 'Bleues', 0x1f5bff, 2, 600),
    T('blanc', 'Blanches', 0xeeeee8, 4, 800), T('rose', 'Roses', 0xff2bd6, 8, 1200)],
  hook: [T('aucun', 'Aucun', null, 0, 0), T('rouge', 'Rouges', 0xe8202e, 1, 300), T('jaune', 'Jaunes', 0xffc21a, 2, 400), T('bleu', 'Bleus', 0x22a8ff, 3, 500)],
  sun: [T('aucun', 'Aucun', null, 0, 0), T('noir', 'Noir, lettres blanches', { id: 'noir', bg: '#0b0b10', fg: '#f4f2ea' }, 2, 500),
    T('blanc', 'Blanc, lettres noires', { id: 'blanc', bg: '#f1efe8', fg: '#101014' }, 4, 700), T('neon', 'Noir, lettres néon rose', { id: 'neon', bg: '#0b0b10', fg: '#ff4fe0', glow: true }, 10, 1600)],
  fin: [T('aucun', 'Aucune', 0, 0, 0), T('derive', 'Dérive arrière', 1, 15, 2400)],
  tint: [T('aucun', 'D’origine', null, 0, 0), T('fume', 'Fumées', 'fume', 1, 500), T('limo', 'Noir limousine', 'limo', 4, 900), T('bleu', 'Miroir bleu', 'bleu', 8, 1600),
    T('or', 'Miroir or', 'or', 12, 2200), T('rose', 'Miroir rose néon', 'rose', 16, 2600)],
  brake: [T('aucun', 'D’origine', null, 0, 0), T('rouge', 'Rouges', 0xd8141e, 2, 700), T('jaune', 'Jaunes', 0xffbf10, 6, 1000), T('bleu', 'Bleus', 0x1f6bff, 6, 1000),
    T('vert', 'Verts', 0x3fd83a, 10, 1400), T('rose', 'Roses', 0xff2bd6, 10, 1400), T('or', 'Or', 0xd9a92a, 16, 2000)],
  // pétarades : petites flammes à l'échappement quand on lâche l'accélérateur (n° = couleur du boost)
  pop: [T('aucun', 'Aucune', 0, 0, 0), T('orange', 'Orange', 6, 5, 1200), T('bleu', 'Bleues', 2, 9, 1800), T('vert', 'Vertes', 3, 13, 2200), T('violet', 'Violettes', 4, 17, 2600)],
  neonfx: [T('fixe', 'Fixes', 0, 0, 0), T('pulse', 'Pulsation', 1, 6, 1200), T('arc', 'Arc-en-ciel', 2, 14, 2600), T('gyro', 'Gyrophare', 3, 20, 3200)],
  smoke: [T('aucun', 'Blanche', null, 0, 0), T('noir', 'Noire', 0x3a3a40, 4, 900), T('rouge', 'Rouge', 0xff3040, 8, 1600), T('bleu', 'Bleue', 0x3a7bff, 8, 1600),
    T('vert', 'Verte', 0x57ff3a, 12, 2000), T('rose', 'Rose', 0xff4fd8, 12, 2000), T('jaune', 'Jaune', 0xffd21a, 16, 2400), T('violet', 'Violette', 0x9a5bff, 16, 2400)],
  // Couleur du boost (Adrien 15/12) : flammes, traînées et halo. a = cœur chaud (début de traînée), v = couleur principale, c = fin.
  boost: [T('aucun', 'Néon d’origine', null, 0, 0, { a: 0x4cf2ff, b: 0xff26cc, c: 0x661aff }),
    T('cyan', 'Cyan', 0x22e6ff, 3, 1200, { a: 0x40f0ff, c: 0x2a50ff }), T('bleu', 'Bleu', 0x3a6bff, 3, 1200, { a: 0x4aa8ff, c: 0x6a1aff }),
    T('vert', 'Vert', 0x40ff4a, 6, 1600, { a: 0x7aff40, c: 0x00a890 }), T('violet', 'Violet', 0x9a4dff, 6, 1600, { a: 0xc070ff, c: 0x3a10d0 }),
    T('or', 'Or', 0xffc21a, 10, 2000, { a: 0xffd23a, c: 0xff5a10 }), T('orange', 'Orange', 0xff7a1a, 10, 2000, { a: 0xffa030, c: 0xff1a30 }),
    T('rouge', 'Rouge', 0xff2238, 14, 2400, { a: 0xff4a3a, c: 0x8a0a40 }), T('blanc', 'Blanc', 0xdceeff, 18, 2800, { a: 0xffffff, c: 0x7aa0ff })],
};
export const TUNING_LABEL = { skirt: 'Bas de caisse', front: 'Pare-choc avant', rear: 'Pare-choc arrière', wing: 'Aileron', hood: 'Capot', flare: 'Ailes', tmat: 'Matière', neon: 'Néons', drop: 'Hauteur', camber: 'Carrossage', stripe: 'Liseré des pneus', smoke: 'Fumée des pneus', boost: 'Couleur du boost',
  louvre: 'Persiennes', scoop: 'Écope de toit', canard: 'Canards', pipes: 'Échappement',
  roof: 'Toit', lights: 'Phares additionnels', antenna: 'Antenne', flaps: 'Bavettes', hook: 'Crochets de remorquage', sun: 'Bandeau de pare-brise', fin: 'Dérive', tint: 'Vitres teintées',
  brake: 'Étriers de frein', pop: 'Pétarades', neonfx: 'Animation des néons' };
export const CUSTOM_PARTS = { paint: PAINTS, finish: FINISHES, rim: RIM_LIST, sticker: STICKERS, engine: ENGINES, ...TUNING };
/** Personnalisation affichée dans l'onglet Détails (le reste = onglet Tuning). */
export const PERSO_KINDS = ['paint', 'finish', 'rim', 'sticker', 'engine'];
export const DEFAULT_CUSTOM = { paint: 'origine', finish: 'usine', rim: 'auto', sticker: 'aucun', engine: 'auto',
  skirt: 'aucun', front: 'aucun', rear: 'aucun', wing: 'aucun', hood: 'aucun', flare: 'aucun', tmat: 'caisse', neon: 'aucun', drop: 'origine', camber: 'aucun', stripe: 'aucun', smoke: 'aucun', boost: 'aucun', louvre: 'aucun', scoop: 'aucun', canard: 'aucun', pipes: 'aucun',
  roof: 'aucun', lights: 'aucun', antenna: 'aucun', flaps: 'aucun', hook: 'aucun', sun: 'aucun', fin: 'aucun', tint: 'aucun', brake: 'aucun', pop: 'aucun', neonfx: 'fixe' };
// Options retirées sur certaines voitures (Adrien 14/12 : la monoplace garde ses jantes et pneus d'origine)
export const LOCKED_PARTS = { fulgur: ['rim', 'stripe', 'louvre', 'scoop', 'pipes', 'canard', 'roof', 'lights', 'antenna', 'flaps', 'hook', 'sun', 'fin', 'tint', 'brake'] }; // monoplace : pas de toit, ni de portières
/** Personnalisation sans les options retirées pour cette voiture. */
export function unlockedOnly(carId, c) {
  const L = LOCKED_PARTS[carId]; if (!L || !c) return c;
  const o = { ...c }; for (const k of L) o[k] = DEFAULT_CUSTOM[k]; return o;
}
/** Réglages de tuning pour le rendu (null si la voiture est d'origine). */
export function tuneOf(cu) {
  if (!cu) return null;
  const v = (k) => TUNING[k].find((x) => x.id === cu[k])?.v ?? TUNING[k][0].v;
  const t = { skirt: v('skirt'), front: v('front'), rear: v('rear'), wing: v('wing'), hood: v('hood'), flare: v('flare'), mat: v('tmat'), neon: v('neon'), drop: v('drop'), camber: v('camber'), stripe: v('stripe'), smoke: v('smoke'), boost: Math.max(0, TUNING.boost.findIndex((x) => x.id === cu.boost)),
    stripeStyle: TUNING.stripe.find((x) => x.id === cu.stripe)?.style || null, louvre: v('louvre'), scoop: v('scoop'), canard: v('canard'), pipes: v('pipes'),
    roof: v('roof'), lights: v('lights'), antenna: v('antenna'), flaps: v('flaps'), hook: v('hook'), sun: v('sun'), fin: v('fin'), tint: v('tint'), brake: v('brake'), pop: v('pop'), neonfx: v('neonfx') };
  return t.roof || t.lights || t.antenna || t.flaps != null || t.hook != null || t.sun || t.fin || t.tint || t.brake != null || t.pop || t.louvre || t.scoop || t.canard || t.pipes || t.skirt || t.front || t.rear || t.wing || t.hood || t.flare || t.neon != null || t.drop || t.camber || t.stripe != null || t.smoke != null || t.boost ? t : null;
}
// 2e couleur des finitions à deux tons (dégradés, grille, camo) : une des peintures unies
export const PAINT2 = PAINTS.filter((p) => p.color != null);

// Son « d'origine » de chaque voiture : type de moteur selon le style, et un régime propre à chaque modèle.
const NATURAL = {
  lynx: 'turbo4', etincelle: 'turbo4', vivace: 'turbo4', seconde: 'turbo4', kaze: 'turbo4', laurier: 'turbo4', riviera: 'turbo4', mousson: 'turbo4', baobab: 'turbo4',
  solstice: 'flat6', orbite: 'flat6', metronome: 'flat6', relais: 'flat6', fleche: 'flat6', chrono: 'flat6', mistral: 'v6', escale: 'v6', samba: 'v6', cactus: 'v6', springbok: 'v6',
  tempete: 'v8', saphir: 'v8', rempart: 'v8', titan: 'v8', podium: 'v8', marathon: 'v8', sentinelle: 'v8', meridien: 'v8', liberty: 'v8', pampa: 'v8', dingo: 'v8', erable: 'v8', comete: 'v8', brume: 'v8',
  kodiak: 'diesel', belier: 'diesel', globetrotter: 'diesel', polaris: 'diesel', scarabee: 'diesel',
  phenix: 'v12', zenith: 'v12', couronne: 'v12', vesuvio: 'v12', vortex: 'v10', equateur: 'v10', infini: 'v10', jade: 'v10', sierra: 'v12', bahn: 'v8',
  kiwi: 'electrique', geysir: 'electrique', fulgur: 'f1', apex: 'v12',
  tournee: 'diesel', taxi90: 'v6', corbeau: 'v8', patrouille: 'v8', intercepteur: 'turbo4',
};
/** Moteur réellement joué : le choix du garage, ou celui d'origine de la voiture (+ régime propre au modèle). */
export function engineFor(carId, choice) {
  const base = String(carId || '').replace(/_s$/, '');
  const id = choice && choice !== 'auto' ? choice : NATURAL[base] || 'v8';
  let h = 0; for (const ch of base) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return { id, pitch: 0.9 + ((h >>> 0) % 21) / 100 }; // 0,90 à 1,10
}

export const totalWins = (profile) => Object.values(profile?.stats || {}).reduce((s, m) => s + (m?.wins || 0), 0);
// Un élément est disponible s'il est gagné (victoires) ou acheté à la boutique (owned.part = 'type_id').
export const partKey = (kind, id) => `${kind}_${id}`;
export const partOpen = (profile, kind, id) => {
  const p = CUSTOM_PARTS[kind]?.find((x) => x.id === id); if (!p) return false;
  return totalWins(profile) >= p.wins || (p.level && levelOf(profile?.xp || 0) >= p.level) || (p.ach && !!profile?.ach?.[p.ach]) || (p.dest && guardBeaten(profile, p.dest)) || (p.week && (profile?.trophies || []).includes(p.week)) || (!p.noShop && (profile?.owned?.part || []).includes(partKey(kind, id)));
};
/** Comment obtenir un élément (texte court). */
export function partHow(p) {
  if (p.ach) return `succès « ${p.achName} »`;
  if (p.dest) return `Ère dimensionnelle : bats ${p.guard} en duel`;
  if (p.week) return `meilleur de la ${weekLabel(p.week)}`;
  const a = [];
  if (p.wins < SHOP_ONLY) a.push(`${p.wins} victoire${p.wins > 1 ? 's' : ''}`);
  if (p.level) a.push(`niveau ${p.level}`);
  if (p.price > 0) a.push(a.length ? 'boutique' : `boutique, ${p.price.toLocaleString('fr-FR')} crédits`);
  return a.join(' ou ');
}
// Boutique : ce qui s'achète (jantes, stickers, sons moteur ; la peinture reste gagnée en course)
export const SHOP_KINDS = [['paint', 'Peintures'], ['finish', 'Finitions'], ['rim', 'Jantes'], ['sticker', 'Stickers'], ['engine', 'Sons moteur']];

/** Personnalisation d'une voiture (valeurs par défaut pour ce qui manque ou n'est pas valide). */
export function customOf(profile, carId) {
  const c = profile?.custom?.[carId] || {};
  const out = {};
  for (const [k, list] of Object.entries(CUSTOM_PARTS)) out[k] = list.some((x) => x.id === c[k]) ? c[k] : DEFAULT_CUSTOM[k];
  out.hex = Number.isInteger(c.hex) ? c.hex : 0xff3c6e;
  out.paint2 = PAINT2.some((x) => x.id === c.paint2) ? c.paint2 : 'noir';
  Object.assign(out, cleanPerso(c, { pstk: '', pzone: 'side', psize: 2 }));
  return unlockedOnly(carId, out);
}
/** Nettoie l'objet custom reçu d'un client (côté serveur). */
export function cleanCustom(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [car, c] of Object.entries(obj).slice(0, 300)) { // toutes les voitures (116 au 14/12), chacune garde son tuning
    if (!/^[a-z0-9_]{1,24}$/.test(car) || !c || typeof c !== 'object') continue;
    const e = {};
    for (const [k, list] of Object.entries(CUSTOM_PARTS)) if (c[k] !== DEFAULT_CUSTOM[k] && list.some((x) => x.id === c[k])) e[k] = c[k]; // valeurs par défaut non stockées (profil plus léger)
    if (Number.isInteger(c.hex) && c.hex >= 0 && c.hex <= 0xffffff) e.hex = c.hex;
    if (PAINT2.some((x) => x.id === c.paint2)) e.paint2 = c.paint2;
    Object.assign(e, cleanPerso(c));
    out[car] = e;
  }
  return out;
}
/** Apparence visible par les autres joueurs en ligne (peinture, finition, jantes, sticker, tuning ; pas le son). */
const LOOK_KEYS = ['paint', 'finish', 'rim', 'sticker', ...Object.keys(TUNING)];
export function cleanLook(c) {
  if (!c || typeof c !== 'object') return null;
  const out = {};
  for (const k of LOOK_KEYS) if (typeof c[k] === 'string' && CUSTOM_PARTS[k].some((x) => x.id === c[k])) out[k] = c[k];
  if (Number.isInteger(c.hex) && c.hex >= 0 && c.hex <= 0xffffff) out.hex = c.hex;
  if (typeof c.paint2 === 'string' && PAINT2.some((x) => x.id === c.paint2)) out.paint2 = c.paint2;
  Object.assign(out, cleanPerso(c));
  if (c.pf === 1) out.pf = 1; // titre « Passeur de Faille » (cosmétique)
  if (out.pstk && typeof c.powner === 'string' && /^[\p{L}\p{N}_ .-]{2,24}$/u.test(c.powner)) out.powner = c.powner; else delete out.pstk;
  return Object.keys(out).length ? out : null;
}
/** Identifiant d'une image de sticker perso (empreinte 48 bits, même calcul côté jeu et serveur). */
export function stickerId(data) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < data.length; i++) { const c = data.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
// Sticker importé par le joueur : identifiant de l'image (empreinte), zone (capot, flancs, toit) et taille (1 à 3)
export const PERSO_ZONES = [['side', 'Flancs'], ['hood', 'Capot'], ['roof', 'Toit']];
function cleanPerso(c, def = {}) {
  const o = { ...def };
  if (typeof c.pstk === 'string' && /^[a-f0-9]{12}$|^$/.test(c.pstk)) o.pstk = c.pstk;
  if (PERSO_ZONES.some(([z]) => z === c.pzone)) o.pzone = c.pzone;
  if ([1, 2, 3].includes(c.psize)) o.psize = c.psize;
  return o;
}
/** Couleur de peinture (null = couleur d'origine de la voiture). cu = personnalisation, pour la couleur perso. */
export const paintColor = (id, cu) => (id === 'perso' ? cu?.hex ?? null : PAINTS.find((p) => p.id === id)?.color ?? null);
/** 2e couleur (finitions à deux tons). */
export const paint2Color = (cu) => PAINT2.find((p) => p.id === cu?.paint2)?.color ?? 0x15131a;
