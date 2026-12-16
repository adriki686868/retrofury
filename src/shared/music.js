// Musique en fichiers (assets/music/). Licences libres uniquement : CC0 ou CC-BY (jamais NC, ND, IA ni licence maison).
// Adrien (13/12) : 1 morceau de menu en boucle, en fondu au départ d'une course ; à chaque course, un morceau tiré au hasard
// parmi les morceaux de course (fichiers + morceaux composés pour le jeu, 140 bpm et plus). Certaines cartes ont leurs morceaux.
// Tant qu'une liste est vide, le jeu joue ses morceaux synthétisés (src/client/audio.js), donc rien ne casse.

// id → { file, title, author, lic, link, bpm, gain? }
export const MUSIC_FILES = {
  neon_owl:      { file: 'assets/music/zodik_neon_owl.mp3', title: 'Neon Owl', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-neon-owl', bpm: 128 },
  driz:          { file: 'assets/music/zodik_driz.mp3', title: 'Driz', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-driz', bpm: 95 },
  future_travel: { file: 'assets/music/zodik_future_travel.mp3', title: 'Future Travel', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-future-travel', bpm: 94 },
  path_zion:     { file: 'assets/music/zodik_path_zion.mp3', title: 'Path Zion', author: 'Zodik', lic: 'CC-BY 3.0', link: 'https://opengameart.org/content/zodik-path-zion', bpm: 160 },
  flight:        { file: 'assets/music/nlv_flight.mp3', title: 'Flight', author: 'NLV', lic: 'CC-BY 3.0', link: 'https://opengameart.org/users/nlv', bpm: 170 },
  eyeless:       { file: 'assets/music/never_sleep_eyeless.mp3', title: 'Eyeless (Retrowave)', author: 'Never Sleep', lic: 'CC-BY 4.0', link: 'https://opengameart.org/content/eyeless-retrowave', bpm: 96 },
};
// Fichiers ramenés à -14 LUFS (ffmpeg loudnorm) ; gain commun pour rester au niveau des effets et des morceaux synthétisés.
for (const m of Object.values(MUSIC_FILES)) m.gain ??= 0.6;

export const MENU_MUSIC = 'neon_owl'; // id du morceau de menu (null = boucle synthétisée « menu »)
export const RACE_MUSIC = ['driz', 'future_travel', 'path_zion', 'flight', 'eyeless']; // Adrien 13/12 22h : pour l'instant, 1 des 5 au hasard sur toutes les cartes        // ids des morceaux de course tirés au hasard
export const MAP_MUSIC = {};
// Radios (Adrien 16/12) : le joueur choisit une radio dans les Réglages (ou en pause) ; en course, elle enchaîne
// au hasard les morceaux de sa playlist, sans en rejouer un avant d'avoir passé tous les autres.
// Une radio vide (fichiers pas encore ajoutés) est cachée du choix ; « mix » = toutes les radios réunies.
export const RADIOS = [
  { id: 'outrun', name: 'Retro Outrun', tracks: RACE_MUSIC },
  { id: 'dnb', name: 'Drum & Bass', tracks: [] },
  { id: 'mix', name: 'Mélange (toutes les radios)', tracks: null },
];
export function radioTracks(id) {
  const r = RADIOS.find((x) => x.id === id);
  const list = !r ? [] : r.tracks ? r.tracks : [...new Set(RADIOS.flatMap((x) => x.tracks || []))];
  return list.filter((t) => MUSIC_FILES[t]);
}
/** Radios jouables (au moins un morceau) ; le mélange n'apparaît que s'il réunit au moins 2 radios. */
export const availableRadios = () => RADIOS.filter((r) => r.tracks ? radioTracks(r.id).length : RADIOS.filter((x) => x.tracks && radioTracks(x.id).length).length > 1);         // id de circuit → [ids] : remplace le tirage sur ces cartes (vide pour l'instant)

// Morceaux outrun composés pour le jeu (synthé intégré), ajoutés au tirage des courses
export const COMPOSED_RACE = []; // morceaux composés retirés du tirage (Adrien 13/12 22h) ; ex. ['nuit', 'fureur', 'nocturne', 'vitesse', 'chrome']

export const musicCredits = () => Object.values(MUSIC_FILES).map((m) => ({ name: m.title, author: m.author, lic: m.lic, link: m.link }));
