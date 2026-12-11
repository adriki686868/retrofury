# Architecture et principes

## Performances graphiques et fluidité
- Simulation à pas fixe de 60 Hz, rendu interpolé entre deux pas : mouvement fluide à 60, 120 ou 144 Hz, et physique identique quel que soit l'écran.
- Décor répétitif en `InstancedMesh` (un seul appel de dessin par type d'objet : palmiers, buissons, maisons, rochers, herbe).
- Piste, vibreurs et lignes fusionnés en un seul maillage ; barrières en un seul maillage.
- Une seule lumière à ombres, dont la zone suit le joueur ; ombres désactivées en qualité basse.
- Qualité « Auto » : la résolution de rendu baisse si l'image passe sous ~50 i/s, puis remonte.
- Aucun fichier à télécharger hors Three.js : géométries, textures de bannière et sons sont générés.

## Multijoueur (étape 3)
- `src/shared/` ne dépend ni du DOM ni de Three.js : le même code tourne sur un serveur Node.
- Serveur autoritaire : le serveur exécute `stepRace` ; les clients n'envoient que leurs entrées
  (gaz, frein, volant, drift, boost) numérotées. Le serveur ignore toute position envoyée par un client.
- Client : prédiction locale de sa voiture + réconciliation avec l'état serveur ; interpolation des autres voitures (~100 ms de tampon).
- Transport : WebSocket (binaire, positions quantifiées) ; envoi plus fréquent pour les voitures proches.
- Salons isolés (un objet `race` par salon) : un processus peut héberger de nombreux salons, et on ajoute des processus pour monter en charge.
- Limite de joueurs : un réglage par salon (10 au départ), extensible.

## Sécurité
- Le client n'est jamais cru : validation des entrées (bornes, fréquence), vitesse et position calculées par le serveur.
- Codes de salon aléatoires, limitation de débit des connexions et des messages.
- Progression et monnaie stockées côté serveur uniquement (rien de modifiable dans le navigateur).

## Modes
Chaque mode réagit aux événements de `race.js` (`go`, `lap`, `finish`, `pickup`) :
course, contre-la-montre (fantôme), puis élimination, endurance, et la campagne « tour du monde ».
