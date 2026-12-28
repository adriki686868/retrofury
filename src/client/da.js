// Direction artistique commune (finition « néon rétro ») : route mouillée qui reflète, néons sur les barrières,
// lampadaires et halos de lumière au sol. Chaque circuit garde son thème, seule la palette change.
import * as THREE from 'three';
import { ECO } from './eco.js';

/** Palettes par thème ; un circuit peut surcharger avec def.da = { neon, neon2, lamp, wet } */
export const PALETTES = {
  coast: { neon: 0xff4fa3, neon2: 0xffb347, lamp: 0xffc27a, wet: 0.3 },
  city: { neon: 0x22e8ff, neon2: 0xff3cc8, lamp: 0xffd8a8, wet: 0.85 },
  snow: { neon: 0x7fd8ff, neon2: 0xb48cff, lamp: 0xcfe8ff, wet: 0.35 },
};
export function paletteOf(def) { return { ...(PALETTES[def.theme] || PALETTES.coast), ...(def.da || {}) }; }

const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// Carte de rugosité « flaques » : zones lisses (reflets nets) dans un asphalte plus mat
let puddleTex = null;
export function puddleMap() {
  if (puddleTex) return puddleTex;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d');
  x.fillStyle = 'rgb(200,200,200)'; x.fillRect(0, 0, S, S);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 26; i++) {
    const cx = r() * S, cy = r() * S, rad = 10 + r() * 38;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad);
      g.addColorStop(0, 'rgba(30,30,30,0.95)'); g.addColorStop(0.7, 'rgba(60,60,60,0.55)'); g.addColorStop(1, 'rgba(200,200,200,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(cx + ox, cy + oy, rad * 1.6, rad, 0, 0, Math.PI * 2); x.fill();
    }
  }
  // grain fin
  const id = x.getImageData(0, 0, S, S);
  for (let i = 0; i < id.data.length; i += 4) { const n = (r() - 0.5) * 22; id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.max(0, Math.min(255, id.data[i] + n)); }
  x.putImageData(id, 0, 0);
  puddleTex = new THREE.CanvasTexture(cv); puddleTex.wrapS = puddleTex.wrapT = THREE.RepeatWrapping; puddleTex.anisotropy = 8;
  return puddleTex;
}

export function wetRoadMaterial(pal) {
  // Neige / glace : pas de flaques miroir (le soleil rasant éblouissait), surface mate
  const m = pal.wet < 0.4 ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) : new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, roughnessMap: puddleMap(), metalness: 0.05,
    envMapIntensity: 0.25 + pal.wet * 0.45,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  // reflet du soleil dans les flaques plafonné (réglable avec l'intensité du soleil) : plus d'éblouissement
  m.onBeforeCompile = (sh) => {
    if (ECO.on) return; // ultra léger : ni flaques ni traînées de lumière
    sh.uniforms.uGlare = ROAD_GLARE;
    Object.assign(sh.uniforms, ROAD_LIGHTS);
    sh.vertexShader = 'varying vec3 vRfW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRfW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform float uGlare;\nvarying vec3 vRfW;\nuniform vec4 uRL[${NRL}];\nuniform vec3 uRC[${NRL}];\nuniform vec3 uRCam;\nuniform float uRWet;\n` + sh.fragmentShader.replace('#include <dithering_fragment>', `gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(uGlare));
  // Traînées de lumière sur la route mouillée : chaque lampe / feu arrière s'étire vers la caméra
  { vec2 rv = vRfW.xz - uRCam.xz; float rdc = length(rv); vec2 vd = rv / max(rdc, 0.001); vec3 rf = vec3(0.0);
    for (int i = 0; i < ${NRL}; i++) { vec4 L = uRL[i]; if (L.w <= 0.0) continue;
      vec2 d = L.xy - vRfW.xz; float par = dot(d, vd); float perp = d.x * vd.y - d.y * vd.x;
      float w = L.z * (0.12 + 0.025 * max(par, 0.0));
      rf += uRC[i] * L.w * exp(-perp * perp / (w * w)) * exp(-max(par, 0.0) / (5.0 + L.z * 9.0)) * smoothstep(-1.5, 0.4, par) * smoothstep(2.0, 10.0, rdc); }
    float pud = 1.0 - clamp(roughnessFactor, 0.0, 1.0);
    gl_FragColor.rgb += rf * uRWet * (0.25 + pud * 1.4); }
#include <dithering_fragment>`);
  };
  return m;
}
export const ROAD_GLARE = { value: 0.85 };
// Lumières qui se reflètent sur la route (mises à jour chaque image : les plus proches de la caméra)
const NRL = 24;
export const ROAD_LIGHTS = {
  uRL: { value: Array.from({ length: NRL }, () => new THREE.Vector4()) },
  uRC: { value: Array.from({ length: NRL }, () => new THREE.Color()) },
  uRCam: { value: new THREE.Vector3() }, uRWet: { value: 0 },
};
/** lights : [{ x, z, w (largeur), k (force), c (THREE.Color) }] ; dyn : feux des voitures, même format. */
export function updateRoadLights(cam, lights, dyn, wet) {
  const U = ROAD_LIGHTS, cx = cam.position.x, cz = cam.position.z;
  U.uRCam.value.copy(cam.position); U.uRWet.value = wet;
  const fx = -Math.sin(cam.rotation.y), fz = -Math.cos(cam.rotation.y); // à peu près la direction du regard
  const cand = [];
  const push = (L) => { const dx = L.x - cx, dz = L.z - cz, d2 = dx * dx + dz * dz; if (d2 > 160 * 160) return; const ahead = dx * fx + dz * fz; if (ahead < -8) return; cand.push([d2, L]); };
  for (const L of lights || []) push(L);
  for (const L of dyn || []) push(L);
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < NRL; i++) {
    const L = cand[i]?.[1];
    if (!L) { U.uRL.value[i].w = 0; continue; }
    U.uRL.value[i].set(L.x, L.z, L.w, L.k); U.uRC.value[i].copy(L.c);
  }
}

// Halo lumineux au sol (texture radiale partagée)
let poolTex = null;
function poolMap() {
  if (poolTex) return poolTex;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  poolTex = new THREE.CanvasTexture(cv); return poolTex;
}

/** Néons sur le haut des barrières + lampadaires avec halo au sol. À ajouter AVANT l'application du relief. */
export function addNeonDressing(group, T, opt) {
  const pal = opt.pal, wl = opt.wallLat, top = opt.wallH;
  // 1) Bandeaux néon (deux couleurs alternées par segments) sur les deux barrières
  const pos = [], col = [];
  const cA = glow(pal.neon, 4.6), cB = glow(pal.neon2, 4.6);
  for (const side of [-1, 1]) {
    const lat = side * (wl + side * 0.02);
    for (let i = 0; i < T.N; i++) {
      const a = i, b = (i + 1) % T.N, c = Math.floor(i / 24) % 2 ? cB : cA;
      const ax = T.px[a] + T.rx[a] * lat, az = T.pz[a] + T.rz[a] * lat, bx = T.px[b] + T.rx[b] * lat, bz = T.pz[b] + T.rz[b] * lat;
      const y0 = top, y1 = top + 0.16;
      for (const [x, y, z] of [[ax, y0, az], [bx, y0, bz], [ax, y1, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]]) { pos.push(x, y, z); col.push(c.r, c.g, c.b); }
    }
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ng.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const neon = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: true }));
  neon.userData.noShadow = true;
  group.add(neon);

  // 1b) Reflets des néons sur le sol mouillé : bandeau additif qui s'estompe vers le centre de la piste
  {
    const rp = [], rc = [], k = (pal.night ? 0.16 : 0.05) * (0.5 + pal.wet);
    for (const side of [-1, 1]) for (let i = 0; i < T.N; i++) {
      const a = i, b = (i + 1) % T.N, c = (Math.floor(i / 24) % 2 ? cB : cA).clone().multiplyScalar(k / 4.6);
      const P = (j, lat) => [T.px[j] + T.rx[j] * side * lat, 0.08, T.pz[j] + T.rz[j] * side * lat];
      const o0 = wl - 0.05, i0 = Math.max(T.half * 0.5, wl - 4.5);
      const q = [[P(a, o0), 1], [P(b, o0), 1], [P(a, i0), 0], [P(b, o0), 1], [P(b, i0), 0], [P(a, i0), 0]];
      for (const [[x, y, z], f] of q) { rp.push(x, y, z); rc.push(c.r * f, c.g * f, c.b * f); }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    const refl = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    refl.userData.noShadow = true;
    group.add(refl);
  }

  // 2) Lampadaires (instanciés) en alternance de chaque côté, tous les ~55 m
  const every = Math.max(8, Math.round(55 / (T.ds || 2)));
  const spots = [];
  for (let i = 0, k = 0; i < T.N; i += every, k++) spots.push([i, k % 2 ? 1 : -1]);
  const n = spots.length;
  const poleG = new THREE.CylinderGeometry(0.16, 0.22, 7.5, 6); poleG.translate(0, 3.75, 0);
  const armG = new THREE.BoxGeometry(0.18, 0.18, 3.2); armG.translate(0, 7.4, -1.5);
  const headG = new THREE.BoxGeometry(0.55, 0.22, 1.3); headG.translate(0, 7.28, -2.9);
  const { mergeGeometries } = opt;
  const poles = new THREE.InstancedMesh(mergeGeometries([poleG, armG]), new THREE.MeshStandardMaterial({ color: 0x2a2436, roughness: 0.5, metalness: 0.6, flatShading: true }), n);
  const heads = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: glow(pal.lamp, 4), toneMapped: false }), n);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolMap(), color: new THREE.Color(pal.lamp).multiplyScalar(pal.night ? 0.9 : 0.45), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), n);
  const o = new THREE.Object3D();
  spots.forEach(([i, s], k) => {
    const lat = s * (wl + 1.6);
    o.position.set(T.px[i] + T.rx[i] * lat, 0, T.pz[i] + T.rz[i] * lat);
    o.rotation.set(0, Math.atan2(T.rx[i] * s, T.rz[i] * s), 0); o.scale.set(1, 1, 1); o.updateMatrix();
    poles.setMatrixAt(k, o.matrix); heads.setMatrixAt(k, o.matrix);
    const pl = s * Math.max(0, wl - 3);
    o.position.set(T.px[i] + T.rx[i] * pl, 0.09, T.pz[i] + T.rz[i] * pl); o.rotation.set(0, T.heading[i], 0); o.scale.set(pal.night ? 20 : 16, 1, pal.night ? 30 : 22); o.updateMatrix();
    pools.setMatrixAt(k, o.matrix);
  });
  poles.castShadow = true;
  group.add(poles, heads, pools);
  // pour les traînées de lumière sur la route mouillée : position du bout de chaque lampadaire
  const lc = new THREE.Color(pal.lamp).multiplyScalar(pal.night ? 1.1 : 0.55);
  group.userData.roadLights = spots.map(([i, s]) => { const lat = s * (wl + 1.6 - 2.9); return { x: T.px[i] + T.rx[i] * lat, z: T.pz[i] + T.rz[i] * lat, w: 2.2, k: 1, c: lc }; });
  // et quelques points des bandeaux néon, dans leurs deux couleurs
  for (const side of [-1, 1]) for (let i = 12; i < T.N; i += 48) {
    const lat = side * wl, c = (Math.floor(i / 24) % 2 ? cB : cA).clone().multiplyScalar((pal.night ? 0.16 : 0.06) / 4.6 * 3);
    group.userData.roadLights.push({ x: T.px[i] + T.rx[i] * lat, z: T.pz[i] + T.rz[i] * lat, w: 1.6, k: 1, c });
  }
}

/** Carte d'environnement tirée du ciel du circuit : reflets sur la route mouillée et les carrosseries. */
export function skyEnvironment(renderer, root) {
  const sky = []; root.traverse((m) => { if (m.userData.flat && m.isMesh) sky.push(m); });
  if (!sky.length) return null;
  const tmp = new THREE.Scene();
  for (const s of sky) { const m = s.material.clone(); if (m.uniforms?.sunK) m.uniforms.sunK = { value: 0.12 }; /* soleil très atténué dans les reflets (moins éblouissant) */ tmp.add(new THREE.Mesh(s.geometry, m)); }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(tmp, 0.02, 1, 5000);
  pm.dispose();
  return rt;
}
