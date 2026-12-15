// Relief du décor : champ de hauteur tiré du profil de la route (T.py), qui s'estompe loin du circuit,
// puis appliqué à tout le décor déjà construit (sommets des maillages, positions des instances).
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';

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
  // Point de route le plus proche de chaque case : propagation en deux passes (transformée de distance),
  // en O(cases) au lieu d'une recherche autour de chaque case (≈ 10 fois plus rapide sur les grands circuits).
  const near = new Int32Array(nx * nz).fill(-1), nd = new Float32Array(nx * nz).fill(Infinity);
  for (let s = 0; s < T.N; s++) {
    const i = Math.round((T.px[s] - x0) / cell), j = Math.round((T.pz[s] - z0) / cell);
    if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
    const k = i + j * nx, d = (T.px[s] - (x0 + i * cell)) ** 2 + (T.pz[s] - (z0 + j * cell)) ** 2;
    if (d < nd[k]) { nd[k] = d; near[k] = s; }
  }
  const relax = (i, j, k2) => {
    const s = near[k2]; if (s < 0) return;
    const k = i + j * nx, d = (T.px[s] - (x0 + i * cell)) ** 2 + (T.pz[s] - (z0 + j * cell)) ** 2;
    if (d < nd[k]) { nd[k] = d; near[k] = s; }
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) { if (j > 0) { relax(i, j, i + (j - 1) * nx); if (i > 0) relax(i, j, i - 1 + (j - 1) * nx); if (i < nx - 1) relax(i, j, i + 1 + (j - 1) * nx); } if (i > 0) relax(i, j, i - 1 + j * nx); }
      for (let i = nx - 2; i >= 0; i--) relax(i, j, i + 1 + j * nx);
    }
    for (let j = nz - 1; j >= 0; j--) {
      for (let i = nx - 1; i >= 0; i--) { if (j < nz - 1) { relax(i, j, i + (j + 1) * nx); if (i < nx - 1) relax(i, j, i + 1 + (j + 1) * nx); if (i > 0) relax(i, j, i - 1 + (j + 1) * nx); } if (i < nx - 1) relax(i, j, i + 1 + j * nx); }
      for (let i = 1; i < nx; i++) relax(i, j, i - 1 + j * nx);
    }
  }
  for (let k = 0; k < nx * nz; k++) {
    if (near[k] < 0) continue;
    const d = Math.sqrt(nd[k]), t = Math.min(1, Math.max(0, (d - inner) / fade)), w = 1 - t * t * (3 - 2 * t);
    grid[k] = T.py[near[k]] * w;
  }
  const at = (x, z) => {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 0;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + j * nx;
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + nx] * (1 - u) + grid[k + nx + 1] * u) * v;
  };
  // sur la route elle-même : hauteur exacte du profil (pas d'interpolation de grille)
  const dist = (x, z) => { // distance approximative à la route (grille)
    const i = Math.round((x - x0) / cell), j = Math.round((z - z0) / cell);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return Infinity;
    return Math.sqrt(nd[i + j * nx]);
  };
  return { at, dist, flat: false, T, box: [x0, z0, x1, z1] };
}

const v = new THREE.Vector3(), inv = new THREE.Matrix4(), mtx = new THREE.Matrix4(), w = new THREE.Matrix4();
// La mer reste plate, sauf là où le relief creuse le sol : elle y descend assez pour que la crête des vagues
// (+0,95) reste sous l'herbe. Sinon elle « perçait » le sol en taches roses près de la route (Iguaçu, 13/12).
function sinkSea(o, H) {
  const pos = o.geometry.attributes.position; let moved = false;
  o.updateMatrixWorld(true);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
    let h = H.at(v.x, v.z);
    for (let a = 0; a < 8; a++) for (const f of [45, 120]) h = Math.min(h, H.at(v.x + Math.cos(a * 0.785) * f, v.z + Math.sin(a * 0.785) * f));
    if (h < 1.5) { pos.setY(i, pos.getY(i) + h - 1.5); moved = true; }
  }
  if (moved) { pos.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); }
}

// Hauteur RÉELLE du sol (après relief) : près de la route, le sol est posé sous le relief (groundStep), donc plus bas
// que H.at. Les objets posés avec H.at y flottaient, jusqu'à plusieurs mètres sur les pentes (Adrien 15/12).
// On « rastérise » les maillages de sol dans une grille et on y pose tout ce qui n'est pas sur la route.
function groundGrid(meshes, H) {
  const cell = 3, [bx0, bz0, bx1, bz1] = H.box, nx = Math.ceil((bx1 - bx0) / cell) + 1, nz = Math.ceil((bz1 - bz0) / cell) + 1;
  const g = new Float32Array(nx * nz).fill(-Infinity), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const o of meshes) {
    o.updateMatrixWorld(true);
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2).applyMatrix4(o.matrixWorld);
      const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - bx0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(a.x, b.x, c.x) - bx0) / cell));
      const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - bz0) / cell)), j1 = Math.min(nz - 1, Math.floor((Math.max(a.z, b.z, c.z) - bz0) / cell));
      if (i0 > i1 || j0 > j1) continue;
      const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = bx0 + i * cell, z = bz0 + j * cell;
        const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
        const y = l1 * a.y + l2 * b.y + l3 * c.y, k = i + j * nx; if (y > g[k]) g[k] = y; // sol le plus haut (lac gelé au-dessus du sol)
      }
    }
  }
  return (x, z) => {
    const fx = (x - bx0) / cell, fz = (z - bz0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return null;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + j * nx;
    const p = g[k], q = g[k + 1], r = g[k + nx], s = g[k + nx + 1];
    if (p === -Infinity || q === -Infinity || r === -Infinity || s === -Infinity) return null;
    return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v;
  };
}

export function applyRelief(root, H) {
  if (H.flat) { H.place = H.at; return; }
  root.updateMatrixWorld(true);
  const seen = new Set(), grounds = [], rest = [];
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.userData.groundStep && !o.userData.flat) grounds.push(o); else rest.push(o); });
  for (const o of grounds) reliefMesh(o, H, H.at, seen);
  const G = groundGrid(grounds, H), near = H.T.limit + 2.5; // route, barrière et lampadaires (à limit + 1,6, leur bras passe au-dessus de la route) : à la hauteur de la route
  // sur la route et la barrière : profil exact ; au-delà : posé sur le sol réel (ou le relief si aucun sol n'est dessous)
  const P = H.place = (x, z) => { if (H.dist(x, z) < near + 8) { if (Math.abs(queryTrack(H.T, x, z).lat) < near) return H.at(x, z); } /* recherche complète : les objets ne sont pas dans l'ordre de la piste */ const y = G(x, z); return y === null ? H.at(x, z) : Math.min(H.at(x, z), y + 0.02); };
  for (const o of rest) {
    if (o.userData.seaFollow && o.isMesh) { sinkSea(o, H); continue; }
    if (o.userData.flat || o.isPoints || o.isSprite) continue;
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, mtx); w.multiplyMatrices(o.matrixWorld, mtx);
        v.setFromMatrixPosition(w);
        mtx.elements[13] += P(v.x, v.z); o.setMatrixAt(i, mtx);
      }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.();
      continue;
    }
    reliefMesh(o, H, H.at, seen); // maillage d'un seul tenant (arche, fusion de décor) : déformé en douceur, sans saut entre route et sol
  }
}

function reliefMesh(o, H, P, seen) {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    // un objet qui a son parent déjà « posé » sur le relief (enfant d'un groupe déplacé) est traité comme les autres : sommet par sommet
    if (seen.has(o.geometry)) o.geometry = o.geometry.clone();
    seen.add(o.geometry);
    const pos = o.geometry.attributes.position;
    inv.copy(o.matrixWorld).invert();
    const gs = o.userData.groundStep; // sol à grandes mailles : près de la route, on le pose sous le relief
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (gs && H.dist && H.dist(v.x, v.z) < gs * 2.5 + 40) {
        let h = H.at(v.x, v.z);
        for (let a = 0; a < 8; a++) for (const f of [0.5, 1]) h = Math.min(h, H.at(v.x + Math.cos(a * 0.785) * gs * f, v.z + Math.sin(a * 0.785) * gs * f));
        v.y += h - 0.35;
      } else v.y += P(v.x, v.z);
      v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
}
