// Calibre les chronos du contre-la-montre sur la physique ACTUELLE (Adrien 14/12 : Safari impossible en Débutant).
// Les temps de référence d'origine (REF) avaient été mesurés à la création des circuits, avec une physique et des IA
// qui ont changé depuis : sur certains circuits le bronze Débutant demandait un tour 15 à 27 % plus rapide que l'IA Débutant.
// Règle : en Débutant, le bronze = le meilleur tour d'une IA Débutant (habileté 1,0) en Solstice (voiture de départ),
// l'or ≈ une IA Expert dans la même voiture. On ne fait que RELEVER les références trop serrées (rien ne devient plus dur).
// Usage : node tools/genttref.mjs  -> écrit src/shared/ttRef.js
import { writeFileSync } from 'node:fs';
import { TRACKS, buildTrack } from '../src/shared/track.js';
import { CARS } from '../src/shared/cars.js';
import { createRace, stepRace } from '../src/shared/race.js';

const K_BRONZE_DEB = 0.745 * 0.92; // ttTargets()[0] × TT_LEVEL_K.debutant (voir tour.js)
const out = {};
for (const [id, def] of Object.entries(TRACKS)) {
  if (def.drift || def.straight) continue;
  const R = createRace(buildTrack(def), 'race', [{ id: 'a', name: 'A', cfg: CARS.solstice, ai: true, skill: 1.0 }]);
  R.laps = 3;
  for (let f = 0; f < 60 * 600 && !R.cars[0].finished; f++) { stepRace(R, new Map()); R.events.length = 0; }
  const laps = R.cars[0].lapTimes.filter((x) => x != null);
  if (!laps.length) { console.log('ÉCHEC', id); continue; }
  out[id] = +(Math.min(...laps) / K_BRONZE_DEB).toFixed(1);
}
writeFileSync(new URL('../src/shared/ttRef.js', import.meta.url),
  '// Généré par tools/genttref.mjs : référence minimale du contre-la-montre par circuit (physique actuelle).\n' +
  'export const TT_FLOOR = ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length, 'circuits');
