// Arbres en « images » pour le rendu ultra léger : le modèle (5 000 à 9 000 triangles) est dessiné une fois dans une petite
// texture, vu de face et de côté, puis chaque arbre devient deux panneaux croisés (8 triangles). Mêmes silhouettes et couleurs.
import * as THREE from 'three';

const S = 192; // pixels par vue
let geoOf = null;
/** Deux panneaux croisés, visibles des deux côtés, hauteur 1, demi-largeur r. u : 0–0,5 = vue de face, 0,5–1 = de côté. */
function crossGeo(r) {
  geoOf ??= new Map(); const key = r.toFixed(3); if (geoOf.has(key)) return geoOf.get(key);
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (ax, az, nx, nz, u0, u1) => { // de -a à +a, normale moitié vers le ciel : lumière douce, sans face noire
    const b = pos.length / 3, k = Math.hypot(nx * 0.7, 0.7, nz * 0.7);
    for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(ax * s * r, y, az * s * r); nor.push((nx * 0.7) / k, 0.7 / k, (nz * 0.7) / k); uv.push(s < 0 ? u0 : u1, y); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad(1, 0, 0, 1, 0, 0.5); quad(-1, 0, 0, -1, 0.5, 0); // vue de face et son dos
  quad(0, -1, 1, 0, 0.5, 1); quad(0, 1, -1, 0, 1, 0.5); // vue de côté et son dos
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingBox(); g.computeBoundingSphere();
  geoOf.set(key, g); return g;
}

/** g : géométrie de hauteur 1 posée à y = 0. Renvoie { g, mat } ou null. (Seulement en rendu ultra léger : couleurs écrites en sRGB.) */
export function makeImpostor(renderer, g, mat) {
  const mats = [].concat(mat), b = g.boundingBox;
  const r = Math.max(Math.abs(b.min.x), b.max.x, Math.abs(b.min.z), b.max.z);
  if (!(r > 0)) return null;
  const flat = mats.map((m) => new THREE.MeshBasicMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, vertexColors: !!m.vertexColors, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest || 0, side: THREE.DoubleSide, fog: false }));
  const mesh = new THREE.Mesh(g, Array.isArray(mat) ? flat : flat[0]), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
  const rt = new THREE.WebGLRenderTarget(S * 2, S, { type: THREE.UnsignedByteType }), px = new Uint8Array(S * 2 * S * 4);
  const cam = new THREE.OrthographicCamera(-r, r, 1, 0, 0, r * 4 + 2);
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear, old = renderer.getRenderTarget();
  try {
    renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.autoClear = false; renderer.clear();
    for (const [k, x, z] of [[0, 0, r * 2 + 1], [1, r * 2 + 1, 0]]) {
      cam.position.set(x, 0, z); cam.rotation.set(0, k ? Math.PI / 2 : 0, 0); cam.updateMatrixWorld();
      rt.viewport.set(k * S, 0, S, S); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt);
      renderer.render(sc, cam);
    }
    renderer.readRenderTargetPixels(rt, 0, 0, S * 2, S, px);
  } finally { renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.autoClear = ac; rt.dispose(); for (const m of flat) m.dispose(); }
  // pixels vides : couleur moyenne du feuillage (sinon un liseré noir apparaît au loin), et assez de matière au moins
  let n = 0; const mean = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 127) { n++; for (let c = 0; c < 3; c++) mean[c] += px[i + c]; }
  if (n < S * S * 0.01) return null;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 127) px[i + 3] = 255; else { for (let c = 0; c < 3; c++) px[i + c] = mean[c] / n; px[i + 3] = 0; }
  const tex = new THREE.DataTexture(px, S * 2, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapNearestFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const out = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.35 }); out.userData.shared = true;
  return { g: crossGeo(r), mat: out };
}
