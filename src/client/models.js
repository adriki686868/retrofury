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
  vortex: meshy('vortex'), belier: meshy('belier', { wheels: { f: 1.37, r: -1.14, x: 0.84, R: 0.39, hub: 0.44 } }), laurier: meshy('laurier'), podium: meshy('podium'), globetrotter: meshy('globetrotter'),
  escale: meshy('escale'), equateur: meshy('equateur'), marathon: meshy('marathon'), sentinelle: meshy('sentinelle', { wheels: { f: 1.36, r: -1.5, x: 0.93, R: 0.34, hub: 0.34 } }), riviera: meshy('riviera'),
  vesuvio: meshy('vesuvio'), brume: meshy('brume'), bahn: meshy('bahn', { wheels: { f: 1.33, r: -1.24, x: 0.87, R: 0.34, hub: 0.34 } }), baobab: meshy('baobab'), kaze: meshy('kaze'), apex: meshy('apex'),
  samba: meshy('samba', { tint: false }),
  // monoplace : roues découvertes placées à la main sur les moyeux du modèle (mètres, une fois le modèle à l'échelle)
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
};
