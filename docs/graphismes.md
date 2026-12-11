# Préparation des graphismes

## Brancher un modèle 3D (GLB, par ex. Meshy)
1. Déposer le fichier dans `assets/cars/<id>.glb` (voitures) ou `assets/props/` (décors).
2. Ajouter une ligne dans `src/client/models.js`, par ex. `solstice: { url: 'assets/cars/solstice.glb' },`.
3. C'est tout : le modèle est mis à l'échelle de la voiture (longueur de collision), posé au sol et centré.
   Tant qu'il charge, ou s'il est introuvable, le modèle actuel reste affiché.

Options : `rotY` (si le modèle ne regarde pas vers l'avant), `lift` (hauteur), `keepWheels` (garder les roues actuelles).
Roues animées si les objets s'appellent `wheel…` ; roues avant (braquage) : `wheel_fl`, `wheel_fr` ou un nom contenant `front`.
Fichiers compressés acceptés (Draco, Meshopt). Viser moins de 2 Mo et 30 000 triangles par voiture.

## Lueur néon
Réglages > « Lueur néon » : post-traitement (bloom), chargé seulement si activé. Réglages dans `src/client/post.js` (BLOOM).
Les matériaux avec `emissive` fort (néons, feux, boost) sont ceux qui brillent.

## Qualité
`QUALITY` dans `src/client/main.js` : résolution, taille des ombres et budget de pixels par niveau ; le mode Auto baisse la résolution si l'image ralentit.
