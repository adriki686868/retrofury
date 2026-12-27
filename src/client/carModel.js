// Modèles low-poly originaux des voitures, construits en code.
import * as THREE from 'three';
import { ECO, ecoKey } from './eco.js';
import { CARS } from '../shared/cars.js';
import { paint2Color, tuneOf, unlockedOnly, TUNING } from '../shared/custom.js';
import { applyTuning, clearTuning, setTuningPaint , tuneFx } from './tuning.js';
import { CAR_MODELS, RIMS, DEFAULT_RIM } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildSpaceCar, SPACE_CARS } from './spaceCars.js';
import { finishUniforms, setFinishUniforms, FINISH_VERT_HEAD, FINISH_VERT, FINISH_FRAG_HEAD, FINISH_FRAG } from './finishes.js';

const shape = (pts) => {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  return s;
};
// Profil latéral (x = longueur, y = hauteur) extrudé sur la largeur, puis orienté vers +z.
function profileGeo(pts, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape(pts), {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

// Silhouettes originales, une par voiture (profil latéral : [longueur, hauteur]).
export const SHAPES = {
  solstice: {
    body: [[-2.2, 0.32], [2.12, 0.32], [2.27, 0.52], [2.1, 0.72], [0.85, 0.9], [-1.55, 0.98], [-2.22, 0.94], [-2.3, 0.6]],
    cabin: [[-1.35, 0.9], [0.8, 0.88], [0.02, 1.36], [-0.95, 1.4], [-1.6, 0.98]],
    width: 1.94, cabinW: 1.5, wheelX: 0.86, wheelZ: 1.38, wing: [1.24, -1.95], stripe: [0.82, 1.3], tailZ: -2.4, lightZ: 2.2, hood: [0.95, 1.3],
  },
  tempete: { // GT : long capot, toit bas, arrière fuyant, pas d'aileron
    body: [[-2.45, 0.32], [2.3, 0.32], [2.45, 0.5], [2.3, 0.7], [0.55, 0.86], [-1.4, 0.94], [-2.4, 0.86], [-2.52, 0.58]],
    cabin: [[-1.6, 0.9], [0.5, 0.84], [-0.2, 1.26], [-1.0, 1.3], [-2.2, 0.9]],
    width: 2.0, cabinW: 1.46, wheelX: 0.9, wheelZ: 1.55, wing: null, stripe: [0.8, 1.35], tailZ: -2.6, lightZ: 2.4, hood: [0.75, 1.22],
  },
  lynx: { // compacte : courte, habitacle haut, becquet de toit
    body: [[-1.85, 0.34], [1.9, 0.34], [2.02, 0.56], [1.85, 0.78], [0.95, 0.94], [-1.7, 1.0], [-1.95, 0.9], [-1.98, 0.6]],
    cabin: [[-1.65, 0.96], [0.95, 0.92], [0.2, 1.5], [-1.45, 1.55], [-1.75, 1.2]],
    width: 1.86, cabinW: 1.6, wheelX: 0.84, wheelZ: 1.22, wing: [1.6, -1.55, 1.4], stripe: [0.88, 1.35], tailZ: -2.0, lightZ: 1.98, hood: [1.1, 1.38],
  },
  mistral: { // roadster : très bas, simple pare-brise et arceau
    body: [[-2.1, 0.3], [2.05, 0.3], [2.2, 0.48], [2.05, 0.66], [0.6, 0.8], [-1.7, 0.86], [-2.15, 0.82], [-2.22, 0.55]],
    cabin: [[-1.1, 0.82], [0.55, 0.8], [0.1, 1.12], [-0.6, 1.14], [-1.25, 0.9]],
    width: 1.9, cabinW: 1.4, wheelX: 0.85, wheelZ: 1.32, wing: null, stripe: [0.78, 1.2], tailZ: -2.3, lightZ: 2.1, hood: [0.8, 1.15],
  },
  kodiak: { // rallye : caisse haute, toit haut, grand aileron
    body: [[-2.0, 0.45], [1.95, 0.45], [2.1, 0.68], [1.95, 0.9], [0.9, 1.02], [-1.75, 1.08], [-2.05, 1.0], [-2.1, 0.72]],
    cabin: [[-1.75, 1.05], [0.9, 1.0], [0.15, 1.62], [-1.5, 1.66], [-1.85, 1.3]],
    width: 1.95, cabinW: 1.62, wheelX: 0.9, wheelZ: 1.28, wing: [1.72, -1.7, 1.5], stripe: [0.98, 1.4], tailZ: -2.15, lightZ: 2.05, hood: [1.2, 1.5],
  },
  phenix: { // hypercar : très basse, large et longue, aileron large
    body: [[-2.35, 0.28], [2.3, 0.28], [2.45, 0.42], [2.25, 0.6], [0.7, 0.78], [-1.3, 0.86], [-2.3, 0.82], [-2.42, 0.5]],
    cabin: [[-1.4, 0.8], [0.65, 0.76], [-0.1, 1.18], [-0.9, 1.2], [-1.9, 0.86]],
    width: 2.04, cabinW: 1.4, wheelX: 0.92, wheelZ: 1.5, wing: [1.2, -2.05, 2.0], stripe: [0.7, 1.25], tailZ: -2.5, lightZ: 2.35, hood: [0.85, 1.12],
  },
  comete: { // coupé rétro : lignes carrées, toit plat
    body: [[-2.25, 0.34], [2.2, 0.34], [2.3, 0.58], [2.2, 0.78], [0.95, 0.86], [-1.5, 0.9], [-2.25, 0.9], [-2.32, 0.6]],
    cabin: [[-1.5, 0.88], [0.9, 0.85], [0.35, 1.38], [-1.2, 1.4], [-1.75, 0.92]],
    width: 1.96, cabinW: 1.56, wheelX: 0.87, wheelZ: 1.42, wing: null, stripe: [0.85, 1.3], tailZ: -2.4, lightZ: 2.25, hood: [0.95, 1.3],
  },
};
const shapeOf = (id) => SHAPES[CARS[id]?.shape || id] || SHAPES.solstice;

// ---------- Carrosserie détaillée : surfaces lissées (loft) tirées des silhouettes ci-dessus ----------
// Hauteurs basse/haute d'un profil fermé à l'abscisse x.
function span(pts, x) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    if ((x1 - x) * (x2 - x) > 0 || x1 === x2) continue;
    const y = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return hi > lo ? [lo, hi] : null;
}
// Loft : sections en super-ellipse le long de la voiture (profil -> z), largeur arrondie aux extrémités.
function loftGeo(pts, width, { n = 5, topW = 1, seg = 18, st = 34, round = 0.16 } = {}) {
  const xs = pts.map((p) => p[0]), x0 = Math.min(...xs) + 0.002, x1 = Math.max(...xs) - 0.002;
  const rings = [];
  for (let k = 0; k <= st; k++) {
    const u = k / st, x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(Math.PI * u)); // plus de sections aux bouts
    const sp = span(pts, x); if (!sp) continue;
    const e = Math.min(x - x0, x1 - x) / ((x1 - x0) * round); // 0 au bout -> 1 au milieu
    const pw = e >= 1 ? 1 : Math.sqrt(Math.max(0.04, 1 - (1 - e) * (1 - e)));
    const hw = (width / 2) * pw, mid = (sp[0] + sp[1]) / 2, hh = (sp[1] - sp[0]) / 2;
    const ring = [];
    for (let a = 0; a < seg; a++) {
      const t = (a / seg) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
      const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), py = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
      const w = hw * (py > 0 ? 1 - (1 - topW) * py : 1); // rentré vers le haut (vitres)
      ring.push([px * w, mid + py * hh, x]);
    }
    rings.push(ring);
  }
  const pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(...p);
  const R = rings.length;
  for (let k = 0; k < R - 1; k++) for (let a = 0; a < seg; a++) {
    const A = k * seg + a, B = k * seg + ((a + 1) % seg), C = A + seg, D = B + seg;
    idx.push(A, C, B, B, C, D);
  }
  // bouchons
  for (const [k, flip] of [[0, true], [R - 1, false]]) {
    const r = rings[k], c = [0, r.reduce((s, p) => s + p[1], 0) / seg, r[0][2]];
    const ci = pos.length / 3; pos.push(...c);
    for (let a = 0; a < seg; a++) { const A = k * seg + a, B = k * seg + ((a + 1) % seg); flip ? idx.push(ci, B, A) : idx.push(ci, A, B); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const prep = (g) => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); if (!h.attributes.normal) h.computeVertexNormals(); return h; };
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };

const geoCache = new Map();
function sharedGeo(id) {
  id = CARS[id]?.shape || id;
  if (geoCache.has(id)) return geoCache.get(id);
  const S = shapeOf(id), hwB = S.width / 2;
  const bx = S.body.map((p) => p[0]), zF = Math.max(...bx), zR = Math.min(...bx);
  const topAt = (z) => (span(S.body, Math.max(zR + 0.01, Math.min(zF - 0.01, z))) || [0.32, 0.8])[1];
  // peinture : caisse + rétroviseurs + aileron
  const paint = [prep(loftGeo(S.body, S.width, { n: 6, st: 40, round: 0.14 }))];
  const cab = S.cabin.map((p) => p[0]), cF = Math.max(...cab);
  const mirY = topAt(cF) + 0.04;
  // toit couleur carrosserie : bande haute de l'habitacle (les vitres restent dessous)
  const cx0 = Math.min(...cab), roofPts = [], roofLow = [];
  for (let k = 0; k <= 16; k++) {
    const x = cx0 + 0.02 + (cF - cx0 - 0.04) * (k / 16), sp = span(S.cabin, x);
    if (sp && sp[1] - sp[0] > 0.18) { roofPts.push([x, sp[1] + 0.012]); roofLow.push([x, sp[1] - 0.1]); }
  }
  if (roofPts.length > 3) paint.push(prep(loftGeo([...roofPts, ...roofLow.reverse()], S.cabinW * 0.75, { n: 4, st: 18, round: 0.25 })));
  for (const sx of [1, -1]) paint.push(prep(at(new THREE.BoxGeometry(0.16, 0.1, 0.12), sx * (S.cabinW / 2 + 0.08), mirY + 0.06, cF - 0.12)));
  if (S.wing) {
    const ww = S.wing[2] || 1.8;
    paint.push(prep(at(new THREE.BoxGeometry(ww, 0.06, 0.44), 0, S.wing[0], S.wing[1], 0.08)));
    for (const sx of [1, -1]) paint.push(prep(at(new THREE.BoxGeometry(0.05, 0.26, 0.5), sx * ww / 2, S.wing[0] - 0.02, S.wing[1])));
  }
  // noir : bas de caisse, passages de roue, calandre, diffuseur, pieds de rétro, montants d'aileron
  const dark = [];
  const len = zF - zR;
  for (const sx of [1, -1]) dark.push(prep(at(new THREE.BoxGeometry(0.06, 0.12, len * 0.62), sx * (hwB - 0.02), 0.36, (zF + zR) / 2)));
  for (const wz of [S.wheelZ, -S.wheelZ]) for (const sx of [1, -1]) {
    const arch = new THREE.TorusGeometry(0.47, 0.055, 6, 14, Math.PI);
    dark.push(prep(at(arch, sx * (hwB - 0.01), 0.39, wz, 0, Math.PI / 2)));
    dark.push(prep(at(new THREE.CircleGeometry(0.45, 14, 0, Math.PI), sx * (hwB + 0.008), 0.39, wz, 0, sx * Math.PI / 2)));
  }
  const gy = Math.min(0.62, topAt(zF - 0.1) - 0.12);
  dark.push(prep(at(new THREE.BoxGeometry(S.width * 0.5, 0.16, 0.06), 0, gy - 0.12, zF - 0.02)));
  dark.push(prep(at(new THREE.BoxGeometry(S.width * 0.56, 0.14, 0.3), 0, 0.36, zR + 0.3)));
  if (S.wing && !S.wing[2]) for (const sx of [1, -1]) dark.push(prep(at(new THREE.BoxGeometry(0.06, 0.28, 0.12), sx * 0.6, S.wing[0] - 0.16, S.wing[1])));
  // feux avant (fins, en biais) et barre arrière pleine largeur
  const head = [], tail = [];
  const hy = topAt(zF - 0.2) - 0.08;
  for (const sx of [1, -1]) head.push(prep(at(new THREE.BoxGeometry(0.46, 0.07, 0.12), sx * (hwB * 0.6), hy, zF - 0.1, 0, sx * -0.35)));
  const ty = topAt(zR + 0.12) - 0.1;
  tail.push(prep(at(new THREE.BoxGeometry(S.width * 0.72, 0.07, 0.08), 0, ty, zR + 0.07)));
  // métal : échappements
  const metal = [];
  for (const sx of [0.4, -0.4]) metal.push(prep(at(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), sx, 0.4, zR + 0.16, Math.PI / 2)));
  // roue : pneu arrondi + jante à 5 branches + disque
  const tireIn = prep(at(new THREE.CylinderGeometry(0.39, 0.39, 0.32, 20), 0, 0, 0, 0, 0, Math.PI / 2));
  const rimParts = [prep(at(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 8), 0, 0, 0, 0, 0, Math.PI / 2)), prep(at(new THREE.TorusGeometry(0.27, 0.03, 4, 20), 0.165, 0, 0, 0, Math.PI / 2)), prep(at(new THREE.TorusGeometry(0.27, 0.03, 4, 20), -0.165, 0, 0, 0, Math.PI / 2))];
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; for (const sx of [0.165, -0.165]) rimParts.push(prep(at(new THREE.BoxGeometry(0.03, 0.06, 0.26), sx, -Math.sin(a) * 0.13, Math.cos(a) * 0.13, a))); }
  const G = {
    paint: mergeGeometries(paint), glass: prep(loftGeo(S.cabin, S.cabinW, { n: 4, topW: 0.72, st: 22, round: 0.2 })),
    dark: mergeGeometries(dark), head: mergeGeometries(head), tail: mergeGeometries(tail), metal: mergeGeometries(metal),
    wheel: tireIn, rim: mergeGeometries(rimParts),
    glow: new THREE.PlaneGeometry(S.width + 0.6, len + 0.4).rotateX(-Math.PI / 2),
    flame: flameGeo(),
  };
  geoCache.set(id, G);
  return G;
}
// Flammes de boost néon (refonte 15/12) : cône extérieur magenta qui vire au violet, cœur blanc-cyan,
// bords adoucis et scintillement dans le shader. Géométrie et matériau partagés par toutes les voitures.
let flameG = null;
const FLAME_T = { value: 0 };
// Couleurs du boost (onglet Tuning, Adrien 15/12) : a = cœur chaud, b = couleur principale, c = fin ; toutes dans [0, 1].
const col01 = (h) => new THREE.Color().setRGB(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
export const BOOST_PAL = TUNING.boost.map((x) => ({ a: col01(x.a), b: col01(x.b ?? x.v), c: col01(x.c) }));
export const boostIndex = (i) => (Number.isInteger(i) && i > 0 && i < BOOST_PAL.length ? i : 0);
function flameGeo() {
  if (flameG) return flameG;
  const outer = new THREE.ConeGeometry(0.21, 1.6, 10, 4, true), core = new THREE.ConeGeometry(0.1, 0.9, 8, 2, true);
  const parts = [[outer, 0, 1.6], [core, 1, 0.9]].map(([g, k, L]) => {
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -L / 2);
    const n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = k; a[i * 2 + 1] = -g.attributes.position.getZ(i) / L; }
    g.setAttribute('fl', new THREE.BufferAttribute(a, 2)); g.deleteAttribute('uv');
    return g;
  });
  return (flameG = mergeGeometries(parts));
}
const flameMs = [];
function flameMat(i = 0) {
  i = boostIndex(i);
  if (flameMs[i]) return flameMs[i];
  const P = BOOST_PAL[i], hot = P.b.clone().lerp(new THREE.Color(1, 1, 1), 0.12);
  const flameM = (flameMs[i] = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uTime: FLAME_T, uA: { value: P.a }, uB: { value: hot }, uC: { value: P.c } }, // même programme pour toutes les couleurs
    vertexShader: `attribute vec2 fl; varying vec2 vF; varying float vE; varying float vS;
      void main(){ vF = fl; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal); vE = abs(dot(n, normalize(-mv.xyz)));
        vS = position.x * 7.0 + position.y * 5.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uA, uB, uC; varying vec2 vF; varying float vE; varying float vS;
      void main(){ float L = clamp(vF.y, 0.0, 1.0), core = vF.x, e = clamp(vE, 0.0, 1.0); // bornés : pas de NaN (carrés noirs dans la lueur, Adrien 15/12)
        float flick = 0.78 + 0.22 * sin(L * 26.0 - uTime * 48.0 + vS) * sin(L * 9.0 - uTime * 23.0);
        vec3 hot = core > 0.5 ? mix(vec3(1.0), uA, L) : mix(uB, uC, L); // couleurs du boost : bornées [0, 1] côté JS
        float a = pow(1.0 - L, core > 0.5 ? 1.2 : 1.7) * pow(e, 1.3) * flick * (core > 0.5 ? 1.6 : 1.15);
        gl_FragColor = vec4(clamp(hot * a * 1.6, 0.0, 4.0), 1.0); }`,
  }));
  flameM.userData.shared = true;
  return flameM;
}
// Halo néon sous la voiture (dégradé radial, partagé)
let glowTex = null;
function glowMap() {
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(cv); return glowTex;
}

export function createCarModel(color, { ghost = false, id = 'solstice', custom = null, hd = false } = {}) {
  custom = unlockedOnly(id, custom); // (look reçu en ligne compris)
  const S = shapeOf(id);
  const G = sharedGeo(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const ghostMat = ghost ? new THREE.MeshBasicMaterial({ color: 0x9ff7ff, transparent: true, opacity: 0.28, depthWrite: false }) : null;
  const mk = (opts) => ghostMat || new THREE.MeshStandardMaterial(opts);
  const paint = mk({ color, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.1 });
  const glass = mk({ color: 0x1c2648, roughness: 0.04, metalness: 0.5, envMapIntensity: 1.8 });
  const dark = mk({ color: 0x15141c, roughness: 0.7 });
  const metal = mk({ color: 0xc8ccd8, roughness: 0.25, metalness: 0.9 });
  const rimM = mk({ color: 0x9aa0b0, roughness: 0.3, metalness: 0.85 });
  const tire = mk({ color: 0x18181c, roughness: 0.95 });
  const head = ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 2.4, toneMapped: false });
  const tail = ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: 0x80101a, emissive: 0xff1838, emissiveIntensity: 1.6, toneMapped: false });
  const add = (geo, mat, x, y, z, parent = body) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (!ghost) m.castShadow = true;
    parent.add(m);
    return m;
  };
  add(G.paint, paint, 0, 0, 0);
  add(G.glass, glass, 0, 0, 0);
  add(G.dark, dark, 0, 0, 0);
  add(G.metal, metal, 0, 0, 0);
  add(G.head, head, 0, 0, 0).castShadow = false;
  add(G.tail, tail, 0, 0, 0).castShadow = false;

  const wheels = [], fronts = [];
  for (const [x, z] of [[S.wheelX, S.wheelZ], [-S.wheelX, S.wheelZ], [S.wheelX, -S.wheelZ], [-S.wheelX, -S.wheelZ]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.39, z);
    root.add(pivot);
    const w = add(G.wheel, tire, 0, 0, 0, pivot);
    add(G.rim, rimM, 0, 0, 0, w);
    wheels.push(w);
    if (z > 0) fronts.push(pivot);
  }
  let underGlow = null;
  if (!ghost) {
    const gc = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.15).multiplyScalar(0.55);
    const glow = new THREE.Mesh(G.glow, new THREE.MeshBasicMaterial({ map: glowMap(), color: gc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = 0.04; glow.renderOrder = 1; root.add(glow); glow.userData.base = gc.clone(); underGlow = glow;
  }

let flames = [];
  if (!ghost) {
    const fm = flameMat(tuneOf(custom)?.boost);
    flames = [0.45, -0.45].map((x) => { const f = new THREE.Mesh(G.flame, fm); f.renderOrder = 3; f.frustumCulled = false; f.position.set(x, 0.45, S.tailZ + 0.1); f.visible = false; root.add(f); return f; });
  }
  const m = { hd, finish: custom?.finish || null, color2: custom ? (custom.color2 ?? paint2Color(custom)) : null, root, body, wheels, fronts, flames, underGlow, tail, paint, hood: S.hood, color, rim: custom && custom.rim !== 'auto' ? custom.rim : null, sticker: custom?.sticker || 'aucun', tune: tuneOf(custom), boostI: boostIndex(tuneOf(custom)?.boost), perso: custom?.pstk ? { id: custom.pstk, zone: custom.pzone || 'side', size: custom.psize || 2, owner: custom.powner || '' } : null };
  if (!ghost && CARS[id]?.space && SPACE_CARS[id]) attachSpaceCar(m, id, color);
  else if (!ghost && CARS[id]?.space && !CAR_MODELS[id] && SPACE_STANDIN[id]) attachSpaceCar(m, SPACE_STANDIN[id], color); // modèle pas encore livré
  else if (!ghost && modelSpec(id)) {
    if (CARS[id]?.hover) m.hover = true; // voitures volantes de l'espace (modèle GLB) : flottent au-dessus de la piste
    // pas de carrosserie provisoire en « boîte » pendant le chargement : la voiture apparaît une fois le modèle prêt
    m.root.scale.setScalar(1e-4);
    m.ready = attachModel(m, id).finally(() => { m.root.scale.setScalar(1); });
  }
  if (!ghost) addNightLights(m, S, m.ready);
  return m;
}

// Voitures gagnées dans l'espace (modèles Sketchfab choisis par Adrien le 15/12) : carrosserie en code en attendant le GLB
const SPACE_STANDIN = { vespera: 'selene', monolithe: 'rubis', aerolys: 'halo', prisme: 'orage' };

// Voiture de l'étape spatiale (modèle fait en code) : remplace la carrosserie et les roues procédurales.
// La couleur choisie au garage colore les liserés néon (la caisse reste sombre).
function attachSpaceCar(m, id, color) {
  const def = CARS[id], custom = color != null && color !== def.color ? { glow: color } : {};
  const o = buildSpaceCar(id, custom);
  m.body.visible = false;
  for (const w of m.wheels) w.parent.visible = false;
  m.wheels.length = 0; m.fronts.length = 0;
  m.body = new THREE.Group(); m.root.add(m.body); m.body.add(o); m.model = o; m.space = true;
  m.hover = !!o.userData.hover;
  const spin = []; o.traverse((n) => { if (n.userData.spin) spin.push(n); });
  for (const w of spin) {
    m.wheels.push(w);
    if (w.position.z > 0) { const piv = new THREE.Group(); piv.position.copy(w.position); w.parent.add(piv); w.position.set(0, 0, 0); piv.add(w); m.fronts.push(piv); }
  }
  if (spin.length) { const b = new THREE.Box3().setFromObject(spin[0]); m.wheelR = (b.max.y - b.min.y) / 2; }
  for (const f of m.flames) f.position.y = m.hover ? 0.75 : 0.6;
  if (ECO.on && !m.hd) prepCarLod(m).catch(() => {});
}

// Modèle externe (GLB) : remplace la carrosserie procédurale dès qu'il est chargé ; en cas d'échec on garde l'actuel.
const modelSpec = (id) => CAR_MODELS[id] || CAR_MODELS[CARS[id]?.base] || CAR_MODELS[CARS[id]?.shape];
/** Fichier GLB d'une voiture (version 1024, ou 2048 si hd), null si elle est dessinée en code. */
export function carFileUrl(id, hd = false) { const u = modelSpec(id)?.url; return u ? (hd ? u.replace('assets/cars/', 'assets/cars/hd/') : u) : null; }
async function attachModel(m, id) {
  const spec = modelSpec(id);
  const A = await import('./assets.js');
  // aperçu (garage, boutique) : version nette en 2048 px, libérée quand la voiture change (mémoire graphique)
  const hdUrl = m.hd ? spec.url.replace('assets/cars/', 'assets/cars/hd/') : null;
  let o = hdUrl ? await A.instance(hdUrl) : null;
  if (o) m.modelUrl = hdUrl; else o = await A.instance(spec.url);
  m.geoKey = m.modelUrl || spec.url; // clé du cache des stickers
  if (!o) return;
  window.__rfTag?.('voitures');
  A.fitTo(o, { length: (CARS[id]?.hl || 2.2) * 2, rotY: spec.rotY || 0, lift: spec.lift || 0 });
  const glbWheels = [];
  o.traverse((n) => { if (/wheel|roue/i.test(n.name) && !glbWheels.some((w) => n.parent === w)) glbWheels.push(n); });
  m.body.visible = false;
  // carrosserie blanche teintée à la couleur de la voiture (matériau propre à chaque voiture)
  const inWheel = (n) => { for (let p = n; p && p !== o; p = p.parent) if (glbWheels.includes(p)) return true; return false; };
  // vitres, verres de feux, habitacle (vu à travers le pare-brise) et pneus : jamais à la couleur de la voiture
  const pm = spec.paintMat;
  const isPaint = (mat) => { const nm = mat?.name || ''; if (glassKind({ name: '', material: mat }) || /interior|tire|pneu|rubber|light|lamp/i.test(nm)) return false; return !pm || nm === pm; };
  if (spec.tint) o.traverse((n) => { if (n.isMesh && !(spec.rims === false && inWheel(n)) && isPaint(n.material)) { n.material = paintMaterial(n.material, m.color, spec.darkPaint); } }); // roues d'origine : jamais peintes
  if (spec.tint) { setFinishFrame(o); if (m.finish) o.traverse((n) => { if (n.isMesh && n.material?.userData?.fin) setFinishUniforms(n.material, m.finish, m.color2); }); }
  // vitres des modèles Sketchfab : verre fumé lisse et un peu transparent (on voit l'habitacle), reflets du ciel
  o.traverse((n) => { if (n.isMesh && glassKind(n) === 'window') n.material = windowGlass(); });
  if (spec.antimatter && !m.root.userData.silhouette) m.antimatter = true;
  if (spec.driver && !m.root.userData.silhouette) { const d = makeDriver(); d.position.set(...spec.driver.pos); if (spec.driver.scale) d.scale.setScalar(spec.driver.scale); m.driverMesh = d; }
  if (spec.bakedWheels) for (const w of m.wheels) w.parent.visible = false; // roues déjà dessinées dans le modèle
  m.body = new THREE.Group(); m.root.add(m.body); m.body.add(o); // le roulis s'applique au nouveau modèle
  m.model = o;
  if (m.driverMesh) m.body.add(m.driverMesh); // conducteur : suit le roulis de la caisse
  if (m.antimatter) antimatterize(m, o);
  if (glbWheels.length && !spec.keepWheels) {
    for (const w of m.wheels) w.parent.visible = false;
    m.wheels.length = 0; m.fronts.length = 0;
    for (const w of glbWheels) {
      m.wheels.push(w);
      if (/f(ront)?[_\s.-]|front|avant|_f$/i.test(w.name)) { // roue avant : pivot pour le braquage
        const piv = new THREE.Group(); piv.position.copy(w.position); w.parent.add(piv); w.position.set(0, 0, 0); piv.add(w); m.fronts.push(piv);
      }
    }
  }
  if (spec.rims === false && glbWheels.length) { // roues d'origine (Sketchfab)
    m.root.updateMatrixWorld(true);
    for (const w of glbWheels) {
      // rayon de chaque roue (avant et arrière peuvent différer) pour une vitesse de rotation juste
      const b = new THREE.Box3().setFromObject(w); w.userData.r = (b.max.y - b.min.y) / 2 / (m.root.scale.x || 1);
      // l'essieu est l'axe X propre à la roue, mais le nœud est déjà tourné de 90° : tourner rotation.x le ferait
      // pivoter autour de l'axe avant-arrière (roue qui bascule). On tourne donc autour de son axe à elle.
      w.userData.q0 = w.quaternion.clone(); w.userData.spin = 0;
    }
    m.wheelR = glbWheels[0].userData.r;
  }
  if (spec.rims) { fitWheels(m, o, spec.wheels); m.slicks = !!spec.slicks; await attachRims(m, A, m.rim || (DEFAULT_RIM[id] || DEFAULT_RIM[CARS[id]?.shape || id]) || 'sport5'); }
  m.defaultRim = (DEFAULT_RIM[id] || DEFAULT_RIM[CARS[id]?.shape || id]) || 'sport5';
  if (!m.root.userData.silhouette) { applySticker(m); applyPerso(m); }
  if (m.tune && !m.root.userData.silhouette) { try { applyTuning(m, m.tune); } catch (e) { console.warn('Tuning', e?.message || e); } }
  if (m.root.userData.silhouette) o.traverse((n) => { if (n.isMesh) n.material = m.root.userData.silhouette; });
  // Mesure faite EN DERNIER : elle met à jour les matrices du monde de la voiture (pose du garage), ce qui faussait
  // la détection des passages de roue de fitWheels quand elle passait avant (roues disparues, Adrien 15/12).
  // Vue capot : la caméra des formes simples (S.hood) tombait DANS la carrosserie des modèles plus hauts ou plus longs
  // (Flèche / Apex : on voyait la calandre de l'intérieur, Adrien 15/12). On la pose 30 cm au-dessus du capot réel.
  if (m.hood) {
    const R = m.root, keep = [R.position.clone(), R.quaternion.clone(), R.scale.clone(), R.parent]; // mesure dans le repère de la voiture
    R.parent?.remove(R); R.position.set(0, 0, 0); R.quaternion.identity(); R.scale.setScalar(1); R.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const topAt = (z) => { rc.set(new THREE.Vector3(0, 8, z), down); const h = rc.intersectObject(o, true).find((x) => x.object.material?.visible !== false && !glassKind(x.object)); return h ? h.point.y : null; };
    const y0 = topAt(m.hood[0]);
    if (y0 !== null && y0 + 0.3 > m.hood[1]) {
      if (y0 < 1.45) m.hood = [m.hood[0], y0 + 0.3]; // capot plus haut que la forme simple : caméra juste au-dessus
      else { // véhicule haut (fourgon) : derrière le pare-brise teinté tout est sombre ; caméra devant le pare-brise, au-dessus du nez
        let top = 0, zf = m.hood[0]; const L = CARS[id]?.hl || 2.2, tops = [];
        for (let z = -L; z <= L * 1.2; z += 0.1) { const y = topAt(z); tops.push([z, y]); if (y !== null) top = Math.max(top, y); }
        for (const [z, y] of tops) if (y !== null && y >= top * 0.92) zf = z; // avant du toit
        const nose = tops.find(([z, y]) => z > zf && y !== null && y < top * 0.6) || [zf + 0.6, top * 0.6]; // début du capot
        m.hood = [nose[0], nose[1] + 0.45];
      }
    }
    R.position.copy(keep[0]); R.quaternion.copy(keep[1]); R.scale.copy(keep[2]); keep[3]?.add(R); R.updateMatrixWorld(true);
  }
  if (!m.hd && !m.noLod) prepCarLod(m).catch((e) => console.warn("LOD voiture", e?.message || e)); // voitures de course : version lointaine allégée
}
// Remplace le pneu + jante procéduraux de chaque roue par la jante GLB choisie (diamètre 0,78 m, axe sur X).
async function attachRims(m, A, rimId) {
  const r = RIMS[rimId] || RIMS.sport5;
  const src = await A.instance(r.url);
  if (!src) return;
  src.rotation.y = Math.PI / 2; src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 0.78 / Math.max(size.y, size.z);
  const proto = new THREE.Group(); src.position.sub(c); proto.add(src); proto.scale.setScalar(k);
  m.wheels.forEach((w, i) => {
    for (const ch of [...w.children]) w.remove(ch);
    w.material = INVISIBLE; w.castShadow = false;
    const g = proto.clone(true);
    if (w.parent.position.x < 0) g.rotation.y = Math.PI; // face extérieure de chaque côté
    if (m.slicks) { // monoplace : gros pneu lisse et large, petite jante au milieu (pas un pneu de vélo)
      g.scale.multiplyScalar(0.62); g.position.x = (w.parent.position.x < 0 ? -1 : 1) * 0.2;
      const tire = new THREE.Mesh(SLICK, m.root.userData.silhouette || SLICK_MAT); tire.castShadow = true; w.add(tire);
    }
    if (m.root.userData.silhouette) g.traverse((n) => { if (n.isMesh) n.material = m.root.userData.silhouette; });
    w.add(g);
  });
  m.rim = rimId;
}
const INVISIBLE = new THREE.MeshBasicMaterial({ visible: false });
/** Verre d'un modèle à plusieurs matériaux : 'window' (vitre de l'habitacle), 'lens' (verre de feu), ou null.
 * Le nom du nœud Sketchfab contient celui du matériau (« …_Windshield_UCB_Lights_and_Glass_Transperent_0 ») : on ne
 * cherche le type de feu que dans la partie avant le matériau, sinon « Lights » fait passer chaque vitre pour un phare. */
function glassKind(n) {
  const mat = n.material, mn = mat?.name || '';
  if (!/glass|vidro|vitre|verre/i.test(mn) || /interior/i.test(mn) || !(mat.transparent || /transp/i.test(mn))) return null;
  const part = (n.name || '').split(mn.replace(/\s+/g, '_'))[0];
  const LENS = /light|lamp|blink|revers|brake|indic|feux|phare|lens|lanterna|ligth/i;
  return LENS.test(mn.replace(/lights_and_glass/i, '')) || LENS.test(part) ? 'lens' : 'window';
}
// Verre des vitres (partagé par toutes les voitures, jamais libéré)
// Antimatière (Séraphin, voiture du Soleil) : coque noire irisée selon l'angle, veines d'énergie dorée qui pulsent,
// lumières blanc-or, halo autour de la voiture. Matériaux partagés (une seule compilation), temps commun.
const ANTI_T = { value: 0 };
let ANTI = null;
function antimatterMats() {
  if (ANTI) return ANTI;
  const hull = new THREE.MeshStandardMaterial({ name: 'rf-antimatiere', color: 0x050309, metalness: 0.6, roughness: 0.22, envMapIntensity: 0.7 });
  hull.onBeforeCompile = (sh) => {
    if (ECO.on) return;
    sh.uniforms.uT = ANTI_T;
    sh.vertexShader = 'varying vec3 vAp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAp = position;');
    sh.fragmentShader = 'uniform float uT; varying vec3 vAp;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 4.0);
        vec3 iri = mix(vec3(0.35, 0.12, 0.9), vec3(0.1, 0.55, 1.0), 0.5 + 0.5 * sin(fr * 6.0 + vAp.z * 3.0 + uT * 0.4));
        float w = vAp.z * 9.0 + sin(vAp.x * 14.0 + uT * 1.3) * 1.6 + sin(vAp.y * 11.0 - uT * 0.9) * 1.1 - uT * 2.2;
        float vein = smoothstep(0.985, 1.0, abs(sin(w))) * (0.65 + 0.35 * sin(uT * 3.0 + vAp.z * 4.0));
        totalEmissiveRadiance += iri * fr * 0.55 + vec3(1.0, 0.58, 0.12) * vein * 2.6; }`);
  };
  hull.customProgramCacheKey = () => 'rf-anti2' + ecoKey();
  const light = new THREE.MeshStandardMaterial({ name: 'rf-anti-lumiere', color: 0xfff3d8, emissive: 0xffd27a, emissiveIntensity: 3.2, roughness: 0.4, metalness: 0 });
  // halo : sprite additif (dégradé doré → violet), très bon marché
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,225,150,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,80,0.22)'); gr.addColorStop(0.7, 'rgba(150,80,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const x of [hull, light, halo]) x.userData.shared = true;
  return (ANTI = { hull, light, halo });
}
/** Ère dimensionnelle : mode antimatière temporaire (4 s) sur n'importe quelle voiture — peau noire irisée à veines
 *  dorées et halo, puis retour aux matériaux d'origine. */
export function setAntimatter(m, on, time = 0) {
  if (on) ANTI_T.value = time;
  if (!!m._antiOn === on) {
    // modèle chargé après coup (le GLB remplace la silhouette provisoire) : on habille aussi les nouvelles pièces, 2 fois par seconde
    if (on && (m._antiChk = (m._antiChk || 0) + 1) % 30 === 0) { const A = antimatterMats(); m.root.traverse((n) => { if (n.isMesh && n.material && n !== m._antiHalo && n.material !== A.hull && n.material !== A.light && !Array.isArray(n.material)) { m._antiSave.push([n, n.material]); n.material = /light/i.test(n.material.name || '') ? A.light : A.hull; } }); }
    return;
  }
  m._antiOn = on;
  const A = antimatterMats();
  if (on) {
    m._antiSave = [];
    m.root.traverse((n) => {
      if (!n.isMesh || !n.material || n === m._antiHalo) return;
      m._antiSave.push([n, n.material]);
      const pick = (x) => (/light/i.test(x?.name || '') ? A.light : A.hull);
      n.material = Array.isArray(n.material) ? n.material.map(pick) : pick(n.material);
    });
    if (!m._antiHalo) { const h = new THREE.Sprite(A.halo); h.scale.set(8, 4, 1); h.position.y = 0.7; h.renderOrder = 2; m.root.add(h); m._antiHalo = h; }
    m._antiHalo.visible = true;
  } else {
    for (const [n, mat] of m._antiSave || []) n.material = mat;
    m._antiSave = null;
    if (m._antiHalo) m._antiHalo.visible = false;
  }
}
function antimatterize(m, o) {
  const A = antimatterMats();
  o.traverse((n) => { if (n.isMesh) n.material = /light/i.test(n.material?.name || '') ? A.light : A.hull; });
  const h = new THREE.Sprite(A.halo); h.scale.set(7.5, 3.6, 1); h.position.y = 0.7; h.renderOrder = 2; m.body.add(h); m.antiHalo = h;
}
let WINDOW_GLASS = null;
function windowGlass() {
  if (!WINDOW_GLASS) { WINDOW_GLASS = new THREE.MeshStandardMaterial({ name: 'rf-vitre', color: 0x0b1118, roughness: 0.03, metalness: 0.15, envMapIntensity: 2.4, transparent: true, opacity: 0.62, depthWrite: false }); WINDOW_GLASS.userData.shared = true; }
  return WINDOW_GLASS;
}
// Conducteur (Birdie, voiturette ouverte) : personnage simple en volumes arrondis, assis, mains au volant, casquette.
// Repère : assis sur l'origine (dessus du siège), regarde vers +Z. Environ 1 300 triangles, matériaux partagés.
let DRIVER_PARTS = null; const CAPS = new Map();
function makeDriver() {
  if (!DRIVER_PARTS) {
    const M = (c, r = 0.75) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r }); m.userData.shared = true; return m; };
    DRIVER_PARTS = { skin: M(0xc98f6b, 0.6), shirt: M(0xf3efe4, 0.8), pants: M(0xcdbb95, 0.85), cap: M(0x1d3557, 0.7), shoe: M(0x202024, 0.5), glasses: M(0x0c0c10, 0.15),
      sph: new THREE.SphereGeometry(1, 14, 10), dome: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), box: new THREE.BoxGeometry(1, 1, 1) };
  }
  const P = DRIVER_PARTS, g = new THREE.Group(); g.name = 'conducteur';
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UPV = V(0, 1, 0);
  const limb = (a, b, r, mat) => { // capsule entre deux points
    const d = b.clone().sub(a), L = d.length(), k = r.toFixed(3) + '_' + L.toFixed(3);
    const geo = CAPS.get(k) || CAPS.set(k, new THREE.CapsuleGeometry(r, Math.max(0.001, L - 2 * r), 3, 10)).get(k), m = new THREE.Mesh(geo, mat);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPV, d.normalize()); m.castShadow = true; g.add(m); return m;
  };
  const ball = (p, r, mat, sy = 1) => { const m = new THREE.Mesh(P.sph, mat); m.position.copy(p); m.scale.set(r, r * sy, r); m.castShadow = true; g.add(m); return m; };
  // jambes (cuisses vers l'avant, tibias vers le plancher), chaussures
  for (const sx of [1, -1]) {
    const hip = V(0.1 * sx, 0.09, 0.02), knee = V(0.12 * sx, 0.13, 0.44), foot = V(0.13 * sx, -0.46, 0.5);
    limb(hip, knee, 0.075, P.pants); limb(knee, foot, 0.06, P.pants);
    const sh = new THREE.Mesh(P.box, P.shoe); sh.scale.set(0.1, 0.08, 0.24); sh.position.copy(foot).add(V(0, -0.02, 0.07)); g.add(sh);
  }
  // bassin et buste légèrement penché en arrière
  ball(V(0, 0.12, 0.0), 0.17, P.pants, 0.7);
  limb(V(0, 0.18, -0.02), V(0, 0.52, -0.07), 0.17, P.shirt);
  ball(V(0, 0.55, -0.07), 0.19, P.shirt, 0.55); // épaules
  // bras vers le volant
  for (const sx of [1, -1]) {
    const sh = V(0.2 * sx, 0.56, -0.06), el = V(0.25 * sx, 0.4, 0.24), hand = V(0.16 * sx, 0.47, 0.53);
    limb(sh, el, 0.058, P.shirt); limb(el, hand, 0.048, P.skin); ball(hand, 0.05, P.skin);
  }
  // cou, tête, lunettes, casquette à visière
  limb(V(0, 0.6, -0.06), V(0, 0.7, -0.04), 0.05, P.skin);
  ball(V(0, 0.81, -0.03), 0.105, P.skin, 1.12);
  const gl = new THREE.Mesh(P.box, P.glasses); gl.scale.set(0.17, 0.035, 0.03); gl.position.set(0, 0.83, 0.07); g.add(gl);
  const cap = new THREE.Mesh(P.dome, P.cap); cap.scale.set(0.115, 0.09, 0.12); cap.position.set(0, 0.86, -0.035); cap.castShadow = true; g.add(cap);
  const vis = new THREE.Mesh(P.box, P.cap); vis.scale.set(0.16, 0.012, 0.1); vis.position.set(0, 0.865, 0.11); vis.rotation.x = -0.12; g.add(vis);
  return g;
}
// Pneu de monoplace : tore épais et large (flanc arrondi), axe le long de X ; rayon 0.39 comme les roues de base
// Slick : flanc droit, bande de roulement plate, épaules à petit rayon (pas un boudin)
const SLICK = (() => {
  const R = 0.39, r0 = 0.25, W = 0.23, e = 0.035, pts = [new THREE.Vector2(r0, -W)];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(R - e + e * Math.sin(a), -W + e - e * Math.cos(a))); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(R - e + e * Math.cos(a), W - e + e * Math.sin(a))); }
  pts.push(new THREE.Vector2(r0, W));
  const g = new THREE.LatheGeometry(pts, 48); g.rotateZ(Math.PI / 2); return g;
})();
const SLICK_MAT = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.82, metalness: 0 });
// Place les roues dans les passages de roue du modèle : on cherche, sur les flancs, les zones où la carrosserie remonte.
const archCache = new Map();
function fitWheels(m, o, manual) {
  // roues découvertes (monoplace) : positions données à la main, pas de passage de roue à détecter
  if (manual) {
    const { f, r, x, R, hub } = manual, lift = R - hub; // négatif : la caisse descend (roues dessinées du modèle cachées sous les nôtres)
    const Rr = manual.Rr || R, yR = (manual.hubR ?? hub) + lift; // arrière : rayon et hauteur propres (roues plus grandes derrière)
    o.position.y += lift - (o.userData.rfLift || 0); o.userData.rfLift = lift;
    for (const w of m.wheels) { const piv = w.parent, fr = piv.position.z > 0; piv.position.set(Math.sign(piv.position.x) * x, fr ? R : yR, fr ? f : r); w.scale.setScalar((fr ? R : Rr) / 0.39); }
    m.wheelR = R; return;
  }
  const key = o.children[0]?.uuid || o.uuid;
  let res = archCache.get(o.userData.src || key);
  if (!res) {
    // mesure dans le repère de la voiture, quelle que soit sa pose dans le monde (garage tourné, mis à l'échelle…)
    m.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert(), M = new THREE.Matrix4(), bb = new THREE.Box3();
    const box = new THREE.Box3();
    o.traverse((n) => { if (!n.isMesh) return; if (!n.geometry.boundingBox) n.geometry.computeBoundingBox(); box.union(bb.copy(n.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, n.matrixWorld))); });
    const hw = (box.max.x - box.min.x) / 2, z0 = box.min.z, L = box.max.z - box.min.z;
    const N = 60, low = new Array(N).fill(Infinity), side = new Array(N).fill(0), v = new THREE.Vector3();
    o.traverse((n) => {
      if (!n.isMesh) return;
      const pos = n.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 40000));
      M.multiplyMatrices(inv, n.matrixWorld);
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M);
        if (Math.abs(v.x) < hw * 0.72) continue;
        const b = Math.min(N - 1, Math.max(0, Math.floor(((v.z - z0) / L) * N)));
        if (v.y < low[b]) low[b] = v.y;
        if (Math.abs(v.x) > side[b]) side[b] = Math.abs(v.x);
      }
    });
    const arch = (from, to) => { // zone la plus haute (passage de roue) dans une moitié de la voiture
      let best = -1, bi = -1;
      for (let i = from; i < to; i++) if (low[i] !== Infinity && low[i] > best) { best = low[i]; bi = i; }
      let a = bi, c = bi; const th = best * 0.8;
      while (a > from && low[a - 1] > th) a--;
      while (c < to - 1 && low[c + 1] > th) c++;
      return { z: z0 + ((a + c + 1) / 2 / N) * L, top: best, x: Math.max(...side.slice(a, c + 1)) };
    };
    res = { f: arch(Math.floor(N * 0.5), N - 2), r: arch(2, Math.floor(N * 0.5)) };
    archCache.set(o.userData.src || key, res);
  }
  // roues à taille réaliste (≈ 0,7 m de diamètre au moins) ; la caisse est relevée pour que la roue
  // remplisse le passage de roue et que le bas de caisse ne touche plus le sol
  const R = Math.min(0.37, Math.max(0.32, Math.min(res.f.top, res.r.top) * 0.47)); // ≈ 15 % de la longueur, comme une vraie voiture
  const lift = Math.max(0, Math.max(...[res.f, res.r].map((A) => 2 * R + 0.03 - A.top)));
  o.position.y += lift - (o.userData.rfLift || 0); o.userData.rfLift = lift;
  for (const w of m.wheels) {
    const piv = w.parent, A = piv.position.z > 0 ? res.f : res.r;
    piv.position.set(Math.sign(piv.position.x) * Math.max(0.6, A.x - 0.1), R, A.z);
    w.scale.setScalar(R / 0.39);
  }
  m.wheelR = R;
}
/** Teinte seulement la peinture (zones claires et peu colorées de la texture) : vitres, feux et pièces noires gardent leurs couleurs. */
function paintMaterial(src, color, dark = false) {
  const mat = src.clone(); delete mat.userData.glb; mat.envMapIntensity = 1.6; mat.color.set(0xffffff);
  // carrosserie sombre et métallisée dans la texture (monoplace) : on teinte aussi les gris foncés, moins de reflet chromé
  if (dark) { mat.metalnessMap = null; mat.metalness = 0.35; }
  const lo = dark ? '0.07, 0.2' : '0.28, 0.5', boost = dark ? '2.2' : '0.75';
  const tint = { value: new THREE.Color(color) }; mat.userData.tint = tint; mat.userData.darkPaint = dark; // (stickers : même règle pour savoir où est la peinture)
  const fin = finishUniforms(); mat.userData.fin = fin;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = tint; Object.assign(sh.uniforms, fin);
    // ultra léger : la teinte seule, sans les motifs de finition (bruit et reflets calculés à chaque pixel)
    const V0 = sh.vertexShader, F0 = sh.fragmentShader;
    sh.vertexShader = FINISH_VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + FINISH_VERT);
    sh.fragmentShader = 'uniform vec3 uTint;\n' + FINISH_FRAG_HEAD + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 rfT = uTint; float rfK, lumS;
      { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
        float lum = dot(c, vec3(0.299, 0.587, 0.114)), sat = (mx - mn) / max(mx, 1e-3);
        float k = smoothstep(${lo}, lum) * (1.0 - smoothstep(0.12, 0.3, sat)); rfK = k; lumS = min(1.0, lum * ${boost === '2.2' ? '2.5' : '1.15'});
        diffuseColor.rgb = mix(c, uTint * min(1.1, 0.35 + ${boost} * lum), k); }`)
      .replace('#include <lights_physical_fragment>', FINISH_FRAG + '#include <lights_physical_fragment>')
      // reflet du soleil sur la carrosserie plafonné : brillant, mais sans halo éblouissant
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.2));\n#include <dithering_fragment>');
    if (ECO.on) { sh.vertexShader = V0; sh.fragmentShader = sh.fragmentShader.replace(FINISH_FRAG_HEAD, ''); }
  };
  mat.customProgramCacheKey = () => 'rf-paint2' + (dark ? '-d' : '') + ecoKey();
  return mat;
}
/** Repère de la voiture pour les motifs : à appeler une fois le modèle à l'échelle, avant de l'attacher. */
function setFinishFrame(o) {
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o);
  o.traverse((n) => { const U = n.isMesh && n.material?.userData?.fin; if (!U) return; U.uRfLocal.value.copy(n.matrixWorld); U.uBox.value.set(box.min.z, Math.max(0.1, box.max.z - box.min.z), box.min.y, Math.max(0.1, box.max.y - box.min.y)); });
}
/** Change la finition (et la 2e couleur) d'une voiture déjà affichée. */
export function setFinish(m, id, color2) {
  m.finish = id; m.color2 = color2;
  if (m.model) m.model.traverse((n) => { if (n.isMesh && n.material?.userData?.fin) setFinishUniforms(n.material, id, color2); });
}
/** Change la jante d'une voiture déjà affichée (garage). 'auto' = jante d'origine. */
export async function setRim(m, rimId) { if (!m.model) return; const A = await import('./assets.js'); await attachRims(m, A, rimId === 'auto' ? m.defaultRim : rimId); }
/** Change le tuning d'une voiture déjà affichée (garage). t = tuneOf(personnalisation), null = d'origine. */
export function setTune(m, t) { m.tune = t; setBoostColor(m, t?.boost); if (!m.model || m.root.userData.silhouette) return; if (t) applyTuning(m, t); else clearTuning(m); }
/** Couleur du boost d'une voiture déjà affichée (garage) : flammes, halo et traînées. */
export function setBoostColor(m, i) {
  m.boostI = boostIndex(i); const fm = flameMat(m.boostI);
  for (const f of m.flames || []) f.material = fm;
}
/** Change la peinture d'une voiture déjà affichée. */
export function setPaint(m, color) {
  m.color = color;
  setTuningPaint(m, color);
  if (m.model) m.model.traverse((n) => { if (n.isMesh && n.material.userData.tint) n.material.userData.tint.value.set(color); });
  else if (m.paint) m.paint.color.set(color);
}

/** Sticker importé par le joueur (le sien, ou celui d'un ami en ligne). p = { id, zone, size, owner } ou null. */
export async function applyPerso(m, p = m.perso) {
  m.perso = p; const ver = (m.persoVer = (m.persoVer || 0) + 1);
  const S = await import('./stickers.js');
  if (!p || !m.model || m.root.userData.silhouette) { S.placePerso(m, null, null, 0, m.geoKey, ver); return; }
  const tex = await (await import('./myStickers.js')).stickerTex(p.id, p.owner);
  if (m.persoVer !== ver || m.disposed) return;
  await S.placePerso(m, tex, p.zone, p.size, m.geoKey, ver);
}
// Stickers : dessins et pose sur la carrosserie dans stickers.js
/** Applique (ou retire) le sticker de la voiture sur le modèle 3D. */
export async function applySticker(m, id = m.sticker) {
  m.sticker = id;
  const S = await import('./stickers.js');
  if (m.sticker === id) await S.placeSticker(m, id, m.geoKey);
}

// ---- Niveau de détail des voitures (modèles de 15 000 à 50 000 triangles + 4 jantes) ----
// Au-delà de ~30 m, une voiture fait moins de 10 % de l'écran : version allégée (mêmes sommets, mêmes textures).
const CAR_LOD_IN = 26, CAR_LOD_OUT = 32;
const LOD_PENDING = new Map();
// Rendu ultra léger : trois versions selon la distance (environ 5 000, 1 600 puis 700 triangles pour la voiture entière) ;
// au loin, les petites pièces et l'habitacle ne sont plus dessinés du tout (un appel de dessin de moins chacun).
const ECO_TRIS = [5000, 1600, 700], ECO_DIST = [13, 38];
async function prepCarEco(m, L) {
  const parts = [], sph = new THREE.Sphere(), v = new THREE.Vector3(), inv = new THREE.Matrix4();
  m.root.updateMatrixWorld(true); inv.copy(m.root.matrixWorld).invert();
  m.root.traverse((n) => {
    if (!n.isMesh || n.isSprite || !n.geometry?.attributes.position || n.material === INVISIBLE || n.userData.shadowProxy) return;
    let vis = true; for (let p = n; p && p !== m.root; p = p.parent) if (!p.visible && !(m.flames || []).includes(p)) vis = false;
    if (!vis || (m.flames || []).includes(n) || n === m.underGlow) return;
    if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere();
    sph.copy(n.geometry.boundingSphere).applyMatrix4(n.matrixWorld);
    parts.push({ n, g: n.geometry, tris: (n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count) / 3, r: sph.radius / (v.setFromMatrixScale(m.root.matrixWorld).x || 1),
      inside: /interior|bottom|chassis|engine|seat|dash|under/i.test(n.name + (n.material?.name || '')) || n === m.driverMesh });
  });
  const total = parts.reduce((s, p) => s + p.tris, 0) || 1;
  for (const p of parts) {
    if (glassKind(p.n) === 'lens') { p.lv = [null, null, null]; continue; } // verres de feux : transparents, coûteux et invisibles à cette taille
    p.lv = []; let wheel = false; for (let q = p.n; q && q !== m.root; q = q.parent) if (m.wheels.includes(q)) wheel = true;
    for (let k = 0; k < 3; k++) {
      if (k === 1 && p.r < 0.12) { p.lv.push(null, null); break; }
      if (k === 2 && (p.r < 0.3 || p.inside)) { p.lv.push(null); break; }
      if (p.g.userData.own) { const g = await L.budgetGeometry(p.g, Math.max(24, Math.round((p.tris * ECO_TRIS[k]) / total))); if (g !== p.g) g.userData.own = true; p.lv.push(g); continue; } // pièce propre à cette voiture : libérée avec elle
      const key = p.g.uuid + k; // géométries partagées entre voitures identiques et entre les quatre roues
      if (!ECO_GEO.has(key)) ECO_GEO.set(key, L.budgetGeometry(p.g, Math.max(k ? 8 : 24, Math.round((p.tris * ECO_TRIS[k]) / total)), wheel || !p.n.material?.map ? 2 : k ? 3 : 5));
      p.lv.push(await ECO_GEO.get(key));
      if (m.disposed) return;
    }
    await new Promise((r) => setTimeout(r)); // on rend la main : pas de gel pendant la préparation
  }
  m.ecoParts = parts; m.ecoLv = -1;
}
const ECO_GEO = new Map();
async function prepCarLod(m) {
  const L = await import('./lod.js');
  if (ECO.on) return prepCarEco(m, L);
  // un seul passage par voiture, quand le navigateur est libre (~30 ms par modèle de 50 000 triangles, puis en cache)
  await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 30)));
  if (m.disposed) return;
  window.__rfTag?.('voitures');
  const meshes = [];
  m.root.traverse((n) => { if (n.isMesh && !n.isSprite && n.geometry?.index && n.renderOrder !== 2 && !(m.decals || []).includes(n)) meshes.push(n); });
  for (const n of meshes) {
    const g = n.userData.hiGeo || n.geometry;
    if (L.LOD_OF.get(g)) continue;
    if (!LOD_PENDING.has(g)) LOD_PENDING.set(g, L.simplifyIndex(g, 0.3, 0.008, 1500).catch(() => null).then((r) => { if (r) L.LOD_OF.set(g, L.lodGeometry(g, r)); LOD_PENDING.delete(g); }));
    await LOD_PENDING.get(g); // géométrie partagée (jantes, voitures identiques) : on attend le calcul déjà lancé
    if (m.disposed) return;
  }
  if (m.disposed) return;
  // ombre portée calculée sur la version allégée (invisible dans l'image, visible seulement pour la carte d'ombre)
  for (const n of meshes) {
    const lo = L.LOD_OF.get(n.userData.hiGeo || n.geometry);
    if (!lo || !n.castShadow) continue;
    const px = new THREE.Mesh(lo, L.shadowOnly(n.material)); px.castShadow = true; px.receiveShadow = false; px.userData.shadowProxy = true;
    n.add(px); n.castShadow = false;
  }
  m.lodMeshes = meshes; m.lodLib = L.LOD_OF; m.lodFar = undefined;
}
/** Choisit chaque image la version détaillée ou allégée des voitures selon la distance à la caméra. */
export function carLod(list, cam) {
  for (const m of list) {
    if (m && m.ecoParts && !m.disposed) {
      const d = m.root.position.distanceTo(cam.position), lv = d < ECO_DIST[0] ? 0 : d < ECO_DIST[1] ? 1 : 2;
      if (lv !== m.ecoLv) { m.ecoLv = lv; for (const p of m.ecoParts) { const g = p.lv[lv]; p.n.layers.mask = g ? 1 : 0; if (g) p.n.geometry = g; } if (m.underGlow) m.underGlow.layers.mask = lv ? 0 : 1; }
      continue;
    }
    if (!m || !m.lodMeshes || m.hd || m.disposed) continue;
    const d = m.root.position.distanceTo(cam.position), far = m.lodFar ? d > CAR_LOD_IN : d > CAR_LOD_OUT;
    if (far === m.lodFar) continue;
    m.lodFar = far;
    for (const n of m.lodMeshes) {
      const hi = (n.userData.hiGeo ??= n.geometry), lo = m.lodLib.get(hi);
      n.geometry = far && lo ? lo : hi;
    }
  }
}

/** Libère ce qui appartient à cette voiture seule (matériaux, faisceau des phares, pseudo) quand elle quitte la scène.
 *  Les géométries et textures partagées (modèles GLB en cache, formes de base, stickers) restent en mémoire. */
const KEEP = new Set([INVISIBLE, SLICK_MAT]);
export function disposeCarModel(m) {
  if (!m || m.disposed) return; m.disposed = true;
  if (m._antiOn) setAntimatter(m, false); // rendre ses matériaux d'origine pour qu'ils soient libérés
  if (m.ecoParts) for (const p of m.ecoParts) for (const g of [p.g, ...p.lv]) if (g?.userData.own) g.dispose();
  const free = () => m.root.traverse((o) => {
    if (o.geometry?.userData.own) o.geometry.dispose();
    for (const mt of [].concat(o.material || [])) {
      if (!mt || mt.userData.glb || mt.userData.shared || KEEP.has(mt) || mt === m.root.userData.silhouette) continue;
      if (mt.userData.ownMap && mt.map) mt.map.dispose();
      mt.dispose();
    }
  });
  free();
  if (m.ready) m.ready.then(free).catch(() => {}); // modèle encore en chargement : on libère aussi ce qu'il ajoutera
}

/** Met à jour l'animation visuelle (roues, roulis, feux, flammes). */
// Feux de nuit : halos des phares et des feux arrière, faisceau des phares au sol (allumés sur les cartes de nuit)
let beamTex = null;
function beamMap() {
  if (beamTex) return beamTex;
  const W = 64, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), id = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = j / H, u = (i / W - 0.5) * 2, spread = 0.25 + v * 0.75; // étroit près de la voiture, large au loin
    const a = Math.max(0, 1 - Math.abs(u) / spread) ** 1.5 * Math.min(1, (1 - v) * 1.6) * Math.min(1, v * 8);
    const k = (j * W + i) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = a * 255;
  }
  x.putImageData(id, 0, 0); beamTex = new THREE.CanvasTexture(cv); return beamTex;
}
function addNightLights(m, S, ready) {
  const g = new THREE.Group(); g.visible = false; m.root.add(g); m.night = g;
  const spr = (hex, sc) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(sc); g.add(s); return s; };
  const heads = [spr(0x6a6458, 0.26), spr(0x6a6458, 0.26)], tails = [spr(0xa01420, 0.34), spr(0xa01420, 0.34)];
  const beamG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); beamG.userData.own = true;
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ map: beamMap(), color: 0xfff0d0, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  beam.renderOrder = 2; g.add(beam);
  m.tailGlow = tails;
  const place = (front, rear, halfW, y) => {
    heads.forEach((s, i) => s.position.set((i ? -1 : 1) * halfW * 0.62, y, front));
    tails.forEach((s, i) => s.position.set((i ? -1 : 1) * halfW * 0.52, y + 0.05, rear));
    beam.scale.set(halfW * 2 * 3.2, 1, 22); beam.position.set(0, 0.06, front + 11);
  };
  place(S.lightZ ?? 2.2, S.tailZ ?? -2.3, (S.width ?? 1.9) / 2, 0.62);
  if (ready) ready.then(() => { // modèle 3D : on mesure la voiture (posée sans rotation à sa création)
    const rot = m.root.rotation.y; m.root.rotation.y = 0; g.visible = false; m.root.updateMatrixWorld(true);
    const b = new THREE.Box3(); m.root.traverse((o) => { if (o.isMesh && !o.isSprite && o.parent !== g && o.visible) b.expandByObject(o); });
    m.root.rotation.y = rot;
    if (!b.isEmpty()) { const p = m.root.position; place(b.max.z - p.z - 0.15, b.min.z - p.z + 0.15, (b.max.x - b.min.x) / 2, (b.max.y - b.min.y) * 0.45); }
  }).catch(() => {});
}
/** Allume les feux de nuit d'une voiture. */
export function setCarNight(m, on) { if (m.night) m.night.visible = on; }

const _spinQ = new THREE.Quaternion(), _AXLE = new THREE.Vector3(1, 0, 0);
export function animateCar(m, c, vf, dt, time) {
  for (const w of m.wheels) {
    const q0 = w.userData.q0;
    if (!q0) { w.rotation.x += (vf / (m.wheelR || 0.39)) * dt; continue; }
    w.userData.spin = (w.userData.spin + (vf / (w.userData.r || m.wheelR || 0.39)) * dt) % (Math.PI * 2);
    (w.userData.cq ? w.quaternion.copy(w.userData.cq).multiply(q0) : w.quaternion.copy(q0)).multiply(_spinQ.setFromAxisAngle(_AXLE, w.userData.spin));
  }
  for (const f of m.fronts) f.rotation.y = c.steer * 0.42;
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  const vl = c.vx * -fz + c.vz * fx;
  const roll = Math.max(-0.09, Math.min(0.09, -vl * 0.012 - c.steer * Math.min(1, vf / 40) * 0.05));
  m.rollS = (m.rollS || 0) + (roll - (m.rollS || 0)) * Math.min(1, dt * 8);
  // suspension des chocs : ressort amorti (tangage, roulis, petit saut), quelques oscillations puis repos
  const h = Math.min(dt, 0.05), W = 15, Z = 0.32;
  m.jpv = ((m.jpv || 0) - (W * W * (m.jp || 0) + 2 * Z * W * (m.jpv || 0)) * h); m.jp = (m.jp || 0) + m.jpv * h;
  m.jrv = ((m.jrv || 0) - (W * W * (m.jr || 0) + 2 * Z * W * (m.jrv || 0)) * h); m.jr = (m.jr || 0) + m.jrv * h;
  m.jyv = ((m.jyv || 0) - (W * W * (m.jy || 0) + 2 * 0.5 * W * (m.jyv || 0)) * h); m.jy = (m.jy || 0) + m.jyv * h;
  const rub = m.rubT > 0 ? (Math.random() - 0.5) * 0.012 : 0; if (m.rubT > 0) m.rubT -= dt;
  m.body.rotation.z = m.rollS + m.jr + rub;
  m.body.rotation.x = m.jp;
  if (m.antimatter) { ANTI_T.value = time; if (m.antiHalo) m.antiHalo.material.opacity = 0.8 + Math.sin(time * 2.2) * 0.2; }
  m.body.position.y = Math.max(0, m.jy) + (m.hover ? 0.35 + Math.sin(time * 2.6 + (m.bob ??= Math.random() * 6)) * 0.035 : 0); // voitures volantes : flottent et oscillent
  if (m.tail.emissiveIntensity !== undefined) m.tail.emissiveIntensity = c.braking ? 3 : 1.2;
  if (m.tailGlow && m.night?.visible) for (const s of m.tailGlow) s.scale.setScalar(c.braking ? 0.6 : 0.34);
  // Boost : jet qui jaillit (plus long au déclenchement), scintille, puis se rétracte en douceur à l'arrêt ;
  // le halo sous la voiture vire au magenta tant que le boost dure.
  FLAME_T.value = time;
  const bk0 = m.bk || 0;
  m.bk = c.boosting ? Math.min(1, bk0 + dt * 9) : Math.max(0, bk0 - dt * 7);
  if (c.boosting && !(m.boostOn)) m.boostAt = time;
  m.boostOn = !!c.boosting;
  const burst = m.boostOn ? Math.max(0, 1 - (time - (m.boostAt || 0)) / 0.35) : 0;
  boostVisual(m, time, burst, bk0);
  // pétarades : on lâche l'accélérateur à bonne vitesse (la voiture ralentit) → petites flammes à l'échappement
  const dec = (m.vfPrev ?? vf) - vf; m.vfPrev = vf;
  if (m.tune?.pop) popVisual(m, dt, vf > 14 && dec > dt * 3 && !c.boosting && Math.random() < dt * 7);
  if (m.tune?.neonfx) tuneFx(m, time);
}
function ensurePops(m) {
  const i = m.tune?.pop || 0;
  if (!i || !m.flames?.length) { for (const p of m.pops || []) p.visible = false; return null; }
  if (!m.pops) m.pops = m.flames.map((f) => { const p = new THREE.Mesh(f.geometry, flameMat(i)); p.renderOrder = 3; p.frustumCulled = false; p.visible = false; m.root.add(p); return p; });
  for (const p of m.pops) p.material = flameMat(i);
  return m.pops;
}
function popVisual(m, dt, trigger) {
  const P = ensurePops(m); if (!P) return;
  if (trigger) m.popT = 0.06 + Math.random() * 0.07;
  m.popT = (m.popT || 0) - dt;
  P.forEach((p, k) => {
    const f = m.flames[k]; p.position.copy(f.position); p.visible = m.popT > 0 && !f.visible;
    if (p.visible) { const s = 0.3 + Math.random() * 0.2; p.scale.set(s, s, 0.12 + Math.random() * 0.18); }
  });
}
/** Aperçu du garage : néons animés, et pétarades pendant la démo (choix de la couleur). */
export function garageFx(m, dt, time, popOn) {
  if (m.tune?.neonfx) tuneFx(m, time);
  if (m.tune?.pop || m.pops) { FLAME_T.value = time; popVisual(m, dt, popOn && Math.random() < dt * 5); }
}
function boostVisual(m, time, burst, bk0) {
  for (const f of m.flames) {
    f.visible = m.bk > 0.01;
    if (f.visible) {
      const w = 0.75 + 0.25 * m.bk + burst * 0.35;
      f.scale.set(w, w, m.bk * (0.85 + burst * 0.9 + Math.sin(time * 53 + f.position.x * 9) * 0.12 + Math.random() * 0.1));
    }
  }
  if (m.underGlow) {
    const g = m.underGlow.material.color, b = m.underGlow.userData.base;
    if (m.bk > 0.01) g.copy(b).lerp(BOOST_PAL[m.boostI || 0].b, m.bk * 0.8); else if (bk0 > 0) g.copy(b);
  }
}
/** Aperçu du garage : la voiture montre son boost (flammes + halo) pendant qu'on choisit la couleur. */
export function demoBoost(m, on, dt, time) {
  FLAME_T.value = time;
  const bk0 = m.bk || 0;
  m.bk = on ? Math.min(1, bk0 + dt * 9) : Math.max(0, bk0 - dt * 7);
  if (on && !m.boostOn) m.boostAt = time;
  m.boostOn = on;
  boostVisual(m, time, on ? Math.max(0, 1 - (time - (m.boostAt || 0)) / 0.35) : 0, bk0);
}
/** Choc reçu par la voiture (vitesse perdue/gagnée dans le monde, m/s) : la caisse tangue et roule sur ses suspensions.
 *  Avant enfoncé = le nez plonge ; poussée de côté = la caisse penche à l'opposé ; plus c'est violent, plus ça bouge. */
export function joltCar(m, dvx, dvz, h) {
  const fwd = dvx * Math.sin(h) + dvz * Math.cos(h), side = dvx * Math.cos(h) - dvz * Math.sin(h);
  const cl = (v, a) => Math.max(-a, Math.min(a, v));
  m.jpv = (m.jpv || 0) + cl(-fwd * 0.21, 2.4);
  m.jrv = (m.jrv || 0) + cl(side * 0.26, 2.6);
  m.jyv = (m.jyv || 0) + Math.min(1.6, Math.hypot(fwd, side) * 0.12);
}
