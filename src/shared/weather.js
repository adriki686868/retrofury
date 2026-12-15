// Choix de la météo d'un circuit : partagé entre rendu (client) et physique (client + serveur),
// déterministe (même résultat partout). Pluie/orage = route glissante, tempête = rafales de vent.
import { REGIONS } from './tour.js';

// Pays froids : tempête de neige ; pays pluvieux : pluie
const COLD = new Set(['boreal', 'canada', 'islande']);
const RAINY = new Set(['royaumeuni', 'nz', 'inde', 'bresil']);
const DRY = new Set(['egypte', 'australie', 'mexique', 'espagne']);
const REGION_OF = {};
// tous les circuits du pays (le 4e n'était relié au pays que par l'ancienne épreuve Championnat du Tour)
for (const r of REGIONS) for (const t of [...r.maps.map((m) => m.track), ...r.events.flatMap((e) => [e.track, ...(e.tracks || [])])]) if (t && !REGION_OF[t]) REGION_OF[t] = r.id;

function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; }

// Choix de la météo : défini à la main (def.weather) sinon selon le pays et le thème
export function weatherFor(def) {
  if (!def) return 'clear';
  if (def.weather) return def.weather;
  const reg = REGION_OF[def.id] || def.biome, h = hash(def.id || '');
  if (def.theme === 'snow') return COLD.has(reg) ? 'blizzard' : 'snow';
  if (COLD.has(reg)) return h < 0.6 ? 'blizzard' : 'snow';
  if (RAINY.has(reg)) return h < 0.7 ? 'rain' : 'storm';
  if (DRY.has(reg)) return 'clear'; // pas de pluie au Caire, dans l'outback ou au Mexique sec
  if (def.theme === 'city') return h < 0.25 ? 'rain' : 'clear';
  return h < 0.12 ? 'rain' : 'clear';
}

// Effets sur la conduite : adhérence (hors glace/neige, déjà glissantes) et vent latéral (m/s²)
export const WEATHER_FX = {
  clear:    { grip: 1,    wind: 0 },
  snow:     { grip: 1,    wind: 0 },
  rain:     { grip: 0.93, wind: 0 }, // adouci le 13/12 (Adrien : trop dur)
  storm:    { grip: 0.88, wind: 1.8 },
  blizzard: { grip: 1,    wind: 3.2 },
};
// Direction du vent propre au circuit (angle fixe), rafales selon la position sur la piste
export function windDir(def) { return hash((def && def.id || '') + 'w') * Math.PI * 2; }
