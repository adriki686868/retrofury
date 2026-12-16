import { WORLD_TRACKS } from './worldTracks.js';
import { CAREER_TRACKS } from './careerTracks.js';
import { EXTRA_TRACKS } from './extraTracks.js';
import { SPACE_TRACKS } from './spaceTracks.js';
import { DIM_TRACKS } from './dimTracks.js';
import { RUSH_PERIOD, LANES, LANE_W } from './rush.js';
// Géométrie des circuits : pur JS, sans Three.js, utilisable côté client ET côté serveur.
// Un circuit = une boucle de points de contrôle lissée (Catmull-Rom), rééchantillonnée
// à pas constant. Toutes les requêtes (position sur la piste, bord, progression) passent ici.

// Tracé « urbain » : une ligne brisée dont chaque angle est arrondi avec un rayon donné
// (virages serrés à angle droit, épingles), échantillonnée finement pour que la spline reste fidèle.
export function roundedPoly(poly, radii) {
  const n = poly.length, out = [];
  const corner = [];
  for (let i = 0; i < n; i++) {
    const P = poly[i], A = poly[(i - 1 + n) % n], B = poly[(i + 1) % n];
    let ax = P[0] - A[0], az = P[1] - A[1], bx = B[0] - P[0], bz = B[1] - P[1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    ax /= la; az /= la; bx /= lb; bz /= lb;
    const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); // angle signé du virage
    const r = Array.isArray(radii) ? radii[i] : radii;
    const d = Math.min(r * Math.tan(Math.abs(turn) / 2), la * 0.45, lb * 0.45); // recul du point de tangence
    corner.push({ P, ax, az, bx, bz, turn, d });
  }
  for (let i = 0; i < n; i++) {
    const c = corner[i], nx = corner[(i + 1) % n];
    // arc du virage i : de P - a*d à P + b*d
    const steps = Math.max(2, Math.ceil(Math.abs(c.turn) / 0.12));
    const sx = c.P[0] - c.ax * c.d, sz = c.P[1] - c.az * c.d;
    const ex = c.P[0] + c.bx * c.d, ez = c.P[1] + c.bz * c.d;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      // courbe de Bézier quadratique (sx,sz) -> P -> (ex,ez) : tangente aux deux droites
      const u = 1 - t;
      out.push([u * u * sx + 2 * u * t * c.P[0] + t * t * ex, u * u * sz + 2 * u * t * c.P[1] + t * t * ez]);
    }
    // ligne droite jusqu'au virage suivant
    const fx = nx.P[0] - nx.ax * nx.d, fz = nx.P[1] - nx.az * nx.d;
    const L = Math.hypot(fx - ex, fz - ez), m = Math.floor(L / 10);
    for (let k = 1; k < m; k++) out.push([ex + (fx - ex) * (k / m), ez + (fz - ez) * (k / m)]);
  }
  return out;
}

export const TRACKS = {
  // Heure de pointe : autoroute droite à 6 voies, dessinée comme une ligne droite infinie (src/shared/rush.js)
  pointe: {
    id: 'pointe', name: 'Autoroute du Crépuscule', region: 'Heure de pointe',
    straight: true, period: RUSH_PERIOD, width: LANES * LANE_W, grassWidth: 1.8, edge: 'wall', laps: 1, scale: 1, flat: true,
    speedMul: 1.3, theme: 'city', modes: ['rush'], points: [[0, 0], [0, 200], [1, 200], [1, 0]], pickups: [],
  },
  corniche: {
    id: 'corniche',
    name: 'Corniche Ambrée',
    region: 'Côte d’Ambre',
    width: 21,          // largeur de l'asphalte (m) (+30 % le 2026-12-11)
    grassWidth: 13,     // bande d'herbe/sable roulable de chaque côté (ralentit)
    edge: 'grass',      // 'grass' (nature) ou 'wall' (ville)
    laps: 3,
    scale: 1.6,         // facteur d'échelle des points (règle la durée du tour) ; doublé le 2026-12-11
    // Points de contrôle (x, z) en mètres, sens de course.
    points: [
      [0, -210], [120, -228], [230, -170], [250, -70], [180, -10], [105, 15],
      [80, 95], [150, 165], [110, 245], [-20, 250], [-95, 170], [-180, 190],
      [-265, 110], [-250, -10], [-170, -60], [-140, -160], [-80, -205],
    ],
    // Bonus de boost : position en fraction du tour, décalage latéral en m.
    pickups: [[0.12, -4], [0.12, 4], [0.37, 0], [0.55, -5], [0.55, 5], [0.8, 0]],
    seaSide: -1, // côté de la mer par rapport au centre (pour le décor)
    theme: 'coast',
  },
  autobahn: {
    id: 'autobahn',
    name: 'Autobahn Infinie',
    region: 'Allemagne',
    width: 26,          // autoroute large
    grassWidth: 16,
    edge: 'grass',
    laps: 3,
    scale: 0.85,
    speedMul: 1.5,      // vitesses ×1,5 sur ce circuit (vitesse max, accélération, freinage)
    // Grande boucle : longues courbes et lignes droites, tout se prend à fond.
    points: [
      [0, -700], [260, -760], [520, -690], [780, -640], [980, -500], [1080, -300], [1080, -70],
      [1090, 130], [990, 300], [790, 370], [580, 330], [380, 380], [260, 560], [60, 720],
      [-180, 820], [-430, 760], [-620, 640], [-820, 560], [-930, 380], [-920, 140], [-960, -80],
      [-920, -300], [-720, -420], [-560, -580], [-300, -640],
    ],
    pickups: [[0.1, -5], [0.1, 5], [0.3, 0], [0.5, -6], [0.5, 6], [0.7, 0], [0.88, -4], [0.88, 4]],
    seaSide: 1,
    theme: 'coast',
  },
  neon: {
    id: 'neon',
    name: 'Boulevard Néon',
    region: 'Port-Lumière',
    width: 18,
    grassWidth: 2.5,    // trottoir (ralentit) puis mur
    edge: 'wall',
    laps: 3,
    scale: 1,
    theme: 'city',
    da: { night: true }, // Boulevard Néon : de nuit, route mouillée
    // Autour des blocs d'immeubles : une chicane et une épingle. Rayon de chaque virage (m) : courbes larges ou plus serrées, jamais des angles.
    points: roundedPoly(
      [[0, 0], [420, 0], [420, 180], [260, 180], [260, 320], [480, 320], [480, 480], [-120, 480], [-120, 300], [60, 300], [60, 150], [-120, 150], [-120, 0]],
      [0, 60, 50, 45, 55, 60, 65, 55, 40, 40, 45, 55, 65]),
    pickups: [[0.06, -4], [0.06, 4], [0.3, 0], [0.52, -4], [0.52, 4], [0.78, 0]],
  },
  givre: {
    id: 'givre',
    name: 'Col Givré',
    region: 'Monts Boréaux',
    width: 18,
    grassWidth: 9,      // congères : neige profonde qui ralentit, puis talus
    edge: 'snow',
    laps: 3,
    scale: 1.3,
    theme: 'snow',
    surface: 'snow',    // toute la route est enneigée : moins d'adhérence qu'en ville
    points: [
      [0, -200], [150, -232], [262, -150], [236, -40], [302, 62], [262, 182], [140, 222], [62, 150],
      [-40, 196], [-170, 232], [-262, 142], [-232, 22], [-284, -92], [-184, -172], [-84, -196],
    ],
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
    // Lac gelé traversé par la route : [x, z (coordonnées finales), demi-longueur en m] -> glace vive
    ice: [[-221, 302, 70], [-318, 120, 40]],
  },
  cristal: {
    id: 'cristal',
    name: 'Lac Cristal',
    region: 'Monts Boréaux',
    width: 19,
    grassWidth: 9,
    edge: 'snow',
    laps: 3,
    scale: 1.2,
    theme: 'snow',
    surface: 'snow',
    // Circuit tracé autour d'un lac gelé : environ un tiers du tour sur la glace vive
    points: [
      [0, -160], [140, -180], [230, -100], [205, 10], [120, 50], [100, 125], [185, 205], [100, 290],
      [-60, 255], [-120, 150], [-220, 125], [-255, 0], [-180, -100], [-90, -150],
    ],
    pickups: [[0.08, -4], [0.08, 4], [0.3, 0], [0.5, -4], [0.5, 4], [0.75, 0]],
    ice: [[132, 48, 110], [-264, 144, 140], [96, 324, 80]],
  },
  // ---- Circuits thématiques du Tour du monde ----
  oktoberfest: { // Allemagne : le tracé dessine une chope de bière (corps, anse à droite, mousse en haut)
    id: 'oktoberfest', name: 'Oktoberfest', region: 'Allemagne', width: 19, grassWidth: 10, edge: 'grass', laps: 3, scale: 1.2, theme: 'coast', seaSide: -1,
    points: roundedPoly(
      [[0, 0], [320, 0], [320, -110], [470, -110], [470, -350], [320, -350], [320, -470], [255, -520], [190, -475], [125, -525], [60, -475], [0, -470]],
      [55, 55, 40, 70, 70, 40, 45, 35, 35, 35, 35, 55]),
    pickups: [[0.08, -4], [0.08, 4], [0.32, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  },
  pyramides: { // Égypte : grand triangle autour des pyramides, avec une chicane dans la ligne droite
    id: 'pyramides', name: 'Plateau des Pyramides', region: 'Égypte', width: 20, grassWidth: 12, edge: 'grass', laps: 3, scale: 1.4, theme: 'coast', seaSide: 1,
    points: roundedPoly([[0, 0], [230, 0], [280, 45], [340, 0], [600, 0], [300, 520]], [90, 40, 40, 40, 110, 120]),
    pickups: [[0.06, -4], [0.06, 4], [0.3, 0], [0.5, -4], [0.5, 4], [0.75, 0]],
  },
  carnaval: { // Brésil : serpentins entre les blocs, en ville (murs)
    id: 'carnaval', name: 'Carnaval de Rio', region: 'Brésil', width: 18, grassWidth: 2.5, edge: 'wall', laps: 3, scale: 1, theme: 'city',
    points: roundedPoly(
      [[0, 0], [520, 0], [520, 130], [390, 130], [390, 260], [520, 260], [520, 400], [0, 400], [0, 270], [130, 270], [130, 135], [0, 135]],
      [60, 55, 45, 45, 45, 55, 60, 55, 45, 45, 45, 55]),
    pickups: [[0.07, -4], [0.07, 4], [0.3, 0], [0.52, -4], [0.52, 4], [0.78, 0]],
  },
  fjord: { // Norvège : route sinueuse le long d'un fjord gelé
    id: 'fjord', name: 'Fjords d’Argent', region: 'Norvège', width: 18, grassWidth: 9, edge: 'snow', laps: 2, scale: 1.15, theme: 'snow', surface: 'snow',
    points: [
      [0, -260], [200, -300], [330, -200], [260, -80], [360, 40], [280, 170], [360, 300], [180, 340],
      [40, 250], [-80, 330], [-260, 280], [-300, 120], [-200, 20], [-320, -120], [-200, -230],
    ],
    pickups: [[0.1, -4], [0.1, 4], [0.33, 0], [0.55, -4], [0.55, 4], [0.8, 0]],
  },
};
// Variantes en sens inverse (réservées au Tour du monde) : même décor, tracé parcouru à l'envers.
for (const id of Object.keys(TRACKS)) {
  const d = TRACKS[id];
  TRACKS[id + '_inv'] = {
    ...d, id: id + '_inv', name: d.name + ' (sens inverse)', tourOnly: true, base: id,
    points: [d.points[0], ...d.points.slice(1).reverse()],
    pickups: d.pickups.map(([f, lat]) => [(1 - f) % 1, -lat]),
  };
}
// Circuits du Tour du monde générés (tools/gentracks.mjs), réservés au Tour
Object.assign(TRACKS, WORLD_TRACKS);
// Circuits longs du Tour (1 par pays) et circuits propres à chaque mode (tools/genextra.mjs)
Object.assign(TRACKS, EXTRA_TRACKS);
// Circuits de carrière hors ligne (6 par mode et par niveau, tools/gencareer.mjs)
Object.assign(TRACKS, CAREER_TRACKS);
// Étape spatiale après le Tour du monde (tools/genspace.mjs) : Lune, Mars, Saturne, Jupiter, Soleil
Object.assign(TRACKS, SPACE_TRACKS);
// Ère dimensionnelle : circuit d'essai (caché, #debug)
Object.assign(TRACKS, DIM_TRACKS);
// Couleurs néon de chaque astre (palette de la piste) ; night = phares allumés, ciel noir
const SPACE_DA = {
  lune: { neon: 0xbfe8ff, neon2: 0x5aa8ff, lamp: 0xdff4ff, wet: 0.3, night: true },
  mars: { neon: 0xff7a1f, neon2: 0xffc04a, lamp: 0xffd0a0, wet: 0.15 },
  saturne: { neon: 0xffe08a, neon2: 0xc8a8ff, lamp: 0xfff0c8, wet: 0.25, night: true },
  jupiter: { neon: 0xff3fb4, neon2: 0xff7a6a, lamp: 0xffc8e8, wet: 0.25, night: true },
  soleil: { neon: 0xfff0c0, neon2: 0xffa030, lamp: 0xfff4d0, wet: 0.2 },
};
for (const d of Object.values(SPACE_TRACKS)) d.da = SPACE_DA[d.astre];
// Circuits propres aux modes : chacun reçoit un pays de décor (maisons, végétation, ville, météo cohérentes)
const MODE_BIOME = {
  m_baie_des_mouettes: 'ambre', m_corso_neon: 'lumiere', m_circuit_du_grand_phare: 'royaumeuni', m_route_des_sommets: 'boreal', m_petit_port: 'italie',
  m_serpentin_infernal: 'bresil', m_arene_rouge: 'espagne', m_dedale_des_docks: 'royaumeuni', m_plateau_venteux: 'argentine', m_lac_gele_du_nord: 'canada',
  m_ligne_droite_d_or: 'egypte', m_epingles_du_col: 'ambre', m_chrono_express: 'final', m_grand_anneau: 'australie', m_lacets_de_corail: 'madagascar',
  m_zigzag_du_diable: 'mexique', m_circuit_des_pins: 'allemagne', m_autodrome_de_la_rade: 'ambre', m_ville_haute: 'italie', m_grand_prix_des_neiges: 'canada',
  m_grand_slalom: 'nz', m_marathon_des_dunes: 'egypte', m_boucle_des_cols: 'ambre', m_anneau_de_vitesse: 'final', m_grande_ceinture: 'allemagne',
  m_tortillard_des_neiges: 'boreal', m_boulevard_du_chaos: 'final', m_autoroute_rouge: 'australie', m_carrefours_fous: 'lumiere', m_rocade_des_glaces: 'islande',
  m_chicanes_en_folie: 'chine', m_labyrinthe_neon: 'lumiere',
};
const BIOME_COUNTRY = { ambre: 'France', italie: 'Italie', espagne: 'Espagne', royaumeuni: 'Royaume-Uni', allemagne: 'Allemagne', boreal: 'Norvège', egypte: 'Égypte', madagascar: 'Madagascar', afriquesud: 'Afrique du Sud', bresil: 'Brésil', argentine: 'Argentine', mexique: 'Mexique', canada: 'Canada', lumiere: 'Japon', chine: 'Chine', inde: 'Inde', australie: 'Australie', nz: 'Nouvelle-Zélande', islande: 'Islande', final: 'États-Unis' };
for (const [id, b] of Object.entries(MODE_BIOME)) if (TRACKS[id]) { TRACKS[id].biome = b; TRACKS[id].region = BIOME_COUNTRY[b]; if (TRACKS[id].theme === 'coast') TRACKS[id].soil = { egypte: 'sand', australie: 'red', madagascar: 'red', mexique: 'sand' }[b] || TRACKS[id].soil; }
// Cohérence avec le pays : plaques de glace sur les circuits des pays froids, sol adapté (sable, terre rouge, sable noir)
for (const id of ['w_geysers', 'l_route_circulaire', 'fjord', 'l_route_du_cap_nord', 'w_rocheuses', 'l_transcanadienne', 'w_fjords_du_sud', 'l_alpes_du_sud', 'w_patagonie', 'l_route_des_andes']) {
  const d = TRACKS[id]; if (!d || d.ice) continue;
  const sc = d.scale || 1, n = d.points.length, at = (f) => d.points[Math.floor(n * f) % n];
  d.ice = [0.2, 0.55, 0.85].map((f) => [at(f)[0] * sc, at(f)[1] * sc, 55]);
}
const SOIL = {
  sand: ['pyramides', 'pyramides_inv', 'w_delta_du_nil', 'w_dunes_du_sinai', 'l_traversee_du_desert', 'l_boucle_du_karoo', 'w_route_66', 'l_carrera_del_sol', 'm_marathon_des_dunes'],
  red: ['w_allee_des_baobabs', 'l_grand_raid_de_l_ile_rouge', 'w_outback_rouge', 'w_rocher_sacre', 'l_nullarbor_infini'],
  black: ['w_plages_noires'],
};
for (const [soil, ids] of Object.entries(SOIL)) for (const id of ids) if (TRACKS[id]) TRACKS[id].soil = soil;
// Concours de drift (14/12) : toit-parking d'un gratte-ciel au coucher du soleil. Le « circuit » est un rectangle
// arrondi dont la chaussée (demi-largeur 25,5 m) couvre tout l'intérieur : une grande dalle fermée par une rambarde.
TRACKS.toit_drift = {
  id: 'toit_drift', name: 'Toit de la Tour Horizon', region: 'Port-Lumière', drift: true, arena: true, flat: true,
  width: 51, grassWidth: 0.5, edge: 'wall', laps: 1, scale: 1, theme: 'roof', weather: 'clear', start: 8,
  da: { neon: 0xff4fd8, neon2: 0xffb347, lamp: 0xffc27a, wet: 0.55 },
  points: roundedPoly([[-50, -25], [50, -25], [50, 25], [-50, 25]], 12), pickups: [],
};
export const TRACK_IDS = Object.keys(TRACKS).filter((id) => !TRACKS[id].tourOnly && !TRACKS[id].drift && !TRACKS[id].straight);
/** Circuits jouables dans un mode : ceux du mode + les circuits classiques communs à tous les modes. */
export const tracksFor = (mode) => { const m = mode && mode !== 'online' ? mode : 'race'; if (m === 'rush') return ['pointe']; return [...TRACK_IDS.filter((id) => TRACKS[id].modes?.includes(m)), ...TRACK_IDS.filter((id) => !TRACKS[id].modes)]; };

/** Multijoueur (Adrien 14/12) : toutes les cartes du jeu jouables en salon, sauf le toit du concours de drift et l'autoroute
 *  de l'Heure de pointe (réservés à leur mode). */
export const MP_TRACK_IDS = Object.keys(TRACKS).filter((id) => !TRACKS[id].drift && !TRACKS[id].straight && !TRACKS[id].modes?.includes('rush') && id !== 'x_faille_essai'); // circuit d'essai de l'Ère dimensionnelle : pas en salon
/** Famille d'origine d'un circuit (tri « par mode » du salon). */
export const TRACK_FAMILIES = [['race', 'Course'], ['elim', 'Élimination'], ['tt', 'Contre-la-montre'], ['fracas', 'Fracas'], ['champ', 'Championnat'], ['endur', 'Endurance'], ['tour', 'Tour du monde'], ['space', 'Ère spatiale'], ['dim', 'Ère dimensionnelle'], ['classic', 'Classiques'], ['inv', 'Sens inverse']];
export const trackFamily = (id) => { const d = TRACKS[id]; if (!d) return 'classic'; if (d.base) return 'inv'; if (d.dim) return 'dim'; if (d.space) return 'space'; if (d.modes?.[0]) return d.modes[0]; if (d.career) return d.career; if (d.world) return 'tour'; return 'classic'; };
/** Pays d'un circuit (tri « par pays ») : les 1ers circuits portent le nom de leur région inventée. */
const REGION_COUNTRY = { 'Côte d’Ambre': 'France', 'Port-Lumière': 'Japon', 'Monts Boréaux': 'Norvège' };
export const trackCountry = (id) => { const r = TRACKS[id]?.region || 'Autres'; return REGION_COUNTRY[r] || r; };
/** Circuits proposés en salon pour un mode : ceux faits pour le mode (y compris carrière), puis les classiques. */
export const mpTracksFor = (mode) => { const m = mode && mode !== 'online' ? mode : 'race'; if (m === 'rush') return ['pointe']; return [...MP_TRACK_IDS.filter((id) => trackFamily(id) === m), ...MP_TRACK_IDS.filter((id) => trackFamily(id) === 'classic')]; };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// Relief : profil de hauteur périodique le long du tour (somme de sinusoïdes, graine = id du circuit),
// toujours >= 0 (la ligne de départ reste au niveau du décor), pente maximale bornée selon le thème.
const RELIEF = { coast: [22, 0.075], snow: [26, 0.085], city: [7, 0.045] };
function elevation(def, N, ds) {
  const py = new Float32Array(N), slope = new Float32Array(N);
  if (def.flat) return { py, slope };
  let seed = 7; for (const ch of def.base || def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // def.relief (0..1, circuits du Tour) : plus le circuit est difficile, plus le relief est haut, raide et varié
  const r = def.relief;
  const [amp0, slope0] = RELIEF[def.theme] || RELIEF.coast;
  let amp = amp0, maxSlope = slope0, waves;
  if (r === undefined) waves = [1, 2, 3, 5].map((k) => [k, (0.4 + rnd()) / k, rnd() * Math.PI * 2]); // circuits de base : relief d'origine
  else {
    amp = amp0 * (0.55 + 1.1 * r); maxSlope = Math.min(0.13, slope0 * (0.75 + 0.75 * r));
    const ks = r < 0.3 ? [1, 2, 3] : r < 0.65 ? [1, 2, 3, 5, 7] : [1, 2, 3, 5, 7, 9, 11];
    waves = ks.map((k) => [k, (0.4 + rnd()) / Math.pow(k, 1 - 0.5 * r), rnd() * Math.PI * 2]);
  }
  for (let i = 0; i < N; i++) {
    const u = (i / N) * Math.PI * 2;
    let h = 0; for (const [k, a, ph] of waves) h += a * Math.sin(k * u + ph);
    py[i] = h;
  }
  // départ à plat : on écrase le relief autour de la ligne
  const flatN = Math.round(60 / ds);
  for (let i = -flatN * 2; i <= flatN * 2; i++) { const j = (i + N) % N, t = Math.max(0, (Math.abs(i) - flatN) / flatN); py[j] = py[j] * Math.min(1, t) + py[0] * (1 - Math.min(1, t)); }
  let mn = Infinity, mx = -Infinity; for (const h of py) { mn = Math.min(mn, h); mx = Math.max(mx, h); }
  let k = amp / Math.max(1e-6, mx - mn);
  let ms = 0; for (let i = 0; i < N; i++) ms = Math.max(ms, Math.abs(py[(i + 1) % N] - py[i]) * k / ds);
  if (ms > maxSlope) k *= maxSlope / ms;
  for (let i = 0; i < N; i++) py[i] = (py[i] - mn) * k;
  for (let i = 0; i < N; i++) { slope[i] = (py[(i + 1) % N] - py[(i - 1 + N) % N]) / (2 * ds); }
  return { py, slope };
}

// Autoroute droite (Heure de pointe) : cap 0 (vers +z), droite = -x. Les positions ne sont pas ramenées dans la période :
// la voiture avance sans fin, s = z modulo la période.
function buildStraight(def) {
  const P = def.period, ds = 2, N = Math.round(P / ds);
  const px = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N).fill(1);
  const rx = new Float32Array(N).fill(-1), rz = new Float32Array(N), heading = new Float32Array(N), curv = new Float32Array(N);
  for (let i = 0; i < N; i++) pz[i] = i * ds;
  return { def, N, ds, length: P, px, pz, tx, tz, rx, rz, heading, curv, surf: null, py: new Float32Array(N), slope: null, straight: true,
    half: def.width / 2, limit: def.width / 2 + def.grassWidth };
}

export function buildTrack(def, step = 2) {
  if (def.straight) return buildStraight(def);
  const sc = def.scale || 1;
  const P = def.points.map(([x, z]) => [x * sc, z * sc]), n = P.length;
  // 1) suréchantillonnage de la spline fermée
  const dense = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      dense.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
    }
  }
  // 2) rééchantillonnage à pas constant
  let total = 0;
  const segLen = [];
  for (let i = 0; i < dense.length; i++) {
    const p = dense[i], q = dense[(i + 1) % dense.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    segLen.push(l); total += l;
  }
  const N = Math.round(total / step);
  const ds = total / N;
  const px = new Float32Array(N), pz = new Float32Array(N);
  let seg = 0, acc = 0;
  for (let i = 0; i < N; i++) {
    const target = i * ds;
    while (acc + segLen[seg] < target) { acc += segLen[seg]; seg++; }
    const t = (target - acc) / segLen[seg];
    const p = dense[seg], q = dense[(seg + 1) % dense.length];
    px[i] = p[0] + (q[0] - p[0]) * t; pz[i] = p[1] + (q[1] - p[1]) * t;
  }
  // 3) tangentes, normales (droite), cap et courbure
  const tx = new Float32Array(N), tz = new Float32Array(N), rx = new Float32Array(N), rz = new Float32Array(N);
  const heading = new Float32Array(N), curv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    let dx = px[b] - px[a], dz = pz[b] - pz[a];
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    tx[i] = dx; tz[i] = dz; rx[i] = -dz; rz[i] = dx;
    heading[i] = Math.atan2(dx, dz);
  }
  for (let i = 0; i < N; i++) {
    let d = heading[(i + 1) % N] - heading[i];
    d = Math.atan2(Math.sin(d), Math.cos(d));
    curv[i] = d / ds; // rad par mètre, signé (+ = virage à gauche)
  }
  // Surfaces particulières sur la chaussée (1 = verglas)
  const surf = new Uint8Array(N).fill(def.surface === 'snow' ? 2 : 0); // 2 = neige tassée
  for (const [x, z, half] of def.ice || []) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i++) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    const n = Math.round(half / ds);
    for (let k = -n; k <= n; k++) surf[(best + k + N) % N] = 1;
  }
  // Ère dimensionnelle : 3 = côté jour (Proxima, recharge le boost), 4 = faisceau du pulsar (boost à chaque battement)
  for (const [code, list] of [[3, def.solar], [4, def.beam]]) for (const [f0, f1] of list || []) {
    const a = Math.round(f0 * N), b = Math.round(f1 * N);
    for (let i = a; i <= b; i++) surf[(i + N) % N] = code;
  }
  const { py, slope } = elevation(def, N, ds);
  const jumpAt = def.jumps ? addJumps(def, N, ds, curv, py, slope) : null;
  const { roll, portals } = dimFields(def, N, ds);
  return {
    def, N, ds, length: total, arena: !!def.arena, px, pz, tx, tz, rx, rz, heading, curv, surf, py, slope, jumpAt, roll, portals,
    half: def.width / 2,
    limit: def.width / 2 + def.grassWidth, // au-delà : barrière
  };
}

// Ère dimensionnelle (Adrien 15/12) : la piste tourne sur elle-même (on roule sur les murs, au plafond) et des failles
// téléportent plus loin. La physique reste à plat (x, z) : la rotation n'est qu'un repère de rendu autour de l'axe
// de la piste (src/client/roll.js), la caméra tourne avec la voiture. Équitable et identique pour le serveur.
//  def.twist : [[début, fin (fractions du tour), angle (rad), 'vrille' | 'mur']] — vrille = rotation continue de 0 à angle ;
//              mur = montée vers angle sur le 1er quart, palier, retour à 0 sur le dernier quart.
//  def.portals : [[entrée, sortie (fractions du tour), décalage latéral (m), rayon (m)]]
function dimFields(def, N, ds) {
  let roll = null, portals = null;
  if (def.twist && def.twist.length) {
    roll = new Float32Array(N);
    const ease = (t) => t * t * (3 - 2 * t);
    for (const [f0, f1, ang, kind] of def.twist) {
      const a = Math.round(f0 * N), b = Math.round(f1 * N), n = Math.max(1, b - a);
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const v = kind === 'mur' ? (u < 0.25 ? ease(u / 0.25) : u > 0.75 ? ease((1 - u) / 0.25) : 1) : ease(u);
        roll[(a + k) % N] = ang * v;
      }
    }
  }
  if (def.portals && def.portals.length) {
    portals = def.portals.map(([f0, f1, lat, r], i) => ({ i, a: Math.round(f0 * N) % N, b: Math.round(f1 * N) % N, lat, r: r || 4 }));
  }
  return { roll, portals };
}
/** Rotation de la piste (rad) à la distance s : interpolée entre deux points. */
// Temps tordu (Horizon Noir, Adrien 15/12) : près du trou noir, le temps ralentit de plus en plus pour toute voiture
// qui traverse le puits (joueurs et IA, mêmes règles), puis tout repart d'un coup à la sortie.
// def.warp = [[début, fin]] en fraction du tour. Renvoie l'échelle de temps (1 = normal, 1 − WARP_DEPTH au plus profond).
export const WARP_DEPTH = 0.5;
export function warpAt(T, s) {
  const W = T.def?.warp;
  if (!W || !(T.length > 0)) return 1;
  const f = (((s % T.length) + T.length) % T.length) / T.length;
  for (const [a, b] of W) if (f >= a && f < b) { const u = Math.min(1, (f - a) / ((b - a) * 0.8)); return 1 - WARP_DEPTH * u * u * (3 - 2 * u); }
  return 1;
}

export function rollAt(T, s) {
  if (!T.roll) return 0;
  const f = (((s % T.length) + T.length) % T.length) / T.ds, i = Math.floor(f) % T.N;
  const d = T.roll[(i + 1) % T.N] - T.roll[i];
  return T.roll[i] + Math.atan2(Math.sin(d), Math.cos(d)) * (f - Math.floor(f)); // vrille complète : 2π puis 0 sans retour en arrière
}

// Lune (gravité basse) : tremplins posés seulement sur des lignes droites, avec une longue droite
// après la réception (pas de virage après un saut, demande d'Adrien 14/12). Bosse de 18 m, lèvre en jumpAt.
function addJumps(def, N, ds, curv, py, slope) {
  const jumpAt = new Uint8Array(N);
  const before = Math.round(90 / ds), after = Math.round(150 / ds), gap = Math.round(260 / ds), ramp = Math.round(18 / ds), drop = Math.round(8 / ds);
  const straight = (i) => { for (let k = -before; k <= after; k++) if (Math.abs(curv[(i + k + N) % N]) > (k < 0 ? 0.008 : 0.005)) return false; return true; };
  const lips = [];
  for (let i = Math.round(160 / ds); i < N - Math.round(120 / ds) && lips.length < def.jumps; i++) {
    if (lips.length && i - lips[lips.length - 1] < gap) continue;
    if (straight(i)) lips.push(i);
  }
  for (const L of lips) {
    for (let k = -ramp; k <= drop; k++) {
      const j = (L + k + N) % N, t = k <= 0 ? 1 - (-k / ramp) : 1 - k / drop;
      py[j] += 1.6 * Math.sin(Math.PI / 2 * Math.max(0, t)) ** 2;
    }
    jumpAt[L] = jumpAt[(L + 1) % N] = jumpAt[(L + 2) % N] = 1;
  }
  for (let i = 0; i < N; i++) slope[i] = (py[(i + 1) % N] - py[(i - 1 + N) % N]) / (2 * ds);
  def._jumps = lips.length;
  return jumpAt;
}

/** Projette (x, z) sur la piste. hint = dernier index connu (-1 = recherche globale). */
export function queryTrack(T, x, z, hint = -1) {
  const { N } = T;
  if (T.straight) { const s = ((z % T.length) + T.length) % T.length, i = Math.min(N - 1, Math.floor(s / T.ds)); return { idx: i, s, lat: -x, rx: -1, rz: 0 }; }
  let best = -1, bestD = Infinity;
  const scan = (i) => {
    const dx = x - T.px[i], dz = z - T.pz[i], d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  };
  // parking (arena) : tout l'intérieur est de la chaussée, deux bords opposés sont aussi proches -> recherche complète
  if (hint < 0 || T.arena) for (let i = 0; i < N; i++) scan(i);
  else for (let k = -30; k <= 30; k++) scan((hint + k + N) % N);
  // affinage sur le segment [best, best+1] ou [best-1, best]
  let i = best;
  let dx = x - T.px[i], dz = z - T.pz[i];
  let along = dx * T.tx[i] + dz * T.tz[i];
  if (along < 0) { i = (i - 1 + N) % N; dx = x - T.px[i]; dz = z - T.pz[i]; along = dx * T.tx[i] + dz * T.tz[i]; }
  along = Math.max(0, Math.min(T.ds, along));
  const lat = dx * T.rx[i] + dz * T.rz[i];
  return { idx: i, s: i * T.ds + along, lat, rx: T.rx[i], rz: T.rz[i] };
}

/** Point de la piste à la distance s (m) et décalage latéral lat. */
export function pointAt(T, s, lat = 0) {
  if (T.straight) return { x: -lat, z: s, h: 0, idx: Math.min(T.N - 1, Math.max(0, Math.floor((((s % T.length) + T.length) % T.length) / T.ds))) };
  s = ((s % T.length) + T.length) % T.length;
  const f = s / T.ds, i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
  const x = T.px[i] + (T.px[j] - T.px[i]) * t + T.rx[i] * lat;
  const z = T.pz[i] + (T.pz[j] - T.pz[i]) * t + T.rz[i] * lat;
  return { x, z, h: T.heading[i], idx: i };
}
export { DIM_TEST_ID } from './dimTracks.js'; // n'importer dimTracks.js qu'à travers ce fichier (import circulaire)
