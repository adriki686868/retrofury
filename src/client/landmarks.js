// Monuments faits en code (sans Meshy) pour les pays du Tour sans modèle 3D : un par carte.
// Chaque monument est construit en mètres, posé sur y = 0, façade vers +Z (tournée vers la route),
// puis toutes ses pièces sont fusionnées par matériau (quelques appels de dessin seulement).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MATS = new Map();
// Matières procédurales (calculées dans le shader, en coordonnées du monde : aucune texture à charger)
// 0 aucune · 1 enduit · 2 pierre de taille · 3 brique · 4 bois · 5 tuiles · 6 roche · 7 feuillage
const KIND = { none: 0, plaster: 1, stone: 2, brick: 3, wood: 4, tile: 5, rock: 6, leaf: 7 };
const PATTERN = /* glsl */`
float rfH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float rfN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rfH(i), rfH(i + vec3(1,0,0)), f.x), mix(rfH(i + vec3(0,1,0)), rfH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rfH(i + vec3(0,0,1)), rfH(i + vec3(1,0,1)), f.x), mix(rfH(i + vec3(0,1,1)), rfH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float rfF(vec3 p){ return rfN(p) * 0.5 + rfN(p * 2.03) * 0.3 + rfN(p * 4.1) * 0.2; }
// motif d'appareil (blocs décalés une rangée sur deux) sur la face dominante
float rfBond(vec3 p, vec3 n, vec2 sz, float joint, out float id){
  vec3 a = abs(n); vec2 uv = a.y > 0.7 ? p.xz : (a.x > a.z ? p.zy : p.xy);
  uv /= sz; float row = floor(uv.y); uv.x += mod(row, 2.0) * 0.5;
  vec2 c = floor(uv), f = fract(uv); id = rfH(vec3(c, row));
  vec2 e = min(f, 1.0 - f) * sz; return smoothstep(0.0, joint, min(e.x, e.y));
}
vec3 rfPattern(vec3 col, float kind, vec3 p, vec3 n, float oy){
  float id = 0.0, k = 1.0;
  if (kind < 0.5) return col;
  if (kind < 1.5) k = 0.9 + 0.12 * rfF(p * 0.7) + 0.05 * rfN(p * 9.0);
  else if (kind < 2.5) { float m = rfBond(p, n, vec2(1.3, 0.62), 0.05, id); k = mix(0.62, 0.88 + 0.22 * id, m) * (0.92 + 0.1 * rfF(p * 1.7)); }
  else if (kind < 3.5) { float m = rfBond(p, n, vec2(0.46, 0.2), 0.025, id); k = mix(0.7, 0.82 + 0.3 * id, m) * (0.95 + 0.06 * rfN(p * 6.0)); }
  else if (kind < 4.5) { vec3 a = abs(n); float u = a.x > a.z ? p.z : p.x; float pl = fract(u / 0.32); k = (0.8 + 0.2 * smoothstep(0.0, 0.08, min(pl, 1.0 - pl))) * (0.86 + 0.18 * rfN(vec3(u * 3.1, p.y * 0.35, 0.0)) ) * (0.92 + 0.12 * rfH(vec3(floor(u / 0.32), 0.0, 1.0))); }
  else if (kind < 5.5) { float r = fract(p.y / 0.32 + rfN(p * 2.0) * 0.08); k = (0.68 + 0.32 * smoothstep(0.0, 0.35, r)) * (0.9 + 0.15 * rfH(floor(p * vec3(3.0, 3.1, 3.0)))); }
  else if (kind < 6.5) { k = 0.7 + 0.45 * rfF(p * 0.09) ; k *= 0.85 + 0.2 * rfF(p * 0.6); k *= 0.92 + 0.1 * sin(p.y * 0.35 + rfN(p * 0.05) * 6.0); }
  else { k = 0.72 + 0.5 * rfF(p * 0.9); k *= 0.85 + 0.25 * rfN(p * 4.0); }
  // occlusion au pied : le bas des murs est plus sombre et le sol « mange » le monument
  k *= mix(0.6, 1.0, smoothstep(0.0, 2.6, oy));
  return col * k;
}`;
function M(c, o = {}) {
  const op = o.op || 1, kind = o.e || op < 1 || (o.m || 0) > 0.4 ? 0 : (o.t ?? 1);
  const k = [c, o.e || 0, o.m || 0, op, o.r ?? 0.85, o.s ? 1 : 0, kind, o.flat ? 1 : 0].join('|');
  let m = MATS.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? (kind === 5 ? 0.7 : 0.88), metalness: o.m || 0, flatShading: !!o.flat,
      emissive: o.e || 0, emissiveIntensity: o.e ? 1.6 : 0, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: o.s ? THREE.DoubleSide : THREE.FrontSide });
    if (kind) {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uKind = { value: kind };
        sh.vertexShader = 'varying vec3 vRfP; varying vec3 vRfN; varying float vRfY;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          { vec4 rfW = modelMatrix * vec4(transformed, 1.0); vRfP = rfW.xyz; vRfN = normalize(mat3(modelMatrix) * objectNormal); vRfY = transformed.y * length(modelMatrix[1].xyz); }`);
        sh.fragmentShader = 'uniform float uKind; varying vec3 vRfP; varying vec3 vRfN; varying float vRfY;\n' + PATTERN + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = rfPattern(diffuseColor.rgb, uKind, vRfP, normalize(vRfN), vRfY);');
      };
      m.customProgramCacheKey = () => 'rfLandmark';
    }
    m.userData.shared = true; MATS.set(k, m);
  }
  return m;
}
// Matière devinée d'après la couleur et la forme quand elle n'est pas précisée
function guessKind(c, prim) {
  const hsl = new THREE.Color(c).getHSL({});
  if (prim === 'roof') return KIND.tile;
  if (hsl.h > 0.17 && hsl.h < 0.48 && hsl.s > 0.25) return prim === 'box' ? KIND.plaster : KIND.leaf;
  if (prim === 'cone' || prim === 'dome' || prim === 'mountain') return hsl.s < 0.35 || hsl.l < 0.45 ? KIND.rock : KIND.plaster;
  if (hsl.h > 0.02 && hsl.h < 0.13 && hsl.l < 0.38) return KIND.wood;
  if (hsl.s < 0.22 && hsl.l > 0.28 && hsl.l < 0.82) return KIND.stone;
  return KIND.plaster;
}

// Petit atelier de construction : chaque pièce est une géométrie placée, regroupée par matériau
class K {
  constructor() { this.parts = new Map(); }
  put(geo, c, o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, prim = 'other') {
    const m = M(c, o && o.t !== undefined ? o : { ...o, t: guessKind(c, prim) });
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m).push(geo.index ? geo.toNonIndexed() : geo);
    return this;
  }
  box(w, h, d, x, y, z, c, o, ry = 0) { return this.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, o, x, y, z, 0, ry, 0, 1, 1, 1, 'box'); }
  cyl(rt, rb, h, x, y, z, c, seg = 10, o) { return this.put(new THREE.CylinderGeometry(rt, rb, h, Math.max(seg, rt + rb > 3 ? 24 : 14)).translate(0, h / 2, 0), c, o, x, y, z, 0, 0, 0, 1, 1, 1, 'box'); }
  cone(r, h, x, y, z, c, seg = 10, o) { return this.put(new THREE.ConeGeometry(r, h, seg <= 5 ? seg : Math.max(seg, 20)).translate(0, h / 2, 0), c, seg <= 5 ? { flat: 1, ...o } : o, x, y, z, 0, 0, 0, 1, 1, 1, 'cone'); }
  sph(r, x, y, z, c, o, sx = 1, sy = 1, sz = 1, seg = 12) { const n = Math.max(seg, 20); return this.put(new THREE.SphereGeometry(r, n, n * 0.6 | 0), c, o, x, y, z, 0, 0, 0, sx, sy, sz, 'dome'); }
  dome(r, x, y, z, c, o, sy = 1) { return this.put(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), c, o, x, y, z, 0, 0, 0, 1, sy, 1, 'dome'); }
  // toit à deux pans : prisme triangulaire (largeur w, hauteur h, longueur d le long de Z)
  roof(w, h, d, x, y, z, c, ry = 0, o) { return this.put(new THREE.CylinderGeometry(1, 1, d, 3, 1).rotateX(-Math.PI / 2).scale(w / 1.732, h / 1.5, 1).translate(0, h / 3, 0), c, { flat: 1, ...o }, x, y, z, 0, ry, 0, 1, 1, 1, 'roof'); }
  // pièce inclinée ou tournée librement
  beam(w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0, o) { return this.put(new THREE.BoxGeometry(w, h, d), c, o, x, y, z, rx, ry, rz, 1, 1, 1, 'box'); }
  // triangle libre (voiles), avec normales et uv pour pouvoir être fusionné
  tri(a, b, c, col, o) {
    const g = new THREE.BufferGeometry(), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c);
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2));
    return this.put(g, col, { s: 1, ...o });
  }
  plane(w, h, x, y, z, c, o, ry = 0, rx = 0) { return this.put(new THREE.PlaneGeometry(w, h), c, { s: 1, ...o }, x, y, z, rx, ry); }
  done() {
    const g = new THREE.Group();
    for (const [m, list] of this.parts) {
      const geo = mergeGeometries(list, false); for (const p of list) p.dispose();
      const mesh = new THREE.Mesh(geo, m); mesh.castShadow = !m.transparent; mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
}

// Couleurs fréquentes
const WHITE = 0xf2eee6, STONE = 0xb8ac98, DARK = 0x3a3436, WOOD = 0x7a5232, RED = 0xb8322a, GREEN = 0x4f8a3a, LEAF = 0x5c9a36, SAND = 0xd8bf8a, GLASS = 0x8fd0ff, GOLD = 0xd9a93a, ROCK = 0x8a8078;

// Éléments réutilisés
function palm(k, x, z, h = 9, lean = 0.15) {
  for (let i = 0; i < 6; i++) k.beam(0.45, h / 6 + 0.05, 0.45, x + Math.sin(lean) * h * (i + 0.5) / 6, h * (i + 0.5) / 6, z, 0x8a6a48, 0, 0, -lean);
  const tx = x + Math.sin(lean) * h;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; k.beam(0.5, 0.12, 4.2, tx + Math.cos(a) * 1.8, h - 0.4, z + Math.sin(a) * 1.8, 0x3f8a3a, 0.35, -a + Math.PI / 2, 0); }
}
function tree(k, x, z, h = 8, c = LEAF) { k.cyl(0.35, 0.5, h * 0.45, x, 0, z, WOOD, 6); k.sph(h * 0.32, x, h * 0.62, z, c, undefined, 1, 0.85, 1, 8); }
function pine(k, x, z, h = 10) { k.cyl(0.3, 0.4, h * 0.25, x, 0, z, WOOD, 6); for (let i = 0; i < 3; i++) k.cone(h * (0.3 - i * 0.07), h * 0.4, x, h * (0.18 + i * 0.22), z, 0x2f5a34, 8); }
function cactus(k, x, z, h = 4) { k.cyl(0.4, 0.45, h, x, 0, z, 0x4f7f3a, 8); k.cyl(0.28, 0.28, h * 0.3, x + 0.8, h * 0.4, z, 0x4f7f3a, 6); k.beam(0.8, 0.5, 0.5, x + 0.45, h * 0.4, z, 0x4f7f3a); k.cyl(0.28, 0.28, h * 0.25, x - 0.75, h * 0.5, z, 0x4f7f3a, 6); k.beam(0.7, 0.5, 0.5, x - 0.4, h * 0.5, z, 0x4f7f3a); }
function grandstand(k, w = 46, roofC = 0xd8d8de, seat = [0xe23b3b, 0x2f6fd6, 0xf2c230]) {
  for (let i = 0; i < 7; i++) k.box(w, 0.8, 1.6, 0, i * 0.9, -i * 1.6, seat[i % seat.length]);
  k.box(w, 6.5, 1.2, 0, 0, -11.5, 0x5a5a66);
  for (let i = 0; i <= 6; i++) k.cyl(0.25, 0.25, 11, -w / 2 + i * w / 6, 0, -11.2, 0x9a9aa4, 6);
  k.beam(w + 2, 0.5, 13, 0, 11, -5.5, roofC, -0.12);
}
function flagRow(k, x0, x1, y, z, n = 10) { const cols = [0x3b6fd6, 0xffffff, 0xe23b3b, 0x3ea84a, 0xf2c230]; for (let i = 0; i < n; i++) k.plane(1.1, 0.8, x0 + (x1 - x0) * (i + 0.5) / n, y - Math.sin((i + 0.5) / n * Math.PI) * 1.2, z, cols[i % 5]); }
function mountain(k, r, h, c, snow, seg = 7) { k.cone(r, h, 0, 0, 0, c, seg); if (snow) k.cone(r * 0.34, h * 0.34, 0, h * 0.66 + 0.05, 0, snow, seg); }
function waterfall(k, w, h, z, curve = 0) {
  k.box(w + 8, h, 10, 0, 0, z - 5, 0x4e4636); k.box(w + 8, 1.4, 10, 0, h, z - 5, 0x3f7a30);
  for (let i = 0; i < 7; i++) { const ww = w / 7 * (0.85 + (i % 3) * 0.12); k.plane(ww, h, -w / 2 + (i + 0.5) * w / 7, h / 2, z + 0.3 + (i % 2) * 0.2, i % 2 ? 0xbfe6f5 : 0xe4f6fc, { op: 0.75 }); }
  for (let i = 0; i < 6; i++) k.sph(2.2, -w / 2 + (i + 0.5) * w / 6, 0.6, z + 1.6, 0xffffff, { op: 0.75 }, 1.4, 0.6, 1, 8);
  k.box(w + 14, 0.2, 14, 0, 0.05, z + 7, 0x3a8aa8, { r: 0.15, m: 0.2 });
}

// ---------- Norvège ----------
function stiltCabin() { const k = new K();
  for (const x of [-3, 3]) for (const z of [-2.5, 2.5]) k.cyl(0.25, 0.25, 3, x, -0.5, z, WOOD, 6);
  k.box(8, 0.4, 7, 0, 2.4, 0, WOOD); k.box(6.5, 3.4, 5.4, 0, 2.8, 0, 0xa0281e); k.roof(7.2, 2.6, 6.2, 0, 6.2, 0, DARK);
  k.box(1, 1, 0.1, -1.8, 4, 2.72, WHITE); k.box(1, 1, 0.1, 1.8, 4, 2.72, WHITE); k.box(1.2, 2.2, 0.1, 0, 2.8, 2.72, WHITE);
  k.beam(1.2, 0.3, 9, 0, 2.4, 7, WOOD); k.beam(1.2, 0.4, 3.2, 3.2, 0.1, 5.5, WHITE, 0, 0.3); return k.done(); }
function globeMonument() { const k = new K(); const steel = 0x9ca4ae;
  k.cyl(3.5, 4, 2, 0, 0, 0, 0x5a5a60, 16); k.cyl(0.6, 0.8, 3, 0, 2, 0, steel, 10);
  for (let i = 0; i < 6; i++) k.put(new THREE.TorusGeometry(4, 0.16, 6, 28), steel, { m: 0.8, r: 0.35 }, 0, 9, 0, 0, i * Math.PI / 6, 0);
  for (let i = -2; i <= 2; i++) { const r = Math.sqrt(16 - (i * 1.4) ** 2); k.put(new THREE.TorusGeometry(r, 0.12, 6, 28), steel, { m: 0.8, r: 0.35 }, 0, 9 + i * 1.4, 0, Math.PI / 2); }
  return k.done(); }

// ---------- Égypte ----------
function felucca() { const k = new K();
  k.put(new THREE.CylinderGeometry(1.4, 0.9, 10, 8, 1).rotateX(Math.PI / 2).scale(1, 0.6, 1), 0x8a5a32, undefined, 0, 0.6, 0);
  k.cyl(0.15, 0.15, 11, 0, 0.8, 1, WOOD, 6);
  k.tri([0, 12, 1.2], [0, 1.8, -4.5], [0, 1.8, 4], WHITE);
  k.box(30, 0.2, 22, 0, -0.3, 0, 0x3a7a8a, { r: 0.15 });
  palm(k, -9, -7, 10); palm(k, 9, -6, 8, -0.2); palm(k, 12, 4, 9); return k.done(); }
function bedouinCamp() { const k = new K(); const cols = [0x3a2a24, 0x6a4a34, 0x2a2220];
  cols.forEach((c, i) => { const x = (i - 1) * 11; k.box(8, 2.4, 6, x, 0, -i * 2, c); k.roof(9, 2, 6.6, x, 2.4, -i * 2, c, Math.PI / 2); });
  k.box(4, 0.1, 3, 0, 0.05, 6, 0xb83a2a); k.cyl(0.8, 1, 0.3, 4, 0, 6, ROCK, 8); k.sph(0.6, 4, 0.5, 6, 0xff8a30, { e: 0xff5a10 }); palm(k, -16, 4, 8); return k.done(); }
function camels() { const k = new K(); const C = 0xb8905a;
  for (let i = 0; i < 3; i++) { const x = i * 6 - 6, z = i * 1.5;
    k.box(3.2, 1.4, 1.2, x, 2, z, C); k.sph(0.8, x, 3.4, z, C, undefined, 1.2, 0.8, 1); for (const dx of [-1.2, 1.2]) for (const dz of [-0.4, 0.4]) k.box(0.3, 2.1, 0.3, x + dx, 0, z + dz, C);
    k.beam(0.4, 2, 0.4, x + 1.9, 3.3, z, C, 0, 0, -0.5); k.box(1, 0.5, 0.5, x + 2.6, 4.1, z, C); k.box(1.2, 0.3, 1.6, x, 3.9, z, 0xb83a2a); }
  return k.done(); }

// ---------- Madagascar ----------
function baobabs() { const k = new K(); const B = 0x9a7a62;
  [[-10, 0, 20], [0, -6, 24], [11, 1, 18]].forEach(([x, z, h]) => { k.cyl(1.5, 2.2, h, x, 0, z, B, 9); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.beam(0.4, 0.4, 3.4, x + Math.cos(a) * 1.4, h + 0.6, z + Math.sin(a) * 1.4, B, 0.9, -a + Math.PI / 2, 0); k.sph(1.3, x + Math.cos(a) * 2.6, h + 1.8, z + Math.sin(a) * 2.6, 0x4f7a34, undefined, 1, 0.6, 1, 7); } });
  return k.done(); }
function rainforestTree() { const k = new K();
  k.cyl(1.2, 1.8, 26, 0, 0, 0, 0x6a5040, 9); for (let i = 0; i < 5; i++) { const a = i * 1.3; k.beam(0.5, 4, 0.5, Math.cos(a) * 1.8, 1.2, Math.sin(a) * 1.8, 0x6a5040, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  k.sph(9, 0, 27, 0, 0x2f6a2a, undefined, 1, 0.5, 1, 10); k.sph(6, 5, 24, 3, 0x3a7a30, undefined, 1, 0.55, 1, 9); k.sph(6, -5, 25, -2, 0x2a5e26, undefined, 1, 0.55, 1, 9);
  // lémurien sur une branche (queue rayée)
  k.beam(6, 0.5, 0.5, 3, 14, 0, 0x6a5040); k.sph(0.5, 4.2, 14.8, 0, 0x9a9a9a, undefined, 1.4, 0.9, 0.9, 8); k.sph(0.32, 4.9, 15.3, 0, 0xdedede);
  for (let i = 0; i < 6; i++) k.box(0.22, 0.45, 0.22, 3.4, 14.2 - i * 0.45, 0, i % 2 ? DARK : WHITE);
  return k.done(); }
function tsingy() { const k = new K(); let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 30, z = (r() - 0.5) * 16, h = 6 + r() * 14; k.cone(1.4 + r() * 1.6, h, x, 0, z, [0x8a8a86, 0x9a9892, 0x6e6e6a][i % 3], 5); }
  return k.done(); }
function paillote() { const k = new K();
  for (const x of [-3, 3]) for (const z of [-3, 3]) k.cyl(0.18, 0.2, 3.2, x, 0, z, WOOD, 6);
  k.cone(6, 3.6, 0, 3.2, 0, 0xc8a05a, 8); k.box(7, 0.2, 7, 0, 0.6, 0, 0xb08a5a);
  k.put(new THREE.CylinderGeometry(0.8, 0.5, 9, 8).rotateZ(Math.PI / 2).scale(1, 0.5, 1), 0x6a3a22, undefined, 9, 0.4, 5); k.cyl(0.08, 0.08, 5, 9, 0.6, 5, WOOD, 4);
  k.tri([9, 5.6, 5], [9, 1.2, 2.6], [9, 1.2, 7.6], WHITE);
  palm(k, -8, -4, 9); palm(k, -6, 6, 7, -0.25); return k.done(); }
// ---------- Afrique du Sud ----------
const capeLighthouse = () => { const k = new K(); lighthouse(k, 18, RED, WHITE); return k.done(); };
function tableMountain() { const k = new K(); k.cyl(110, 150, 70, 0, 0, 0, 0x7a7e6a, 12); k.cyl(108, 110, 4, 0, 70, 0, 0x8a8e78, 12); k.put(new THREE.ConeGeometry(36, 60, 7).translate(0, 30, 0), 0x6e7262, undefined, 150, 0, 30); return k.done(); }
function windpump() { const k = new K(); const S = 0x9aa0a6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(0.2, 12.4, 0.2, sx * 1.2, 6, sz * 1.2, S, sz * 0.1, 0, -sx * 0.1);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.beam(0.1, 2.6, 0.8, 0, 12.6 + Math.sin(a) * 1.4, 0.9 + Math.cos(a) * 1.4, S, a, 0, 0, { m: 0.6 }); }
  k.beam(0.15, 0.15, 3, 0, 12.6, -1, S); k.plane(1.6, 1.2, 0, 12.6, -2.6, 0xc8ccd0, {}, Math.PI / 2);
  k.cyl(3, 3, 1.4, 4, 0, 3, 0x8a8a84, 12); k.cyl(2.8, 2.8, 0.1, 4, 1.2, 3, 0x4a7a8a); return k.done(); }

// ---------- Brésil ----------
function carnivalFloat() { const k = new K(); const cols = [0xff3cc8, 0xffd23f, 0x2fd0ff, 0x3ee08a];
  k.box(16, 2, 7, 0, 0.6, 0, 0xffd23f, { m: 0.5, r: 0.3 }); k.box(12, 2.4, 5, 0, 2.6, 0, 0xff3cc8);
  k.sph(3, 0, 8, 0, 0xfff2b0, { e: 0xffb000 }); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.beam(0.5, 5, 0.12, Math.cos(a) * 4.5, 8 + Math.sin(a) * 4.5, 0, cols[i % 4], 0, 0, a + Math.PI / 2, { e: cols[i % 4] }); }
  for (let i = 0; i < 4; i++) k.cyl(0.9, 0.9, 0.5, -6 + i * 4, 0, 3.6, DARK, 10);
  for (const s of [-1, 1]) { k.cyl(0.6, 0.8, 5, s * 6.5, 5, 0, cols[s + 1]); k.sph(0.9, s * 6.5, 10.6, 0, 0xf0c8a0); k.cone(1.4, 2.4, s * 6.5, 11.3, 0, cols[s + 2], 8); }
  return k.done(); }
function iguacu() { const k = new K(); waterfall(k, 46, 22, -2); for (let i = 0; i < 6; i++) tree(k, -28 + i * 11, -8, 10 + (i % 3) * 3, 0x2f7a2a); return k.done(); }
function corcovado() { const k = new K(); const S = 0xe8e4dc;
  k.dome(70, 0, 0, 0, 0x3f7a34, undefined, 2); k.dome(40, 30, 0, 20, 0x4a8a3a, undefined, 1.4); k.cone(22, 40, 0, 104, 0, 0x6a6a5a, 7);
  k.box(8, 6, 8, 0, 140, 0, 0xc8c4bc); k.cyl(3.2, 4.8, 28, 0, 146, 0, S, 8); k.beam(44, 4.4, 4, 0, 168, 0, S); k.sph(2.8, 0, 176, 0, S);
  return k.done(); }
function amazonTree() { const k = new K();
  k.cyl(1.6, 2.4, 32, 0, 0, 0, 0x6a5040, 9); for (let i = 0; i < 6; i++) { const a = i; k.beam(0.4, 5, 3, Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2, 0x6a5040, 0, -a, 0); }
  k.sph(12, 0, 33, 0, 0x2a6a26, undefined, 1, 0.45, 1, 10); k.sph(8, 8, 30, 4, 0x2f7a2c, undefined, 1, 0.5, 1, 9);
  k.box(30, 0.2, 10, 0, 0, 12, 0x6a7a4a, { r: 0.2 });
  k.put(new THREE.CylinderGeometry(0.7, 0.4, 8, 8).rotateZ(Math.PI / 2).scale(1, 0.5, 1), 0x5a3420, undefined, 4, 0.4, 12);
  return k.done(); }

// ---------- Argentine ----------
function granitePeaks() { const k = new K(); [[0, 0, 26, 120], [-48, 12, 20, 90], [44, 8, 22, 100], [-22, -30, 16, 80], [24, -26, 18, 84]].forEach(([x, z, r, h], i) => { k.put(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0), 0x6a6a74, undefined, x, 0, z, 0, i); k.put(new THREE.ConeGeometry(r * 0.3, h * 0.3, 5).translate(0, h * 0.85 + 0.1, 0), 0xf4f6fa, undefined, x, 0, z, 0, i); }); return k.done(); }
function glacierFront(w = 80) { const k = new K(); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++) k.box(w / 16 + 1, 18 + r() * 14, 22, -w / 2 + (i + 0.5) * w / 16, 0, -r() * 4, [0xb8e2f6, 0x9ad2f0, 0xd8f0fa][i % 3], { r: 0.3 });
  k.box(w + 20, 8, 60, 0, 22, -34, 0xeef6fa); for (let i = 0; i < 5; i++) k.box(3 + r() * 4, 2 + r() * 2, 3 + r() * 3, -w / 2 + r() * w, 0, 16 + r() * 8, 0xc8ecfa);
  return k.done(); }
function andesChrist() { const k = new K(); const B = 0x5a6a5e;
  k.cyl(3, 4, 8, 0, 0, 0, 0x8a8078, 8); k.cyl(0.9, 1.4, 8, 0, 8, 0, B, 8); k.cyl(0.3, 0.3, 6, 1.4, 11, 0, B, 6); k.beam(3.6, 0.4, 0.4, 1.4, 15.5, 0, B); k.sph(0.8, 0, 16.6, 0, B); k.beam(4, 0.5, 0.5, -1.4, 14, 0, B, 0, 0, 0.4);
  return k.done(); }
function andesPeak() { const k = new K(); k.put(new THREE.ConeGeometry(60, 90, 6).translate(0, 45, 0), 0x7a6e66); k.put(new THREE.ConeGeometry(20, 30, 6).translate(0, 75, 0), 0xf4f6fa); return k.done(); }

// ---------- Mexique ----------
function calaveraAltar() { const k = new K(); const O = 0xff8c1a;
  k.box(14, 1.4, 6, 0, 0, 0, 0x7b2a8a); k.box(10, 1.4, 4.4, 0, 1.4, -0.6, 0xff3c8a); k.box(6, 1.4, 3, 0, 2.8, -1.2, 0x2fb8a8);
  for (let i = 0; i < 9; i++) k.sph(0.5, -6 + i * 1.5, 1.6, 2.6, O, { e: 0xa04000 }, 1, 1, 1, 8);
  // crâne géant
  k.sph(4, 0, 8.6, -1.2, WHITE, undefined, 1, 1.05, 0.95); k.box(4.4, 2.6, 4.6, 0, 4.4, -1.2, WHITE);
  for (const s of [-1, 1]) { k.sph(1.1, s * 1.6, 8.6, 2.4, DARK, undefined, 1, 1, 0.5); k.put(new THREE.TorusGeometry(1.5, 0.22, 5, 12), 0xff3c8a, undefined, s * 1.6, 8.6, 2.7); }
  k.box(0.8, 1, 0.3, 0, 6.6, 2.6, DARK); for (let i = 0; i < 6; i++) k.box(0.5, 0.8, 0.2, -1.5 + i * 0.6, 4.8, 1.12, DARK);
  flagRow(k, -10, 10, 13, 3, 14); return k.done(); }
function palapa() { const k = new K();
  for (const x of [-4, 4]) for (const z of [-4, 4]) k.cyl(0.25, 0.3, 3.6, x, 0, z, WOOD, 6);
  k.cone(8.5, 5.5, 0, 3.4, 0, 0xc8a05a, 10); k.box(9, 0.1, 9, 0, 0.05, 0, 0xe8d8b0);
  for (const x of [-2, 2]) { k.box(1.2, 0.4, 2.4, x, 0.4, 7, WHITE); k.cyl(0.05, 0.05, 2.4, x, 0, 9.5, 0xdddddd, 4); k.cone(1.4, 0.5, x, 2.4, 9.5, 0x2fb8d8, 8); }
  palm(k, -10, -2, 10); palm(k, 11, 2, 9, -0.25); return k.done(); }
// ---------- Canada ----------
function horseshoeFalls() { const k = new K(); const R = 30;
  for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 - Math.PI * 0.4 + i / 11 * Math.PI * 0.8, x = Math.cos(a + Math.PI) * R * -1, z = Math.sin(a) * R + R; k.plane(R * 0.24, 18, x, 9, z, 0xd8f2ff, { op: 0.8, e: 0x6aa8c8 }, -a - Math.PI / 2); k.beam(R * 0.26, 18, 6, x - Math.cos(a) * 3.2, 9, z - Math.sin(a) * 3.2, ROCK, 0, -a - Math.PI / 2, 0); }
  k.box(80, 0.2, 40, 0, 0.05, 22, 0x2f7a98, { r: 0.15 }); for (let i = 0; i < 8; i++) k.sph(4, -20 + i * 6, 2, 14, 0xffffff, { op: 0.6 }, 1.4, 0.8, 1, 8);
  return k.done(); }
function inukshuk() { const k = new K(); const S = 0x8a8a8e;
  for (const x of [-1.6, 1.6]) k.box(1.4, 3, 1.2, x, 0, 0, S); k.box(5, 1, 1.4, 0, 3, 0, 0x7a7a80); k.box(2.2, 2.4, 1.2, 0, 4, 0, S); k.box(8, 0.9, 1.2, 0, 6.4, 0, 0x7a7a80); k.box(1.8, 1.6, 1.2, 0, 7.3, 0, S);
  return k.done(); }
// ---------- Japon ----------
function fuji() { const k = new K(); k.put(new THREE.ConeGeometry(160, 120, 12).translate(0, 60, 0), 0x5a6a86, undefined, 0, -2, 0); k.put(new THREE.ConeGeometry(52, 40, 12).translate(0, 100.2, 0), 0xf4f6fa, undefined, 0, -2, 0); return k.done(); }
const honshuStand = () => { const k = new K(); grandstand(k, 50, WHITE, [0xd8382a, WHITE]); return k.done(); };

// ---------- Chine ----------
function ricePavilion() { const k = new K(); const R = 0xb8322a;
  for (const x of [-3, 3]) for (const z of [-3, 3]) k.cyl(0.3, 0.3, 4, x, 0, z, R, 8);
  k.put(new THREE.ConeGeometry(6.4, 2.6, 4).translate(0, 1.3, 0), 0x2a4a3a, undefined, 0, 4, 0, 0, Math.PI / 4); k.box(7.4, 0.5, 7.4, 0, 0, 0, STONE);
  for (let i = 0; i < 3; i++) k.sph(0.5, -3 + i * 3, 3.6, 4, 0xff3a2a, { e: 0xc01a10 }, 1, 1.3, 1, 8);
  return k.done(); }
function pearlTower() { const k = new K(); const P = 0xd84a8a; const g = pearlTowerK(k, P); g.scale.setScalar(2.4); return g; }
function karstPeaks() { const k = new K(); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 220, z = (r() - 0.5) * 80, h = 50 + r() * 60, w = 14 + r() * 10; k.cyl(w * 0.6, w, h, x, 0, z, 0x5a7a5a, 8); k.sph(w * 0.62, x, h, z, 0x4a7a46, undefined, 1, 0.8, 1, 8); }
  return k.done(); }
// ---------- Inde ----------
function rickshawStalls() { const k = new K(); const cols = [0xff8c1a, 0xe8402a, 0x2fa8a0, 0xffd23f, 0x7b61ff];
  for (let i = 0; i < 5; i++) { const x = -12 + i * 6; k.box(5, 2.8, 3, x, 0, -3, 0xb8a08a); k.beam(5.6, 0.1, 3.4, x, 3.2, -1.2, cols[i], 0.25, 0, 0, { s: 1 }); k.box(4.6, 0.8, 1.2, x, 0.8, -0.8, cols[(i + 2) % 5]); }
  // rickshaw jaune et vert
  k.box(2.6, 1.6, 1.4, 0, 0.5, 5, 0x2f8a3a); k.box(2.6, 0.1, 1.5, 0, 2.2, 5, 0xffd23f); k.beam(0.1, 1.6, 1.5, -1.25, 1.4, 5, 0xffd23f); for (const x of [-0.9, 0.9]) k.put(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10).rotateX(Math.PI / 2), DARK, undefined, x, 0.35, 5.75); k.put(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10).rotateZ(Math.PI / 2), DARK, undefined, 1.6, 0.35, 5);
  return k.done(); }
function decoratedTruck() { const k = new K();
  k.box(2.6, 1.2, 9, 0, 0.6, 0, DARK); k.box(2.5, 2.8, 2.6, 0, 1.6, 3.6, 0xff8c1a); k.box(2.6, 0.6, 2.8, 0, 4.4, 3.8, 0xe8402a); k.box(2.2, 1, 0.1, 0, 2.8, 4.92, 0x8fd0ff);
  k.box(2.7, 3.2, 6, 0, 1.6, -1.6, 0x2f8ad8); for (let i = 0; i < 6; i++) k.box(0.05, 0.5, 0.8, 1.36, 2 + (i % 2) * 1.2, -4 + i * 1, [0xffd23f, 0xff3c8a, 0x3ee08a][i % 3]);
  for (const z of [-3.5, -2, 3.6]) for (const x of [-1.3, 1.3]) k.put(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateZ(Math.PI / 2), 0x1a1a1a, undefined, x, 0.55, z);
  return k.done(); }

// ---------- Australie ----------
function outbackWindmill() { const k = windpumpK(); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8; i++) k.cone(0.8 + r(), 2 + r() * 3, 8 + r() * 14, 0, -6 + r() * 14, 0xb8582a, 6); return k.done(); }
function windpumpK() { const k = new K(); const S = 0x9aa0a6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(0.2, 12.4, 0.2, sx * 1.2, 6, sz * 1.2, S, sz * 0.1, 0, -sx * 0.1);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.beam(0.1, 2.6, 0.8, 0, 12.6 + Math.sin(a) * 1.4, 0.9 + Math.cos(a) * 1.4, S, a, 0, 0, { m: 0.6 }); }
  k.cyl(3, 3, 1.4, 4, 0, 3, 0x8a8a84, 12); return k; }
function monolith() { const k = new K(); k.put(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xb8502a, undefined, 0, -2, 0, 0, 0, 0, 160, 48, 60); return k.done(); }
function reefPontoon() { const k = new K();
  k.box(14, 0.6, 8, 0, 0.2, 0, WHITE); k.box(6, 2.6, 4, -2, 0.8, -1, 0x2fa8c8); k.box(7, 0.2, 5, -2, 3.4, -1, WHITE);
  for (const x of [-6, 6]) k.cyl(0.6, 0.6, 1, x, -0.4, 0, 0xffd23f, 10);
  const cols = [0xff6a8a, 0xffa43a, 0xb86aff, 0x3ae0c8];
  for (let i = 0; i < 18; i++) k.sph(0.8 + (i % 3) * 0.4, -12 + (i * 37 % 24), 0.1, 6 + (i * 13 % 10), cols[i % 4], undefined, 1, 0.5, 1, 7);
  k.box(40, 0.1, 30, 0, 0.6, 6, 0x3ad8e8, { op: 0.45, r: 0.1 }); return k.done(); }
function roadTrain() { const k = new K();
  k.box(2.6, 3, 3, 0, 0.8, 8, 0xd8382a); k.box(2.6, 1.2, 2, 0, 0.8, 10.4, 0xd8382a); k.box(2.4, 1, 0.1, 0, 2.6, 9.52, 0x8fd0ff); k.cyl(0.15, 0.15, 3, 1.2, 2, 7, 0xcccccc, 6);
  for (let t = 0; t < 3; t++) { k.box(2.6, 3.2, 9, 0, 1, 1 - t * 10, 0xd8d8dc, { m: 0.6, r: 0.35 }); for (const z of [-2.5, 3]) for (const x of [-1.3, 1.3]) k.put(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateZ(Math.PI / 2), 0x1a1a1a, undefined, x, 0.55, 1 - t * 10 + z); }
  k.put(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateZ(Math.PI / 2), 0x1a1a1a, undefined, 1.3, 0.55, 9.8); k.put(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateZ(Math.PI / 2), 0x1a1a1a, undefined, -1.3, 0.55, 9.8);
  // panneau jaune losange (kangourou stylisé : simple silhouette)
  k.cyl(0.08, 0.08, 2.4, 6, 0, 10, 0x9a9a9a, 4); k.beam(1.4, 1.4, 0.06, 6, 3, 10, 0xffd23f, 0, 0, Math.PI / 4); k.beam(0.5, 0.5, 0.08, 6, 3, 10.02, DARK);
  return k.done(); }

// ---------- Nouvelle-Zélande ----------
function fjordPeak() { const k = new K(); k.put(new THREE.ConeGeometry(50, 130, 6).translate(0, 65, 0), 0x4a5a52, undefined, 0, -2, -20); k.put(new THREE.ConeGeometry(15, 40, 6).translate(0, 108, 0), 0xf4f6fa, undefined, 0, -2, -20);
  k.plane(5, 60, 26, 30, 2, 0xd8f2ff, { op: 0.75, e: 0x6aa8c8 }, -0.5); return k.done(); }
function glacierHut() { const k = glacierK(60); k.box(5, 3, 4, 30, 0, 26, 0xc8322a); k.roof(5.6, 2.2, 4.6, 30, 3, 26, DARK); return k.done(); }
function glacierK(w) { const k = new K(); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 12; i++) k.box(w / 12 + 1, 14 + r() * 12, 20, -w / 2 + (i + 0.5) * w / 12, 0, -r() * 4, [0xb8e2f6, 0x9ad2f0, 0xd8f0fa][i % 3], { r: 0.3 });
  k.box(w + 20, 8, 50, 0, 18, -30, 0xeef6fa); return k; }
function hillHouse() { const k = new K();
  k.put(new THREE.SphereGeometry(16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x5c9a36, undefined, 0, -1, -8, 0, 0, 0, 1, 0.45, 1);
  k.put(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 20).rotateX(Math.PI / 2), 0x2f8a3a, undefined, 0, 1.8, 7.4); k.sph(0.18, 0, 1.8, 7.7, GOLD);
  k.put(new THREE.TorusGeometry(2, 0.3, 6, 20), 0x7a5232, undefined, 0, 1.8, 7.4);
  for (const x of [-4.4, 4.4]) k.put(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 14).rotateX(Math.PI / 2), 0xffe8a0, { e: 0x806020 }, x, 2.2, 6.8);
  k.box(0.2, 1, 3, 3, 0, 10, WOOD); for (let i = 0; i < 6; i++) k.sph(0.4, -6 + i * 1.2, 0.3, 9.5, [0xff6a8a, 0xffd23f, 0xffffff][i % 3], undefined, 1, 1, 1, 6);
  return k.done(); }
// ---------- Islande ----------
function basaltColumns() { const k = new K();
  for (let i = 0; i < 40; i++) { const x = (i % 10) * 2.1 - 10 + ((i / 10 | 0) % 2) * 1.05, z = -(i / 10 | 0) * 1.8, h = 6 + Math.sin(i * 1.7) * 3 + (i / 10 | 0) * 3; k.cyl(1.1, 1.1, h, x, 0, z, [0x2a2a2e, 0x34343a, 0x222226][i % 3], 6); }
  k.box(30, 0.1, 10, 0, 0.05, 8, 0x1a1a1e); return k.done(); }
function bigGeyser() { const k = new K(); k.cyl(4, 5, 0.6, 0, 0, 0, 0x9a948a, 16); k.cyl(2.4, 2.4, 0.2, 0, 0.6, 0, 0x6fd3e8, 16, { e: 0x1a6a80 });
  for (let i = 0; i < 8; i++) k.sph(1.6 + i * 0.7, Math.sin(i) * 0.6, 2 + i * 3.2, Math.cos(i) * 0.6, 0xf4f6fa, { op: 0.7 }, 1, 1.3, 1, 8); return k.done(); }

// ---------- États-Unis ----------
function goldenBridge() { const k = new K(); const R = 0xc0462a, L = 120;
  k.box(L, 1.4, 12, 0, 18, 0, R);
  for (const x of [-34, 34]) { for (const z of [-5, 5]) k.box(3, 60, 3, x, 0, z, R); for (const y of [24, 38, 52]) k.box(3, 2.4, 13, x, y, 0, R); }
  for (const z of [-5.5, 5.5]) { const pts = []; for (let i = 0; i <= 24; i++) { const x = -L / 2 + i * L / 24, d = Math.abs(x) <= 34 ? 60 - 38 * (1 - (x / 34) ** 2) : 60 - (Math.abs(x) - 34) * 1.2; pts.push([x, d]); }
    for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; k.beam(Math.hypot(x1 - x0, y1 - y0), 0.5, 0.5, (x0 + x1) / 2, (y0 + y1) / 2, z, R, 0, 0, Math.atan2(y1 - y0, x1 - x0)); if (i % 2 === 0 && y0 > 20) k.beam(0.12, y0 - 19, 0.12, x0, (y0 + 19) / 2, z, R); } }
  for (const x of [-34, 34]) k.box(8, 18, 16, x, 0, 0, 0x8a8078);
  return k.done(); }
const usStand = () => { const k = new K(); grandstand(k, 56, WHITE, [0x2f4fa8, WHITE, 0xd8382a]); return k.done(); };


// ---------- Détails d'architecture ----------
// rotation d'un point local autour de l'origine du bâtiment (même convention que rotation.y de Three.js)
const rotP = (x, z, ry) => [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
const GLASS_D = 0x1e2836, GLASS_L = 0xffd9a0, FRAME = 0xf4efe4;
/** Fenêtre posée sur une façade (centre bx,bz du bâtiment, ry sa rotation ; lx,ly,lz position locale sur la face, fr = rotation de la face) */
function win(k, bx, bz, ry, lx, ly, lz, fr, w, h, o = {}) {
  const at = (dx, dz) => { const [a, b] = rotP(lx + dx * Math.cos(fr) + dz * Math.sin(fr), lz - dx * Math.sin(fr) + dz * Math.cos(fr), ry); return [bx + a, bz + b]; };
  const R = ry + fr, fc = o.frame ?? FRAME;
  let p = at(0, 0.02); k.put(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.1), fc, { t: 0 }, p[0], ly, p[1], 0, R, 0, 1, 1, 1);
  p = at(0, 0.06); k.put(new THREE.BoxGeometry(w, h, 0.1), o.lit ? GLASS_L : GLASS_D, o.lit ? { e: 0x9a6a30 } : { m: 0.6, r: 0.15 }, p[0], ly, p[1], 0, R, 0);
  p = at(0, 0.16); k.put(new THREE.BoxGeometry(w + 0.5, 0.12, 0.36), fc, { t: 0 }, p[0], ly - h / 2 - 0.1, p[1], 0, R, 0);
  if (o.arch) { p = at(0, 0.05); k.put(new THREE.CylinderGeometry(w / 2, w / 2, 0.12, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), o.lit ? GLASS_L : GLASS_D, o.lit ? { e: 0x9a6a30 } : { m: 0.6, r: 0.15 }, p[0], ly + h / 2, p[1], 0, R, 0); }
  if (w > 0.9 && !o.arch) { p = at(0, 0.12); k.put(new THREE.BoxGeometry(0.08, h, 0.06), fc, { t: 0 }, p[0], ly, p[1], 0, R, 0); k.put(new THREE.BoxGeometry(w, 0.08, 0.06), fc, { t: 0 }, p[0], ly + h * 0.15, p[1], 0, R, 0); }
  if (o.shutter) for (const s of [-1, 1]) { p = at(s * (w / 2 + 0.42), 0.1); k.put(new THREE.BoxGeometry(0.5, h + 0.1, 0.08), o.shutter, { t: KIND.wood }, p[0], ly, p[1], 0, R, 0); }
}
/** Porte (avec encadrement, marche et petite marquise) */
function door(k, bx, bz, ry, lx, lz, fr, w = 1.6, h = 2.6, c = 0x4a2e20, o = {}) {
  const at = (dx, dz) => { const [a, b] = rotP(lx + dx * Math.cos(fr) + dz * Math.sin(fr), lz - dx * Math.sin(fr) + dz * Math.cos(fr), ry); return [bx + a, bz + b]; };
  const R = ry + fr;
  let p = at(0, 0.04); k.put(new THREE.BoxGeometry(w + 0.5, h + 0.35, 0.14).translate(0, (h + 0.35) / 2, 0), o.frame ?? FRAME, { t: 0 }, p[0], 0, p[1], 0, R, 0);
  p = at(0, 0.1); k.put(new THREE.BoxGeometry(w, h, 0.12).translate(0, h / 2, 0), c, { t: KIND.wood }, p[0], 0, p[1], 0, R, 0);
  if (o.arch) { p = at(0, 0.1); k.put(new THREE.CylinderGeometry(w / 2, w / 2, 0.12, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), c, { t: KIND.wood }, p[0], h, p[1], 0, R, 0); }
  p = at(0, 0.5); k.put(new THREE.BoxGeometry(w + 1.2, 0.25, 1.1).translate(0, 0.125, 0), 0x9a948a, { t: KIND.stone }, p[0], 0, p[1], 0, R, 0);
  if (o.canopy) { p = at(0, 0.7); k.put(new THREE.BoxGeometry(w + 1, 0.12, 1.4), o.canopy, {}, p[0], h + 0.5, p[1], -0.15, R, 0); }
}
/** Bâtiment détaillé : socle, corps, fenêtres sur chaque face, corniche, porte, toit */
function bld(k, x, z, w, h, d, wall, o = {}) {
  const ry = o.ry || 0, Y = o.y || 0, fl = o.floors || Math.max(1, Math.round(h / 3.3)), fh = h / fl, ww = o.winW || 1.1, wh = Math.min(o.winH || 1.6, fh * 0.55);
  const P = (lx, lz) => { const [a, b] = rotP(lx, lz, ry); return [x + a, z + b]; };
  let p = P(0, 0);
  k.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), wall, o.wallT !== undefined ? { t: o.wallT } : undefined, p[0], Y, p[1], 0, ry, 0, 1, 1, 1, 'box');
  k.put(new THREE.BoxGeometry(w + 0.3, 0.9, d + 0.3).translate(0, 0.45, 0), o.plinth ?? 0x8a8278, { t: KIND.stone }, p[0], Y, p[1], 0, ry, 0);
  if (o.cornice !== false) k.put(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6).translate(0, 0.22, 0), o.cornice ?? FRAME, { t: 0 }, p[0], Y + h - 0.1, p[1], 0, ry, 0);
  for (let f = 0; f < fl - 1 && o.bands !== false; f++) k.put(new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), o.cornice ?? FRAME, { t: 0 }, p[0], Y + (f + 1) * fh, p[1], 0, ry, 0);
  const faces = [[0, d / 2, 0, w], [0, -d / 2, Math.PI, w], [w / 2, 0, Math.PI / 2, d], [-w / 2, 0, -Math.PI / 2, d]];
  faces.forEach(([lx, lz, fr, len], fi) => {
    const n = Math.max(1, Math.floor(len / (o.winGap || 2.8)));
    for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) {
      const dx = -len / 2 + (i + 0.5) * len / n;
      if (fi === 0 && f === 0 && o.door !== false && !Y && Math.abs(dx) < (len / n) * 0.6) continue;
      win(k, x, z, ry, lx, Y + f * fh + fh * 0.55, lz, fr, ww, wh, { lit: o.lit && ((i * 7 + f * 3 + fi) % 3 !== 0), arch: o.arch, shutter: o.shutter, frame: o.frame });
    }
  });
  if (o.door !== false && !Y) door(k, x, z, ry, 0, d / 2, 0, o.doorW || 1.8, Math.min(fh * 0.8, 3), o.doorC || 0x4a2e20, { arch: o.arch, canopy: o.canopy, frame: o.frame });
  const rc = o.roofC ?? 0x7a3a2a;
  if (o.roof === 'gable') { p = P(0, 0); const along = d >= w; k.roof((along ? w : d) + 0.9, o.roofH || (along ? w : d) * 0.5, (along ? d : w) + 0.9, p[0], Y + h + 0.3, p[1], rc, ry + (along ? 0 : Math.PI / 2)); }
  else if (o.roof === 'hip') { p = P(0, 0); k.put(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0), rc, { t: KIND.tile, flat: 1 }, p[0], Y + h + 0.3, p[1], 0, ry, 0, w + 1, o.roofH || Math.min(w, d) * 0.45, d + 1); }
  else if (o.roof === 'flat' || !o.roof) { p = P(0, 0); k.put(new THREE.BoxGeometry(w + 0.3, 0.9, d + 0.3).translate(0, 0.45, 0), wall, undefined, p[0], Y + h + 0.3, p[1], 0, ry, 0); k.put(new THREE.BoxGeometry(w - 0.6, 0.3, d - 0.6).translate(0, 0.15, 0), 0x5a5652, { t: KIND.stone }, p[0], Y + h + 0.35, p[1], 0, ry, 0); }
  if (o.chimney) { const [cx, cz] = P(w * 0.25, -d * 0.2); k.box(0.9, (o.roofH || w * 0.4) + 1.6, 0.9, cx, Y + h, cz, 0x8a4a3a, { t: KIND.brick }, ry); }
}
/** Rangée de créneaux le long d'un mur */
function crenels(k, x, y, z, len, ry, c, sz = 1) {
  const n = Math.floor(len / (sz * 2)); for (let i = 0; i < n; i++) { const [a, b] = rotP(-len / 2 + (i + 0.5) * len / n, 0, ry); k.box(sz, sz * 1.1, sz * 0.9, x + a, y, z + b, c, undefined, ry); }
}
/** Rangée de colonnes */
function colonnade(k, x0, x1, y, z, h, n, c, r = 0.35) { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1); k.cyl(r * 1.4, r * 1.4, 0.35, x, y, z, c, 12); k.cyl(r, r * 1.1, h - 0.7, x, y + 0.35, z, c, 14); k.box(r * 3, 0.35, r * 3, x, y + h - 0.35, z, c); } }
/** Tour ronde avec fenêtres en meurtrière, créneaux ou toit conique */
function roundTower(k, x, z, r, h, c, roofC, o = {}) {
  k.cyl(r, r * 1.08, h, x, 0, z, c, 24, o.t !== undefined ? { t: o.t } : undefined); k.cyl(r * 1.1, r * 1.1, 0.4, x, h * 0.98, z, FRAME, 24, { t: 0 });
  for (let f = 1; f < Math.max(2, h / 4); f++) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + f * 0.6; win(k, x, z, 0, Math.sin(a) * (r + 0.01), f * 4, Math.cos(a) * (r + 0.01), a, 0.6, 1.3, { lit: o.lit, arch: true, frame: o.frame }); }
  if (roofC) k.cone(r * 1.25, r * 2.4, x, h + 0.3, z, roofC, 24, { t: KIND.tile }); else { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.box(0.8, 1, 0.8, x + Math.cos(a) * r, h + 0.3, z + Math.sin(a) * r, c, undefined, -a); } }
}
/** Petits éléments de vie autour d'un monument : lampadaires, bancs, buissons, pavés */
function plaza(k, w, d, z0 = 0, c = 0xb0a898) {
  k.box(w, 0.12, d, 0, 0, z0, c, { t: KIND.stone });
  for (const s of [-1, 1]) { const x = s * (w / 2 - 1.2); k.cyl(0.09, 0.12, 4, x, 0, z0 + d / 2 - 1, 0x2a2a30, 8, { m: 0.6 }); k.sph(0.35, x, 4.1, z0 + d / 2 - 1, 0xfff0c8, { e: 0xffb860 }); k.box(1.8, 0.45, 0.6, x - s * 2.4, 0, z0 + d / 2 - 1.2, WOOD, { t: KIND.wood }); }
  for (let i = 0; i < 6; i++) k.sph(0.8 + (i % 3) * 0.2, -w / 2 + 1 + (i % 3) * 0.9 + (i > 2 ? w - 3.8 : 0), 0.5, z0 - d / 2 + 1, 0x3f7a30, undefined, 1.2, 0.8, 1.2);
}

function windpumpInto(k, x, z) { const S = 0x9aa0a6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(0.2, 12.4, 0.2, x + sx * 1.2, 6, z + sz * 1.2, S, sz * 0.1, 0, -sx * 0.1, { m: 0.5 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.beam(0.1, 2.6, 0.8, x, 12.6 + Math.sin(a) * 1.4, z + 0.9 + Math.cos(a) * 1.4, S, a, 0, 0, { m: 0.6 }); }
  k.beam(0.15, 0.15, 3, x, 12.6, z - 1, S, 0, 0, 0, { m: 0.5 }); k.plane(1.6, 1.2, x, 12.6, z - 2.6, 0xc8ccd0, {}, Math.PI / 2);
  k.cyl(3, 3, 1.4, x + 4, 0, z + 3, 0x8a8a84, 24); k.cyl(2.8, 2.8, 0.1, x + 4, 1.2, z + 3, 0x4a7a8a, 24, { m: 0.5, r: 0.1 }); }
// ---------- Monuments détaillés ----------
function house(k, x, z, w, h, d, wall, roofC, ry = 0) { bld(k, x, z, w, h, d, wall, { ry, roof: 'gable', roofC, floors: Math.max(1, Math.round(h / 3)), winW: 0.9, winH: 1.2, winGap: 2.2, chimney: true }); }
function lighthouse(k, h, c1, c2) {
  const n = 6, seg = h / n;
  for (let i = 0; i < n; i++) k.cyl(2.6 - (i + 1) * 0.18, 2.6 - i * 0.18, seg, 0, i * seg, 0, i % 2 ? c2 : c1, 24, { t: 1 });
  for (let i = 1; i < n; i++) win(k, 0, 0, 0, 0, i * seg - 0.4, 2.62 - i * 0.18, 0, 0.6, 1, { arch: true });
  k.cyl(2.3, 2.3, 0.35, 0, h, 0, DARK, 24, { m: 0.5 }); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.cyl(0.04, 0.04, 1, Math.cos(a) * 2.2, h + 0.35, Math.sin(a) * 2.2, DARK, 4, { m: 0.6 }); }
  k.cyl(2.2, 2.2, 0.06, 0, h + 1.3, 0, DARK, 24, { m: 0.6 });
  k.cyl(1.25, 1.25, 2.2, 0, h + 0.35, 0, 0xfff2b0, 16, { e: 0xffd66a }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.box(0.08, 2.2, 0.08, Math.cos(a) * 1.28, h + 0.35, Math.sin(a) * 1.28, DARK, { m: 0.6 }); }
  k.cone(1.6, 1.6, 0, h + 2.55, 0, c2 === WHITE ? RED : c2, 24, { m: 0.4 }); k.sph(0.25, 0, h + 4.2, 0, DARK, { m: 0.6 });
  bld(k, 4.6, 2.5, 5, 3.4, 6, WHITE, { roof: 'gable', roofC: RED, floors: 1, ry: Math.PI / 2, winW: 0.9, winH: 1.1, chimney: true });
  k.box(14, 0.1, 10, 1, 0, 2, 0xa8a090, { t: KIND.stone });
}
function staveChurch() { const k = new K(); const W = 0x4a2a1c, R = 0x2a1a14;
  k.box(14, 0.6, 16, 0, 0, 0, 0x8a8278, { t: KIND.stone });
  k.box(9, 6, 12, 0, 0.6, 0, W, { t: KIND.wood }); k.roof(10.4, 5, 13.2, 0, 6.6, 0, R);
  // galerie couverte tout autour
  k.roof(13.6, 2.2, 15.6, 0, 2.6, 0, R); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.cyl(0.14, 0.14, 2, s * 6.4, 0.6, -7 + i * 2.33, W, 8);
  k.box(5.5, 4, 6, 0, 9, 0, W, { t: KIND.wood }); k.roof(6.6, 3.6, 7.2, 0, 13, 0, R);
  k.box(2.6, 3, 2.6, 0, 15.6, 0, W, { t: KIND.wood }); k.put(new THREE.ConeGeometry(2.1, 7, 4).translate(0, 3.5, 0), R, { t: KIND.tile, flat: 1 }, 0, 18.6, 0, 0, Math.PI / 4);
  // têtes de dragon aux pignons
  for (const [y, z, l] of [[11.4, 6.8, 2.6], [16.3, 3.8, 1.8], [11.4, -6.8, 2.6]]) for (const s of [-1, 1]) k.beam(0.25, 0.25, l, s * 0.6, y, z + Math.sign(z) * 0.6, R, Math.sign(z) * 0.7, s * 0.25, 0);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.put(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 14).rotateZ(Math.PI / 2), 0xffd9a0, { e: 0x7a5020 }, s * 4.52, 4.2, -3 + i * 3);
  door(k, 0, 0, 0, 0, 6.6, 0, 1.6, 2.6, 0x2a1a14, { arch: true, frame: 0x6a4a2a });
  for (let i = 0; i < 9; i++) k.box(0.15, 1, 0.15, -8 + i * 2, 0, 9.5, 0x8a7a6a, { t: KIND.wood }); k.box(16, 0.12, 0.1, 0, 0.8, 9.5, 0x8a7a6a, { t: KIND.wood });
  for (const [x, z] of [[-9, -6], [9, -4], [-10, 5]]) pine(k, x, z, 11);
  return k.done(); }
function fjordVillage() { const k = new K(); const cols = [0xa0281e, 0xe8c25a, 0xf2eee6, 0x2f5f8a, 0xa0281e];
  cols.forEach((c, i) => house(k, -14 + i * 7, -(i % 2) * 5, 5, 4.5 + (i % 3), 6, c, DARK));
  k.box(36, 0.4, 3, 0, 0, 5, WOOD, { t: KIND.wood }); for (let i = 0; i < 10; i++) k.cyl(0.18, 0.18, 2, -17 + i * 3.8, -1.6, 6.3, WOOD, 6);
  k.put(new THREE.CylinderGeometry(0.9, 0.5, 6, 10).rotateX(Math.PI / 2).scale(1, 0.55, 1), 0xd8d0c0, {}, 6, 0.2, 8.5); k.cyl(0.08, 0.08, 4, 6, 0.4, 8.5, WOOD, 4);
  for (let i = 0; i < 4; i++) pine(k, -16 + i * 11, -12, 9 + i % 2 * 3); return k.done(); }
function minaret() { const k = new K(); const S = 0xd8c6a2, T = 0xb8a27e;
  plaza(k, 34, 30, 0, 0xc8b890);
  bld(k, 0, -6, 18, 9, 14, S, { arch: true, roof: 'flat', floors: 2, winW: 1, winH: 1.8, frame: 0xe8dcc0, door: true, doorW: 2.4, plinth: T, cornice: T });
  k.cyl(5.6, 5.8, 2, 0, 9.6, -6, S, 28); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; win(k, 0, -6, 0, Math.sin(a) * 5.62, 10.4, Math.cos(a) * 5.62, a, 0.5, 0.9, { arch: true }); }
  k.dome(5.7, 0, 11.6, -6, 0x5a8a7a, { m: 0.3, r: 0.45 }, 1.1); k.cyl(0.25, 0.25, 2.4, 0, 17.6, -6, GOLD, 8, { m: 0.8, r: 0.3 }); k.sph(0.5, 0, 19.6, -6, GOLD, { m: 0.8, r: 0.3 });
  // minaret : trois fûts, deux balcons avec garde-corps, lanterne
  k.box(4.6, 4, 4.6, 10, 0, 2, T, { t: KIND.stone }); k.cyl(1.8, 2, 10, 10, 4, 2, S, 12, { t: KIND.stone });
  for (const y of [14, 22.6]) { k.cyl(2.6, 2.2, 0.6, 10, y, 2, T, 24); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.cyl(0.05, 0.05, 1, 10 + Math.cos(a) * 2.5, y + 0.6, 2 + Math.sin(a) * 2.5, T, 4); } k.cyl(2.55, 2.55, 0.1, 10, y + 1.6, 2, T, 24); }
  k.cyl(1.4, 1.6, 8, 10, 14.6, 2, S, 12, { t: KIND.stone }); k.cyl(0.9, 1, 4, 10, 23.2, 2, S, 12);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; win(k, 10, 2, 0, Math.sin(a) * 1.62, 18, Math.cos(a) * 1.62, a, 0.4, 1.2, { arch: true }); }
  k.cone(1.2, 3.4, 10, 27.2, 2, 0x5a8a7a, 16, { m: 0.3 }); k.sph(0.3, 10, 30.8, 2, GOLD, { m: 0.8 });
  const AW = [0xb83a2a, 0x3a6ab8, 0xe8b23a, 0x3a9a5a];
  for (let i = 0; i < 4; i++) { const x = -9 + i * 4.4; k.box(3.6, 1, 2.2, x, 0, 8, 0x8a6a4a, { t: KIND.wood }); for (let j = 0; j < 5; j++) k.sph(0.3, x - 1.2 + j * 0.6, 1.15, 8, [0xff8a30, 0xe8402a, 0xffd23f, 0x7a3a8a][(i + j) % 4]); for (let j = 0; j < 4; j++) k.beam(0.9, 0.06, 2.8, x - 1.35 + j * 0.9, 2.9, 8.6, j % 2 ? 0xf2e6c8 : AW[i], 0.25, 0, 0, { s: 1, t: 0 }); for (const s of [-1, 1]) k.cyl(0.05, 0.05, 2.9, x + s * 1.7, 0, 9.8, WOOD, 4); }
  palm(k, -15, 4, 9); palm(k, 15, 10, 8, -0.2);
  return k.done(); }
function safariLodge() { const k = new K(); const TH = 0xb8945a;
  k.box(16, 0.8, 9, 0, 0, 0, WOOD, { t: KIND.wood }); for (let i = 0; i < 9; i++) k.cyl(0.08, 0.08, 1, -7.6 + i * 1.9, 0.8, 4.4, WOOD, 6); k.box(16, 0.1, 0.1, 0, 1.75, 4.4, WOOD);
  for (const x of [-6.5, 0, 6.5]) k.cyl(0.25, 0.25, 4, x, 0.8, 3.9, WOOD, 8);
  bld(k, 0, -2, 14, 3.4, 4.2, 0xd8c09a, { roof: 'none', floors: 1, winW: 1.4, winH: 1.6, lit: true, frame: 0x6a4a2a, plinth: WOOD });
  k.cone(10, 4.6, 0, 4.2, 0, TH, 24, { t: KIND.tile });
  for (const [x, z] of [[-13, -4], [13, -3]]) { k.cyl(2.6, 2.7, 2.6, x, 0, z, 0xd8c8a8, 24, { t: 1 }); k.cone(3.4, 3, x, 2.6, z, TH, 24, { t: KIND.tile }); door(k, x, z, 0, 0, 2.7, 0, 1, 2, 0x5a3a2a); win(k, x, z, 0, 2.62, 1.6, 0, Math.PI / 2, 0.7, 0.8, {}); }
  k.cyl(0.4, 0.6, 5, -15, 0, 6, 0x5a3d26, 8); k.put(new THREE.CylinderGeometry(4.4, 3, 1, 16).translate(0, 5.5, 0), 0x5f8a3a, { t: KIND.leaf }, -15, 0, 6, 0, 0, 0, 1, 1, 0.8);
  k.put(new THREE.CylinderGeometry(5, 5, 0.1, 24).scale(1.6, 1, 1), 0x6a7a5a, { m: 0.5, r: 0.1 }, 8, 0.05, 10);
  return k.done(); }
function capeFarm() { const k = new K(); const G = 0x2a5a3a;
  bld(k, 0, 0, 20, 4.2, 7.4, WHITE, { roof: 'gable', roofC: 0x5a5046, roofH: 3.6, floors: 1, winW: 1.2, winH: 1.8, shutter: G, door: false });
  k.box(5.4, 4.6, 0.8, 0, 0, 3.8, WHITE); k.put(new THREE.CylinderGeometry(2.7, 2.7, 0.8, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), WHITE, {}, 0, 4.6, 3.8);
  for (const s of [-1, 1]) k.put(new THREE.CylinderGeometry(0.9, 0.9, 0.8, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), WHITE, {}, s * 2.7, 4.6, 3.8);
  win(k, 0, 3.8, 0, 0, 6.2, 0.42, 0, 0.8, 1.2, { arch: true }); door(k, 0, 4.2, 0, 0, 0, 0, 1.6, 2.6, G, { arch: true });
  for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) k.sph(0.5, -16 + i * 2.9, 0.6, 9 + r * 2.2, 0x4a7a2a, { t: KIND.leaf }, 1.3, 1, 0.7);
  for (let r = 0; r < 6; r++) k.box(34, 0.06, 0.1, 0, 1.1, 9 + r * 2.2, 0x8a7a6a, { t: 0 });
  tree(k, -14, -6, 11, 0x3f7a30); tree(k, 14, -5, 12, 0x3a7030);
  return k.done(); }
function estancia() { const k = new K();
  bld(k, 0, 0, 18, 4, 8, WHITE, { roof: 'gable', roofC: 0xa84a2a, roofH: 2.8, floors: 1, winW: 1.2, winH: 1.7, shutter: 0x3a5a7a, chimney: true });
  for (let i = 0; i < 7; i++) k.cyl(0.2, 0.22, 3.4, -8 + i * 2.66, 0, 5.6, WOOD, 8); k.beam(18.6, 0.25, 2.6, 0, 3.6, 5, 0xa84a2a, 0.12, 0, 0, { t: KIND.tile });
  for (let i = 0; i < 9; i++) k.box(0.2, 1.4, 0.2, -16 + i * 4, 0, 11, WOOD); for (const y of [0.6, 1.2]) k.box(32, 0.12, 0.12, 0, y, 11, WOOD);
  for (const [x, z, c] of [[-10, 15, 0x5a3220], [-5, 17, 0xe8dcc8], [-13, 18, 0x2a1a14]]) { k.sph(1.2, x, 1.9, z, c, {}, 1.3, 0.55, 0.45); k.beam(0.5, 1.6, 0.5, x + 1.5, 2.7, z, c, 0, 0, -0.5); k.box(1, 0.5, 0.45, x + 2.2, 3.2, z, c); for (const dx of [-1, 1]) for (const dz of [-0.25, 0.25]) k.box(0.18, 1.5, 0.18, x + dx, 0, z + dz, c); k.beam(0.15, 1.2, 0.15, x - 1.5, 1.6, z, 0x2a1a14, 0, 0, 0.5); }
  windpumpInto(k, 14, -4); tree(k, -14, -7, 10); tree(k, 12, 8, 8);
  return k.done(); }
function laBoca() { const k = new K(); const cols = [0xe8402a, 0xffd23f, 0x2f8ad8, 0x3ab86a, 0xff8c42, 0x7b61ff];
  for (let i = 0; i < 6; i++) { const x = -15 + i * 6, h = 6.4 + (i % 3) * 1.6;
    bld(k, x, 0, 5.6, h, 6, cols[i], { floors: 2, winW: 1, winH: 1.5, winGap: 2.6, shutter: cols[(i + 3) % 6], roof: 'flat', frame: WHITE, doorC: cols[(i + 2) % 6], bands: false });
    k.box(5.4, 0.15, 1.2, x, h / 2, 3.6, 0x3a3a3a, { m: 0.5 }); for (let j = 0; j < 7; j++) k.cyl(0.03, 0.03, 0.9, x - 2.6 + j * 0.86, h / 2 + 0.15, 4.15, 0x2a2a2a, 4, { m: 0.5 }); k.box(5.4, 0.05, 0.05, x, h / 2 + 1.05, 4.15, 0x2a2a2a, { m: 0.5 }); }
  for (let i = 0; i < 12; i++) k.plane(0.7, 0.5, -16 + i * 2.8, 7.6 - Math.sin(i * 0.9) * 0.3, 5, cols[i % 6]);
  k.box(38, 0.12, 6, 0, 0, 6, 0x8a8478, { t: KIND.stone });
  return k.done(); }
function hacienda() { const k = new K(); const W = 0xe8c89a, T = 0xb85a2a;
  bld(k, 0, -2, 22, 5.2, 8, W, { roof: 'flat', floors: 1, winW: 1.1, winH: 1.8, arch: true, door: false, plinth: 0xa87a5a, cornice: T });
  // arcades
  for (let i = 0; i < 7; i++) { const x = -9 + i * 3; k.box(0.6, 3.6, 0.6, x - 1.2, 0, 2.6, W); } k.box(22, 1.4, 0.6, 0, 3.6, 2.6, W); for (let i = 0; i < 6; i++) k.put(new THREE.CylinderGeometry(1.2, 1.2, 0.6, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x5a3a2a, { t: 0 }, -7.5 + i * 3, 3.6, 2.62);
  k.beam(22.4, 0.25, 4, 0, 5.2, 0.6, T, 0.1, 0, 0, { t: KIND.tile });
  // clocher à arcades
  k.box(4.4, 10, 4.4, 9, 0, -2, W); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; win(k, 9, -2, 0, Math.sin(a) * 2.22, 6.2 + f * 2.6 - (f ? 0 : 0), Math.cos(a) * 2.22, a, 1.2, 1.6, { arch: true }); }
  k.dome(2.2, 9, 10, -2, T, {}, 0.9); k.box(0.15, 1.8, 0.15, 9, 11.9, -2, DARK, { m: 0.6 }); k.box(1, 0.15, 0.15, 9, 13, -2, DARK, { m: 0.6 });
  k.cyl(2.2, 2.4, 0.8, 0, 0, 8, 0xc8a888, 24, { t: KIND.stone }); k.cyl(2, 2, 0.1, 0, 0.7, 8, 0x3a8ab8, 24, { m: 0.5, r: 0.1 }); k.cyl(0.3, 0.4, 1.6, 0, 0.8, 8, 0xc8a888, 12);
  cactus(k, -14, 7, 5); cactus(k, 15, 8, 4); cactus(k, -18, -2, 6); k.box(30, 0.1, 14, 0, 0, 6, 0xc8a87a, { t: KIND.stone });
  return k.done(); }
function mountainHotel() { const k = new K(); const S = 0x9a8e80, R = 0x3a5a4a;
  bld(k, 0, 0, 30, 14, 12, S, { roof: 'gable', roofC: R, roofH: 6, floors: 4, winW: 1.1, winH: 1.6, lit: true, wallT: KIND.stone, chimney: true, canopy: R, doorW: 2.4 });
  bld(k, 0, 3, 9, 20, 9, S, { roof: 'hip', roofC: R, roofH: 9, floors: 6, lit: true, wallT: KIND.stone, door: false });
  for (const x of [-13, 13]) roundTower(k, x, 5, 2.6, 17, S, R, { lit: true, t: KIND.stone });
  for (const x of [-7, 7]) { const [a] = [x]; k.roof(2.4, 2, 2.4, a, 14.2, 6.3, R); win(k, a, 6.4, 0, 0, 15, 0.9, 0, 0.9, 1.1, { lit: true }); }
  pine(k, -20, 6, 12); pine(k, 20, 4, 14); pine(k, -22, -4, 15); plaza(k, 26, 8, 11);
  return k.done(); }
function chateauQuebec() { const k = new K(); const B = 0xa8603a, G = 0x5aa88a;
  bld(k, 0, 0, 26, 16, 12, B, { roof: 'hip', roofC: G, roofH: 8, floors: 5, winW: 1, winH: 1.5, lit: true, wallT: KIND.brick, cornice: 0xd8c8a8, frame: 0xe8dcc8, canopy: G, doorW: 2.4 });
  bld(k, 0, 3, 8, 26, 8, B, { roof: 'hip', roofC: G, roofH: 12, floors: 8, lit: true, wallT: KIND.brick, cornice: 0xd8c8a8, frame: 0xe8dcc8, door: false });
  for (const x of [-12, 12]) roundTower(k, x, 5, 2.6, 20, B, G, { lit: true, t: KIND.brick, frame: 0xe8dcc8 });
  for (const x of [-8, -4, 4, 8]) { k.roof(2.2, 1.8, 2, x, 16.6, 5.4, G); win(k, x, 5.6, 0, 0, 17.4, 0.75, 0, 0.8, 1, { lit: true, frame: 0xe8dcc8 }); }
  for (let i = 0; i < 5; i++) k.box(0.15, 3, 0.15, 0, 38 + i * 0, 3, G);
  plaza(k, 30, 9, 10.5, 0x9a948a);
  return k.done(); }
function fujiPagoda() { const k = new K(); const R = 0xc8322a, T = 0x2a2a30;
  k.box(11, 1, 11, 0, 0, 0, 0x9a948a, { t: KIND.stone }); for (let i = 0; i < 3; i++) k.box(3, 0.33, 1, 0, i * 0.33, 6 + i * -0.3 + 0.6, 0x9a948a, { t: KIND.stone });
  for (let i = 0; i < 5; i++) { const w = 7.6 - i * 1.05, y = 1 + i * 3.8;
    k.box(w * 0.72, 2.8, w * 0.72, 0, y, 0, R, { t: 1 }); for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2; win(k, 0, 0, 0, Math.sin(a) * w * 0.361, y + 1.4, Math.cos(a) * w * 0.361, a, w * 0.25, 1.4, { frame: 0xe8d8b0 }); }
    k.box(w * 0.9, 0.3, w * 0.9, 0, y + 2.8, 0, 0xe8d8b0, { t: 0 });
    k.put(new THREE.ConeGeometry(w * 0.88, 1.4, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.7, 0), T, { t: KIND.tile, flat: 1, s: 1 }, 0, y + 3, 0);
    for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4; k.beam(0.25, 0.25, 1.4, Math.cos(a) * w * 0.6, y + 3.3, Math.sin(a) * w * 0.6, T, 0.6, -a + Math.PI / 2, 0); } }
  k.cyl(0.15, 0.2, 6, 0, 20, 0, GOLD, 8, { m: 0.8, r: 0.3 }); for (let i = 0; i < 6; i++) k.cyl(0.45, 0.45, 0.12, 0, 21 + i * 0.8, 0, GOLD, 16, { m: 0.8, r: 0.3 });
  for (const s of [-1, 1]) { k.box(1, 0.6, 1, s * 4, 0, 8, 0x8a8478, { t: KIND.stone }); k.box(0.6, 1.2, 0.6, s * 4, 0.6, 8, 0x8a8478, { t: KIND.stone }); k.put(new THREE.ConeGeometry(0.9, 0.6, 4).rotateY(Math.PI / 4).translate(0, 0.3, 0), 0x8a8478, { t: KIND.stone, flat: 1 }, s * 4, 1.8, 8); }
  for (const [x, z] of [[-9, -3], [9, -4]]) { k.cyl(0.35, 0.5, 3.4, x, 0, z, 0x4a3028, 8); k.sph(3, x, 5, z, 0xffc0d8, { t: KIND.leaf }, 1.2, 0.75, 1.2); }
  return k.done(); }
function marblePalace() { const k = new K(); const W = 0xf4f0ea, IN = 0x8a7a6a;
  k.box(44, 1.6, 44, 0, 0, 0, 0xe8e2d8, { t: KIND.stone }); for (let i = 0; i < 4; i++) k.box(8, 0.4, 1.2, 0, i * 0.4, 22.6 + i * 0.6 - 1.8, 0xe8e2d8, { t: KIND.stone });
  k.box(24, 15, 24, 0, 1.6, 0, W, { t: KIND.stone });
  // iwans : grandes arches creuses sur chaque face, petites arches de part et d'autre, bandeaux décorés
  for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, [nx, nz] = [Math.sin(a), Math.cos(a)];
    k.put(new THREE.BoxGeometry(9.4, 13, 0.4).translate(0, 6.5, 0), 0xeae4da, { t: 0 }, nx * 12.1, 1.6, nz * 12.1, 0, a, 0);
    k.put(new THREE.BoxGeometry(6.4, 8, 0.3).translate(0, 4, 0), 0x6a6258, { t: 0 }, nx * 12.32, 1.6, nz * 12.32, 0, a, 0);
    k.put(new THREE.CylinderGeometry(3.2, 3.2, 0.3, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x6a6258, { t: 0 }, nx * 12.32, 9.6, nz * 12.32, 0, a, 0);
    for (const s of [-1, 1]) { const [ox, oz] = [Math.cos(a) * s * 8, -Math.sin(a) * s * 8]; for (const y of [3, 9]) win(k, ox + nx * 12, oz + nz * 12, 0, 0, y + 1.6, 0, a, 2, 3, { arch: true, frame: 0xeae4da }); }
    k.put(new THREE.BoxGeometry(24.4, 0.5, 0.3), IN, { t: 0 }, nx * 12.15, 15.8, nz * 12.15, 0, a, 0); }
  k.cyl(7.2, 7.2, 4.4, 0, 16.6, 0, W, 32, { t: KIND.stone }); k.sph(8.4, 0, 24, 0, W, { t: 1 }, 1, 1.15, 1); k.cyl(0.9, 1.6, 1.4, 0, 33.4, 0, W, 16); k.cone(0.5, 5, 0, 34.6, 0, GOLD, 12, { m: 0.8, r: 0.3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.cyl(3, 3, 3, sx * 7.8, 16.6, sz * 7.8, W, 20); k.dome(3.2, sx * 7.8, 19.6, sz * 7.8, W); k.cone(0.25, 2, sx * 7.8, 22.6, sz * 7.8, GOLD, 8, { m: 0.8 });
    const mx = sx * 19.5, mz = sz * 19.5; k.cyl(1.2, 1.5, 26, mx, 1.6, mz, W, 16, { t: KIND.stone });
    for (const y of [9, 17, 25]) { k.cyl(1.9, 1.7, 0.5, mx, 1.6 + y, mz, W, 16); for (let i = 0; i < 8; i++) { const b = i / 8 * Math.PI * 2; k.cyl(0.05, 0.05, 0.8, mx + Math.cos(b) * 1.8, 2.1 + y, mz + Math.sin(b) * 1.8, W, 4); } }
    k.cyl(1.4, 1.4, 2, mx, 27.6, mz, W, 12); k.dome(1.6, mx, 29.6, mz, W); k.cone(0.15, 1.4, mx, 31.2, mz, GOLD, 8, { m: 0.8 }); }
  k.box(4.4, 0.4, 34, 0, 0, 40, 0xd8d2c8, { t: KIND.stone }); k.box(3.2, 0.1, 33, 0, 0.42, 40, 0x3a8ab8, { m: 0.5, r: 0.08 });
  for (let i = 0; i < 6; i++) { for (const s of [-1, 1]) { k.cone(1.1, 5.5, s * 4.6, 0, 26 + i * 5, 0x2f5a34, 16, { t: KIND.leaf }); k.box(2.4, 0.9, 4, s * 8, 0, 26 + i * 5, 0x3f7a30, { t: KIND.leaf }); } k.sph(0.25, 0, 0.9, 26 + i * 5, 0xffffff, { op: 0.6 }, 1, 2, 1); }
  return k.done(); }
function goaChurch() { const k = new K(); const Y = 0xd8b04a;
  bld(k, 0, -6, 12, 10, 16, WHITE, { roof: 'gable', roofC: 0xb85a2a, floors: 2, arch: true, winW: 1, winH: 2.2, door: false, cornice: Y });
  k.box(17, 15, 2.4, 0, 0, 3, WHITE, { t: 1 }); k.box(17.4, 0.5, 2.8, 0, 7.4, 3, Y); k.box(17.4, 0.5, 2.8, 0, 14.8, 3, Y);
  for (const x of [-7.6, -3.2, 3.2, 7.6]) k.box(0.7, 15, 0.4, x, 0, 4.3, Y);
  for (const s of [-1, 1]) { k.box(4.4, 22, 3.4, s * 7.2, 0, 3, WHITE, { t: 1 }); for (const y of [11, 17.5]) win(k, s * 7.2, 3, 0, 0, y, 1.72, 0, 1.4, 2.4, { arch: true, frame: Y }); k.box(4.8, 0.5, 3.8, s * 7.2, 22, 3, Y); k.dome(1.9, s * 7.2, 22.5, 3, WHITE, {}, 1.2); k.box(0.2, 1.6, 0.2, s * 7.2, 24.6, 3, Y); }
  for (const x of [-3.2, 3.2]) win(k, x * 0.6, 3, 0, 0, 10.6, 1.22, 0, 1, 2.2, { arch: true, frame: Y });
  win(k, 0, 3, 0, 0, 11.2, 1.22, 0, 2, 2.6, { arch: true, frame: Y });
  k.put(new THREE.CylinderGeometry(4.4, 4.4, 2.4, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), WHITE, {}, 0, 15.2, 3); k.box(0.3, 2.6, 0.3, 0, 19.4, 3, Y); k.box(1.4, 0.3, 0.3, 0, 20.6, 3, Y);
  door(k, 0, 3, 0, 0, 1.22, 0, 2.6, 4.4, 0x4a2e20, { arch: true, frame: Y });
  for (let i = 0; i < 12; i++) k.box(2.2, 1.2, 0.5, -13 + i * 2.36, 0, 12, WHITE, { t: 1 }); plaza(k, 26, 7, 7.5, 0xc8b8a0);
  palm(k, -15, 4, 10); palm(k, 15, 6, 11, -0.2); palm(k, 17, -6, 9);
  return k.done(); }
function monastery() { const k = new K(); const W = 0xf0ebe0, R = 0x8a2a24;
  k.box(26, 1.2, 16, 0, 0, 0, 0x8a8278, { t: KIND.stone }); for (let i = 0; i < 4; i++) k.box(6, 0.3, 1, 0, i * 0.3, 8.6 - i * 0.4 + 0.4, 0x8a8278, { t: KIND.stone });
  bld(k, 0, -1, 20, 8, 10, W, { floors: 2, roof: 'none', winW: 1, winH: 1.3, frame: 0x2a2a2a, cornice: R, door: true, doorC: R, plinth: 0x8a8278 });
  k.box(20.6, 1.4, 10.6, 0, 8, -1, R, { t: KIND.wood }); for (let i = 0; i < 14; i++) k.box(0.6, 0.6, 0.15, -9 + i * 1.4, 8.4, 4.4, GOLD, { m: 0.7 });
  bld(k, 0, -2, 10, 5, 7, W, { y: 9.4, floors: 1, roof: 'none', winW: 1, winH: 1.3, frame: 0x2a2a2a, door: false, plinth: W });
  k.put(new THREE.BoxGeometry(10.4, 0.8, 7.4).translate(0, 0.4, 0), R, { t: KIND.wood }, 0, 14.4, -2); k.put(new THREE.ConeGeometry(4.2, 2.4, 4).rotateY(Math.PI / 4).translate(0, 1.2, 0), GOLD, { m: 0.8, r: 0.3 }, 0, 15.2, -2, 0, 0, 0, 1.4, 1, 1); k.cone(0.4, 2, 0, 17.6, -2, GOLD, 12, { m: 0.8 });
  // stupa blanc
  k.box(5, 1.6, 5, 15, 1.2, 0, W); k.dome(2.6, 15, 2.8, 0, W, {}, 1.1); k.box(1.6, 1, 1.6, 15, 5.6, 0, W); for (let i = 0; i < 7; i++) k.cyl(0.6 - i * 0.06, 0.6 - i * 0.06, 0.35, 15, 6.6 + i * 0.4, 0, GOLD, 16, { m: 0.8 });
  flagRow(k, -16, 0, 11, 10, 12); flagRow(k, 0, 16, 11, 10, 12); for (const x of [-16, 0, 16]) k.cyl(0.12, 0.12, 11, x, 0, 10, WOOD, 6);
  for (const [x, z] of [[-15, -6], [-18, 2]]) pine(k, x, z, 12);
  return k.done(); }
function lakeChurch() { const k = new K(); const S = 0x9a9080;
  bld(k, 0, 0, 8, 5, 12, S, { roof: 'gable', roofC: 0x4a4a52, floors: 1, arch: true, winW: 0.9, winH: 2, wallT: KIND.stone, door: false });
  k.box(3, 10, 3, 0, 0, 6, S, { t: KIND.stone }); win(k, 0, 6, 0, 0, 7.4, 1.52, 0, 0.8, 1.4, { arch: true });
  k.put(new THREE.ConeGeometry(2.2, 4, 4).rotateY(Math.PI / 4).translate(0, 2, 0), 0x4a4a52, { t: KIND.tile, flat: 1 }, 0, 10, 6); k.box(0.2, 1.6, 0.2, 0, 14, 6, WHITE); k.box(0.9, 0.2, 0.2, 0, 14.9, 6, WHITE);
  door(k, 0, 6, 0, 0, 1.52, 0, 1.4, 2.4, 0x4a2e20, { arch: true });
  k.box(50, 0.2, 30, 0, 0.05, 26, 0x3aa8c8, { m: 0.4, r: 0.08 }); for (let i = 0; i < 9; i++) k.sph(0.5, -9 + i * 1.2, 0.4, 9, [0xb86aff, 0xff8ad8, 0xffd0f0][i % 3], { t: KIND.leaf }, 0.6, 2, 0.6);
  for (let i = 0; i < 8; i++) k.box(0.15, 1, 0.15, -8 + i * 2.3, 0, -8, WOOD, { t: KIND.wood }); k.box(16, 0.1, 0.1, -0.5, 0.8, -8, WOOD);
  return k.done(); }
function icelandChurch() { const k = new K();
  bld(k, 0, 0, 6, 4, 10, WHITE, { roof: 'gable', roofC: 0xc8322a, floors: 1, arch: true, winW: 0.8, winH: 1.5, door: false });
  k.box(2.4, 8, 2.4, 0, 0, 5.4, WHITE, { t: 1 }); win(k, 0, 5.4, 0, 0, 6, 1.22, 0, 0.6, 1, { arch: true }); door(k, 0, 5.4, 0, 0, 1.22, 0, 1.2, 2.2, 0x4a2e20);
  k.put(new THREE.ConeGeometry(1.8, 3.6, 4).rotateY(Math.PI / 4).translate(0, 1.8, 0), 0xc8322a, { t: KIND.tile, flat: 1 }, 0, 8, 5.4); k.box(0.12, 1.2, 0.12, 0, 11.6, 5.4, GOLD);
  for (const x of [-12, -7.4]) { k.box(4, 2.4, 6, x, 0, 2, 0x6a5a4a, { t: KIND.stone }); k.roof(4.8, 2.6, 6.8, x, 2.4, 2, 0x5c8a3a, 0, { t: KIND.leaf }); k.box(4.2, 2.8, 0.2, x, 0, 5.1, WHITE, { t: KIND.wood }); k.roof(4.3, 1.4, 0.2, x, 2.8, 5.1, WHITE, 0, { t: KIND.wood }); door(k, x, 5.2, 0, 0, 0, 0, 1, 1.9, 0xc8322a); }
  for (let i = 0; i < 10; i++) k.box(0.1, 0.9, 0.1, -14 + i * 2.6, 0, 9, 0xf2eee6); k.box(24, 0.08, 0.08, -2, 0.7, 9, 0xf2eee6);
  return k.done(); }
function diner() { const k = new K();
  k.box(16, 4, 7, 0, 0.4, 0, 0xd8dce0, { m: 0.7, r: 0.3 }); k.box(16, 0.4, 7, 0, 0, 0, 0x3a3a3a); k.put(new THREE.CylinderGeometry(3.5, 3.5, 16, 24, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.3, 1), 0xc8ccd0, { m: 0.7, r: 0.3 }, 0, 4.4, 0);
  for (const y of [1.2, 3.6]) k.box(16.2, 0.35, 7.2, 0, y, 0, 0xd8382a, { e: 0x601010 }); for (let i = 0; i < 7; i++) k.box(1.8, 1.6, 0.1, -6.6 + i * 2.2, 1.8, 3.56, GLASS_L, { e: 0x9a6a30 });
  door(k, 0, 0, 0, 7.2, 3.5, 0, 1.4, 2.4, 0xd8dce0, { canopy: 0xd8382a });
  k.cyl(0.25, 0.25, 12, 11, 0, 2, 0x9a9aa4, 8, { m: 0.6 }); k.box(6, 3, 0.6, 11, 12, 2, 0x2fd0ff, { e: 0x1890c0 }); k.box(6.4, 0.4, 0.8, 11, 15, 2, 0xff3c8a, { e: 0xc01870 }); k.box(6.4, 0.4, 0.8, 11, 11.8, 2, 0xff3c8a, { e: 0xc01870 });
  for (const x of [-4, 3]) { k.box(4.2, 1.1, 1.8, x, 0.35, 8, [0x2f8ad8, 0xe8402a][x > 0 ? 1 : 0], { m: 0.5, r: 0.3 }); k.box(2.2, 0.7, 1.7, x - 0.2, 1.45, 8, 0xd8e8f0, { m: 0.6, r: 0.15 }); for (const dx of [-1.4, 1.4]) for (const dz of [-0.9, 0.9]) k.put(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 12).rotateX(Math.PI / 2), 0x1a1a1a, { t: 0 }, x + dx, 0.38, 8 + dz); }
  k.box(3, 0.8, 0.8, -12, 0, 6, 0x9a9aa4, { m: 0.6 }); k.box(0.7, 3, 0.7, -12, 0.8, 6, 0xd8382a); k.box(34, 0.1, 14, 0, 0, 4, 0x4a4a4e, { t: KIND.stone });
  return k.done(); }
function redHuts() { const k = new K();
  for (let i = 0; i < 4; i++) { const x = -12 + i * 8, z = (i % 2) * -5; bld(k, x, z, 5, 3.2, 4.5, 0xa8482a, { roof: 'gable', roofC: 0xc8a05a, roofH: 3, floors: 1, winW: 0.8, winH: 0.9, frame: 0x6a3a22, wallT: 1, door: true, doorC: 0x3a2418, plinth: 0x8a3a22, cornice: false }); }
  k.cyl(0.3, 0.4, 4, 8, 0, 6, WOOD, 8); for (let i = 0; i < 5; i++) k.sph(0.6, -10 + i * 4, 0.4, 7, 0x6a5a3a, {}, 1, 0.5, 1); return k.done(); }
function caravanserai() { const k = new K(); const S = 0xd2b48a;
  k.box(30, 7, 3, 0, 0, -12, S, { t: KIND.stone }); k.box(3, 7, 24, -13.5, 0, 0, S, { t: KIND.stone }); k.box(3, 7, 24, 13.5, 0, 0, S, { t: KIND.stone });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) win(k, s * 15.02, 0, 0, 0, 4, -9 + i * 3.6, s * Math.PI / 2, 1.2, 2, { arch: true, frame: 0xb89a6a });
  k.box(10, 12, 3.4, 0, 0, 12, S, { t: KIND.stone }); k.box(6, 7, 0.2, 0, 0, 13.75, 0x5a3a2a, { t: KIND.wood }); k.put(new THREE.CylinderGeometry(3, 3, 0.2, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x5a3a2a, { t: 0 }, 0, 7, 13.75);
  for (let i = 0; i < 10; i++) k.box(0.6, 0.5, 0.3, -4.5 + i, 12, 13.6, 0x3a6ab8, { t: 0 }); crenels(k, 0, 12, 12, 10, 0, S, 0.8);
  for (const x of [-9, 9]) { k.box(8, 7, 3, x, 0, 12, S, { t: KIND.stone }); for (const dx of [-2, 2]) win(k, x + dx, 13.5, 0, 0, 4, 0.02, 0, 1, 1.8, { arch: true, frame: 0xb89a6a }); crenels(k, x, 7, 12, 8, 0, S, 0.7); }
  for (const x of [-13.5, 13.5]) for (const z of [-12, 12]) { k.cyl(2, 2.2, 9, x, 0, z, S, 16, { t: KIND.stone }); k.dome(2, x, 9, z, 0xb89a6a); }
  for (let i = 0; i < 6; i++) { k.cyl(0.02, 0.02, 1, -10 + i * 4, 8.6, 15, DARK, 4); k.sph(0.6, -10 + i * 4, 8.6, 15, 0xff3a2a, { e: 0xd02010 }, 1, 1.3, 1); }
  for (let i = 0; i < 2; i++) { const x = -18 + i * 3.5; k.box(2.6, 1.2, 0.9, x, 1.8, 18, 0xb8905a); k.sph(0.7, x, 3.2, 18, 0xb8905a, {}, 1.2, 0.8, 1); for (const dx of [-1, 1]) for (const dz of [-0.3, 0.3]) k.box(0.25, 1.9, 0.25, x + dx, 0, 18 + dz, 0xb8905a); }
  return k.done(); }
function observatory() { const k = new K();
  bld(k, 7.5, 0, 6, 3.4, 6, 0xc8ccd6, { roof: 'gable', roofC: DARK, floors: 1, lit: true, ry: Math.PI / 2 });
  k.cyl(6, 6.4, 6, 0, 0, 0, 0xd8dde6, 32, { t: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; win(k, 0, 0, 0, Math.sin(a) * 6.22, 3, Math.cos(a) * 6.22, a, 0.8, 1.2, { lit: true }); }
  k.dome(6.2, 0, 6, 0, 0xeef2f8, { m: 0.5, r: 0.3 }); k.beam(1.6, 0.4, 6.6, 0, 10.4, 2.4, 0x2a3040, -0.95, 0, 0, { m: 0.5 }); k.box(1.4, 6, 0.1, 0, 7, 5.6, 0x1a2030, { m: 0.5 });
  k.cyl(0.15, 0.15, 9, -8, 0, 0, 0x9aa0aa, 8, { m: 0.6 }); k.sph(0.5, -8, 9, 0, 0xff4040, { e: 0xff2020 }); door(k, 0, 0, 0, 0, 6.3, 0, 1.4, 2.4, 0x5a6070);
  return k.done(); }

function pyramidSphinx() { const k = new K(); const S = 0xd6b77c;
  // pyramide en gradins (assises de pierre visibles) avec pointe plus claire
  for (let i = 0; i < 24; i++) { const w = 60 - i * 2.5; k.box(w, 1.5, w, 0, i * 1.5, -18, S, { t: KIND.stone }); }
  k.put(new THREE.ConeGeometry(2.5 * Math.SQRT1_2 * 2, 3, 4).rotateY(Math.PI / 4).translate(0, 1.5, 0), 0xe8d0a0, { t: KIND.stone, flat: 1 }, 0, 36, -18);
  for (let i = 0; i < 13; i++) { const w = 32 - i * 2.5; k.box(w, 1.5, w, 32, i * 1.5, -32, 0xcfae72, { t: KIND.stone }); }
  // sphinx : socle, pattes, corps, poitrail, tête et némès rayé
  const X = -16, Z = 12;
  k.box(9, 1.2, 22, X, 0, Z, 0xc9a56a, { t: KIND.stone });
  k.sph(3, X, 3.4, Z - 4, S, { t: KIND.stone }, 1, 0.9, 2.6); k.box(5.6, 3.4, 5, X, 1.2, Z + 3, S, { t: KIND.stone });
  for (const s of [-1, 1]) { k.box(1.6, 1.3, 8, X + s * 1.9, 1.2, Z + 8.5, S, { t: KIND.stone }); k.sph(0.8, X + s * 1.9, 1.6, Z + 12.4, S, {}, 1, 0.7, 1); }
  k.box(3.6, 3.6, 3.2, X, 4.6, Z + 4.4, S, { t: KIND.stone }); k.box(2.2, 2.6, 0.4, X, 5, Z + 6.1, 0xc9a56a);
  for (let i = 0; i < 6; i++) k.box(4.4 - i * 0.1, 0.32, 3.4, X, 6 + i * 0.4, Z + 4.2, i % 2 ? 0x3a6ab8 : 0xd8b04a, { t: 0 });
  for (const s of [-1, 1]) k.box(1, 3, 1.4, X + s * 2.3, 3.6, Z + 4.8, 0xd8b04a, { t: 0 });
  for (let i = 0; i < 5; i++) k.box(1.6, 1.6, 1.6, X + 8 + i * 0.6, i * 0, Z - 6 + i * 4, 0xc8a870, { t: KIND.stone });
  return k.done(); }
function operaHouse() { const k = new K(); const W = 0xf6f4ee;
  k.box(60, 4, 30, 0, 0, 0, 0xc8a88a, { t: KIND.stone }); for (let i = 0; i < 8; i++) k.box(30, 0.5, 1.4, 0, i * 0.5, 15.6 + (7 - i) * 1.4 - 1, 0xc8a88a, { t: KIND.stone });
  const shell = (x, z, s, back) => { k.put(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI, 0, Math.PI / 2).rotateY(back ? -Math.PI / 2 : Math.PI / 2), W, { t: KIND.tile, s: 1, r: 0.35 }, x, 4, z, back ? 0.25 : -0.25, 0, 0, s * 0.75, s * 1.3, s);
    k.put(new THREE.CircleGeometry(1, 20, 0, Math.PI).rotateY(back ? -Math.PI / 2 : Math.PI / 2), 0x6a5a48, { t: 0, s: 1, e: 0x2a1a08 }, x + (back ? -0.1 : 0.1), 4, z, back ? 0.25 : -0.25, 0, 0, s * 0.75, s * 1.3, s); };
  [[-20, 2, 12], [-10, 2, 15], [1, 2, 12.5]].forEach(([x, z, s]) => { shell(x, z, s, false); shell(x - s * 0.55, z, s * 0.82, true); });
  [[16, -5, 8.5], [23, -4, 6.5]].forEach(([x, z, s]) => { shell(x, z, s, false); shell(x - s * 0.55, z, s * 0.8, true); });
  for (let i = 0; i < 12; i++) k.sph(0.25, -26 + i * 4.8, 4.3, 14.8, 0xfff0c8, { e: 0xffb860 });
  return k.done(); }
function spireTower() { const k = new K(); const S = 0xc8c2b4, F = 0xe0dccf;
  const tiers = [[34, 26, 26, 0], [26, 40, 20, 26], [18, 36, 15, 66], [12, 18, 10, 102]];
  for (const [w, h, d, y] of tiers) bld(k, 0, 0, w, h, d, S, { y, floors: Math.round(h / 3.6), winW: 0.9, winH: 2.2, winGap: 1.9, lit: true, wallT: KIND.stone, cornice: F, roof: 'none', bands: false, door: !y, doorW: 4, canopy: DARK });
  for (const [w, h, d, y] of tiers) for (const sx of [-1, 1]) k.box(0.8, h, 0.8, sx * (w / 2 - 0.2), y, d / 2 + 0.2, F, { t: 0 });
  k.cyl(3, 4, 8, 0, 120, 0, F, 24); for (let i = 0; i < 4; i++) k.cyl(2.6 - i * 0.5, 2.8 - i * 0.5, 3, 0, 128 + i * 3, 0, F, 24); k.cyl(0.4, 0.8, 16, 0, 140, 0, 0xd8d8de, 12, { m: 0.8, r: 0.3 }); k.sph(0.6, 0, 156.4, 0, 0xff3030, { e: 0xff2020 });
  return k.done(); }
function screenTower() { const k = new K();
  bld(k, 0, 0, 16, 44, 16, 0x2a2a36, { floors: 12, winW: 1.6, winH: 2, winGap: 2.4, lit: true, cornice: 0x4a4a5a, frame: 0x5a5a6a, roof: 'flat', canopy: 0xff3cc8, doorW: 3 });
  k.box(14, 16, 0.6, 0, 20, 8.3, 0x30d8ff, { e: 0x18a0d8 }); for (let i = 0; i < 8; i++) k.box(14, 0.2, 0.62, 0, 20 + i * 2, 8.32, 0x1a5a8a, { t: 0 });
  k.box(0.6, 12, 10, 8.3, 28, 0, 0xff3cc8, { e: 0xc01890 }); k.box(0.6, 6, 10, -8.3, 8, 0, 0xffd23f, { e: 0xa08010 });
  for (let i = 0; i < 4; i++) k.box(16.4, 0.4, 16.4, 0, 6 + i * 10, 0, 0xffd23f, { e: 0xa08010 });
  k.cyl(0.2, 0.2, 8, 5, 44.6, 5, 0x9a9aa4, 6, { m: 0.6 }); k.sph(0.4, 5, 52.6, 5, 0xff3030, { e: 0xff2020 });
  return k.done(); }
function greatWall() { const k = new K(); const S = 0x9a8e7a;
  for (let i = 0; i < 14; i++) { const x = -42 + i * 6.5, y = Math.sin(i * 0.5) * 3 + 3; k.box(6.6, 6 + y, 5, x, 0, 0, S, { t: KIND.stone }); k.box(6.6, 0.3, 4.2, x, 6 + y, 0, 0x8a7e6a, { t: KIND.stone }); for (const s of [-1, 1]) crenels(k, x, 6 + y, s * 2.2, 6.6, 0, 0x8a7e6a, 0.8); }
  for (const x of [-30, 0, 30]) { bld(k, x, 0, 9, 13, 9, 0x8a7e6a, { floors: 2, arch: true, winW: 1.2, winH: 1.6, wallT: KIND.stone, roof: 'none', door: x === 0, doorC: 0x5a2a1a, arch: true, plinth: 0x7a6e5a, cornice: 0x7a6e5a });
    if (x === 0) { k.box(10, 0.6, 10, x, 13, 0, 0xb8322a, { t: KIND.wood }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(0.25, 0.25, 3, x + sx * 4, 13.6, sz * 4, 0xb8322a, 8); k.put(new THREE.ConeGeometry(8.4, 3.4, 4, 1).rotateY(Math.PI / 4).translate(0, 1.7, 0), 0x2a4a3a, { t: KIND.tile, flat: 1 }, x, 16.6, 0); }
    else crenels(k, x, 13, 4.2, 9, 0, 0x8a7e6a, 0.9), crenels(k, x, 13, -4.2, 9, 0, 0x8a7e6a, 0.9); }
  return k.done(); }
function beachKiosk() { const k = new K();
  bld(k, 0, 0, 6, 3, 4.4, 0x2fa8a0, { floors: 1, winW: 1.6, winH: 1.2, frame: WHITE, roof: 'none', door: false, plinth: WHITE, cornice: WHITE });
  k.beam(8, 0.25, 6.4, 0, 3.6, 0.6, 0xffd23f, 0.1, 0, 0, { t: 0 }); k.box(5.6, 1.1, 0.8, 0, 0, 2.7, WHITE); for (let i = 0; i < 4; i++) k.cyl(0.25, 0.2, 0.8, -2 + i * 1.3, 0, 4, 0xd8382a, 10);
  for (let i = 0; i < 22; i++) for (let j = 0; j < 3; j++) k.box(1.6, 0.06, 1, -18 + i * 1.65, 0, 6 + j * 1 + Math.sin(i * 0.8 + j) * 0.5, (i + j) % 2 ? DARK : WHITE, { t: 0 });
  palm(k, -8, -2, 10); palm(k, 8, -1, 11, -0.2); palm(k, 13, 3, 8);
  for (const x of [-12, 12]) { k.cyl(0.05, 0.05, 2.4, x, 0, 9, 0xdddddd, 4); k.cone(1.6, 0.6, x, 2.4, 9, x < 0 ? 0xff4f6d : 0x3ec1d3, 16, { t: 0, s: 1 }); }
  return k.done(); }
function gasTotem() { const k = new K();
  bld(k, 0, -5, 12, 4, 6, WHITE, { floors: 1, winW: 2, winH: 1.8, lit: true, roof: 'flat', canopy: RED, frame: 0xd8d8de });
  k.box(16, 0.8, 10, 0, 4.8, 3, RED, { t: 0 }); k.box(16.2, 0.25, 10.2, 0, 4.6, 3, WHITE, { e: 0x8a8a8a }); for (const x of [-6, 6]) for (const z of [0, 6]) k.cyl(0.3, 0.3, 4.8, x, 0, z, 0xcccccc, 10, { m: 0.6 });
  for (const x of [-2.5, 2.5]) { k.box(1.2, 0.3, 4, x, 0, 3, 0x8a8a84, { t: KIND.stone }); k.box(0.9, 1.9, 0.7, x, 0.3, 3, RED); k.box(0.7, 0.5, 0.05, x, 1.6, 3.37, 0x1a2030, { e: 0x30d860 }); }
  const cols = [0xb83a2a, 0x2a4a7a, 0xe8b23a, 0x2a2a2a, 0x3a8a5a];
  for (let i = 0; i < 5; i++) { k.cyl(1, 1.05, 2.2, 13, i * 2.2, 2, cols[i], 16, { t: KIND.wood }); for (const s of [-0.4, 0.4]) k.sph(0.22, 13 + s, i * 2.2 + 1.4, 2.95, WHITE); k.box(1.2, 0.3, 0.2, 13, i * 2.2 + 0.7, 3, DARK); }
  k.put(new THREE.BoxGeometry(7, 0.5, 1.4), cols[2], { t: KIND.wood }, 13, 11.4, 2, 0, 0, 0.12); k.put(new THREE.BoxGeometry(7, 0.5, 1.4), cols[2], { t: KIND.wood }, 13, 11.4, 2, 0, 0, -0.12); k.sph(1.1, 13, 12.6, 2, cols[0], {}, 1, 0.8, 1);
  pine(k, -12, -6, 12); pine(k, -16, 2, 10);
  return k.done(); }
function pearlTowerK(k, P) {
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.beam(1.4, 36, 1.4, Math.cos(a) * 3.4, 18, Math.sin(a) * 3.4, 0xc8ccd6, Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1, { t: 1 }); }
  k.cyl(1.4, 2, 90, 0, 0, 0, 0xc8ccd6, 16, { t: 1 }); for (let i = 0; i < 3; i++) k.cyl(1.1, 1.1, 54, Math.cos(i * 2.1) * 1.6, 30, Math.sin(i * 2.1) * 1.6, 0xd8dce4, 12);
  k.sph(9, 0, 28, 0, P, { m: 0.5, r: 0.25, e: 0x40102a }); k.sph(6, 0, 66, 0, P, { m: 0.5, r: 0.25, e: 0x40102a }); k.sph(2.4, 0, 82, 0, P, { e: 0x40102a });
  for (const [y, r] of [[28, 9.05], [66, 6.05]]) for (let i = -2; i <= 2; i++) { const rr = Math.sqrt(r * r - (i * 1.6) ** 2); k.put(new THREE.TorusGeometry(rr, 0.12, 6, 40), 0xffe8f4, { e: 0xff80c0 }, 0, y + i * 1.6, 0, Math.PI / 2); }
  k.cyl(0.4, 0.6, 18, 0, 90, 0, 0xc8ccd6, 12); for (let i = 0; i < 5; i++) k.sph(1.6, 0, 14 + i * 2.5, 0, 0xffe8f4, { e: 0xff60b0 }, 1, 0.3, 1);
  k.sph(0.5, 0, 108.4, 0, 0xff3030, { e: 0xff2020 });
  return k.done(); }
function toriiSakura() { const k = new K(); const R = 0xd8382a;
  for (const x of [-4, 4]) { k.cyl(0.55, 0.6, 9, x, 0, 0, R, 20); k.cyl(0.75, 0.75, 0.6, x, 0, 0, DARK, 20); }
  k.put(new THREE.BoxGeometry(13, 0.9, 1.1), DARK, { t: KIND.wood }, 0, 9.5, 0, 0, 0, 0); for (const s of [-1, 1]) k.beam(1.6, 0.9, 1.1, s * 6.8, 9.75, 0, DARK, 0, 0, s * 0.25);
  k.beam(11.6, 0.7, 0.8, 0, 8.6, 0, R); k.beam(10, 0.55, 0.6, 0, 7.2, 0, R); k.box(0.5, 1.4, 0.4, 0, 7.5, 0.1, R); k.box(1, 1.2, 0.2, 0, 7.6, 0.35, DARK);
  for (let i = 0; i < 10; i++) k.box(2.2, 0.15, 1.4, 0, 0, 3 + i * 1.8, 0x9a948a, { t: KIND.stone });
  for (const s of [-1, 1]) { k.box(0.8, 0.6, 0.8, s * 3.4, 0, 8, 0x8a8478, { t: KIND.stone }); k.cyl(0.25, 0.3, 1.2, s * 3.4, 0.6, 8, 0x8a8478, 10); k.box(1, 0.8, 1, s * 3.4, 1.8, 8, 0x8a8478, { t: KIND.stone }); k.put(new THREE.ConeGeometry(1, 0.6, 4).rotateY(Math.PI / 4).translate(0, 0.3, 0), 0x8a8478, { t: KIND.stone, flat: 1 }, s * 3.4, 2.6, 8); }
  for (const [x, z, s] of [[-10, -4, 1.2], [10, -3, 1.4], [-14, 4, 1], [13, 6, 1.1]]) { k.cyl(0.35 * s, 0.6 * s, 4 * s, x, 0, z, 0x4a3028, 10, { t: KIND.wood }); for (let j = 0; j < 4; j++) k.sph(2.2 * s, x + Math.cos(j * 1.7) * 1.8 * s, (5 + (j % 2)) * s, z + Math.sin(j * 1.7) * 1.4 * s, j % 2 ? 0xffd6e6 : 0xffb8d0, { t: KIND.leaf }, 1.1, 0.75, 1.1); }
  return k.done(); }

// Carte → monuments. far : posé loin du circuit (montagnes, ponts géants), tourné vers le centre
const P = (build, far = 0, sea = false) => ({ build, far, sea });
export const PROC_LANDMARKS = {
  givre: [P(staveChurch)], cristal: [P(stiltCabin)], fjord: [P(fjordVillage)], w_aurore_boreale: [P(observatory)], l_route_du_cap_nord: [P(globeMonument)],
  pyramides: [P(pyramidSphinx, 40)], w_delta_du_nil: [P(felucca)], w_dunes_du_sinai: [P(bedouinCamp)], w_bazar_du_caire: [P(minaret)], l_traversee_du_desert: [P(camels)],
  w_allee_des_baobabs: [P(baobabs)], w_foret_des_lemuriens: [P(rainforestTree)], w_tsingy_de_pierre: [P(tsingy)], w_plages_de_nosy_be: [P(paillote)], l_grand_raid_de_l_ile_rouge: [P(redHuts)],
  w_cap_des_tempetes: [P(capeLighthouse)], w_piste_du_safari: [P(safariLodge)], w_montagne_de_la_table: [P(tableMountain, 200)], w_route_des_vins: [P(capeFarm)], l_boucle_du_karoo: [P(windpump)],
  w_copacabana: [P(beachKiosk)], carnaval: [P(carnivalFloat)], w_chutes_d_iguacu: [P(iguacu)], w_christ_du_corcovado: [P(corcovado, 160)], l_circuit_de_l_amazonie: [P(amazonTree)],
  w_pampa_infinie: [P(estancia)], w_tango_de_buenos_aires: [P(laBoca)], w_patagonie: [P(granitePeaks, 180)], w_glaciers_du_sud: [P(() => glacierFront(), 60)], l_route_des_andes: [P(andesChrist), P(andesPeak, 120)],
  w_dia_de_los_muertos: [P(calaveraAltar)], w_lagon_de_cancun: [P(palapa)], l_carrera_del_sol: [P(hacienda)],
  w_rocheuses: [P(mountainHotel)], w_chutes_du_niagara: [P(horseshoeFalls, 30)], w_vieux_quebec: [P(chateauQuebec)], w_toundra_polaire: [P(inukshuk)], l_transcanadienne: [P(gasTotem)],
  w_mont_fuji: [P(fujiPagoda), P(fuji, 260)], w_cerisiers_de_kyoto: [P(toriiSakura)], w_carrefour_de_tokyo: [P(screenTower)], l_grand_ring_de_honshu: [P(honshuStand)],
  w_grande_muraille: [P(greatWall)], w_rizieres_en_terrasses: [P(ricePavilion)], w_shanghai_de_nuit: [P(pearlTower)], w_pics_de_guilin: [P(karstPeaks, 160)], l_route_de_la_soie: [P(caravanserai)],
  w_palais_de_marbre: [P(marblePalace)], w_bazar_de_delhi: [P(rickshawStalls)], w_plages_de_goa: [P(goaChurch)], w_contreforts_de_l_himalaya: [P(monastery)], l_grand_trunk_road: [P(decoratedTruck)],
  w_outback_rouge: [P(outbackWindmill)], w_rocher_sacre: [P(monolith, 220)], w_baie_de_sydney: [P(operaHouse, 20, true)], w_grande_barriere: [P(reefPontoon)], l_nullarbor_infini: [P(roadTrain)],
  w_fjords_du_sud: [P(fjordPeak, 150)], w_glaciers_bleus: [P(glacierHut, 40)], w_collines_vertes: [P(hillHouse)], l_alpes_du_sud: [P(lakeChurch)],
  w_geysers: [P(bigGeyser)], w_plages_noires: [P(basaltColumns)], l_route_circulaire: [P(icelandChurch)],
  w_route_66: [P(diner)], w_golden_gate: [P(goldenBridge, 60, true)], w_manhattan: [P(spireTower)], l_grand_prix_d_amerique: [P(usStand)],
};
export const procLandmarksFor = (id) => PROC_LANDMARKS[id] || PROC_LANDMARKS[String(id).replace(/_inv$/, '')] || [];
