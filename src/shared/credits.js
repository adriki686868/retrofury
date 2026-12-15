// Modèles 3D libres utilisés dans le jeu (Sketchfab). CC-BY : il faut citer l'auteur (écran Réglages > Crédits).
// Arbres propres à chaque pays (Adrien 13/12) : file = assets/props/arbres/<file>.glb, h = hauteur en mètres.
const SF = 'https://sketchfab.com/3d-models/';
export const TREE_MODELS = {
  chene:      { name: 'Oak tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '6468dd4d3eb240ef902b9057d9913606', h: 9 },
  pin:        { name: 'Pine Tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'd45218a3fab349e5b1de040f29e7b6f9', h: 11 },
  hetre:      { name: 'Beech tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '0983d8933531491f9be71c669e8a907b', h: 10 },
  sapin:      { name: 'Fir tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '3f39aa5485e94477a36b435f7a1a8b54', h: 11 },
  dattier:    { name: 'Date Palm', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '11acf710e6c149daa8d6fb8cdc5d087f', h: 10 },
  acacia:     { name: 'Acacia tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'bb14c2bb679b4d0bb1c578a27e2ddabf', h: 7 },
  bananier:   { name: 'Banana Plant', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '85695b82c7ba4b3497a663616cc3bf25', h: 5 },
  cocotier:   { name: 'Coconut Palm', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '26e787f2ff2e4c0fb004c3b0210805a3', h: 10 },
  saule:      { name: 'Willow', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '422de2372f3d46dfb314a0cd5da512fe', h: 8 },
  cactus:     { name: 'Cacti (un saguaro extrait du pack)', author: 'evolveduk', lic: 'Free Standard', uid: 'e4b031f9ad75497986a28d59ced81f2c', h: 5 },
  erable:     { name: 'Maple Tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'b5e945e7abcc471da6547c04e314774c', h: 9 },
  cerisier:   { name: 'Sakura Tree 01', author: 'thejogoss9', lic: 'CC-BY 4.0', uid: '147ae7d0d332456a99ec6195e9b0cd4f', h: 7 },
  bambou:     { name: 'bamboo', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'a02bf0e3ffe44617ad49daf3cd94fe59', h: 9 },
  eucalyptus: { name: 'Tall Kenyan Eucalyptus Gum Tree', author: 'KABURAKURIA', lic: 'CC-BY 4.0', uid: 'c8dbfc6fa648473da4ce578eeaf2f697', h: 12 },
  fougere:    { name: 'Fern', author: 'evolveduk', lic: 'CC-BY 4.0', uid: '38531afd86434987b1a0bf5968fe001f', h: 5 },
  bouleau:    { name: 'Birch tree', author: 'evolveduk', lic: 'CC-BY 4.0', uid: 'aa842dffd9654d33b8b91170ce83c172', h: 9 },
  baobab:     { name: 'Baobab', author: 'Retrofury', lic: 'Propriété du projet', own: true, h: 14 },
  banian:     { name: 'Banian', author: 'Retrofury', lic: 'Propriété du projet', own: true, h: 10 },
  olivier:    { name: 'Olivier', author: 'Retrofury', lic: 'Propriété du projet', own: true, h: 6 },
  josue:      { name: 'Joshua Trees (un arbre extrait du pack)', author: 'evolveduk', lic: 'Free Standard', uid: '22192813de6447848532f110d22d3ec3', h: 6 },
};
for (const [k, t] of Object.entries(TREE_MODELS)) { t.file = `assets/props/arbres/${k}.glb`; t.link = t.uid ? SF + t.uid : 'https://sketchfab.com/evolveduk'; }

// Pays → arbre de bord de route (tree) et arbre de l'intérieur (bush ; par défaut le même)
export const COUNTRY_TREES = {
  // Italie : garde son cyprès en bord de route, pins (parasols) à l'intérieur. Espagne : oliviers en bord de route, pins à l'intérieur.
  ambre: { tree: 'chene' }, italie: { tree: null, bush: 'pin' }, espagne: { tree: 'olivier', bush: 'pin' }, royaumeuni: { tree: 'hetre', bush: 'chene' },
  allemagne: { tree: 'sapin', bush: 'hetre' }, boreal: { tree: 'sapin', bush: 'bouleau' }, egypte: { tree: 'dattier', bush: null }, afriquesud: { tree: 'acacia' },
  bresil: { tree: 'cocotier', bush: 'bananier' }, argentine: { tree: 'saule' }, mexique: { tree: 'cactus' }, canada: { tree: 'erable', bush: 'sapin' },
  lumiere: { tree: 'cerisier' }, chine: { tree: 'bambou' }, australie: { tree: 'eucalyptus' },
  nz: { tree: 'fougere' }, islande: { tree: 'bouleau', bush: null }, final: { tree: 'cocotier', bush: 'josue' },
  madagascar: { tree: 'baobab' }, inde: { tree: 'banian' }, // style maison (tools/blender/monuments.py)
};

// Monuments (Adrien 13/12 : modèles Sketchfab au style lisse, pas de scans réalistes)
export const LANDMARK_MODELS = [
  { what: 'Christ Rédempteur', name: 'Christ the Redeemer', author: 'juang3d', uid: 'd143e5357efd42529777438d0f72c79c' },
  { what: 'Opéra de Sydney', name: 'Sydney Opera House', author: 'Nickardiamond', uid: '317b2d540f0a4f7e8d87dd3b0372712d' },
  { what: 'Golden Gate', name: 'Golden Gate Bridge', author: 'juang3d', uid: 'a0ee5a9c285849c0819af5f366be3835' },
  { what: 'Tour de la Perle', name: 'Oriental Pearl Tower', author: 'nancy.Z', uid: '0bc2d057bbbb4ef0a753ccc02bd862e5' },
  { what: 'Rorbu', name: 'Rorbu Lowpoly', author: 'lyningsknallis', uid: 'e217b74f39f34216a7180393acaba083' },
  { what: 'Crâne du Día de los Muertos', name: 'Dia de los Muertos - Skull - Katrina - Mexico', author: 'Gher', uid: '37679e1567c049ad8d737e9b211d84fe' },
  { what: 'Caravansérail', name: 'Horozluhan Ruzbe Caravanserai', author: 'BegumMoralioglu', uid: '2d81c28590ad45949422e4cf6243ba98' },
];
for (const t of LANDMARK_MODELS) { t.lic = 'CC-BY 4.0'; t.link = SF + t.uid; }

// Autres éléments à citer
// Voitures de la Course (Adrien 13/12) : série « Low poly model » de Daniel Zhabotinsky (modèles inventés, sans marque)
export const CAR_CREDITS = [
  { car: 'milano', name: "Milano '95 - Low poly model", uid: '122a22d210234596ad23623588d0d166' },
  { car: 'ace', name: "Ace '11 - Low Poly model", uid: '055ff8a21b8d4d279debca089e2fafcd' },
  { car: 'kiri', name: "Kiri '86 - Low poly model", uid: '5c17c582ef9549798f694b660feea42a' },
  { car: 'asti', name: "Asti Stradale '89 - Low poly model", uid: '97b15b067111443ebe05840137b49c65' },
  { car: 'saba', name: "Saba V12 '95 - Low poly model", uid: '3ab977050c334c13b6abb5de078b4957' },
  { car: 'colby', name: "Colby '80 - Low poly model", uid: 'bc2f89ad9ace4f45b074b13172c7168f' },
  { car: 'fairheaven', name: "Fairheaven LT '80 - Low poly model", uid: 'e2678da920cc4be68dbc193727919ffb' },
  { car: 'negotiator', name: "Negotiator '80 - Low poly model", uid: '892b2684fb37442299bfad9222cf331c' },
  { car: 'duke', name: "Duke '69 - Low Poly Model", uid: '46fed79f600c4fc69e060991f9e3e4f9' },
  { car: 'phoenix455', name: "Phoenix 455 '71 - Low poly model", uid: '955edc733c6d44fabc0ad7c246a15896' },
  { car: 'kiri94', name: "Kiri '94 - Low Poly model", uid: 'b92072c8cd9d4ee6b3c0be45de48223c' },
  { car: 'sanremo', name: "Sanremo '70 - Low poly model", uid: 'b2261c471645417a8b7e5882d541c248' },
  { car: 'tiara', name: "Tiara GT '83 - Low Poly model", uid: '8918b07a427443cd8d1b334d9ad213a5' },
  { car: 'hazer', name: "Hazer Turbo '81 - Low poly model", uid: 'ef6411864cd24046aad6ae75dbdb7ea7' },
  { car: 'libeccio', name: "Libeccio V6 '91 - Low poly model", uid: '2e14302c06b546b0821af441da718b68' },
  { car: 'bokaroo', name: "Bokaroo '67 - Low poly model", uid: '22015d1863d6455aa31cfd738b972c50' },
  { car: 'lasley', name: "Lasley '67 - Low poly model", uid: '1269720ec7b84c899eac77c1d325141e' },
  { car: 'canyon', name: "Canyon '75 Custom - Low poly model", uid: 'bd4c9883b9194ba1ac1c7f22300976b9' },
  { car: 'rancher', name: "Rancher '80 Lifted - Low Poly model", uid: 'fbf1767c4c3a450caa59c6431af79263' },
  { car: 'elalamo', name: "El Alamo '78 - Low Poly model", uid: '41b3a5c0bc534817b3311c3736c403e6' },
  { car: 'cheetah', name: "Cheetah '84 - Low poly Model", uid: 'c967ab4abbc54ae4b7933fd81a86c99c' },
  { car: 'exterminator', name: "Exterminator '00 - Low poly model", uid: '857f048c4bbb40b4be4fb0b765a52116' },
  { car: 'lightbody', name: "Lightbody Lifted '85 - Low poly model", uid: '67beae18c3d24be68f9c8f0ec382d8e3' },
  { car: 'conquer', name: "Conquer '89 Pickup - Low poly model", uid: '6c48c94be8974dc7a5932f697c0ba68f' },
  // boutique (15/12)
  { car: 'patrouille', name: "Fairheaven LT '80 Cop Cruiser - Low poly model", uid: '61766c1e6e1e4b2b803c174f33433a74' },
  { car: 'taxi90', name: "Illinois '90 Taxi #1 - Low poly model", uid: '72d91f4bce814818b3cd1f2de60f8ef2' },
  { car: 'corbeau', name: 'Shvan 92 Custom - Low poly model', uid: '46ebb084bed64843b8311d87fb0459d4' },
  { car: 'intercepteur', name: "Thunderbolt '96 Interceptor - Low poly model", uid: 'caf7ea9fdf90462cbdc2b0edf872ead8' },
  { car: 'tournee', name: 'French delivery van - Low poly model', uid: 'a350a422d200485ea57778dc42139edc' },
].map((c) => ({ ...c, author: 'Daniel Zhabotinsky', lic: 'CC-BY 4.0', link: SF + c.uid })).concat([
  // Heure de pointe (14/12) : logos et inscriptions retirés, allégés pour le jeu
  { car: 'tetard', name: 'Fiat Multipla 1998 3D Model', author: 'betier', uid: '53cb07fa6a264cca811952c7ff3f3b38' },
  { car: 'navette', name: 'Simple european Compact van', author: 'MaG80', uid: '794dd0d59d7d4eae9a15a87802546619' },
  { car: 'vivace', name: '1997 Peugeot 205', author: 'tonielpro520', uid: 'b0dbc2e209d545f9a2becdf9a7ab43ef' }, // Vivace 85 (logos et marque retirés)
  { car: 'stampede', name: 'Ford Mustang Shelby 2012', author: 'David_Holiday', uid: 'b60b3a520c024fd69416d56a71900626' },
].map((c) => ({ ...c, lic: 'CC-BY 4.0', link: SF + c.uid })), [
  // Ère spatiale (15/12) : logos retirés, allégés pour le jeu
  { car: 'vespera', name: 'Cyberpunk car', author: '3d_Bob', uid: 'b4301ff99d214d16a7a43708a5866bf0', lic: 'CC-BY 4.0' },
  { car: 'monolithe', name: 'Concept Car 037', author: 'unityfan777', uid: '646a3a31b0224379b6e767abc34d58dd', lic: 'CC0 (domaine public)' },
  { car: 'aerolys', name: 'Cyberpunk Hovercar', author: 'Lionsharp Studios', uid: '3205b1075bb44ffc826bce0c2a04d74c', lic: 'CC-BY-SA 4.0 (version modifiée sous la même licence)' },
  { car: 'seraphin', name: 'Aquaris', author: 'Arty Locksmith', uid: '536c520fbba247029cce4e1ee26891b6', lic: 'CC-BY 4.0' },
  { car: 'prisme', name: 'blnk-100 concept hovering car', author: 'DEDROX (Raghavprasanna)', uid: '2a61db68f0b14185ba690d2e22dd037c', lic: 'CC-BY 4.0' },
  // Ère dimensionnelle (15/12) : glisseurs choisis par Adrien, réorientés et allégés pour le jeu
  { car: 'givrecoeur', name: 'Futuristic Sci-Fi Car', author: 'dylanheyes', uid: '525bb5ad44d34ad1b74aca686ea836a4', lic: 'CC-BY 4.0' },
  { car: 'braise', name: 'Airspeeder', author: 'dylanheyes', uid: 'b9750cb9f120484a9c0bd9e85e0af6e6', lic: 'CC-BY 4.0' },
  { car: 'chromaflux', name: 'Speeder', author: 'Rasmus.Eist', uid: '0a2a571ccd4f48a6b78dd65e6e668890', lic: 'CC-BY 4.0' },
  { car: 'metronomex', name: 'Christmas present: Sci-Fi Flyer', author: 'tryfield', uid: '82b176608d5f46be84e2674da9c33b8e', lic: 'CC-BY 4.0 (sol retiré)' },
  { car: 'neant', name: 'AIRSCOUT (DRAFT)', author: 'Ilya Shevchuk', uid: 'c634bec3b7db4780a51ffeaa853aa04e', lic: 'CC-BY 4.0 (un seul des deux vaisseaux, allégé)' },
].map((c) => ({ ...c, link: SF + c.uid })));
// Sons d'effets (assets/sfx, fabriqués par tools/sfx/build_sfx.py) : CC0 ou CC-BY seulement
export const SFX_CREDITS = [
  { what: 'Moteur 6 cylindres (boucles)', name: 'E-type Jaguar, car engine, rev, idle', author: 'Dan_AudioFile', lic: 'CC-BY 4.0', link: 'https://freesound.org/people/Dan_AudioFile/sounds/614700/' },
  { what: 'Moteur V6 (boucles)', name: 'DeLorean DMC-12 (V6 PRV engine)', author: 'SkyernAklea', lic: 'CC-BY 4.0', link: 'https://freesound.org/people/SkyernAklea/sounds/623436/' },
  { what: 'Moteur V8 (boucle en charge)', name: 'v8 engine rev', author: 'overmedium', lic: 'CC0', link: 'https://freesound.org/people/overmedium/sounds/651534/' },
  { what: 'Moteur V8 (boucle au ralenti)', name: 'AC Cobra Engine', author: 'Joseph Sardin (BigSoundBank)', lic: 'CC0', link: 'https://bigsoundbank.com/ac-cobra-engine-s0534.html' },
  { what: 'Crissements de pneus', name: 'Screeching tires #1 et #2', author: 'Joseph Sardin (BigSoundBank)', lic: 'CC0', link: 'https://bigsoundbank.com/sound-2368-screeching-tires-1.html' },
  { what: 'Chocs', name: 'Impact Sounds', author: 'Kenney', lic: 'CC0', link: 'https://kenney.nl/assets/impact-sounds' },
  { what: 'Chocs et tôle', name: '100 CC0 metal and wood SFX', author: 'rubberduck', lic: 'CC0', link: 'https://opengameart.org/content/100-cc0-metal-and-wood-sfx' },
];
export const OTHER_CREDITS = [
  { what: 'Voitures, jantes, maisons et décors', who: 'Modèles générés pour Retrofury (Meshy)', lic: 'Propriété du projet' },
  { what: 'Taj Mahal', who: 'Fait pour Retrofury (Blender, style maison)', lic: 'Propriété du projet' },
  { what: 'Carte du globe', who: 'Natural Earth (world-atlas)', lic: 'Domaine public' },
  { what: 'Moteur 3D', who: 'three.js', lic: 'MIT' },
  { what: 'Moteurs synthétisés, boost, vent, ambiances', who: 'Faits pour Retrofury (synthèse en temps réel)', lic: 'Propriété du projet' },
];
