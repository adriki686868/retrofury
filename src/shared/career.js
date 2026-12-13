// Carrière hors ligne (Adrien 13/12) : chaque mode a ses cartes, 6 par niveau. Réussir les 6 cartes d'un niveau
// ouvre le niveau suivant du mode et donne la voiture du niveau.
//  - Course, Élimination, Fracas : gagner la course sur la carte.
//  - Contre-la-montre : décrocher l'argent.
//  - Championnat : 2 coupes de 3 cartes ; être champion valide les 3 cartes de la coupe.
//  - Endurance : les 6 cartes enchaînées ; gagner valide le niveau.
import { CAREER } from './careerTracks.js';
import { LEVEL_IDS } from './progression.js';
export { CAREER };
export const CAREER_MODES = ['race', 'elim', 'tt', 'champ', 'endur', 'fracas'];
export const careerMaps = (mode, L) => (CAREER[mode] && CAREER[mode][L]) || [];
export const cevKey = (mode, L, id) => `cev:${mode}:${L}:${id}`;
export const cupsOf = (mode, L) => { const m = careerMaps(mode, L); return [m.slice(0, 3), m.slice(3, 6)]; };
export const mapDone = (profile, mode, L, id) => !!(profile.done || {})[cevKey(mode, L, id)];
export const careerCount = (profile, mode, L) => careerMaps(mode, L).filter((id) => mapDone(profile, mode, L, id)).length;
export const careerLevelDone = (profile, mode, L) => { const m = careerMaps(mode, L); return m.length > 0 && careerCount(profile, mode, L) >= m.length; };
/** Un niveau est ouvert si le précédent est terminé (ou déjà gagné avant la carrière). */
export function careerLevelOpen(profile, mode, L) {
  const i = LEVEL_IDS.indexOf(L);
  if (i <= 0) return true;
  const prev = LEVEL_IDS[i - 1];
  return careerLevelDone(profile, mode, prev) || !!(profile.done || {})[`${mode}:${prev}`];
}
