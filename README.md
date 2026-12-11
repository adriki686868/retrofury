# Retrofury

Jeu de course arcade multijoueur original, jouable dans le navigateur (Three.js).
Nom provisoire. Tout est original : voitures, circuits, musique (synthétisée), interface.

## Lancer en local (solo + multijoueur)

```sh
npm install
npm run dev        # http://localhost:8080 , salons sur ws://localhost:8080/ws
npm test           # tests multijoueur de bout en bout
```

Pour tester comme sur Cloudflare : `npx wrangler dev`. Pour simuler de la latence : ajouter `?lag=150` à l'adresse.

## Mise en ligne (Cloudflare, gratuit)

Méthode conseillée, sans aucun mot de passe à partager : dans le tableau de bord Cloudflare,
Workers & Pages → Créer → Importer un dépôt → choisir `retrofury`. Cloudflare lit `wrangler.jsonc`
et redéploie automatiquement à chaque modification poussée sur GitHub.
Méthode manuelle : `npx wrangler login` puis `npx wrangler deploy`.

## Multijoueur

Menu → Multijoueur → Créer un salon, puis « Copier le lien d'invitation » (ou donner le code à 5 lettres).
L'hôte choisit le nombre de pilotes IA et de tours, puis lance. Jusqu'à 10 joueurs par salon.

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
  protocol.js         messages réseau, compression et validation des commandes
server/
  room.js             un salon : joueurs, simulation autoritaire 60 Hz, états 30 Hz, anti-spam
  node-server.mjs     serveur Node (dev local ou hébergeur Node)
  cloudflare-worker.js  hébergement Cloudflare : un Durable Object par salon
test/                 tests automatiques
src/client/           rendu et présentation uniquement
  net.js              connexion, prédiction de sa voiture, réconciliation, interpolation des autres
  main.js             boucle de jeu, caméras, HUD, fantôme, menus
  scene.js            décor (île, mer, ciel, piste, végétation instanciée)
  carModel.js         modèle 3D low-poly de la voiture
  effects.js          traces de pneus et fumée
  audio.js            moteur, effets et musique synthétisés (Web Audio)
  input.js            clavier + manette
  settings.js         réglages du joueur (stockés dans le navigateur)
```

Voir `docs/ARCHITECTURE.md` pour les choix techniques (performances, multijoueur, sécurité).
