// Modèles 3D libres utilisés dans le jeu (Sketchfab). CC-BY : il faut citer l'auteur (écran Réglages > Crédits).
// Arbres propres à chaque pays (Adrien 13/12) : file = assets/props/arbres/<file>.glb, h = hauteur en mètres.
const SF = 'https://sketchfab.com/3d-models/';
export const TREE_MODELS = {
  chene:      { name: 'Oak tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '6468dd4d3eb240ef902b9057d9913606', h: 9 },
  pin:        { name: 'Pine Tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'd45218a3fab349e5b1de040f29e7b6f9', h: 11 },
  olivier:    { name: 'OLIVER TREE', author: 'noveD0209', lic: 'CC-BY 4.0', uid: '85477a679a9b4584aad1e00deae01ab3', h: 6 },
  vieuxchene: { name: 'Old tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '3cb4d59eb4844dc4802480e9ee53785e', h: 9 },
  hetre:      { name: 'Beech tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '0983d8933531491f9be71c669e8a907b', h: 10 },
  sapin:      { name: 'Fir tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '3f39aa5485e94477a36b435f7a1a8b54', h: 11 },
  dattier:    { name: 'Date Palm', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '11acf710e6c149daa8d6fb8cdc5d087f', h: 10 },
  acacia:     { name: 'Acacia tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'bb14c2bb679b4d0bb1c578a27e2ddabf', h: 7 },
  bananier:   { name: 'Banana Plant', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '85695b82c7ba4b3497a663616cc3bf25', h: 5 },
  cocotier:   { name: 'Coconut Palm', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '26e787f2ff2e4c0fb004c3b0210805a3', h: 10 },
  saule:      { name: 'Willow', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '422de2372f3d46dfb314a0cd5da512fe', h: 8 },
  cactus:     { name: 'Cacti', author: 'evolveduk', lic: 'Free Standard', uid: 'e4b031f9ad75497986a28d59ced81f2c', h: 5 },
  erable:     { name: 'Maple Tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'b5e945e7abcc471da6547c04e314774c', h: 9 },
  cerisier:   { name: 'Sakura Tree 01', author: 'thejogoss9', lic: 'CC-BY 4.0', uid: '147ae7d0d332456a99ec6195e9b0cd4f', h: 7 },
  bambou:     { name: 'bamboo', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'a02bf0e3ffe44617ad49daf3cd94fe59', h: 9 },
  banian:     { name: 'Banyan', author: 'lawrencetrigg1989', lic: 'CC-BY 4.0', uid: 'd8a053be9d0f40328b713d4ee13b86d4', h: 9 },
  eucalyptus: { name: 'Eucalyptus L', author: 'stefanorivera', lic: 'CC-BY 4.0', uid: 'c8fc29ca028a4e2baa1fa81297673c9d', h: 12 },
  fougere:    { name: 'Fern', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '38531afd86434987b1a0bf5968fe001f', h: 5 },
  bouleau:    { name: 'Birch tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'aa842dffd9654d33b8b91170ce83c172', h: 9 },
  josue:      { name: 'Joshua Trees', author: 'evolveduk', lic: 'Free Standard', uid: '22192813de6447848532f110d22d3ec3', h: 6 },
};
for (const [k, t] of Object.entries(TREE_MODELS)) { t.file = `assets/props/arbres/${k}.glb`; t.link = t.uid ? SF + t.uid : 'https://sketchfab.com/evolveduk'; }

// Pays → arbre de bord de route (tree) et arbre de l'intérieur (bush ; par défaut le même)
export const COUNTRY_TREES = {
  ambre: { tree: 'chene' }, italie: { tree: 'pin' }, espagne: { tree: 'olivier' }, royaumeuni: { tree: 'vieuxchene' },
  allemagne: { tree: 'hetre' }, boreal: { tree: 'sapin' }, egypte: { tree: 'dattier', bush: null }, afriquesud: { tree: 'acacia' },
  bresil: { tree: 'cocotier', bush: 'bananier' }, argentine: { tree: 'saule' }, mexique: { tree: 'cactus' }, canada: { tree: 'erable', bush: 'sapin' },
  lumiere: { tree: 'cerisier' }, chine: { tree: 'bambou' }, inde: { tree: 'banian' }, australie: { tree: 'eucalyptus' },
  nz: { tree: 'fougere' }, islande: { tree: 'bouleau', bush: null }, final: { tree: 'cocotier', bush: 'josue' },
  // madagascar : baobab à faire (Hunyuan3D), garde le palmier en attendant
};

// Autres éléments à citer
export const OTHER_CREDITS = [
  { what: 'Voitures, jantes, maisons et décors', who: 'Modèles générés pour Retrofury (Meshy)', lic: 'Propriété du projet' },
  { what: 'Taj Mahal', who: 'Généré pour Retrofury (Hunyuan3D 2.1)', lic: 'Propriété du projet' },
  { what: 'Carte du globe', who: 'Natural Earth (world-atlas)', lic: 'Domaine public' },
  { what: 'Moteur 3D', who: 'three.js', lic: 'MIT' },
];
