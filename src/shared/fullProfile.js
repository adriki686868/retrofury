// Profil « jeu fini à 100 % » pour les comptes de test (demande d'Adrien 16/12 : tester les 2 ères sur son compte Adrien).
// Construit côté serveur (route /api/dev/full) ; la progression d'avant est gardée à part et remise par /api/dev/restore.
import { UNLOCKS, LEVEL_IDS, xpForLevel } from './progression.js';
import { CUSTOM_PARTS } from './custom.js';
import { ACHIEVEMENTS } from './achievements.js';
import { EVENTS } from './tour.js';
import { SPACE_EVENTS } from './space.js';
import { DIM_EVENTS } from './dim.js';
import { CAREER_MODES, careerLevels, careerMaps, cevKey, isStepMode } from './career.js';

/** Comptes autorisés à passer en mode « 100 % » (pseudo en minuscules). */
export const DEV_ACCOUNTS = ['adrien'];

export function buildFullProfile(cur = {}) {
  const done = { ...(cur.done || {}) };
  for (const mode of CAREER_MODES) for (const L of careerLevels(mode)) {
    for (const id of careerMaps(mode, L)) done[cevKey(mode, L, id)] = 1;
    if (isStepMode(mode)) for (let k = 1; k <= 3; k++) done[`${mode}:${L}:${k}`] = 1;
    if (mode !== 'race') done[`${mode}:${L}`] = 1;
    done[`full:${mode}:${L}`] = 1;
  }
  const evIds = [...Object.keys(EVENTS), ...Object.keys(SPACE_EVENTS), ...Object.keys(DIM_EVENTS)];
  const tourL = {};
  for (const L of LEVEL_IDS) {
    tourL[L] = Object.fromEntries(evIds.map((id) => [id, 3]));
    for (const id of evIds) done[`tev:${L}:${id}`] = 1;
    for (const k of ['tour', 'full:tour', 'rush', 'full:rush', 'endur', 'full:endur', 'free:champ', 'free:elim', 'free:tt']) done[`${k}:${L}`] = 1;
    for (let n = 1; n <= 20; n++) done[`cev:rush:${L}:${n}`] = 1; // rushKey (rush.js, pas importé : import circulaire avec track.js)
  }
  for (const kind of ['car', 'track']) for (const u of Object.values(UNLOCKS[kind])) if (u.done) done[u.done] = 1;
  const part = [];
  for (const [kind, list] of Object.entries(CUSTOM_PARTS)) for (const p of list) if (p.price > 0) part.push(`${kind}_${p.id}`);
  return {
    ...cur,
    xp: Math.max(cur.xp || 0, xpForLevel(60)),
    credits: Math.max(cur.credits || 0, 1000000),
    owned: { car: Object.keys(UNLOCKS.car), track: Object.keys(UNLOCKS.track), part: [...new Set([...(cur.owned?.part || []), ...part])] },
    tourL, tour: tourL.intermediaire, done,
    ach: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, 1])),
  };
}
