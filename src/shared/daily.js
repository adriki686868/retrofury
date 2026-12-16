// Défi du jour : une épreuve imposée (circuit, voiture, météo) tirée à partir de la date (jour UTC),
// identique pour tout le monde. Contre-la-montre en 3 tours : on garde le meilleur tour.
// Partagé client (lancement) et serveur (vérification des temps envoyés).
import { TRACKS } from './track.js';
import { CAR_IDS, CARS } from './cars.js';

export const DAILY_LAPS = 3;
export const todayUTC = () => new Date().toISOString().slice(0, 10);

function rng(seed) {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
}

export function dailyChallenge(date = todayUTC()) {
  const r = rng('defi-' + date);
  // tous les circuits, Tour du monde compris, sauf les sens inverses et les très longs tracés d'endurance
  const tracks = Object.keys(TRACKS).filter((id) => !id.endsWith('_inv') && !TRACKS[id].endurOnly).sort();
  const track = tracks[Math.floor(r() * tracks.length)];
  const cars = CAR_IDS.filter((id) => !CARS[id].sVer && id !== 'apex');
  const car = cars[Math.floor(r() * cars.length)];
  const def = TRACKS[track], x = r();
  const weather = def.theme === 'snow' ? (x < 0.5 ? 'blizzard' : 'snow') : x < 0.5 ? 'clear' : x < 0.8 ? 'rain' : 'storm';
  return { date, track, car, weather, laps: DAILY_LAPS };
}

// ---- Défi de la semaine (Adrien 15/12) : remplace le défi du jour. Même épreuve pour tous pendant une semaine
// (lundi 0 h UTC = 1 h à Paris en hiver), tentatives illimitées, on garde le meilleur tour.
// Le meilleur de la semaine gagne un trophée unique : un sticker propre à cette semaine (+ crédits et couronne).
import { weekOf } from './week.js';
import { poolFor } from './defiPool.js';
export { weekOf, prevWeek, weekEnd, weekStart, weekLabel, WEEK_RE } from './week.js';
export const WEEK_CREDITS = 3000; // crédits du gagnant, en plus du trophée

export function weeklyChallenge(week = weekOf()) {
  const r = rng('defiw-' + week), P = poolFor(week);
  // listes figées (defiPool.js) : ajouter un circuit ou une voiture au jeu ne change plus l'épreuve d'une semaine en cours
  const pick = (list, ok, x) => { const i = Math.floor(x * list.length); for (let k = 0; k < list.length; k++) { const id = list[(i + k) % list.length]; if (ok(id)) return id; } return list[i]; };
  const track = pick(P.tracks, (id) => !!TRACKS[id], r());
  const car = pick(P.cars, (id) => !!CARS[id], r());
  const def = TRACKS[track], x = r();
  const weather = def.theme === 'snow' ? (x < 0.5 ? 'blizzard' : 'snow') : x < 0.5 ? 'clear' : x < 0.8 ? 'rain' : 'storm';
  return { week, track, car, weather, laps: DAILY_LAPS };
}
