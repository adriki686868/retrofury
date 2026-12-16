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
  // Radios du 16/12 (fichiers trouvés en CC0 / CC-BY, sans IA, téléchargés par Adrien)
  final_hour:    { file: 'assets/music/isaiah_final_hour.mp3', title: 'Final Hour', author: 'isaiah658', lic: 'CC0', link: 'https://opengameart.org/content/final-hour', bpm: 172 },
  hyper_ultra:   { file: 'assets/music/cynic_hyper_ultra_racing.mp3', title: 'Hyper Ultra Racing', author: 'cynicmusic', lic: 'CC0', link: 'https://opengameart.org/content/hyper-ultra-racing', bpm: 172 },
  escp_rush_hour: { file: 'assets/music/escp_rush_hour.mp3', title: 'Rush Hour', author: '< e s c p >', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 175 },
  escp_banger: { file: 'assets/music/escp_banger.mp3', title: 'Banger', author: '< e s c p > feat. frosthardr', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 172 },
  escp_foggy_day: { file: 'assets/music/escp_foggy_day.mp3', title: 'Foggy Day', author: '< e s c p > feat. Sub-d', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 172 },
  escp_in_the_air: { file: 'assets/music/escp_in_the_air.mp3', title: 'In The Air', author: '< e s c p > feat. stixthule', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 172 },
  escp_fata_morgana: { file: 'assets/music/escp_fata_morgana.mp3', title: 'Fata Morgana', author: '< e s c p > feat. Roanian', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 172 },
  escp_long_distance_runner: { file: 'assets/music/escp_long_distance_runner.mp3', title: 'Long Distance Runner', author: '< e s c p > feat. axtoncrolley', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 175 },
  escp_ride_that_train: { file: 'assets/music/escp_ride_that_train.mp3', title: 'Ride That Train', author: '< e s c p >', lic: 'CC-BY 4.0', link: 'https://escpmusic.itch.io/urbanarium', bpm: 172 },
  jg_sunset_relay: { file: 'assets/music/elevchyt_sunset_relay.mp3', title: 'Sunset Relay', author: 'elevchyt', lic: 'CC-BY 4.0', link: 'https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free', bpm: 162 },
  jg_midnight_trial: { file: 'assets/music/elevchyt_midnight_trial.mp3', title: 'Midnight Trial', author: 'elevchyt', lic: 'CC-BY 4.0', link: 'https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free', bpm: 162 },
  jg_activez_les_plaisir: { file: 'assets/music/elevchyt_activez_les_plaisir.mp3', title: 'Activez Les Plaisir', author: 'elevchyt', lic: 'CC-BY 4.0', link: 'https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free', bpm: 162 },
  jg_jungle_jargon: { file: 'assets/music/elevchyt_jungle_jargon.mp3', title: 'Jungle Jargon', author: 'elevchyt', lic: 'CC-BY 4.0', link: 'https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free', bpm: 162 },
  jg_short_circuit: { file: 'assets/music/elevchyt_short_circuit.mp3', title: 'Short Circuit', author: 'elevchyt', lic: 'CC-BY 4.0', link: 'https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free', bpm: 162 },
  ofdn_nectar: { file: 'assets/music/ofdn_nectar.mp3', title: 'Nectar', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_silence: { file: 'assets/music/ofdn_silence.mp3', title: 'Silence', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_pure: { file: 'assets/music/ofdn_pure.mp3', title: 'Pure', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_evolution: { file: 'assets/music/ofdn_evolution.mp3', title: 'Evolution', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_march: { file: 'assets/music/ofdn_march.mp3', title: 'March', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_control: { file: 'assets/music/ofdn_control.mp3', title: 'Control', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_blue: { file: 'assets/music/ofdn_blue.mp3', title: 'Blue', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_deep_care: { file: 'assets/music/ofdn_deep_care.mp3', title: 'Deep Care', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_gain: { file: 'assets/music/ofdn_gain.mp3', title: 'Gain', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_jellyfish: { file: 'assets/music/ofdn_jellyfish.mp3', title: 'Jellyfish', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
  ofdn_temples: { file: 'assets/music/ofdn_temples.mp3', title: 'Temples', author: 'Of Far Different Nature', lic: 'CC-BY 4.0', link: 'https://fardifferent.bandcamp.com/', bpm: 129 },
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
  { id: 'outrun', name: 'Néon FM', style: 'Outrun / synthwave', tracks: [MENU_MUSIC, ...RACE_MUSIC] }, // Neon Owl (ex-thème du menu) compris
  { id: 'dnb', name: 'Turbo Breaks', style: 'Drum & bass énergique', tracks: ['final_hour', 'escp_banger', 'escp_foggy_day', 'escp_long_distance_runner', 'escp_ride_that_train'] },
  { id: 'liquid', name: 'Liquid Horizon', style: 'Drum & bass mélodique', tracks: ['escp_rush_hour', 'escp_in_the_air', 'escp_fata_morgana', 'hyper_ultra'] },
  { id: 'jungle', name: 'Radio 32 Bits', style: 'Jungle rétro façon années 90', tracks: ['jg_sunset_relay', 'jg_midnight_trial', 'jg_activez_les_plaisir', 'jg_jungle_jargon', 'jg_short_circuit'] },
  { id: 'deep', name: 'Deep Asphalte', style: 'Électro profonde, 129 bpm', tracks: ['ofdn_nectar', 'ofdn_silence', 'ofdn_pure', 'ofdn_evolution', 'ofdn_march', 'ofdn_control', 'ofdn_blue', 'ofdn_deep_care', 'ofdn_gain', 'ofdn_jellyfish', 'ofdn_temples'] },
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
