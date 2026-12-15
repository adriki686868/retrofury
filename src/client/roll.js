// Ère dimensionnelle (Adrien 15/12) : la piste tourne autour de son axe (vrille, mur, plafond).
// La physique reste à plat ; ici on tourne le rendu : maillages de la piste (une fois), voitures et caméra (chaque image).
// Rotation d'angle r autour de l'axe de la piste au point d'index i : le côté droit (rx, rz) monte vers le haut.
import * as THREE from 'three';
import { queryTrack, rollAt } from '../shared/track.js';

const AX = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), C = new THREE.Vector3();

/** Repère de rotation à la distance s : centre de la piste (C) et quaternion (Q). Renvoie null si la piste est à plat ici. */
export function rollFrame(T, s, out = { c: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0 }) {
  const r = rollAt(T, s);
  if (Math.abs(r) < 1e-4) return null;
  const f = (((s % T.length) + T.length) % T.length) / T.ds, i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
  out.c.set(T.px[i] + (T.px[j] - T.px[i]) * t, T.py[i] + (T.py[j] - T.py[i]) * t, T.pz[i] + (T.pz[j] - T.pz[i]) * t);
  out.q.setFromAxisAngle(AX.set(-T.tx[i], 0, -T.tz[i]), r); // axe = droite × haut = -tangente
  out.r = r;
  return out;
}

/** Tourne un objet (position + orientation) autour de l'axe de la piste. */
export function rollObject(o, F) {
  V.copy(o.position).sub(F.c).applyQuaternion(F.q); o.position.copy(F.c).add(V);
  o.quaternion.premultiply(F.q);
}
/** Tourne un point (Vector3) autour de l'axe de la piste. */
export function rollPoint(p, F) { V.copy(p).sub(F.c).applyQuaternion(F.q); return p.copy(F.c).add(V); }

/** Déforme une fois les maillages proches de la piste (route, vibreurs, barrières, ruban lumineux) dans les tronçons tournés. */
export function rollWorld(root, T) {
  if (!T.roll) return;
  const near = T.limit + 6, F = { c: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0 };
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position || o.userData.noRoll) return;
    const pos = o.geometry.attributes.position; let hint = -1, moved = false;
    inv.copy(o.matrixWorld).invert();
    for (let k = 0; k < pos.count; k++) {
      V.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld);
      const q = queryTrack(T, V.x, V.z, hint);
      // indice voisin pour le sommet suivant ; trop loin (autre partie du maillage) : recherche complète la fois d'après
      const dx = V.x - T.px[q.idx], dz = V.z - T.pz[q.idx];
      hint = dx * dx + dz * dz < 60 * 60 ? q.idx : -1;
      if (Math.abs(q.lat) > near || !rollFrame(T, q.s, F)) continue;
      C.copy(V).sub(F.c).applyQuaternion(F.q).add(F.c).applyMatrix4(inv);
      pos.setXYZ(k, C.x, C.y, C.z); moved = true;
    }
    if (moved) { pos.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); o.frustumCulled = false; }
  });
}
