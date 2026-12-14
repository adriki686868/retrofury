// Stickers importés par le joueur (onglet Tuning du garage). Choix d'Adrien 14/12 : visibles par lui et ses amis seulement.
// L'image est réduite ici (256 px au plus, WebP) : petite en mémoire graphique et sur le réseau.
// Copie locale (localStorage) + copie sur le compte (serveur), que les amis peuvent récupérer pendant une course.
import * as THREE from 'three';
import * as Acc from './account.js';
import { stickerId } from '../shared/custom.js';

const KEY = 'rf_mystk', MAX = 4, SIDE = 256, MAX_CHARS = 56000;
const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter((x) => x && /^[a-f0-9]{12}$/.test(x.id) && typeof x.data === 'string') : []; } catch { return []; } };
const save = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(-MAX))); } catch { /* stockage plein */ } };

/** Mes stickers : [{ id, data }] (4 au plus). */
export const myStickers = () => load();

/** Importe une image choisie par le joueur. Rend { id } ou { err }. */
export async function importSticker(file) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return { err: 'Choisis une image PNG, JPEG ou WebP.' };
  if (file.size > 15e6) return { err: 'Image trop lourde (15 Mo au plus).' };
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return { err: 'Image illisible.' }; }
  const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(bmp.width * k)); c.height = Math.max(8, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  let data = '';
  for (const q of [0.86, 0.72, 0.55, 0.4]) { data = c.toDataURL('image/webp', q); if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/png'); if (data.length <= MAX_CHARS) break; }
  if (data.length > MAX_CHARS) return { err: 'Image trop détaillée, essaie une image plus simple.' };
  const id = stickerId(data);
  const l = load().filter((x) => x.id !== id); l.push({ id, data }); save(l);
  if (Acc.account.user) Acc.api('POST', '/api/stickers', { data }); // copie sur le compte (pour les amis)
  return { id };
}
export function removeSticker(id) {
  save(load().filter((x) => x.id !== id));
  if (Acc.account.user) Acc.api('POST', '/api/stickers/del', { id });
}
/** Après connexion : récupère les stickers du compte (autre appareil) et envoie ceux de ce navigateur. */
export async function syncStickers() {
  if (!Acc.account.user) return;
  const r = await Acc.api('GET', '/api/stickers');
  if (!Array.isArray(r.list)) return;
  const l = load(), have = new Set(l.map((x) => x.id));
  for (const x of r.list) if (!have.has(x.id) && /^[a-f0-9]{12}$/.test(x.id)) l.push(x);
  save(l);
  const srv = new Set(r.list.map((x) => x.id));
  for (const x of load()) if (!srv.has(x.id)) Acc.api('POST', '/api/stickers', { data: x.data });
}

// Textures (une par image, partagée par toutes les voitures qui l'affichent)
const texCache = new Map();
function texFromData(data) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; res(t); };
    img.onerror = () => res(null);
    img.src = data;
  });
}
/** Texture d'un sticker perso : le mien (copie locale), ou celui d'un ami (serveur, refusé si ce n'est pas un ami). */
export function stickerTex(id, owner) {
  if (!id) return Promise.resolve(null);
  const mine = load().find((x) => x.id === id);
  const k = mine ? id : `${owner || ''}|${id}`;
  if (!texCache.has(k)) {
    texCache.set(k, (async () => {
      if (mine) return texFromData(mine.data);
      if (!owner || !Acc.account.user) return null;
      const r = await Acc.api('GET', '/api/sticker', { owner, id });
      return r && typeof r.data === 'string' && r.data.startsWith('data:image/') ? texFromData(r.data) : null;
    })());
  }
  return texCache.get(k);
}
