// Outils communs des décors propres à chaque circuit : contexte du circuit, points le long du tracé,
// instanciation découpée en blocs de 120 m (fluidité), retrait du décor générique dans un quartier.
import * as THREE from 'three';
import { queryTrack } from '../../shared/track.js';
const SUN_DIR = new THREE.Vector3(-0.55, 0.16, -0.82).normalize(); // même soleil que scene.js

export function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

/** Contexte partagé par les kits : centre, rayon, côté soleil, île (cartes côtières), tirage reproductible. */
export function decorContext(root, T, quality) {
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; } cx /= T.N; cz /= T.N;
  for (let i = 0; i < T.N; i++) R = Math.max(R, Math.hypot(T.px[i] - cx, T.pz[i] - cz));
  // contour de l'île des cartes côtières (même calcul que le sol de scene.js) : la plage commence au-delà
  const B = 120, rad = new Float32Array(B).fill(60);
  for (let i = 0; i < T.N; i++) {
    const dx = T.px[i] - cx, dz = T.pz[i] - cz, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) + T.limit + 34;
    const b = Math.round(((a + Math.PI) / (2 * Math.PI)) * B) % B;
    for (let k = -3; k <= 3; k++) { const j = (b + k + B) % B; rad[j] = Math.max(rad[j], d - Math.abs(k) * 2); }
  }
  for (let pass = 0; pass < 3; pass++) { const r2 = rad.slice(); for (let j = 0; j < B; j++) rad[j] = (r2[(j - 1 + B) % B] + r2[j] * 2 + r2[(j + 1) % B]) / 4; }
  const islandR = (x, z) => { const a = Math.atan2(z - cz, x - cx), f = ((a + Math.PI) / (2 * Math.PI)) * B, j = Math.floor(f) % B, t = f - Math.floor(f); return rad[j] * (1 - t) + rad[(j + 1) % B] * t; };
  const a0 = Math.atan2(SUN_DIR.z, SUN_DIR.x);
  return {
    root, T, quality, dense: quality !== 'low', cx, cz, R, a0, islandR, rand: rng(4242),
    at: (a, d) => [cx + Math.cos(a) * d, cz + Math.sin(a) * d],
    lat: (x, z) => Math.abs(queryTrack(T, x, z).lat),
    clear: (x, z, r) => Math.abs(queryTrack(T, x, z).lat) > T.limit + r,
    /** point du tracé (index i), décalé de lat mètres du côté sd (+1 droite, -1 gauche), cap tourné vers la route */
    side: (i, sd, lat) => { i = ((i % T.N) + T.N) % T.N; return [T.px[i] + T.rx[i] * sd * lat, T.pz[i] + T.rz[i] * sd * lat, Math.atan2(-T.rx[i] * sd, -T.rz[i] * sd)]; },
    /** côté « extérieur » (vers la mer sur une île) au point i : +1 ou -1 */
    // côté « mer » au point i (+1 ou -1) : celui où le bord de l'île est le plus proche
    outward: (i) => { const m = (sd) => { const x = T.px[i] + T.rx[i] * sd * 30, z = T.pz[i] + T.rz[i] * sd * 30; return islandR(x, z) - Math.hypot(x - cx, z - cz); }; return m(1) < m(-1) ? 1 : -1; },
  };
}

/** Indices du tracé entre les fractions from et to (to < from = passe par la ligne d'arrivée), tous les step points. */
export function indicesIn(T, from, to, step = 1) {
  const out = [], a = Math.floor(from * T.N), b = Math.floor((to < from ? to + 1 : to) * T.N);
  for (let i = a; i < b; i += step) out.push(i % T.N);
  return out;
}
export const inZone = (T, idx, from, to) => { const f = idx / T.N; return to >= from ? f >= from && f <= to : f >= from || f <= to; };

const dummy = new THREE.Object3D(), col = new THREE.Color();
/**
 * Instancie une géométrie sur une liste de points, découpée en blocs de 120 m (chaque bloc a sa sphère
 * englobante : la caméra et les ombres ne dessinent que les blocs visibles). fn(dummy, spot, i, color).
 */
export function instanced(root, geo, mat, spots, fn, { shadow = true, cell = 120 } = {}) {
  if (!spots.length) return [];
  const cells = new Map();
  spots.forEach((s, i) => { const k = Math.floor(s[0] / cell) + ',' + Math.floor(s[1] / cell); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const out = [];
  for (const list of cells.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    let colored = false;
    list.forEach((si, j) => {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); col.setRGB(1, 1, 1);
      if (fn(dummy, spots[si], si, col) !== false) colored = true;
      dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix); im.setColorAt(j, col);
    });
    if (!colored) im.instanceColor = null;
    im.castShadow = shadow; im.receiveShadow = true; im.userData.decor = true; im.computeBoundingSphere();
    root.add(im); out.push(im);
  }
  return out;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/**
 * Retire le décor générique (maisons, immeubles, arbres instanciés…) d'un quartier : entre les fractions
 * from/to du tracé, jusqu'à maxLat m de la route. Les barrières et lampadaires du bord de route restent.
 */
export function clearCorridor(root, T, from, to, maxLat = 80, minLat = T.limit + 2, keep = null) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isInstancedMesh || o.userData.decor) return;
    let changed = false;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, _m); if (_m.elements[0] === 0 && _m.elements[5] === 0 && _m.elements[10] === 0) continue;
      _p.setFromMatrixPosition(_m).applyMatrix4(o.matrixWorld);
      const q = queryTrack(T, _p.x, _p.z), l = Math.abs(q.lat);
      if (l < minLat || l > maxLat || !inZone(T, q.idx, from, to) || (keep && keep(o, q))) continue;
      o.setMatrixAt(i, ZERO); changed = true;
    }
    if (changed) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); }
  });
}

// ---------- Textures dessinées (banderoles, motifs) : une seule fois, partagées ----------
const TEX = new Map();
export function canvasTex(key, w, h, draw) {
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  TEX.set(key, t); return t;
}
/** Matériau partagé (non libéré à la sortie du circuit : réutilisé d'une course à l'autre). */
const MATS = new Map();
export function mat(key, make) { if (!MATS.has(key)) { const m = make(); m.userData.shared = true; MATS.set(key, m); } return MATS.get(key); }
