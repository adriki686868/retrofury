# Retrofury

Jeu de course arcade multijoueur original, jouable dans le navigateur (Three.js).
Nom provisoire. Tout est original : voitures, circuits, musique (synthétisée), interface.

## Lancer en local

Aucune installation : il suffit d'un petit serveur statique à la racine du dépôt.

```sh
npx serve .        # ou : python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 (ou le port affiché).

## Commandes

| Action | Clavier (AZERTY / QWERTY) | Manette |
|---|---|---|
| Accélérer | Z / W / ↑ | RT |
| Freiner, marche arrière | S / ↓ | LT |
| Tourner | Q D / A D / ← → | Stick gauche |
| Drift | Espace | A ou RB |
| Boost | Maj / E | X ou B |
| Caméra (derrière, basse, capot) | C | Y |
| Se replacer | R | Select |
| Pause | Échap | Start |

## Organisation du code

```
index.html            interface (menus, HUD) et import de Three.js
src/shared/           logique pure, sans rendu : tournera aussi sur le serveur
  track.js            définition des circuits, spline, requêtes de position
  cars.js             TOUTES les constantes de conduite, une entrée par voiture
  physics.js          physique arcade à pas fixe (60 Hz), collisions
  ai.js               pilotes IA (produisent des entrées comme un joueur)
  race.js             grille, compte à rebours, tours, classement, bonus
src/client/           rendu et présentation uniquement
  main.js             boucle de jeu, caméras, HUD, fantôme, menus
  scene.js            décor (île, mer, ciel, piste, végétation instanciée)
  carModel.js         modèle 3D low-poly de la voiture
  effects.js          traces de pneus et fumée
  audio.js            moteur, effets et musique synthétisés (Web Audio)
  input.js            clavier + manette
  settings.js         réglages du joueur (stockés dans le navigateur)
```

Voir `docs/ARCHITECTURE.md` pour les choix techniques (performances, multijoueur, sécurité).
