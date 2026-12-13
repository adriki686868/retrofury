// Endurance (Adrien 13/12) : tous les circuits du jeu, toujours dans le même ordre (du plus simple au plus complexe).
// Débutant 6, Intermédiaire 15, Expert 45, All Star = tous. Les IA montent en puissance au fil des circuits :
// les circuits sont répartis en paliers (ENDUR_TIERS).
// Partagé par le jeu (solo, écran scindé) et le serveur (en ligne).
import { ENDUR_ORDER } from './courseCareer.js';
import { AI_LEVELS } from './cars.js';

export const ENDUR_LEVELS = ['debutant', 'intermediaire', 'expert', 'allstar'];
export const ENDUR_N = { debutant: 6, intermediaire: 15, expert: 45 };
// Paliers d'IA (tableau validé par Adrien 13/12 20h56) : [palier, poids] ; les circuits sont répartis au prorata des poids.
// interplus = entre Intermédiaire et Expert, expertplus = entre Expert et All Star.
export const ENDUR_TIERS = {
  debutant: [['debutant', 2], ['intermediaire', 2], ['interplus', 2]],
  intermediaire: [['debutant', 5], ['intermediaire', 5], ['interplus', 3], ['expert', 2]],
  expert: [['intermediaire', 15], ['interplus', 15], ['expert', 10], ['expertplus', 5]],
  allstar: [['interplus', 1], ['expert', 1], ['expertplus', 1], ['allstar', 1]],
};
const MID = { interplus: ['intermediaire', 'expert'], expertplus: ['expert', 'allstar'] };
/** Niveau d'IA de base (noms, gains) d'un palier : le niveau du dessous pour un palier intermédiaire. */
export const endurAiBase = (k) => (MID[k] ? MID[k][0] : k);
/** Force des IA d'un palier : moyenne des deux niveaux pour un palier intermédiaire. */
export const endurAiSkill = (k) => (MID[k] ? (AI_LEVELS[MID[k][0]].skill + AI_LEVELS[MID[k][1]].skill) / 2 : AI_LEVELS[k].skill);
export function endurCount(L) { return Math.min(ENDUR_N[L] || ENDUR_ORDER.length, ENDUR_ORDER.length); }
export const endurTracks = (L) => ENDUR_ORDER.slice(0, endurCount(L));
// Niveau d'IA du circuit n° idx (0 = premier) sur total
export function endurAiLevel(L, idx, total) {
  const T = ENDUR_TIERS[L] || ENDUR_TIERS.debutant, W = T.reduce((a, t) => a + t[1], 0), x = ((idx + 0.5) / Math.max(1, total)) * W;
  let acc = 0; for (const [k, w] of T) { acc += w; if (x < acc) return k; }
  return T[T.length - 1][0];
}
// Adrien 13/12 : tous les niveaux sont ouverts dès le départ ; la récompense ne tombe qu'en gagnant le niveau
export function endurLevelOpen(done, L) { return ENDUR_LEVELS.includes(L); }
