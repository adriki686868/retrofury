// Découpe des grands maillages fixes (route, barrières, néons, sol) en tronçons : la caméra ne dessine plus que ceux
// qu'elle voit, au lieu du circuit entier à chaque image. Les tronçons partagent les sommets (aucune mémoire en plus).
import * as THREE from 'three';

const CELL = 130, MIN_TRIS = 1200;
export function splitStatic(root, reach) {
  const todo = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.userData.landmark || !o.isMesh || o.isInstancedMesh || Object.hasOwn(o, 'onBeforeRender') || o.isSkinnedMesh || Array.isArray(o.material) || o.children.length || o.userData.seaFollow || o.userData.prop || o.userData.single || o.material.fog === false || o.material.isShaderMaterial) return;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    if (n < MIN_TRIS || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length) return;
    todo.push([o, n]);
  });
  const c = new THREE.Vector3();
  for (const [o, n] of todo) {
    const g = o.geometry, p = g.attributes.position, idx = g.index ? g.index.array : null, cells = new Map();
    for (let t = 0; t < n; t++) {
      const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, d = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const k = Math.floor((p.getX(a) + p.getX(b) + p.getX(d)) / 3 / CELL) + ',' + Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3 / CELL);
      let l = cells.get(k); if (!l) cells.set(k, (l = []));
      l.push(a, b, d);
    }
    if (cells.size < 3) continue;
    for (const l of cells.values()) {
      const s = new THREE.BufferGeometry(), box = new THREE.Box3();
      for (const k of Object.keys(g.attributes)) s.setAttribute(k, g.attributes[k]);
      s.setIndex(l);
      for (const i of l) box.expandByPoint(c.fromBufferAttribute(p, i));
      s.boundingBox = box; s.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(s, o.material);
      m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.name = o.name; m.userData = { ...o.userData, stripChunk: reach, wc: s.boundingSphere.center.clone().applyMatrix4(o.matrixWorld) };
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.matrix.copy(o.matrix); m.matrixAutoUpdate = o.matrixAutoUpdate;
      o.parent.add(m);
    }
    o.parent.remove(o);
  }
}

/** Objets répétés du décor (immeubles, sapins, rochers…) : un lot par zone au lieu d'un lot pour toute la carte. */
export function splitInstances(root) {
  const todo = [], M = new THREE.Matrix4(), c = new THREE.Color();
  root.traverse((o) => {
    if (!o.isInstancedMesh || Object.hasOwn(o, 'onBeforeRender') || !o.frustumCulled || o.userData.prop || o.userData.anim || o.children.length || o.material.fog === false) return;
    if (o.count < 8 || (o.count * (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count)) / 3 < 2500) return;
    todo.push(o);
  });
  const also = new Set(); root.traverse((o) => { for (const x of o.userData.prop?.also || []) also.add(x); }); // remplacés ensemble par un modèle
  for (const o of todo) {
    if (also.has(o)) continue;
    const cells = new Map();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, M); const e = M.elements; if (!e[0] && !e[5] && !e[10] && !e[1] && !e[2]) continue; // instance retirée
      const k = Math.floor(e[12] / 160) + ',' + Math.floor(e[14] / 160); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(i);
    }
    if (cells.size < 3) continue;
    for (const l of cells.values()) {
      const n = new THREE.InstancedMesh(o.geometry, o.material, l.length);
      l.forEach((i, j) => { o.getMatrixAt(i, M); n.setMatrixAt(j, M); if (o.instanceColor) { o.getColorAt(i, c); n.setColorAt(j, c); } });
      n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); n.matrix.copy(o.matrix); n.matrixAutoUpdate = o.matrixAutoUpdate;
      n.castShadow = o.castShadow; n.receiveShadow = o.receiveShadow; n.renderOrder = o.renderOrder; n.name = o.name; n.userData = { ...o.userData, stripChunk: 600 };
      n.computeBoundingSphere(); n.userData.wc = n.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); o.parent.add(n);
    }
    o.parent.remove(o); o.dispose();
  }
}
