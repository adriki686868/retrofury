// Banc des IA en peloton : 19 IA (course hors ligne, 20 voitures ; NAI=9 pour l'ancien plateau) + 1 « joueur » simulé (piloté par une IA, mais compté comme humain).
// Mesure le temps du vainqueur IA, l'écart entre la 1re et la dernière IA, et l'écart du joueur.
// Usage : node tools/aifield.mjs [circuit] [habileté du joueur]   (ex. node tools/aifield.mjs oktoberfest 1.0)
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { AI_LEVELS, AI_NAMES, AI_CAR_IDS, aiCarCfg, aiCfgLook, aiLooks, carCfg, AI_LIVERIES } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';
import { createBrain, think, aiSkills } from '../src/shared/ai.js';

let seed = 1; Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const trackId = process.argv[2] || 'oktoberfest', pSkill = +(process.argv[3] || 0), laps = +(process.env.LAPS || 3);
const T = buildTrack(TRACKS[trackId]);
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export function run(lvl, sd) {
  seed = sd * 7919;
  const base = AI_LEVELS[lvl].skill, ent = [], sk = process.env.OLD ? AI_NAMES.map((_, i) => base + i * 0.006) : aiSkills(base, +process.env.NAI || 19);
  const looks0 = aiLooks(lvl, sk), looks = process.env.OLD || process.env.NOLOOK ? [] : looks0;
  AI_NAMES.slice(0, +process.env.NAI || 19).forEach((n, i) => ent.push({ id: 'ai' + i, name: n, cfg: aiCfgLook(AI_CAR_IDS[(i + 1) % 3], looks[i], AI_LIVERIES[i]), ai: true, skill: sk[i] }));
  if (pSkill) ent.push({ id: 'p1', name: 'Joueur', cfg: carCfg(process.env.PCAR || 'solstice'), ai: false });
  const R = createRace(T, 'race', ent); R.laps = laps;
  const pb = pSkill ? createBrain(pSkill, 0) : null, me = R.cars.find((c) => c.id === 'p1');
  for (let f = 0; f < 60 * 900 && !R.cars.every((c) => c.finished); f++) {
    const inp = new Map(); if (me) inp.set('p1', think(pb, me, T, R.cars, R.t));
    stepRace(R, inp); R.events.length = 0;
  }
  const ai = R.cars.filter((c) => c.isAI).map((c) => c.finishTime || 999).sort((a, b) => a - b);
  return { dyn: R.dyn || 0, win: ai[0], last: ai[ai.length - 1], med: ai[4], player: me ? me.finishTime : 0, place: me ? me.place : 0 };
}
for (const lvl of Object.keys(AI_LEVELS)) {
  const rs = (process.env.N ? [...Array(+process.env.N).keys()].map((i) => i + 1) : [1, 2, 3, 4, 5, 6]).map((s) => run(lvl, s)), av = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  console.log(lvl.padEnd(14), 'vainqueur', fmt(av('win')), ' médiane', fmt(av('med')), ' dernière', fmt(av('last')), ' écart', av('last') - av('win') | 0, 's', pSkill ? ` joueur ${fmt(av('player'))} place ${rs.map((r) => r.place).join('/')} dyn +${(av('dyn') * 100).toFixed(1)} %` : '');
}
