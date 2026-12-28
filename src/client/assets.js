// Chargement des modèles 3D (GLB/glTF) : une seule requête par fichier (cache), copies légères ensuite.
// Chargé à la demande (import dynamique) pour ne rien coûter tant qu'aucun modèle externe n'est utilisé.
import { MOBILE } from './device.js';
import { ECO, ecoKey } from './eco.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { simplifyIndex, lodGeometry, LOD_OF, shadowOnly, budgetGeometry } from './lod.js';
import { makeImpostor } from './impostor.js';

const loader = new GLTFLoader();
const draco = new DRACOLoader();
let dracoPath = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
try { dracoPath = import.meta.resolve('three/addons/libs/draco/gltf/'); } catch { /* navigateur ancien */ }
draco.setDecoderPath(dracoPath);
loader.setDRACOLoader(draco);
loader.setMeshoptDecoder(MeshoptDecoder);

const cache = new Map();
/** Libère un fichier chargé (textures, géométries, matériaux en mémoire graphique) : version nette de l'aperçu. */
export async function release(url) {
  const p = cache.get(url); if (!p) return; cache.delete(url);
  const sc = await p.catch(() => null); if (!sc) return;
  const done = new Set();
  sc.traverse((m) => {
    if (!m.isMesh) return;
    if (!done.has(m.geometry)) { done.add(m.geometry); const lo = LOD_OF.get(m.geometry); if (lo) { LOD_OF.delete(m.geometry); lo.dispose(); } m.geometry.dispose(); }
    for (const mt of [].concat(m.material || [])) for (const k of Object.keys(mt)) { const t = mt[k]; if (t && t.isTexture && !done.has(t)) { done.add(t); t.dispose(); } }
  });
}
// Octets des fichiers de voitures gardés en mémoire (pas en mémoire graphique) : revenir sur une voiture du garage,
// ou passer à la voisine préchargée, ne refait plus de téléchargement (seulement le décodage). Plus anciens retirés d'abord.
const bytes = new Map(); let bytesSize = 0;
const BYTES_MAX = MOBILE ? 24e6 : 96e6;
const isCar = (url) => url.includes('assets/cars/');
function fetchBytes(url, low) {
  let e = bytes.get(url);
  if (e) { bytes.delete(url); bytes.set(url, e); return e.p; } // le plus récent en dernier
  e = { size: 0, p: null };
  e.p = fetch(url, low ? { priority: 'low' } : {}).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => {
    if (!b) { bytes.delete(url); return null; }
    e.size = b.byteLength; bytesSize += b.byteLength;
    for (const [u, x] of bytes) { if (bytesSize <= BYTES_MAX) break; if (x === e || !x.size) continue; bytes.delete(u); bytesSize -= x.size; }
    return b;
  }).catch(() => { bytes.delete(url); return null; });
  bytes.set(url, e);
  return e.p;
}
/** Télécharge en tâche de fond (priorité basse) les fichiers de voitures qu'on va sans doute afficher. */
export function prefetchCar(url) { if (url && !cache.has(url) && !bytes.has(url)) fetchBytes(url, true); }
function loadRaw(url) {
  if (!isCar(url)) return loader.loadAsync(url);
  return fetchBytes(url, false).then((b) => (b ? loader.parseAsync(b.slice(0), url.slice(0, url.lastIndexOf('/') + 1)) : loader.loadAsync(url)));
}
/** Scène d'origine du fichier (partagée, ne pas modifier). null si le chargement échoue. */
export function loadGLB(url) {
  if (!cache.has(url)) cache.set(url, loadRaw(url).then((g) => {
    // textures plus nettes vues de biais (filtrage anisotrope)
    g.scene.traverse((m) => {
      if (!m.isMesh) return;
      for (const mt of [].concat(m.material || [])) { mt.userData.glb = true; if (mt.transmission > 0) { mt.transmission = 0; mt.transparent = true; mt.opacity = Math.min(mt.opacity, 0.35); mt.depthWrite = false; } } // verre « à transmission » : un seul suffit pour que toute la scène soit dessinée deux fois ; matériau partagé par toutes les copies (ne pas libérer avec une copie)
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (m.material?.[k]) m.material[k].anisotropy = 8;
      // reflets du soleil plafonnés (jantes chromées, carrosseries) : brillant, sans halo éblouissant
      if (m.material && !m.material.onBeforeCompile.toString().includes('min(')) {
        m.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.2));\n#include <dithering_fragment>'); };
        m.material.customProgramCacheKey = () => 'rf-cap' + ecoKey();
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
/** Attend la fin de tous les chargements de modèles en cours (départ synchronisé en ligne). */
export function allLoaded() { return Promise.allSettled([...cache.values()]); }
export function preload(urls) { for (const u of urls) loadGLB(u); }

// ---- Décor : remplace les objets instanciés procéduraux par des modèles GLB (Meshy) quand ils sont chargés ----
// Dans les scènes, un InstancedMesh porte userData.prop = { url, height, yBase, upright, also: [autres InstancedMesh à retirer] }.
// height : hauteur du modèle à l'échelle 1 de l'instance ; yBase : décalage vertical (unités locales) ;
// upright : garde seulement la position, le cap et une échelle uniforme (rochers tournés dans tous les sens, etc.).
// Niveau de détail lointain (src/client/lod.js) : au-delà de LOD_FAR mètres, arbres et objets en version allégée.
// téléphone : versions allégées plus tôt (processeur graphique et mémoire plus modestes)
export const LOD_FAR = MOBILE ? 90 : 140, LOD_VFAR = MOBILE ? 260 : 400, LOD_ECO = 60;
const geoCache = new Map();
async function propGeometry(url) {
  if (!geoCache.has(url)) geoCache.set(url, loadGLB(url).then(async (src) => {
    if (!src) return null;
    src.updateMatrixWorld(true);
    const parts = [], mats = [];
    // attributs compressés (entiers normalisés, meshopt) remis en flottants : sinon déplacer/agrandir la géométrie l'écrase
    const toFloat = (g) => { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized) continue; const f = new Float32Array(a.count * a.itemSize); const get = [(i) => a.getX(i), (i) => a.getY(i), (i) => a.getZ(i), (i) => a.getW(i)]; for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = get[j](i); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } return g; };
    // un maillage instancié (EXT_mesh_gpu_instancing, ex. sphères répétées d'une tour) : une copie par instance, sinon toutes au même endroit
    const im4 = new THREE.Matrix4(), w4 = new THREE.Matrix4();
    src.traverse((m) => { if (!m.isMesh) return; const mt = Array.isArray(m.material) ? m.material[0] : m.material;
      const n = m.isInstancedMesh ? m.count : 1;
      for (let i = 0; i < n; i++) { const g = toFloat(m.geometry.clone()); if (m.isInstancedMesh) { m.getMatrixAt(i, im4); w4.multiplyMatrices(m.matrixWorld, im4); g.applyMatrix4(w4); } else g.applyMatrix4(m.matrixWorld); parts.push(g); mats.push(mt); } });
    if (!parts.length) return null;
    // Feuillages (arbres Sketchfab : écorce + feuilles en texture découpée) : découpe nette, deux faces, ombre découpée aussi
    for (const mt of mats) if (mt.transparent || mt.alphaTest > 0 || mt.alphaMap) { mt.transparent = false; mt.depthWrite = true; mt.alphaTest = 0.3; mt.side = THREE.DoubleSide; }
    // un modèle peut être découpé en plusieurs maillages (murs, toit…) : on les réunit tous
    for (const q of parts) { if (q.index) continue; q.setIndex([...Array(q.attributes.position.count).keys()]); }
    const keys = Object.keys(parts[0].attributes).filter((k) => parts.every((q) => q.attributes[k]));
    for (const q of parts) for (const k of Object.keys(q.attributes)) if (!keys.includes(k)) q.deleteAttribute(k);
    // plusieurs matériaux (écorce, feuilles…) : un groupe par matériau, toujours une seule géométrie instanciée
    const uniq = [...new Set(mats)];
    const g = parts.length === 1 ? parts[0] : uniq.length === 1 ? mergeGeometries(parts) : (() => {
      const byMat = uniq.map((mt) => { const ps = parts.filter((_, i) => mats[i] === mt); return ps.length > 1 ? mergeGeometries(ps) : ps[0]; });
      return mergeGeometries(byMat, true);
    })();
    g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3());
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(1 / s.y, 1 / s.y, 1 / s.y); // hauteur 1, posé à y = 0
    for (const mt of uniq) mt.userData.shared = true;
    if (ECO.on) { // ultra léger : arbres en panneaux croisés, bâtiments et objets fortement simplifiés
      const leafy = /\/arbres\/|sapin|palmier|pin|cypres|bambou|buisson/.test(url) || uniq.some((mt) => mt.alphaTest > 0);
      const one = uniq.length > 1 ? uniq : uniq[0];
      if (leafy && gpu) { const im = makeImpostor(gpu, g, one); if (im) { g.dispose(); return { g: im.g, lod: null, lod2: null, mat: im.mat }; } }
      const big = url.includes('/landmarks/'), near = await budgetGeometry(g, big ? 2500 : 600, big ? (one.map || Array.isArray(one) ? 6 : 2.5) : 0), far = !big && gpu ? makeImpostor(gpu, near, one) : null;
      return { g: near, lod: null, lod2: null, mat: one, far };
    }
    const lod = await simplifyIndex(g, 0.22, 0.015, 1000).catch(() => null);
    const lod2 = lod ? await simplifyIndex(g, 0.07, 0.04, 1000).catch(() => null) : null; // très loin (> 400 m)
    return { g, lod, lod2, mat: uniq.length > 1 ? uniq : uniq[0] };
  }));
  return geoCache.get(url);
}
// Compilation des shaders AVANT d'afficher un modèle de décor (main.js branche renderer.compileAsync) :
// sinon la première image qui le montre se fige le temps de compiler (à-coups au départ des courses).
let prewarm = null, gpu = null;
/** Moteur de rendu du jeu (dessin des arbres en images, rendu ultra léger). */
export function setGpu(r) { gpu = r; }
/** Oublie les décors préparés : à appeler quand on passe d'un rendu à l'autre (les modèles téléchargés restent en cache). */
export function resetProps() { geoCache.clear(); for (const p of cache.values()) p.then((sc) => sc?.traverse((o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; })); }
export function setPrewarm(fn) { prewarm = fn; }
async function warm(objs) {
  window.__rfTag?.('décor');
  if (!prewarm || !objs.length) return;
  const stage = new THREE.Group(); const back = objs.map((o) => [o, o.parent]);
  for (const o of objs) stage.add(o);
  await Promise.race([prewarm(stage).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  for (const [o, p] of back) { stage.remove(o); if (p) p.add(o); }
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _k = new THREE.Matrix4();
export async function upgradeProps(root) {
  const todo = [];
  root.traverse((o) => { if (o.userData.prop) todo.push(o); });
  await Promise.all(todo.map((o) => propGeometry(o.userData.prop.url).then((r) => r || (o.userData.prop.fallback && propGeometry(o.userData.prop.fallback))))); // tous les modèles en parallèle (repli si le modèle du pays manque)
  const adds = [], olds = [];
  for (const im of todo) {
    const P = im.userData.prop, got = (await propGeometry(P.url)) || (P.fallback && (await propGeometry(P.fallback)));
    if (!got || !im.parent || !root.parent) continue; // modèle absent (ou circuit déjà quitté) : on garde le décor procédural
    const g = got.g.clone(); g.scale(P.height, P.height, P.height); if (P.yBase) g.translate(0, P.yBase, 0);
    // Découpage en blocs de ~120 m : chaque bloc a sa sphère englobante, donc la caméra ET l'ombre
    // ne dessinent que les blocs visibles (avant : un seul maillage couvrant toute la carte).
    const mats = [], cols = [], cells = new Map(), c = new THREE.Color();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, _m);
      if (P.upright) { _m.decompose(_p, _q, _s); _e.setFromQuaternion(_q); const u = (_s.x + _s.y + _s.z) / 3; _q.setFromEuler(_e.set(0, _e.y + i * 1.3, 0)); _m.compose(_p, _q, _s.set(u, u, u)); }
      if (_m.elements[0] === 0 && _m.elements[5] === 0 && _m.elements[10] === 0) continue; // instance retirée
      _p.setFromMatrixPosition(_m);
      const key = Math.floor(_p.x / 120) + ',' + Math.floor(_p.z / 120);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(mats.length);
      mats.push(_m.clone()); cols.push(P.tints ? P.tints[(i * 5 + 3) % P.tints.length] : -1);
    }
    const farMat = got.far ? got.far.mat : got.mat;
    const lo = got.far ? (() => { const f = got.far.g.clone(); f.scale(P.height, P.height, P.height); if (P.yBase) f.translate(0, P.yBase, 0); return f; })() : got.lod ? lodGeometry(g, got.lod) : null, lo2 = got.lod2 ? lodGeometry(g, got.lod2) : null;
    const plain = im.matrixAutoUpdate && im.position.lengthSq() === 0 && im.rotation.x === 0 && im.rotation.y === 0 && im.rotation.z === 0 && im.scale.x === 1 && im.scale.y === 1 && im.scale.z === 1;
    for (const idx of cells.values()) {
      const mk = (geo) => {
        const nm = new THREE.InstancedMesh(geo, geo === lo ? farMat : got.mat, idx.length);
        idx.forEach((k, j) => { nm.setMatrixAt(j, mats[k]); if (cols[k] >= 0) nm.setColorAt(j, c.setHex(cols[k])); });
        nm.castShadow = im.castShadow; nm.receiveShadow = true; nm.matrix.copy(im.matrix); nm.matrixAutoUpdate = im.matrixAutoUpdate;
        nm.position.copy(im.position); nm.rotation.copy(im.rotation); nm.scale.copy(im.scale);
        nm.computeBoundingSphere(); nm.userData.propUrl = P.url;
        return nm;
      };
      const nm = mk(g); nm.userData.propChunk = true;
      if (!lo || !plain) { adds.push([im.parent, nm]); continue; }
      // bloc lointain : version allégée (THREE.LOD choisit selon la distance caméra → centre du bloc)
      const far = mk(lo); far.userData.lodLow = true; far.castShadow = false; // à plus de 200 m, hors de la zone d'ombre
      const ctr = nm.boundingSphere.center, L = new THREE.LOD();
      L.position.copy(ctr); nm.position.sub(ctr); far.position.sub(ctr); nm.updateMatrix(); far.updateMatrix();
      nm.computeBoundingSphere(); far.computeBoundingSphere();
      L.addLevel(nm, 0, 0.08); L.addLevel(far, ECO.on ? LOD_ECO : LOD_FAR, 0.08);
      if (lo2) { const vf = mk(lo2); vf.userData.lodLow = true; vf.castShadow = false; vf.position.sub(ctr); vf.updateMatrix(); vf.computeBoundingSphere(); L.addLevel(vf, LOD_VFAR, 0.08); }
      // ombre portée : toujours calculée sur la version allégée (invisible dans l'image)
      if (nm.castShadow) { const sh = new THREE.InstancedMesh(lo, shadowOnly(got.mat), idx.length); sh.instanceMatrix = far.instanceMatrix; sh.castShadow = true; sh.receiveShadow = false; sh.userData.shadowProxy = true; sh.userData.lodLow = true; sh.position.copy(far.position); sh.updateMatrix(); sh.computeBoundingSphere(); L.add(sh); nm.castShadow = false; }
      L.userData.propLod = true;
      adds.push([im.parent, L]);
    }
    olds.push(im, ...(P.also || []));
  }
  // shaders compilés pendant que l'ancien décor reste affiché, puis échange d'un coup
  await warm(adds.map(([, o]) => o));
  if (!root.parent) return;
  window.__rfTag?.('décor');
  for (const [par, o] of adds) { par.add(o); o.updateMatrixWorld(true); }
  for (const x of olds) { x.parent?.remove(x); x.geometry.dispose(); }
}
/** Remplace un objet unique (ex. le phare) par un modèle, à la hauteur voulue. */
export async function upgradeSingle(obj, url, height) {
  const got = await propGeometry(url);
  if (!got || !obj.parent) return;
  const g = got.g.clone(); g.scale(height, height, height);
  const m = new THREE.Mesh(g, got.mat); m.castShadow = true; m.receiveShadow = true;
  m.position.copy(obj.position); m.rotation.y = obj.rotation.y;
  await warm([m]); if (!obj.parent) return;
  obj.parent.add(m); obj.parent.remove(obj);
}
/** Monument : chargé, mesuré (rayon au sol), puis posé à l'endroit que findSpot(rayon) trouve libre. */
export async function placeLandmark(root, url, height, findSpot) {
  const got = await propGeometry(url);
  if (!got || !root.parent) return false;
  const g = got.g.clone(); g.scale(height, height, height); g.computeBoundingBox();
  const b = g.boundingBox, r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  const p = findSpot(r);
  if (!p) return false;
  const m = new THREE.Mesh(g, got.mat); m.castShadow = true; m.receiveShadow = true;
  m.position.set(p[0], p[1], p[2]); m.rotation.y = p[3]; m.userData.landmark = url;
  await warm([m]); if (!root.parent) return false; // shaders prêts avant de faire de la place
  // on fait de la place : immeubles, arbres et autres décors répétés sous le monument sont retirés
  const v = new THREE.Vector3(), M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  root.traverse((o) => {
    if (!o.isInstancedMesh) return;
    let hit = false;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, M); v.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld);
      if (Math.hypot(v.x - p[0], v.z - p[2]) < r + 8) { o.setMatrixAt(i, Z); hit = true; }
    }
    if (hit) o.instanceMatrix.needsUpdate = true;
  });
  root.add(m);
  return true;
}
/** Pose des copies d'un modèle aux points donnés [x, y, z, cap]. */
export async function placeProps(root, url, height, pts) {
  const got = await propGeometry(url);
  if (!got || !root.parent) return;
  const g = got.g.clone(); g.scale(height, height, height);
  const im = new THREE.InstancedMesh(g, got.mat, pts.length);
  pts.forEach(([x, y, z, h], i) => { _q.setFromEuler(_e.set(0, h, 0)); im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1))); });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
  await warm([im]); if (root.parent) root.add(im);
}

// Affiches des panneaux publicitaires : marques inventées pour le jeu, dessinées une fois dans un atlas
const ADS = [
  ['BRASSERIE GSUNDGO BIER', 'La bière du Sundgau', '#ffcf4a', '#3b1d06', 'gsundgo'], ['RC TANGWILLER', 'Allez les verts !', '#ffffff', '#0f5f2a', 'tangwiller'],
  ['CHALOUZ FESTIVAL', 'Musique · Soleil · Amis', '#ff4fa3', '#24083a', 'chalouz'], ['NÉON COLA', 'Le goût qui brille', '#ff2d78', '#2a0a3c'],
  ['BRASSERIE GSUNDGO BIER', 'Santé les pilotes !', '#ffcf4a', '#14141c', 'gsundgo'], ['RC TANGWILLER', 'Supporters depuis toujours', '#7cff6b', '#0b1f12', 'tangwiller'],
  ['CHALOUZ FESTIVAL', 'Cet été, on y sera', '#3ae0ff', '#120a30', 'chalouz'], ['RETRO FM 88.8', 'La radio des pilotes', '#ffe9a8', '#1d4ed8'],
];
let adAtlas = null;
function adTexture() {
  if (adAtlas) return adAtlas;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  ADS.forEach(([name, tag, fg, bg], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 256;
    const gr = g.createLinearGradient(x, y, x + 512, y + 256); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
    g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(x + 12, y + 12, 488, 232);
    g.fillStyle = fg; g.textAlign = 'center'; g.font = 'bold 64px system-ui, sans-serif'; g.shadowColor = fg; g.shadowBlur = 18;
    g.fillText(name, x + 256, y + 128, 460); g.shadowBlur = 0; g.font = '28px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(tag, x + 256, y + 190, 440);
  });
  adAtlas = new THREE.CanvasTexture(c); adAtlas.colorSpace = THREE.SRGBColorSpace; adAtlas.anisotropy = 8;
  // Images fournies par Adrien (assets/ads/<nom>.png ou .jpg) : remplacent l'affiche texte si elles existent
  ADS.forEach(([, , , , file], i) => {
    if (!file) return;
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 256, tryLoad = (exts) => { if (!exts.length) return; const im = new Image();
      im.onload = () => { const k = Math.max(512 / im.width, 256 / im.height), w = im.width * k, h = im.height * k; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.drawImage(im, x + (512 - w) / 2, y + (256 - h) / 2, w, h); g.restore(); adAtlas.needsUpdate = true; };
      im.onerror = () => tryLoad(exts.slice(1)); im.src = `assets/ads/${file}.${exts[0]}`; };
    tryLoad(['png', 'jpg']);
  });
  return adAtlas;
}
export function placePosters(root, height, pts) {
  const tex = adTexture(), mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5, side: THREE.DoubleSide });
  const w = height * 0.86, h = height * 0.43, cy = height * 0.71, dz = height * 0.125;
  pts.forEach(([x, y, z, yaw], n) => {
    const i = n % ADS.length, u0 = (i % 2) * 0.5, v0 = 1 - (Math.floor(i / 2) + 1) * 0.25;
    for (const sgn of [1, -1]) {
      const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + (sgn > 0 ? uv.getX(k) : 1 - uv.getX(k)) * 0.5, v0 + uv.getY(k) * 0.25);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + Math.sin(yaw) * dz * sgn, y + cy, z + Math.cos(yaw) * dz * sgn); m.rotation.y = yaw + (sgn > 0 ? 0 : Math.PI);
      root.add(m);
    }
  });
}
