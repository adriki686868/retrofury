// Modèles 3D externes (GLB, par ex. exportés de Meshy). Laisser vide = modèles procéduraux actuels.
// Pour brancher un modèle : déposer le fichier dans assets/cars/ et ajouter une ligne ici, par ex.
//   solstice: { url: 'assets/cars/solstice.glb' },
// Options : rotY (radians, si le modèle ne regarde pas vers +Z), keepWheels (garder les roues
// procédurales quand le modèle n'a pas de roues séparées), lift (décalage vertical en mètres).
// Roues animées automatiquement si les objets du GLB s'appellent « wheel… » (avant : « wheel_f… » ou « …front… »).
export const CAR_MODELS = {
  // clés : id de voiture ou silhouette (toutes les voitures de cette silhouette)
  solstice: { url: 'assets/cars/solstice.glb', rotY: Math.PI / 2, tint: true, bakedWheels: true },
};
// Décors : même principe (arbres, bâtiments, monuments…), utilisés par les scènes.
export const PROP_MODELS = {
};
