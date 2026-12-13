// Assemble la carrière hors ligne : 6 cartes par mode et par niveau (Adrien 13/12).
// Nouveaux circuits (tools/gencareer.mjs) + circuits propres au mode + circuits du Tour / classiques, sans doublon.
import { readFileSync, writeFileSync } from 'node:fs';
import { MODE_TRACKS, EXTRA_REF } from '../src/shared/extraTracks.js';
import { WORLD_TRACKS } from '../src/shared/worldTracks.js';
import { EXTRA_TRACKS } from '../src/shared/extraTracks.js';
import { REGIONS } from '../src/shared/tour.js';
const MODES = ['race', 'elim', 'tt', 'champ', 'endur', 'fracas'];
const out = {}, ref = {}, made = {};
for (const m of MODES) { const j = JSON.parse(readFileSync(`/tmp/gc/career-${m}.json`, 'utf8')); Object.assign(out, j.out); Object.assign(ref, j.ref); made[m] = j.made[m]; }
// sol cohérent avec le pays du décor
const SOIL = { egypte: 'sand', mexique: 'sand', australie: 'red', madagascar: 'red' };
for (const d of Object.values(out)) if (SOIL[d.biome] && d.theme === 'coast') d.soil = SOIL[d.biome];
// difficulté des circuits du Tour : rang du pays dans le voyage
const regIdx = {}; REGIONS.forEach((r, i) => { for (const e of r.events) for (const t of [e.track, ...(e.tracks || [])]) if (t && regIdx[t] == null) regIdx[t] = i / (REGIONS.length - 1); });
const CLASSIC = { race: ['corniche', 'carnaval'], elim: ['pyramides'], tt: ['givre', 'cristal'], champ: ['oktoberfest', 'autobahn'], endur: ['fjord'], fracas: ['neon'] };
const used = new Set();
const world = [...Object.keys(WORLD_TRACKS), ...Object.keys(EXTRA_TRACKS).filter((id) => id.startsWith('l_'))].filter((id) => regIdx[id] != null);
const themeOf = (id) => (WORLD_TRACKS[id] || EXTRA_TRACKS[id]).theme;
const PREF = { race: ['coast', 'city'], elim: ['coast', 'snow'], tt: ['snow', 'coast'], champ: ['coast'], endur: ['coast', 'snow'], fracas: ['city'] };
const TARGET = [0.1, 0.38, 0.62, 0.88];
const CAREER = {};
for (const m of MODES) {
  const own = [...(MODE_TRACKS[m] || [])].sort((a, b) => (EXTRA_REF[a] || 60) - (EXTRA_REF[b] || 60));
  const ownAt = [[], [], [], []]; own.forEach((id, i) => ownAt[Math.min(3, Math.floor(i * 4 / own.length))].push(id));
  const cls = CLASSIC[m];
  CAREER[m] = {};
  ['debutant', 'intermediaire', 'expert', 'allstar'].forEach((L, l) => {
    const list = [...(made[m][l] || []), ...ownAt[l]];
    if (l === 0) list.push(...cls.slice(0, 1)); if (l === 1 && cls[1]) list.push(cls[1]);
    // compléter avec des circuits du Tour (ou longs pour l'endurance) au bon niveau de difficulté
    const pool = world.filter((id) => !used.has(id) && (m !== 'endur' || id.startsWith('l_') || l < 2))
      .sort((a, b) => { const pa = PREF[m].includes(themeOf(a)) ? 0 : 0.3, pb = PREF[m].includes(themeOf(b)) ? 0 : 0.3; return Math.abs(regIdx[a] - TARGET[l]) + pa - Math.abs(regIdx[b] - TARGET[l]) - pb; });
    while (list.length < 6 && pool.length) { const id = pool.shift(); list.push(id); }
    list.forEach((id) => used.add(id));
    CAREER[m][L] = list.slice(0, 6);
    console.log(m.padEnd(6), L.padEnd(13), CAREER[m][L].join(' '));
  });
}
writeFileSync(new URL('../src/shared/careerTracks.js', import.meta.url),
  '// Généré par tools/gencareer.mjs + tools/assemblecareer.mjs : carrière hors ligne, 6 cartes par mode et par niveau.\n' +
  'export const CAREER_TRACKS = ' + JSON.stringify(out) + ';\n' +
  'export const CAREER_REF = ' + JSON.stringify(ref) + ';\n' +
  'export const CAREER = ' + JSON.stringify(CAREER) + ';\n');
