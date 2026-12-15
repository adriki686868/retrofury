// Réglages du joueur, gardés dans ce navigateur.
const KEY = 'retrofury.settings.v1';
const DEFAULTS = { autoDrift: false, camera: 0, quality: 'auto', volume: 1, music: 0.2, sfx: 0.25, engine: 0.15, car: 'solstice', track: 'corniche', steerSens: 1, driftSens: 1, deadzone: 0.12, aiLevel: 'intermediaire', bloom: true, sun: 0.6, camDist: 8, camHeight: 3, camFov: 62, liveRank: true };

export const settings = { ...DEFAULTS };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* stockage indisponible */ }
// 13/12 : la musique devient l'élément principal, les sons passent très bas (appliqué une fois à tout le monde)
if (!settings.volV2) { settings.music = DEFAULTS.music; settings.sfx = DEFAULTS.sfx; settings.volV2 = true; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignoré */ } }
// 13/12 3h30 : musique très basse en attendant la version définitive (appliqué une fois)
if (!settings.volV3) { settings.music = DEFAULTS.music; settings.volV3 = true; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignoré */ } }

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignoré */ }
}

export function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
export function saveJSON(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* quota ou stockage bloqué */ }
}
