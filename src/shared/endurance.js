// Endurance (Adrien 13/12) : tous les circuits du jeu, toujours dans le même ordre (du plus simple au plus complexe).
// Débutant 6, Intermédiaire 15, Expert 45, All Star = tous. Les IA montent en puissance au fil des circuits :
// les circuits sont coupés en tiers, chacun avec la force d'IA du tableau (Débutant = 2 Débutant, 2 Inter, 2 Expert…).
// Partagé par le jeu (solo, écran scindé) et le serveur (en ligne).
import { ENDUR_ORDER } from './courseCareer.js';

export const ENDUR_LEVELS = ['debutant', 'intermediaire', 'expert', 'allstar'];
export const ENDUR_N = { debutant: 6, intermediaire: 15, expert: 45 };
export const ENDUR_TIERS = {
  debutant: ['debutant', 'intermediaire', 'expert'],
  intermediaire: ['debutant', 'intermediaire', 'expert'],
  expert: ['debutant', 'intermediaire', 'expert'], // choix d'Adrien 13/12 : 15 / 15 / 15
  allstar: ['debutant', 'intermediaire', 'expert', 'allstar'], // 1/4 de chaque niveau
};
export function endurCount(L) { return Math.min(ENDUR_N[L] || ENDUR_ORDER.length, ENDUR_ORDER.length); }
export const endurTracks = (L) => ENDUR_ORDER.slice(0, endurCount(L));
// Niveau d'IA du circuit n° idx (0 = premier) sur total
export function endurAiLevel(L, idx, total) {
  const T = ENDUR_TIERS[L] || ENDUR_TIERS.debutant;
  return T[Math.min(T.length - 1, Math.floor((idx * T.length) / Math.max(1, total)))];
}
// Adrien 13/12 : tous les niveaux sont ouverts dès le départ ; la récompense ne tombe qu'en gagnant le niveau
export function endurLevelOpen(done, L) { return ENDUR_LEVELS.includes(L); }
