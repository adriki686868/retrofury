// Modèles 3D externes (GLB, par ex. exportés de Meshy). Laisser vide = modèles procéduraux actuels.
// Pour brancher un modèle : déposer le fichier dans assets/cars/ et ajouter une ligne ici, par ex.
//   solstice: { url: 'assets/cars/solstice.glb' },
// Options : rotY (radians, si le modèle ne regarde pas vers +Z), keepWheels (garder les roues
// procédurales quand le modèle n'a pas de roues séparées), lift (décalage vertical en mètres).
// Roues animées automatiquement si les objets du GLB s'appellent « wheel… » (avant : « wheel_f… » ou « …front… »).
const meshy = (id, extra = {}) => ({ url: `assets/cars/${id}.glb`, rotY: Math.PI / 2, tint: true, rims: true, ...extra });
export const CAR_MODELS = {
  // clés : id de voiture ou silhouette (toutes les voitures de cette silhouette)
  solstice: meshy('solstice'), tempete: meshy('tempete'), lynx: meshy('lynx'), mistral: meshy('mistral'),
  kodiak: meshy('kodiak', { wheels: { f: 1.32, r: -1.25, x: 0.87, R: 0.39, hub: 0.44 } }), phenix: meshy('phenix'), comete: meshy('comete'),
  // voitures à carrosserie propre (choisies par Adrien, copies fidèles, 12/12)
  vortex: meshy('vortex'), belier: meshy('belier', { wheels: { f: 1.37, r: -1.14, x: 0.84, R: 0.39, hub: 0.44 } }), laurier: meshy('laurier', { driver: { pos: [0.3, 1.0, -0.02], scale: 1.55 } }), podium: meshy('podium'), globetrotter: meshy('globetrotter'),
  escale: meshy('escale'), equateur: meshy('equateur'), marathon: meshy('marathon'), sentinelle: meshy('sentinelle', { wheels: { f: 1.36, r: -1.5, x: 0.93, R: 0.34, hub: 0.34 } }), riviera: meshy('riviera'),
  vesuvio: meshy('vesuvio'), brume: meshy('brume'), bahn: meshy('bahn', { wheels: { f: 1.33, r: -1.24, x: 0.87, R: 0.34, hub: 0.34 } }), baobab: meshy('baobab'), kaze: meshy('kaze'), apex: meshy('apex'),
  samba: meshy('samba', { tint: false }),
  // Course : modèles Sketchfab allégés (avant du modèle vers +X, d'où rotY -90°), avec leurs propres roues (Asti : jantes du jeu)
  milano: meshy('milano', { rims: false, rotY: -Math.PI / 2 }), ace: meshy('ace', { rims: false, rotY: -Math.PI / 2 }),
  kiri: meshy('kiri', { rims: false, rotY: -Math.PI / 2 }), asti: meshy('asti', { rotY: -Math.PI / 2, wheels: { f: 1.33, r: -1.38, x: 0.76, R: 0.345, hub: 0.15 } }),
  saba: meshy('saba', { rims: false, rotY: -Math.PI / 2 }),
  conquer: meshy('conquer', { rims: false, rotY: -Math.PI / 2 }),
  lightbody: meshy('lightbody', { rims: false, rotY: -Math.PI / 2 }),
  exterminator: meshy('exterminator', { rims: false, rotY: -Math.PI / 2 }),
  cheetah: meshy('cheetah', { rims: false, rotY: -Math.PI / 2 }),
  elalamo: meshy('elalamo', { rims: false, rotY: -Math.PI / 2 }),
  rancher: meshy('rancher', { rims: false, rotY: -Math.PI / 2 }),
  canyon: meshy('canyon', { rims: false, rotY: -Math.PI / 2 }),
  lasley: meshy('lasley', { rims: false, rotY: -Math.PI / 2 }),
  bokaroo: meshy('bokaroo', { rims: false, rotY: -Math.PI / 2 }),
  libeccio: meshy('libeccio', { rims: false, rotY: -Math.PI / 2 }),
  hazer: meshy('hazer', { rims: false, rotY: -Math.PI / 2 }),
  tiara: meshy('tiara', { rims: false, rotY: -Math.PI / 2 }),
  sanremo: meshy('sanremo', { rims: false, rotY: -Math.PI / 2 }),
  kiri94: meshy('kiri94', { rims: false, rotY: -Math.PI / 2 }),
  phoenix455: meshy('phoenix455', { rims: false, rotY: -Math.PI / 2 }),
  duke: meshy('duke', { rims: false, rotY: -Math.PI / 2 }),
  negotiator: meshy('negotiator', { rims: false, rotY: -Math.PI / 2 }),
  fairheaven: meshy('fairheaven', { rims: false, rotY: -Math.PI / 2 }),
  colby: meshy('colby', { rims: false, rotY: -Math.PI / 2 }),
  // Heure de pointe : modèles Sketchfab préparés (avant vers +Z, roues wheel_front_l…, logos retirés) ; Stampède garde sa robe rouge à bandes
  tetard: meshy('tetard', { rims: false, rotY: 0, paintMat: 'Car_paint_fiat' }), navette: meshy('navette', { rims: false, rotY: 0, paintMat: 'CarPaint' }),
  stampede: meshy('stampede', { rims: false, rotY: 0, tint: false }),
  // compacte Sketchfab (avant vers +Z) : matériaux séparés, seule la carrosserie (Body_Paint) prend la peinture
  vivace: meshy('vivace', { rims: false, rotY: 0, paintMat: 'Body_Paint' }),
  // boutique (15/12) : Sketchfab Daniel Zhabotinsky, avant vers +X, roues d'origine (tools : prep des pivots wheel_front_l…, logos/plaques retirés)
  patrouille: meshy('patrouille', { rims: false, rotY: -Math.PI / 2, tint: false }), taxi90: meshy('taxi90', { rims: false, rotY: -Math.PI / 2, tint: false }),
  intercepteur: meshy('intercepteur', { rims: false, rotY: -Math.PI / 2, tint: false }), corbeau: meshy('corbeau', { rims: false, rotY: -Math.PI / 2 }),
  tournee: meshy('tournee', { rims: false, rotY: Math.PI / 2, paintMat: 'body' }), // ce modèle regarde -X
  // monoplace : roues découvertes placées à la main sur les moyeux du modèle (mètres, une fois le modèle à l'échelle)
  // Ère spatiale (Adrien 15/12 : modèles Sketchfab n° 1, 6, 10, 14) : une voiture par planète
  vespera: meshy('vespera', { rims: false, rotY: Math.PI, tint: false, bakedWheels: true }), // roues dessinées dans la caisse
  monolithe: meshy('monolithe', { rims: false, rotY: Math.PI, paintMat: 'body_color_supra.001' }),
  aerolys: meshy('aerolys', { rims: false, rotY: 0, paintMat: 'cdp_body', darkPaint: true, bakedWheels: true }), // volante : train d'atterrissage retiré
  prisme: meshy('prisme', { rims: false, rotY: Math.PI / 2, paintMat: 'Material', bakedWheels: true }), // volante
  seraphin: meshy('seraphin', { rims: false, rotY: 0, tint: false, bakedWheels: true, antimatter: true }), // Soleil : voiture d'antimatière (peau en shader)
  // Ère dimensionnelle : glisseurs (Sketchfab, choisis par Adrien sur 2 planches)
  givrecoeur: meshy('givrecoeur', { rims: false, rotY: Math.PI, tint: false, bakedWheels: true }),
  braise: meshy('braise', { rims: false, rotY: 0, tint: false, bakedWheels: true }),
  chromaflux: meshy('chromaflux', { rims: false, rotY: Math.PI / 2, tint: false, bakedWheels: true }),
  metronomex: meshy('metronomex', { rims: false, rotY: -Math.PI / 2, tint: false, bakedWheels: true }),
  neant: meshy('neant', { rims: false, rotY: -Math.PI / 2, tint: false, bakedWheels: true }),
  fulgur: meshy('fulgur', { darkPaint: true, slicks: true, wheels: { f: 1.61, r: -1.51, x: 0.98, R: 0.37, hub: 0.33 } }),
};
// Jantes (Meshy) : roue complète, axe le long de Z dans le fichier. Interchangeables au garage.
export const RIMS = {
  sport5: { name: 'Sport 5 branches', url: 'assets/rims/sport5.glb' },
  mesh: { name: 'Croisillons', url: 'assets/rims/mesh.glb' },
  deep: { name: 'Jante creuse', url: 'assets/rims/deep.glb' },
  turbine: { name: 'Turbine', url: 'assets/rims/turbine.glb' },
  rally: { name: 'Rallye', url: 'assets/rims/rally.glb' },
  aero: { name: 'Aéro', url: 'assets/rims/aero.glb' },
};
export const DEFAULT_RIM = { solstice: 'sport5', tempete: 'deep', lynx: 'mesh', mistral: 'aero', kodiak: 'sport5', phenix: 'turbine', comete: 'sport5',
  vortex: 'turbine', belier: 'deep', laurier: 'mesh', podium: 'sport5', globetrotter: 'rally', escale: 'sport5', equateur: 'aero', marathon: 'mesh', sentinelle: 'sport5',
  riviera: 'deep', vesuvio: 'mesh', brume: 'deep', bahn: 'turbine', baobab: 'mesh', kaze: 'sport5', apex: 'deep', samba: 'aero' };
// Décors : même principe (arbres, bâtiments, monuments…), utilisés par les scènes.
export const PROP_MODELS = {
};

// Monuments propres à chaque carte du Tour (Meshy) : hauteur en mètres
const L = (f, height) => ({ url: `assets/landmarks/${f}.glb`, height });
export const LANDMARKS = {
  w_route_des_chateaux: [L('paris_eiffel', 160), L('paris_arc', 38), L('paris_notredame', 48), L('paris_louvre', 26), L('paris_sacrecoeur', 55)],
  corniche: [L('fr_corniche', 22)],
  w_champs_de_lavande: [L('fr_lavande', 16)],
  w_col_du_mont_blanc: [L('fr_montblanc', 12)],
  l_grand_circuit_de_provence: [L('fr_pontdugard', 40)],
  w_cote_amalfitaine: [L('it_amalfi', 40)],
  w_colisee_express: [L('it_colisee', 42)],
  w_canaux_de_venise: [L('it_venise', 12)],
  w_collines_de_toscane: [L('it_toscane', 14)],
  l_anneau_des_apennins: [L('it_apennins', 36)],
  w_sierra_andalouse: [L('es_alhambra', 30)],
  w_ramblas_de_minuit: [L('es_sagrada', 120)],
  w_plaza_flamenca: [L('es_toros', 22)],
  w_costa_brava: [L('es_phare', 28)],
  l_ruta_de_la_meseta: [L('es_moulin', 14), L('es_moulin', 14)],
  w_brouillard_de_londres: [L('uk_bigben', 96), L('uk_towerbridge', 60)],
  w_lacs_des_highlands: [L('uk_eileandonan', 24)],
  w_falaises_blanches: [L('uk_falaise', 34)],
  w_docks_de_liverpool: [L('uk_liver', 70)],
  l_grand_prix_des_landes_ecossaises: [L('uk_cottage', 8), L('uk_cottage', 8)],
  oktoberfest: [L('de_bierzelt', 12)],
  autobahn: [L('de_pont', 12), L('de_pont', 12)],
  w_foret_noire: [L('de_fachwerk', 12)],
  w_berlin_neon: [L('de_brandenburg', 26)],
  l_ring_des_forets: [L('de_neuschwanstein', 65)],
  w_palais_de_marbre: [L('in_taj_bl', 42)], // Taj Mahal style maison (Blender par script, tools/blender/taj.py, Adrien 13/12)
  // Modèles Sketchfab CC-BY (auteurs cités dans src/shared/credits.js, écran Crédits), choisis par Adrien le 13/12
  w_baie_de_sydney: [L('au_opera', 28)],
  w_golden_gate: [L('us_goldengate', 45)],
  w_shanghai_de_nuit: [L('cn_perle', 150)],
  fjord: [L('no_rorbu', 7), L('no_village_fjord', 8)],
  w_dia_de_los_muertos: [L('mx_crane', 14)],
  l_route_de_la_soie: [L('cn_caravanserail', 18)],
  // Style maison (Blender par script, tools/blender/monuments.py), choisi par Adrien le 13/12
  givre: [L('no_stavkirke', 20)],
  w_toundra_polaire: [L('ca_inukshuk', 9)],
  l_route_circulaire: [L('is_hallgrimskirkja', 48)],
  l_alpes_du_sud: [L('nz_tekapo', 11)],
  l_traversee_du_desert: [L('eg_dromadaires', 7)],
  w_mont_fuji: [L('jp_pagode', 24)],
  pyramides: [L('eg_pyramides', 40)],
  w_delta_du_nil: [L('eg_felouque', 12)], w_dunes_du_sinai: [L('eg_campement', 6)], w_bazar_du_caire: [L('eg_mosquee', 30)],
  w_allee_des_baobabs: [L('mg_baobabs', 17)], w_foret_des_lemuriens: [L('mg_arbre_geant', 20)], w_plages_de_nosy_be: [L('mg_paillote', 9)], l_grand_raid_de_l_ile_rouge: [L('mg_cases_rouges', 10)],
  w_cap_des_tempetes: [L('za_phare', 25)], w_piste_du_safari: [L('za_lodge', 10)], w_route_des_vins: [L('za_ferme_cap', 12)], l_boucle_du_karoo: [L('za_eolienne', 12)],
  w_pampa_infinie: [L('ar_estancia', 8)], w_tango_de_buenos_aires: [L('ar_caminito', 9)], l_route_des_andes: [L('ar_christ_andes', 14)],
  w_lagon_de_cancun: [L('mx_palapa', 10)], l_carrera_del_sol: [L('mx_hacienda', 9)],
  w_rocheuses: [L('ca_hotel_rocheuses', 22), L('ca_lac_banff', 42)], w_vieux_quebec: [L('ca_chateau_quebec', 34)], l_transcanadienne: [L('ca_totem', 11), L('ca_lac_banff', 42)],
  cristal: [L('no_cabane_lac', 8)], w_aurore_boreale: [L('no_observatoire', 12)], l_route_du_cap_nord: [L('no_globe_cap_nord', 10)],
  w_cerisiers_de_kyoto: [L('jp_torii', 10)], w_carrefour_de_tokyo: [L('jp_tour_ecrans', 45)], l_grand_ring_de_honshu: [L('jp_tribune', 10)],
  w_grande_muraille: [L('cn_muraille', 14)], w_rizieres_en_terrasses: [L('cn_pavillon_rizieres', 10)],
  w_bazar_de_delhi: [L('in_echoppes', 6)], w_plages_de_goa: [L('in_eglise_goa', 18)], w_contreforts_de_l_himalaya: [L('in_monastere', 16)], l_grand_trunk_road: [L('in_camion', 5)],
  w_outback_rouge: [L('au_eolienne_outback', 12)], w_grande_barriere: [L('au_ponton', 7)], l_nullarbor_infini: [L('au_road_train', 5)],
  w_glaciers_bleus: [L('nz_refuge_glacier', 7)], w_collines_vertes: [L('nz_maison_colline', 8)],
  w_route_66: [L('us_diner', 10)], w_manhattan: [L('us_gratte_ciel', 90)], l_grand_prix_d_amerique: [L('us_tribune', 11)],
};
