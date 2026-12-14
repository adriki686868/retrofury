// Décor propre à chaque circuit : lit la fiche décor (src/shared/decorPlans.js) et assemble fonds lointains
// et quartiers. Appelé par buildWorld avant le relief (tout ce qui est ajouté suit le relief).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { decorPlanFor } from '../../shared/decorPlans.js';
import { decorContext } from './kit.js';
import { FAR } from './far.js';
import * as commun from './kits/commun.js';
import * as bresil from './kits/bresil.js';
import * as europe from './kits/europe.js';
import * as asie from './kits/asie.js';
import * as monde from './kits/monde.js';
import * as italie from './kits/italie.js';

const KITS = { ...commun, ...bresil, ...europe, ...asie, ...monde, ...italie };

export function buildDecor(root, T, quality) {
  const plan = decorPlanFor(T.def.id);
  if (!plan) return null;
  const ctx = decorContext(root, T, quality);
  if (plan.amazone) bresil.amazone(ctx);
  const n0 = root.children.length;
  for (const f of plan.far || []) try { FAR[f.kind]?.(ctx, f); } catch (e) { console.warn('fond', f.kind, e); }
  mergeFar(root, root.children.slice(n0));
  for (const z of plan.zones || []) {
    const kit = KITS[z.kit];
    if (!kit) { console.warn('kit de décor introuvable', z.kit); continue; }
    try { kit(ctx, z, z); } catch (e) { console.warn('décor', z.kit, e); }
  }
  return plan;
}

/** Fusionne les pièces des fonds lointains par matériau : un seul appel de dessin par matériau (fluidité). */
function mergeFar(root, list) {
  const byMat = new Map();
  for (const m of list) { if (!m.isMesh || m.isInstancedMesh) continue; if (!byMat.has(m.material)) byMat.set(m.material, []); byMat.get(m.material).push(m); }
  for (const [mat, ms] of byMat) {
    if (ms.length < 2) continue;
    const geos = ms.map((m) => { m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(mat.vertexColors ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals(); return g; });
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat); mesh.userData.flat = true; mesh.userData.decor = true; root.add(mesh);
    for (const m of ms) { root.remove(m); m.geometry.dispose(); }
  }
}
