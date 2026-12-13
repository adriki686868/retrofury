// Musique en fichiers (assets/music/). Licences libres uniquement : CC0 ou CC-BY (jamais NC, ND, IA ni licence maison).
// Adrien (13/12) : 1 morceau de menu en boucle, en fondu au départ d'une course ; à chaque course, un morceau tiré au hasard
// parmi les morceaux de course (fichiers + morceaux composés pour le jeu, 140 bpm et plus). Certaines cartes ont leurs morceaux.
// Tant qu'une liste est vide, le jeu joue ses morceaux synthétisés (src/client/audio.js), donc rien ne casse.

// id → { file, title, author, lic, link, bpm, gain? }
export const MUSIC_FILES = {
  neon_owl:      { file: 'assets/music/zodik_neon_owl.mp3', title: 'Neon Owl', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-neon-owl', bpm: 128 },
  driz:          { file: 'assets/music/zodik_driz.mp3', title: 'Driz', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-driz', bpm: 95 },
  future_travel: { file: 'assets/music/zodik_future_travel.mp3', title: 'Future Travel', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-future-travel', bpm: 94 },
  path_zion:     { file: 'assets/music/zodik_path_zion.mp3', title: 'Path Zion', author: 'Zodik', lic: 'CC-BY 3.0 (à confirmer)', link: 'https://opengameart.org/content/zodik-path-zion', bpm: 160 },
  flight:        { file: 'assets/music/nlv_flight.mp3', title: 'Flight', author: 'NLV', lic: 'CC-BY (à confirmer)', link: 'https://opengameart.org/users/nlv', bpm: 170 },
  eyeless:       { file: 'assets/music/never_sleep_eyeless.mp3', title: 'Eyeless (Retrowave)', author: 'Never Sleep', lic: 'CC-BY 4.0', link: 'https://opengameart.org/content/eyeless-retrowave', bpm: 96 },
};
// Fichiers ramenés à -14 LUFS (ffmpeg loudnorm) ; gain commun pour rester au niveau des effets et des morceaux synthétisés.
for (const m of Object.values(MUSIC_FILES)) m.gain ??= 0.6;

export const MENU_MUSIC = 'neon_owl'; // id du morceau de menu (null = boucle synthétisée « menu »)
export const RACE_MUSIC = ['driz', 'future_travel', 'path_zion', 'flight'];        // ids des morceaux de course tirés au hasard
export const MAP_MUSIC = { givre: ['eyeless', 'driz'], cristal: ['eyeless', 'future_travel'] }; // cartes glace : plus planantes (proposition)         // id de circuit → [ids] : remplace le tirage sur ces cartes

// Morceaux outrun composés pour le jeu (synthé intégré), ajoutés au tirage des courses
export const COMPOSED_RACE = ['nuit', 'fureur', 'nocturne', 'vitesse', 'chrome'];

export const musicCredits = () => Object.values(MUSIC_FILES).map((m) => ({ name: m.title, author: m.author, lic: m.lic, link: m.link }));
