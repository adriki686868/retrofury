// Relief du décor : champ de hauteur tiré du profil de la route (T.py), qui s'estompe loin du circuit,
// puis appliqué à tout le décor déjà construit (sommets des maillages, positions des instances).
import * as THREE from 'three';

export function heightField(T) {
  let has = false; for (let i = 0; i < T.N; i++) if (T.py[i] > 0.01) { has = true; break; }
  if (!has) return { at: () => 0, flat: true };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
  const M = 320, cell = 6;
  x0 -= M; z0 -= M; x1 += M; z1 += M;
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const grid = new Float32Array(nx * nz);
  const inner = T.limit + 6, fade = 240;
  // échantillons de la route (1 sur 2) rangés dans des cases de 40 m pour chercher vite le plus proche
  const B = 40, bx = Math.ceil((x1 - x0) / B) + 1, buckets = new Map();
  for (let i = 0; i < T.N; i += 2) { const k = Math.floor((T.px[i] - x0) / B) + Math.floor((T.pz[i] - z0) / B) * bx; (buckets.get(k) || buckets.set(k, []).get(k)).push(i); }
  const R = Math.ceil((inner + fade) / B);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell, cbx = Math.floor((x - x0) / B), cbz = Math.floor((z - z0) / B);
    let bd = Infinity, bi = -1;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const L = buckets.get(cbx + dx + (cbz + dz) * bx); if (!L) continue;
      for (const s of L) { const d = (T.px[s] - x) ** 2 + (T.pz[s] - z) ** 2; if (d < bd) { bd = d; bi = s; } }
    }
    if (bi < 0) continue;
    const d = Math.sqrt(bd), t = Math.min(1, Math.max(0, (d - inner) / fade)), w = 1 - t * t * (3 - 2 * t);
    grid[i + j * nx] = T.py[bi] * w;
  }
  const at = (x, z) => {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 0;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + j * nx;
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + nx] * (1 - u) + grid[k + nx + 1] * u) * v;
  };
  // sur la route elle-même : hauteur exacte du profil (pas d'interpolation de grille)
  return { at, flat: false };
}

const v = new THREE.Vector3(), inv = new THREE.Matrix4(), mtx = new THREE.Matrix4(), w = new THREE.Matrix4();
export function applyRelief(root, H) {
  if (H.flat) return;
  root.updateMatrixWorld(true);
  const seen = new Set();
  root.traverse((o) => {
    if (o.userData.flat || o.isPoints || o.isSprite) return;
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, mtx); w.multiplyMatrices(o.matrixWorld, mtx);
        v.setFromMatrixPosition(w);
        mtx.elements[13] += H.at(v.x, v.z); o.setMatrixAt(i, mtx);
      }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.();
      return;
    }
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    // un objet qui a son parent déjà « posé » sur le relief (enfant d'un groupe déplacé) est traité comme les autres : sommet par sommet
    if (seen.has(o.geometry)) o.geometry = o.geometry.clone();
    seen.add(o.geometry);
    const pos = o.geometry.attributes.position;
    inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      v.y += H.at(v.x, v.z);
      v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
  });
}
