// Chargement des modèles 3D (GLB/glTF) : une seule requête par fichier (cache), copies légères ensuite.
// Chargé à la demande (import dynamique) pour ne rien coûter tant qu'aucun modèle externe n'est utilisé.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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
