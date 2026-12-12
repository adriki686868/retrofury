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
  kodiak: meshy('kodiak'), phenix: meshy('phenix'), comete: meshy('comete'),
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
export const DEFAULT_RIM = { solstice: 'sport5', tempete: 'deep', lynx: 'mesh', mistral: 'aero', kodiak: 'rally', phenix: 'turbine', comete: 'sport5' };
// Décors : même principe (arbres, bâtiments, monuments…), utilisés par les scènes.
export const PROP_MODELS = {
};
