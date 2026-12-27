// Protocole réseau Retrofury (JSON compact ; passage en binaire possible sans toucher au reste).
// Règle de sécurité : le client n'envoie QUE des intentions (commandes, prêt, lancement).
// Toute position, tout temps, tout classement vient du serveur.

export const PROTOCOL_VERSION = 14; // 14 : voitures rééquilibrées (vitesses max) ; 13 : antimatière et annihilation dans l'état des voitures (Ère dimensionnelle en ligne) ; 12 : salons de 20, commandes par paquets selon la taille du salon, voitures lointaines à 15 Hz ; 9 : concours de drift (messages vote et dr) ; 10 : Heure de pointe (rt, rs) ; 11 : circulation à contresens + rebonds
export const MAX_PLAYERS = 20;          // joueurs humains par salon
export const MAX_CARS = 20;             // voitures en course (joueurs + IA)
export const SNAPSHOT_EVERY = 2;        // un état envoyé tous les 2 pas (30 Hz)
// Commandes : une par pas de simulation, numérotées, envoyées par paquets de 2 (30 messages/s).
// Le serveur les applique une par une, dans l'ordre : il rejoue exactement ce que le PC a prédit.
export const INPUT_BATCH = 2;
// Plus le salon est grand, plus les paquets de commandes sont gros : chaque message reçu par le serveur compte dans
// le quota Cloudflare (100 000 requêtes/jour gratuites, 20 messages = 1 requête). 2 pas = 30 msg/s, 3 = 20, 4 = 15.
// La prédiction rend ma voiture instantanée dans tous les cas ; seuls les autres me voient 8 à 25 ms plus tard.
export const inputBatch = (n) => (n <= 6 ? INPUT_BATCH : n <= 12 ? 3 : 4);
export const LOAD_TIMEOUT = 20;         // s : attente maximale des joueurs qui chargent le circuit
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I/O, pas d'ambiguïté
export const CODE_LENGTH = 5;

// Commandes compressées : bits + volant sur un octet signé
const B = { throttle: 1, brake: 2, drift: 4, boost: 8, auto: 16 };
export function packInput(inp) {
  let b = 0;
  if (inp.throttle > 0.5) b |= B.throttle;
  if (inp.brake > 0.5) b |= B.brake;
  if (inp.drift) b |= B.drift;
  if (inp.boost) b |= B.boost;
  if (inp.autoDrift) b |= B.auto;
  return [b, Math.round(Math.max(-1, Math.min(1, inp.steer)) * 100), Math.round(inp.throttle * 100), Math.round(inp.brake * 100)];
}
export function unpackInput(arr) {
  // Validation stricte : tout ce qui n'est pas conforme devient une entrée neutre
  const ok = Array.isArray(arr) && arr.length === 4 && arr.every((v) => Number.isInteger(v));
  const [b, st, th, br] = ok ? arr : [0, 0, 0, 0];
  const c = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return {
    throttle: b & B.throttle ? Math.max(0.5, c(th, 0, 100) / 100) : c(th, 0, 49) / 100,
    brake: b & B.brake ? Math.max(0.5, c(br, 0, 100) / 100) : c(br, 0, 49) / 100,
    steer: c(st, -100, 100) / 100,
    drift: !!(b & B.drift), boost: !!(b & B.boost), autoDrift: !!(b & B.auto),
  };
}

/** Nettoie un pseudo : 1 à 16 caractères imprimables. */
export function cleanName(n) {
  const s = String(n ?? '').replace(/[\u0000-\u001f\u007f<>&"'`]/g, '').trim().slice(0, 16);
  return s || 'Pilote';
}

export const r2 = (v) => Math.round(v * 100) / 100;
export const r3 = (v) => Math.round(v * 1000) / 1000;
