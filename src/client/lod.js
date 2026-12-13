// Niveaux de détail : une version allégée d'une géométrie qui PARTAGE ses sommets (aucune mémoire graphique en plus,
// seulement une liste de triangles plus courte). Simplification par meshoptimizer (MIT, src/client/vendor/).
import * as THREE from 'three';

let simplifier = null;
export const getSimplifier = () => (simplifier ??= import('./vendor/meshopt_simplifier.js')
  .then(async (m) => { await m.MeshoptSimplifier.ready; return m.MeshoptSimplifier; })
  .catch((e) => { console.warn('LOD indisponible', e?.message || e); return null; }));

/** Positions en flottants (les modèles compressés stockent des entiers normalisés ou des sommets entrelacés). */
function floatPositions(a) {
  if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized && a.itemSize === 3) return a.array;
  const f = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
  return f;
}
/**
 * Triangles simplifiés de g (par groupe de matériau). ratio = part des triangles gardée, err = erreur tolérée
 * (fraction de la taille de l'objet). null si l'objet est déjà léger ou si le gain est faible.
 */
export async function simplifyIndex(g, ratio = 0.22, err = 0.015, minTris = 1000) {
  const S = await getSimplifier(); if (!S || !g.index || !g.attributes.position) return null;
  const idx = g.index.array, pos = floatPositions(g.attributes.position);
  const start = g.drawRange.start || 0, end = Math.min(idx.length, g.drawRange.count === Infinity ? idx.length : start + g.drawRange.count);
  if ((end - start) / 3 < minTris) return null;
  const groups = g.groups.length ? g.groups : [{ start, count: end - start, materialIndex: 0 }];
  const out = [], outGroups = [];
  for (const gr of groups) {
    const part = new Uint32Array(idx.subarray(gr.start, gr.start + gr.count));
    const target = Math.max(3, Math.floor((part.length * ratio) / 3) * 3);
    // bords gardés (feuillages en cartes découpées, pièces ouvertes) ; sinon on relâche un peu
    let [r] = S.simplify(part, pos, 3, target, err, ['LockBorder']);
    if (r.length > part.length * 0.6) [r] = S.simplify(part, pos, 3, target, err * 2, []);
    outGroups.push({ start: out.length, count: r.length, materialIndex: gr.materialIndex });
    for (let i = 0; i < r.length; i++) out.push(r[i]);
  }
  if (out.length > (end - start) * 0.7) return null;
  return { index: out, groups: g.groups.length ? outGroups : [] };
}
/** géométrie d'origine → version allégée (voitures), libérée avec l'original (assets.release). */
export const LOD_OF = new WeakMap();
/** Géométrie allégée qui partage les sommets de g. */
export function lodGeometry(g, L) {
  const lo = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) lo.setAttribute(k, g.attributes[k]);
  lo.setIndex(L.index); for (const gr of L.groups) lo.addGroup(gr.start, gr.count, gr.materialIndex);
  if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
  lo.boundingBox = g.boundingBox.clone(); lo.boundingSphere = g.boundingSphere.clone();
  lo.userData.lodOf = g;
  return lo;
}

// ---- Ombres portées en version allégée ----
// La carte d'ombre redessine chaque image tout ce qui projette une ombre près de la voiture : on y met une copie
// allégée (mêmes sommets) au lieu du modèle détaillé. Ces copies ont des matériaux qui ne sont visibles que pendant
// le calcul des ombres (voir wrapShadowPass) : elles ne coûtent rien dans l'image elle-même.
export const SHADOW_MATS = new Set();
const shadowMatOf = new WeakMap();
/** Matériau « ombre seulement » : copie légère (mêmes textures, pour la découpe des feuillages). */
const PLAIN = {};
export function shadowOnly(mat) {
  if (Array.isArray(mat)) return mat.map(shadowOnly);
  // opaque (carrosseries, rochers…) : un seul matériau partagé suffit, la forme seule compte pour l'ombre
  if (!(mat.alphaTest > 0 || mat.alphaMap || (mat.transparent && mat.map))) {
    const k = mat.side + '|' + mat.shadowSide;
    if (!PLAIN[k]) { const m = new THREE.MeshBasicMaterial({ side: mat.side, visible: false }); m.shadowSide = mat.shadowSide; m.userData = { shared: true, shadowOnly: true }; PLAIN[k] = m; SHADOW_MATS.add(m); }
    return PLAIN[k];
  }
  let m = shadowMatOf.get(mat);
  if (!m) { m = mat.clone(); m.visible = false; m.userData = { shared: true, shadowOnly: true }; shadowMatOf.set(mat, m); SHADOW_MATS.add(m); }
  return m;
}
/** Les matériaux « ombre seulement » deviennent visibles le temps du calcul des ombres. */
export function wrapShadowPass(renderer) {
  const sm = renderer.shadowMap; if (sm.userData_rfWrapped) return; sm.userData_rfWrapped = true;
  const r0 = sm.render.bind(sm);
  sm.render = (...a) => { for (const m of SHADOW_MATS) m.visible = true; try { r0(...a); } finally { for (const m of SHADOW_MATS) m.visible = false; } };
}
