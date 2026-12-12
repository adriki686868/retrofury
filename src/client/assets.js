// Chargement des modèles 3D (GLB/glTF) : une seule requête par fichier (cache), copies légères ensuite.
// Chargé à la demande (import dynamique) pour ne rien coûter tant qu'aucun modèle externe n'est utilisé.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
const draco = new DRACOLoader();
let dracoPath = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
try { dracoPath = import.meta.resolve('three/addons/libs/draco/gltf/'); } catch { /* navigateur ancien */ }
draco.setDecoderPath(dracoPath);
loader.setDRACOLoader(draco);
loader.setMeshoptDecoder(MeshoptDecoder);

const cache = new Map();
/** Scène d'origine du fichier (partagée, ne pas modifier). null si le chargement échoue. */
export function loadGLB(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then((g) => {
    // textures plus nettes vues de biais (filtrage anisotrope)
    g.scene.traverse((m) => {
      if (!m.isMesh) return;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (m.material?.[k]) m.material[k].anisotropy = 8;
      // reflets du soleil plafonnés (jantes chromées, carrosseries) : brillant, sans halo éblouissant
      if (m.material && !m.material.onBeforeCompile.toString().includes('min(')) {
        m.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.2));\n#include <dithering_fragment>'); };
        m.material.customProgramCacheKey = () => 'rf-cap';
      }
    });
    return g.scene;
  }).catch((e) => { console.warn('Modèle introuvable', url, e?.message || e); return null; }));
  return cache.get(url);
}
/** Copie prête à placer : ombres activées, géométries et matériaux partagés avec l'original. */
export async function instance(url, { shadows = true } = {}) {
  const src = await loadGLB(url);
  if (!src) return null;
  const o = src.clone(true);
  o.traverse((m) => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; } });
  return o;
}
/** Met le modèle à l'échelle (longueur visée sur l'axe avant/arrière), centré, posé au sol (y = 0). */
export function fitTo(o, { length, rotY = 0, lift = 0 }) {
  o.rotation.y = rotY;
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
  const k = length / Math.max(1e-3, Math.max(size.x, size.z));
  o.scale.multiplyScalar(k);
  o.updateMatrixWorld(true);
  box.setFromObject(o);
  const c = box.getCenter(new THREE.Vector3());
  o.position.x -= c.x; o.position.z -= c.z; o.position.y += -box.min.y + lift;
  return o;
}
/** Précharge en tâche de fond une liste de fichiers (sans bloquer le jeu). */
export function preload(urls) { for (const u of urls) loadGLB(u); }

// ---- Décor : remplace les objets instanciés procéduraux par des modèles GLB (Meshy) quand ils sont chargés ----
// Dans les scènes, un InstancedMesh porte userData.prop = { url, height, yBase, upright, also: [autres InstancedMesh à retirer] }.
// height : hauteur du modèle à l'échelle 1 de l'instance ; yBase : décalage vertical (unités locales) ;
// upright : garde seulement la position, le cap et une échelle uniforme (rochers tournés dans tous les sens, etc.).
const geoCache = new Map();
async function propGeometry(url) {
  if (!geoCache.has(url)) geoCache.set(url, loadGLB(url).then((src) => {
    if (!src) return null;
    src.updateMatrixWorld(true);
    const parts = []; let mat = null;
    // attributs compressés (entiers normalisés, meshopt) remis en flottants : sinon déplacer/agrandir la géométrie l'écrase
    const toFloat = (g) => { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized) continue; const f = new Float32Array(a.count * a.itemSize); const get = [(i) => a.getX(i), (i) => a.getY(i), (i) => a.getZ(i), (i) => a.getW(i)]; for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = get[j](i); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } return g; };
    src.traverse((m) => { if (m.isMesh) { const g = toFloat(m.geometry.clone()); g.applyMatrix4(m.matrixWorld); parts.push(g); mat = mat || m.material; } });
    if (!parts.length) return null;
    // un modèle peut être découpé en plusieurs maillages (murs, toit…) : on les réunit tous
    for (const q of parts) { if (q.index) continue; q.setIndex([...Array(q.attributes.position.count).keys()]); }
    const keys = Object.keys(parts[0].attributes).filter((k) => parts.every((q) => q.attributes[k]));
    for (const q of parts) for (const k of Object.keys(q.attributes)) if (!keys.includes(k)) q.deleteAttribute(k);
    const g = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3());
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(1 / s.y, 1 / s.y, 1 / s.y); // hauteur 1, posé à y = 0
    mat.userData.shared = true;
    return { g, mat };
  }));
  return geoCache.get(url);
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _k = new THREE.Matrix4();
export async function upgradeProps(root) {
  const todo = [];
  root.traverse((o) => { if (o.userData.prop) todo.push(o); });
  await Promise.all(todo.map((o) => propGeometry(o.userData.prop.url))); // tous les modèles en parallèle
  for (const im of todo) {
    const P = im.userData.prop, got = await propGeometry(P.url);
    if (!got || !im.parent || !root.parent) continue; // modèle absent (ou circuit déjà quitté) : on garde le décor procédural
    const g = got.g.clone(); g.scale(P.height, P.height, P.height); if (P.yBase) g.translate(0, P.yBase, 0);
    const nm = new THREE.InstancedMesh(g, got.mat, im.count);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, _m);
      if (P.upright) { _m.decompose(_p, _q, _s); _e.setFromQuaternion(_q); const u = (_s.x + _s.y + _s.z) / 3; _q.setFromEuler(_e.set(0, _e.y + i * 1.3, 0)); _m.compose(_p, _q, _s.set(u, u, u)); }
      nm.setMatrixAt(i, _m);
    }
    // teintes douces par instance (façades de couleurs différentes)
    if (P.tints) { const c = new THREE.Color(); for (let i = 0; i < im.count; i++) nm.setColorAt(i, c.setHex(P.tints[(i * 5 + 3) % P.tints.length])); }
    nm.castShadow = im.castShadow; nm.receiveShadow = true; nm.matrix.copy(im.matrix); nm.matrixAutoUpdate = im.matrixAutoUpdate;
    nm.position.copy(im.position); nm.rotation.copy(im.rotation); nm.scale.copy(im.scale);
    nm.computeBoundingSphere();
    im.parent.add(nm);
    for (const x of [im, ...(P.also || [])]) { x.parent?.remove(x); x.geometry.dispose(); }
  }
}
/** Remplace un objet unique (ex. le phare) par un modèle, à la hauteur voulue. */
export async function upgradeSingle(obj, url, height) {
  const got = await propGeometry(url);
  if (!got || !obj.parent) return;
  const g = got.g.clone(); g.scale(height, height, height);
  const m = new THREE.Mesh(g, got.mat); m.castShadow = true; m.receiveShadow = true;
  m.position.copy(obj.position); m.rotation.y = obj.rotation.y;
  obj.parent.add(m); obj.parent.remove(obj);
}
/** Pose des copies d'un modèle aux points donnés [x, y, z, cap]. */
export async function placeProps(root, url, height, pts) {
  const got = await propGeometry(url);
  if (!got || !root.parent) return;
  const g = got.g.clone(); g.scale(height, height, height);
  const im = new THREE.InstancedMesh(g, got.mat, pts.length);
  pts.forEach(([x, y, z, h], i) => { _q.setFromEuler(_e.set(0, h, 0)); im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1))); });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im);
}
