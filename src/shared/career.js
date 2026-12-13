// Carrière hors ligne (Adrien 13/12) : chaque mode a ses cartes, 6 par niveau. Réussir les 6 cartes d'un niveau
// ouvre le niveau suivant du mode et donne la voiture du niveau.
//  - Course, Élimination, Fracas : gagner la course sur la carte.
//  - Contre-la-montre : décrocher l'argent.
//  - Championnat : 2 coupes de 3 cartes ; être champion valide les 3 cartes de la coupe.
//  - Endurance : les 6 cartes enchaînées ; gagner valide le niveau.
import { CAREER } from './careerTracks.js';
import { COURSE_CAREER, MODE_CAREER } from './courseCareer.js';
import { LEVEL_IDS } from './progression.js';
export { CAREER };
// Endurance : plus de cartes par niveau, tous les circuits du jeu dans un ordre fixe (choix du nombre, Adrien 13/12)
export const CAREER_MODES = ['race', 'elim', 'tt', 'champ', 'fracas'];
// Course (Adrien 13/12 17h09) : 3 niveaux × 20 épreuves, carte + mode tirés au hasard, du plus simple au plus complexe.
// 3 voitures par niveau, gagnées à la 7e, 14e et 20e épreuve réussie.
export const COURSE_STEPS = [7, 14, 20];
// Même carrière pour Élimination, Contre-la-montre et Fracas (Adrien 13/12 18h35) : 3 niveaux × 20 cartes, 3 voitures par niveau
export const STEP_MODES = ['race', 'elim', 'tt', 'fracas'];
export const isStepMode = (mode) => STEP_MODES.includes(mode);
const COURSE_MODE = {}; for (const [L, evs] of Object.entries(COURSE_CAREER)) for (const [id, m] of evs) COURSE_MODE[L + ':' + id] = m;
export const careerLevels = (mode) => (isStepMode(mode) ? Object.keys(MODE_CAREER[mode]) : LEVEL_IDS);
export const careerMaps = (mode, L) => (isStepMode(mode) ? (MODE_CAREER[mode][L] || []).map((e) => e[0]) : (CAREER[mode] && CAREER[mode][L]) || []);
/** Mode réellement joué sur une carte de carrière (Course : tiré au hasard par épreuve). */
export const careerEvMode = (mode, L, id) => (mode === 'race' ? COURSE_MODE[L + ':' + id] || 'race' : mode);
export const cevKey = (mode, L, id) => `cev:${mode}:${L}:${id}`;
export const cupsOf = (mode, L) => { const m = careerMaps(mode, L); return [m.slice(0, 3), m.slice(3, 6)]; };
export const mapDone = (profile, mode, L, id) => !!(profile.done || {})[cevKey(mode, L, id)];
export const careerCount = (profile, mode, L) => careerMaps(mode, L).filter((id) => mapDone(profile, mode, L, id)).length;
export const careerLevelDone = (profile, mode, L) => { const m = careerMaps(mode, L); return m.length > 0 && careerCount(profile, mode, L) >= m.length; };
/** Un niveau est ouvert si le précédent est terminé (ou déjà gagné avant la carrière). */
export function careerLevelOpen(profile, mode, L) {
  return careerLevels(mode).includes(L); // Adrien 13/12 : tous les niveaux ouverts ; la récompense vient à 100 % (careerLevelDone)
  const LV = careerLevels(mode), i = LV.indexOf(L);
  if (i <= 0) return true;
  const prev = LV[i - 1];
  return careerLevelDone(profile, mode, prev) || (mode !== 'race' && !!(profile.done || {})[`${mode}:${prev}`]);
}
