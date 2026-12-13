// Musique en fichiers (assets/music/). Licences libres uniquement : CC0 ou CC-BY (jamais NC, ND, IA ni licence maison).
// Adrien (13/12) : 1 morceau de menu en boucle, en fondu au départ d'une course ; à chaque course, un morceau tiré au hasard
// parmi les morceaux de course (fichiers + morceaux composés pour le jeu, 140 bpm et plus). Certaines cartes ont leurs morceaux.
// Tant qu'une liste est vide, le jeu joue ses morceaux synthétisés (src/client/audio.js), donc rien ne casse.

// id → { file, title, author, lic, link, bpm, gain? }
export const MUSIC_FILES = {};

export const MENU_MUSIC = null;      // id du morceau de menu (null = boucle synthétisée « menu »)
export const RACE_MUSIC = [];        // ids des morceaux de course tirés au hasard
export const MAP_MUSIC = {};         // id de circuit → [ids] : remplace le tirage sur ces cartes

// Morceaux outrun composés pour le jeu (synthé intégré), ajoutés au tirage des courses
export const COMPOSED_RACE = ['nuit', 'fureur', 'nocturne', 'vitesse', 'chrome'];

export const musicCredits = () => Object.values(MUSIC_FILES).map((m) => ({ name: m.title, author: m.author, lic: m.lic, link: m.link }));
