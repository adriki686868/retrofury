// Monuments faits en code (sans Meshy) pour les pays du Tour sans modèle 3D : un par carte.
// Chaque monument est construit en mètres, posé sur y = 0, façade vers +Z (tournée vers la route),
// puis toutes ses pièces sont fusionnées par matériau (quelques appels de dessin seulement).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MATS = new Map();
function M(c, o = {}) {
  const op = o.op || 1, k = [c, o.e || 0, o.m || 0, op, o.r ?? 0.85, o.s ? 1 : 0].join('|');
  let m = MATS.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, metalness: o.m || 0, flatShading: true,
      emissive: o.e || 0, emissiveIntensity: o.e ? 1.6 : 0, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: o.s ? THREE.DoubleSide : THREE.FrontSide });
    m.userData.shared = true; MATS.set(k, m);
  }
  return m;
}

// Petit atelier de construction : chaque pièce est une géométrie placée, regroupée par matériau
class K {
  constructor() { this.parts = new Map(); }
  put(geo, c, o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = M(c, o);
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m).push(geo.index ? geo.toNonIndexed() : geo);
    return this;
  }
  box(w, h, d, x, y, z, c, o, ry = 0) { return this.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, o, x, y, z, 0, ry); }
  cyl(rt, rb, h, x, y, z, c, seg = 10, o) { return this.put(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0), c, o, x, y, z); }
  cone(r, h, x, y, z, c, seg = 10, o) { return this.put(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), c, o, x, y, z); }
  sph(r, x, y, z, c, o, sx = 1, sy = 1, sz = 1, seg = 12) { return this.put(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6 | 0)), c, o, x, y, z, 0, 0, 0, sx, sy, sz); }
  dome(r, x, y, z, c, o, sy = 1) { return this.put(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, o, x, y, z, 0, 0, 0, 1, sy, 1); }
  // toit à deux pans : prisme triangulaire (largeur w, hauteur h, longueur d le long de Z)
  roof(w, h, d, x, y, z, c, ry = 0, o) { return this.put(new THREE.CylinderGeometry(1, 1, d, 3, 1).rotateX(-Math.PI / 2).rotateZ(0).scale(w / 1.732, h / 1.5, 1).translate(0, h / 3, 0), c, o, x, y, z, 0, ry); }
  // pièce inclinée ou tournée librement
  beam(w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0, o) { return this.put(new THREE.BoxGeometry(w, h, d), c, o, x, y, z, rx, ry, rz); }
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
function house(k, x, z, w, h, d, wall, roofC, ry = 0) { k.box(w, h, d, x, 0, z, wall, undefined, ry); k.roof(w + 0.6, w * 0.45, d + 0.6, x, h, z, roofC, ry); }
function lighthouse(k, h, c1, c2) {
  const n = 6, seg = h / n;
  for (let i = 0; i < n; i++) k.cyl(2.6 - (i + 1) * 0.18, 2.6 - i * 0.18, seg, 0, i * seg, 0, i % 2 ? c2 : c1, 14);
  k.cyl(1.9, 1.9, 0.4, 0, h, 0, DARK, 14); k.cyl(1.2, 1.2, 2.2, 0, h + 0.4, 0, 0xfff2b0, 12, { e: 0xffd66a }); k.cone(1.6, 1.6, 0, h + 2.6, 0, c2 === WHITE ? RED : c2, 12);
  k.box(4, 3, 5, 3.8, 0, 2, WHITE); k.roof(4.6, 1.6, 5.4, 3.8, 3, 2, RED);
}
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
function staveChurch() { const k = new K(); const W = 0x4a2a1c;
  k.box(9, 6, 12, 0, 0, 0, W); k.roof(10, 5, 13, 0, 6, 0, 0x2a1a14);
  k.box(5.5, 4, 6, 0, 8.5, 0, W); k.roof(6.4, 3.6, 7, 0, 12.5, 0, 0x2a1a14);
  k.box(2.6, 3, 2.6, 0, 15.2, 0, W); k.cone(2, 6, 0, 18.2, 0, 0x2a1a14, 4);
  for (const s of [-1, 1]) k.beam(0.3, 0.3, 2.4, 3.6 * s, 11.6, 6.6, 0x2a1a14, 0.6, 0, 0);
  k.box(2, 3, 0.3, 0, 0, 6.1, 0x2a1a14); return k.done(); }
function stiltCabin() { const k = new K();
  for (const x of [-3, 3]) for (const z of [-2.5, 2.5]) k.cyl(0.25, 0.25, 3, x, -0.5, z, WOOD, 6);
  k.box(8, 0.4, 7, 0, 2.4, 0, WOOD); k.box(6.5, 3.4, 5.4, 0, 2.8, 0, 0xa0281e); k.roof(7.2, 2.6, 6.2, 0, 6.2, 0, DARK);
  k.box(1, 1, 0.1, -1.8, 4, 2.72, WHITE); k.box(1, 1, 0.1, 1.8, 4, 2.72, WHITE); k.box(1.2, 2.2, 0.1, 0, 2.8, 2.72, WHITE);
  k.beam(1.2, 0.3, 9, 0, 2.4, 7, WOOD); k.beam(1.2, 0.4, 3.2, 3.2, 0.1, 5.5, WHITE, 0, 0.3); return k.done(); }
function fjordVillage() { const k = new K(); const cols = [0xa0281e, 0xe8c25a, 0xf2eee6, 0x2f5f8a, 0xa0281e];
  cols.forEach((c, i) => house(k, -14 + i * 7, -(i % 2) * 5, 5, 4.5 + (i % 3), 6, c, DARK));
  k.box(36, 0.4, 3, 0, 0, 5, WOOD); for (let i = 0; i < 4; i++) pine(k, -16 + i * 11, -12, 9 + i % 2 * 3); return k.done(); }
function observatory() { const k = new K();
  k.cyl(6, 6.5, 6, 0, 0, 0, 0xd8dde6, 16); k.dome(6.2, 0, 6, 0, 0xeef2f8, { m: 0.4, r: 0.35 });
  k.beam(1.4, 0.2, 6.5, 0, 9.4, 2.6, 0x2a3040, -0.9); k.box(5, 3, 5, 7, 0, 0, 0xc8ccd6); k.roof(5.6, 1.8, 5.6, 7, 3, 0, DARK);
  k.cyl(0.15, 0.15, 9, -7, 0, 0, 0x9aa0aa, 6); k.sph(0.5, -7, 9, 0, 0xff4040, { e: 0xff2020 }); return k.done(); }
function globeMonument() { const k = new K(); const steel = 0x9ca4ae;
  k.cyl(3.5, 4, 2, 0, 0, 0, 0x5a5a60, 16); k.cyl(0.6, 0.8, 3, 0, 2, 0, steel, 10);
  for (let i = 0; i < 6; i++) k.put(new THREE.TorusGeometry(4, 0.16, 6, 28), steel, { m: 0.8, r: 0.35 }, 0, 9, 0, 0, i * Math.PI / 6, 0);
  for (let i = -2; i <= 2; i++) { const r = Math.sqrt(16 - (i * 1.4) ** 2); k.put(new THREE.TorusGeometry(r, 0.12, 6, 28), steel, { m: 0.8, r: 0.35 }, 0, 9 + i * 1.4, 0, Math.PI / 2); }
  return k.done(); }

// ---------- Égypte ----------
function pyramidSphinx() { const k = new K(); const S = 0xd6b77c;
  k.put(new THREE.ConeGeometry(30, 36, 4).translate(0, 18, 0), S, undefined, 0, 0, -18, 0, Math.PI / 4);
  k.put(new THREE.ConeGeometry(16, 19, 4).translate(0, 9.5, 0), 0xcfae72, undefined, 30, 0, -30, 0, Math.PI / 4);
  // sphinx : corps couché, tête et coiffe
  k.box(5, 4, 14, -14, 0, 12, S); k.box(4.5, 4.2, 4, -14, 3, 19, S); k.box(5.2, 3, 3, -14, 4.6, 18.6, 0xc9a56a);
  k.box(1.4, 1.2, 6, -16, 0, 22, S); k.box(1.4, 1.2, 6, -12, 0, 22, S); return k.done(); }
function felucca() { const k = new K();
  k.put(new THREE.CylinderGeometry(1.4, 0.9, 10, 8, 1).rotateX(Math.PI / 2).scale(1, 0.6, 1), 0x8a5a32, undefined, 0, 0.6, 0);
  k.cyl(0.15, 0.15, 11, 0, 0.8, 1, WOOD, 6);
  k.tri([0, 12, 1.2], [0, 1.8, -4.5], [0, 1.8, 4], WHITE);
  k.box(30, 0.2, 22, 0, -0.3, 0, 0x3a7a8a, { r: 0.15 });
  palm(k, -9, -7, 10); palm(k, 9, -6, 8, -0.2); palm(k, 12, 4, 9); return k.done(); }
function bedouinCamp() { const k = new K(); const cols = [0x3a2a24, 0x6a4a34, 0x2a2220];
  cols.forEach((c, i) => { const x = (i - 1) * 11; k.box(8, 2.4, 6, x, 0, -i * 2, c); k.roof(9, 2, 6.6, x, 2.4, -i * 2, c, Math.PI / 2); });
  k.box(4, 0.1, 3, 0, 0.05, 6, 0xb83a2a); k.cyl(0.8, 1, 0.3, 4, 0, 6, ROCK, 8); k.sph(0.6, 4, 0.5, 6, 0xff8a30, { e: 0xff5a10 }); palm(k, -16, 4, 8); return k.done(); }
function minaret() { const k = new K(); const S = 0xd8c6a2;
  k.box(18, 9, 14, 0, 0, -6, S); k.dome(5.5, 0, 9, -6, 0xcab48a); k.cyl(0.3, 0.3, 2, 0, 14.4, -6, GOLD, 6);
  k.cyl(1.8, 2, 14, 10, 0, 2, S, 8); k.cyl(2.6, 2.6, 0.6, 10, 14, 2, 0xb8a27e, 8); k.cyl(1.4, 1.6, 8, 10, 14.6, 2, S, 8);
  k.cyl(2, 2, 0.5, 10, 22.6, 2, 0xb8a27e, 8); k.cyl(0.9, 1, 4, 10, 23.1, 2, S, 8); k.cone(1.2, 3, 10, 27.1, 2, 0x5a7a6a, 8);
  for (let i = 0; i < 4; i++) { k.box(3, 2.4, 2.4, -8 + i * 4, 0, 6, [0xb83a2a, 0x3a6ab8, 0xe8b23a, 0x3a9a5a][i]); k.box(3.4, 0.2, 3.2, -8 + i * 4, 2.6, 6.4, 0xf2e6c8); }
  return k.done(); }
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
function redHuts() { const k = new K();
  for (let i = 0; i < 4; i++) { const x = -12 + i * 8, z = (i % 2) * -5; k.box(5, 3.4, 4.5, x, 0, z, 0xa8482a); k.roof(5.8, 3, 5.2, x, 3.4, z, 0xc8a05a); k.box(1, 1.9, 0.1, x, 0, z + 2.28, 0x3a2418); }
  k.cyl(0.3, 0.4, 4, 8, 0, 6, WOOD, 6); return k.done(); }

// ---------- Afrique du Sud ----------
const capeLighthouse = () => { const k = new K(); lighthouse(k, 18, RED, WHITE); return k.done(); };
function safariLodge() { const k = new K();
  k.box(14, 0.8, 8, 0, 0, 0, WOOD); for (const x of [-6, 0, 6]) k.cyl(0.25, 0.25, 4, x, 0.8, 3.6, WOOD, 6);
  k.box(14, 3.2, 4, 0, 0.8, -2, 0xd8c09a); k.cone(9.5, 4.5, 0, 4, 0, 0xb8945a, 8);
  k.cyl(0.4, 0.6, 5, -14, 0, 4, 0x5a3d26, 6); k.put(new THREE.CylinderGeometry(4, 3, 1, 8).translate(0, 5.5, 0), 0x5f8a3a, undefined, -14, 0, 4, 0, 0, 0, 1, 1, 0.8);
  return k.done(); }
function tableMountain() { const k = new K(); k.cyl(110, 150, 70, 0, 0, 0, 0x7a7e6a, 12); k.cyl(108, 110, 4, 0, 70, 0, 0x8a8e78, 12); k.put(new THREE.ConeGeometry(36, 60, 7).translate(0, 30, 0), 0x6e7262, undefined, 150, 0, 30); return k.done(); }
function capeFarm() { const k = new K();
  k.box(20, 4, 7, 0, 0, 0, WHITE); k.roof(20.6, 3.4, 7.6, 0, 4, 0, 0x4a4036, Math.PI / 2);
  // pignon arrondi du Cap au centre
  k.box(5, 4.4, 0.6, 0, 4, 3.6, WHITE); k.put(new THREE.CylinderGeometry(2.5, 2.5, 0.6, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), WHITE, undefined, 0, 8.4, 3.6);
  k.box(1.5, 2.6, 0.1, 0, 0, 3.56, 0x2a5a3a); for (const x of [-6, -3, 3, 6]) k.box(1.2, 1.6, 0.1, x, 1.4, 3.56, 0x2a5a3a);
  return k.done(); }
function windpump() { const k = new K(); const S = 0x9aa0a6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(0.2, 12.4, 0.2, sx * 1.2, 6, sz * 1.2, S, sz * 0.1, 0, -sx * 0.1);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.beam(0.1, 2.6, 0.8, 0, 12.6 + Math.sin(a) * 1.4, 0.9 + Math.cos(a) * 1.4, S, a, 0, 0, { m: 0.6 }); }
  k.beam(0.15, 0.15, 3, 0, 12.6, -1, S); k.plane(1.6, 1.2, 0, 12.6, -2.6, 0xc8ccd0, {}, Math.PI / 2);
  k.cyl(3, 3, 1.4, 4, 0, 3, 0x8a8a84, 12); k.cyl(2.8, 2.8, 0.1, 4, 1.2, 3, 0x4a7a8a); return k.done(); }

// ---------- Brésil ----------
function beachKiosk() { const k = new K();
  k.box(5, 2.8, 4, 0, 0, 0, 0x2fa8a0); k.box(6, 0.3, 5, 0, 2.8, 0, WHITE); k.box(5.2, 1, 0.2, 0, 1.2, 2.05, 0xffd23f);
  // trottoir ondulé noir et blanc
  for (let i = 0; i < 14; i++) k.box(3, 0.08, 2, -18 + i * 3, 0, 6 + Math.sin(i * 1.2) * 0.6, i % 2 ? DARK : WHITE);
  palm(k, -8, -2, 10); palm(k, 8, -1, 11, -0.2); palm(k, 13, 3, 8); return k.done(); }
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
function estancia() { const k = new K();
  k.box(18, 4, 8, 0, 0, 0, WHITE); k.roof(18.6, 2.8, 8.8, 0, 4, 0, 0xa84a2a, Math.PI / 2);
  for (let i = 0; i < 6; i++) k.cyl(0.25, 0.25, 3.4, -7.5 + i * 3, 0, 4.6, WOOD, 6); k.box(18, 0.3, 2, 0, 3.4, 4.8, 0xa84a2a);
  for (let i = 0; i < 8; i++) k.box(0.2, 1.4, 0.2, -16 + i * 4, 0, 10, WOOD); k.box(30, 0.15, 0.15, -2, 1.2, 10, WOOD);
  // chevaux
  for (const [x, z, c] of [[-10, 14, 0x5a3220], [-5, 16, 0xe8dcc8]]) { k.box(2.6, 1.1, 0.9, x, 1.4, z, c); k.beam(0.5, 1.6, 0.5, x + 1.5, 2.6, z, c, 0, 0, -0.5); for (const dx of [-1, 1]) for (const dz of [-0.3, 0.3]) k.box(0.2, 1.4, 0.2, x + dx, 0, z + dz, c); }
  tree(k, 12, -6, 9); return k.done(); }
function laBoca() { const k = new K(); const cols = [0xe8402a, 0xffd23f, 0x2f8ad8, 0x3ab86a, 0xff8c42, 0x7b61ff];
  for (let i = 0; i < 6; i++) { const x = -15 + i * 6; k.box(5.6, 6 + (i % 3) * 2, 6, x, 0, 0, cols[i]); k.box(5.8, 0.3, 1.4, x, 3, 3.6, cols[(i + 2) % 6]); k.box(1.2, 2.2, 0.1, x, 0, 3.02, DARK); k.box(1, 1.4, 0.1, x - 1.5, 4, 3.02, WHITE); k.box(1, 1.4, 0.1, x + 1.5, 4, 3.02, WHITE); }
  return k.done(); }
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
function hacienda() { const k = new K();
  k.box(22, 5, 10, 0, 0, 0, 0xe8c89a); k.box(22.4, 0.5, 10.4, 0, 5, 0, 0xb85a2a);
  for (let i = 0; i < 5; i++) { k.box(2.4, 3.4, 0.4, -8 + i * 4, 0, 5.1, 0x6a4a3a); }
  k.box(4, 8, 4, 9, 0, -2, 0xe8c89a); k.dome(2, 9, 8, -2, 0xb85a2a); k.cyl(0.1, 0.1, 1.6, 9, 10, -2, DARK, 4); k.box(1, 0.1, 0.1, 9, 11, -2, DARK);
  cactus(k, -14, 6, 5); cactus(k, 15, 7, 4); cactus(k, -18, -2, 6); return k.done(); }

// ---------- Canada ----------
function mountainHotel() { const k = new K(); const S = 0x9a8e80, R = 0x3a5a4a;
  k.box(30, 14, 12, 0, 0, 0, S); k.roof(31, 6, 13, 0, 14, 0, R, Math.PI / 2);
  k.box(8, 22, 8, 0, 0, 2, S); k.put(new THREE.ConeGeometry(6.4, 9, 4).translate(0, 4.5, 0), R, undefined, 0, 22, 2, 0, Math.PI / 4);
  for (const x of [-12, 12]) { k.cyl(2.4, 2.4, 18, x, 0, 4, S, 8); k.cone(3, 6, x, 18, 4, R, 8); }
  for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) k.box(1.2, 1.8, 0.1, -12.5 + i * 5, 2 + f * 4, 6.02, 0xffe0a0, { e: 0x6a4a20 });
  pine(k, -20, 6, 12); pine(k, 20, 4, 14); return k.done(); }
function horseshoeFalls() { const k = new K(); const R = 30;
  for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 - Math.PI * 0.4 + i / 11 * Math.PI * 0.8, x = Math.cos(a + Math.PI) * R * -1, z = Math.sin(a) * R + R; k.plane(R * 0.24, 18, x, 9, z, 0xd8f2ff, { op: 0.8, e: 0x6aa8c8 }, -a - Math.PI / 2); k.beam(R * 0.26, 18, 6, x - Math.cos(a) * 3.2, 9, z - Math.sin(a) * 3.2, ROCK, 0, -a - Math.PI / 2, 0); }
  k.box(80, 0.2, 40, 0, 0.05, 22, 0x2f7a98, { r: 0.15 }); for (let i = 0; i < 8; i++) k.sph(4, -20 + i * 6, 2, 14, 0xffffff, { op: 0.6 }, 1.4, 0.8, 1, 8);
  return k.done(); }
function chateauQuebec() { const k = new K(); const B = 0xa8603a, G = 0x5aa88a;
  k.box(26, 16, 12, 0, 0, 0, B); k.roof(27, 8, 13, 0, 16, 0, G, Math.PI / 2);
  k.box(8, 26, 8, 0, 0, 3, B); k.put(new THREE.ConeGeometry(6.6, 12, 4).translate(0, 6, 0), G, undefined, 0, 26, 3, 0, Math.PI / 4);
  for (const x of [-12, 12]) { k.cyl(2.6, 2.6, 20, x, 0, 5, B, 10); k.cone(3.2, 8, x, 20, 5, G, 10); }
  for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) k.box(1, 1.8, 0.1, -10 + i * 4, 2.5 + f * 4.5, 6.02, 0xffe0a0, { e: 0x6a4a20 });
  return k.done(); }
function inukshuk() { const k = new K(); const S = 0x8a8a8e;
  for (const x of [-1.6, 1.6]) k.box(1.4, 3, 1.2, x, 0, 0, S); k.box(5, 1, 1.4, 0, 3, 0, 0x7a7a80); k.box(2.2, 2.4, 1.2, 0, 4, 0, S); k.box(8, 0.9, 1.2, 0, 6.4, 0, 0x7a7a80); k.box(1.8, 1.6, 1.2, 0, 7.3, 0, S);
  return k.done(); }
function gasTotem() { const k = new K();
  k.box(12, 4, 7, 0, 0, -4, WHITE); k.box(14, 0.6, 12, 0, 4.6, 2, RED); for (const x of [-5, 5]) k.cyl(0.3, 0.3, 4.6, x, 0, 6, 0xcccccc, 6); for (const x of [-2.5, 2.5]) k.box(0.8, 1.8, 0.6, x, 0, 4, RED);
  const cols = [0xb83a2a, 0x2a4a7a, 0xe8b23a, 0x2a2a2a, 0x3a8a5a];
  for (let i = 0; i < 5; i++) k.box(1.8, 2.2, 1.8, 12, i * 2.2, 2, cols[i]); k.beam(6, 0.4, 1.2, 12, 11.4, 2, cols[2]);
  for (let i = 0; i < 5; i++) for (const s of [-0.5, 0.5]) k.box(0.3, 0.3, 0.1, 12 + s, i * 2.2 + 1.4, 2.92, WHITE);
  return k.done(); }

// ---------- Japon ----------
function fujiPagoda() { const k = new K(); const R = 0xc8322a;
  for (let i = 0; i < 5; i++) { const w = 8 - i * 1.1, y = i * 4; k.box(w * 0.7, 3, w * 0.7, 0, y, 0, R); k.put(new THREE.ConeGeometry(w * 0.85, 1.3, 4).translate(0, 0.65, 0), DARK, undefined, 0, y + 3, 0, 0, Math.PI / 4); }
  k.cyl(0.15, 0.15, 5, 0, 21, 0, GOLD, 6);
  return k.done(); }
function fuji() { const k = new K(); k.put(new THREE.ConeGeometry(160, 120, 12).translate(0, 60, 0), 0x5a6a86, undefined, 0, -2, 0); k.put(new THREE.ConeGeometry(52, 40, 12).translate(0, 100.2, 0), 0xf4f6fa, undefined, 0, -2, 0); return k.done(); }
function toriiSakura() { const k = new K(); const R = 0xd8382a;
  for (const x of [-4, 4]) k.cyl(0.5, 0.55, 9, x, 0, 0, R, 10); k.beam(12, 0.9, 1, 0, 9.2, 0, DARK); k.beam(10, 0.6, 0.7, 0, 7.4, 0, R); k.box(0.5, 1.8, 0.5, 0, 7.4, 0, R);
  for (const [x, z] of [[-10, -4], [10, -3], [-14, 4]]) { k.cyl(0.4, 0.6, 4, x, 0, z, 0x4a3028, 6); k.sph(4, x, 6, z, 0xffc0d8, undefined, 1.1, 0.75, 1.1, 9); k.sph(2.6, x + 2, 7, z + 1, 0xffd6e6, undefined, 1, 0.8, 1, 8); }
  return k.done(); }
function screenTower() { const k = new K();
  k.box(14, 40, 14, 0, 0, 0, 0x2a2a36, { r: 0.3, m: 0.3 }); k.box(12, 16, 0.4, 0, 18, 7.1, 0x30d8ff, { e: 0x18a0d8 }); k.box(0.4, 10, 8, 7.1, 26, 0, 0xff3cc8, { e: 0xc01890 });
  for (let i = 0; i < 6; i++) k.box(14.2, 0.3, 14.2, 0, 3 + i * 6, 0, 0xffd23f, { e: 0xa08010 });
  return k.done(); }
const honshuStand = () => { const k = new K(); grandstand(k, 50, WHITE, [0xd8382a, WHITE]); return k.done(); };

// ---------- Chine ----------
function greatWall() { const k = new K(); const S = 0x9a8e7a;
  for (let i = 0; i < 14; i++) { const x = -42 + i * 6.5, y = Math.sin(i * 0.5) * 3 + 3; k.box(6.6, 6 + y, 5, x, 0, 0, S); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.box(1, 1.2, 0.6, x - 2 + j * 2, 6 + y, s * 2.2, 0x8a7e6a); }
  k.box(9, 14, 9, 0, 0, 0, 0x8a7e6a); k.roof(10, 3.6, 10, 0, 14, 0, DARK); k.box(1.6, 2.4, 0.1, 0, 7, 4.52, DARK);
  return k.done(); }
function ricePavilion() { const k = new K(); const R = 0xb8322a;
  for (const x of [-3, 3]) for (const z of [-3, 3]) k.cyl(0.3, 0.3, 4, x, 0, z, R, 8);
  k.put(new THREE.ConeGeometry(6.4, 2.6, 4).translate(0, 1.3, 0), 0x2a4a3a, undefined, 0, 4, 0, 0, Math.PI / 4); k.box(7.4, 0.5, 7.4, 0, 0, 0, STONE);
  for (let i = 0; i < 3; i++) k.sph(0.5, -3 + i * 3, 3.6, 4, 0xff3a2a, { e: 0xc01a10 }, 1, 1.3, 1, 8);
  return k.done(); }
function pearlTower() { const k = new K(); const P = 0xd84a8a; const g = pearlTowerK(k, P); g.scale.setScalar(2.4); return g; }
function pearlTowerK(k, P) {
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.beam(1.4, 36, 1.4, Math.cos(a) * 3, 18, Math.sin(a) * 3, 0xc8ccd6, Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08); }
  k.cyl(1.4, 2, 90, 0, 0, 0, 0xc8ccd6, 10);
  k.sph(9, 0, 28, 0, P, { m: 0.5, r: 0.3, e: 0x40102a }); k.sph(6, 0, 66, 0, P, { m: 0.5, r: 0.3, e: 0x40102a }); k.sph(2.4, 0, 82, 0, P, { e: 0x40102a });
  k.cyl(0.4, 0.6, 18, 0, 90, 0, 0xc8ccd6, 8); for (let i = 0; i < 5; i++) k.sph(1.6, 0, 14 + i * 2.5, 0, 0xffe8f4, { e: 0xff60b0 }, 1, 0.3, 1, 8);
  return k.done(); }
function karstPeaks() { const k = new K(); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 220, z = (r() - 0.5) * 80, h = 50 + r() * 60, w = 14 + r() * 10; k.cyl(w * 0.6, w, h, x, 0, z, 0x5a7a5a, 8); k.sph(w * 0.62, x, h, z, 0x4a7a46, undefined, 1, 0.8, 1, 8); }
  return k.done(); }
function caravanserai() { const k = new K(); const S = 0xd2b48a;
  k.box(30, 7, 3, 0, 0, -12, S); k.box(3, 7, 24, -13.5, 0, 0, S); k.box(3, 7, 24, 13.5, 0, 0, S);
  k.box(10, 11, 3.4, 0, 0, 12, S); k.box(5, 6, 0.2, 0, 0, 13.75, 0x5a3a2a); k.put(new THREE.CylinderGeometry(2.5, 2.5, 3.4, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), S, undefined, 0, 6, 12.0);
  for (const x of [-9, 9]) k.box(8, 7, 3, x, 0, 12, S); for (const x of [-13.5, 13.5]) for (const z of [-12, 12]) { k.cyl(2, 2.2, 9, x, 0, z, S, 8); k.dome(2, x, 9, z, 0xb89a6a); }
  for (let i = 0; i < 6; i++) k.sph(0.6, -10 + i * 4, 9, 15, 0xff3a2a, { e: 0xd02010 }, 1, 1.3, 1, 8);
  return k.done(); }

// ---------- Inde ----------
function marblePalace() { const k = new K(); const W = 0xf4f0ea;
  k.box(40, 1.4, 40, 0, 0, 0, 0xe8e2d8); k.box(22, 14, 22, 0, 1.4, 0, W); k.box(8, 11, 0.6, 0, 1.4, 11.2, 0xe2dcd2);
  k.cyl(7, 7, 4, 0, 15.4, 0, W, 16); k.sph(8, 0, 22, 0, W, undefined, 1, 1.15, 1, 16); k.cone(0.6, 4, 0, 30.5, 0, GOLD, 8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(1.1, 1.4, 22, sx * 18, 1.4, sz * 18, W, 10); k.dome(1.6, sx * 18, 23.4, sz * 18, W); k.dome(3, sx * 7.5, 15.4, sz * 7.5, W); }
  k.box(4, 0.1, 30, 0, 0.05, 32, 0x4a9ac8, { r: 0.15 }); for (let i = 0; i < 5; i++) { k.cone(1.2, 5, -4.5, 0, 20 + i * 5, 0x2f5a34, 8); k.cone(1.2, 5, 4.5, 0, 20 + i * 5, 0x2f5a34, 8); }
  return k.done(); }
function rickshawStalls() { const k = new K(); const cols = [0xff8c1a, 0xe8402a, 0x2fa8a0, 0xffd23f, 0x7b61ff];
  for (let i = 0; i < 5; i++) { const x = -12 + i * 6; k.box(5, 2.8, 3, x, 0, -3, 0xb8a08a); k.beam(5.6, 0.1, 3.4, x, 3.2, -1.2, cols[i], 0.25, 0, 0, { s: 1 }); k.box(4.6, 0.8, 1.2, x, 0.8, -0.8, cols[(i + 2) % 5]); }
  // rickshaw jaune et vert
  k.box(2.6, 1.6, 1.4, 0, 0.5, 5, 0x2f8a3a); k.box(2.6, 0.1, 1.5, 0, 2.2, 5, 0xffd23f); k.beam(0.1, 1.6, 1.5, -1.25, 1.4, 5, 0xffd23f); for (const x of [-0.9, 0.9]) k.put(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10).rotateX(Math.PI / 2), DARK, undefined, x, 0.35, 5.75); k.put(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10).rotateZ(Math.PI / 2), DARK, undefined, 1.6, 0.35, 5);
  return k.done(); }
function goaChurch() { const k = new K();
  k.box(12, 10, 18, 0, 0, -4, WHITE); k.roof(12.6, 4, 18.6, 0, 10, -4, 0xb85a2a);
  k.box(16, 16, 2, 0, 0, 6, WHITE); for (const x of [-6, 6]) { k.box(4, 22, 3, x, 0, 6, WHITE); k.cone(2.4, 3, x, 22, 6, WHITE, 4); }
  k.put(new THREE.CylinderGeometry(4, 4, 2, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), WHITE, undefined, 0, 16, 6); k.box(0.3, 2.4, 0.3, 0, 19.5, 6, GOLD); k.box(1.4, 0.3, 0.3, 0, 20.6, 6, GOLD);
  k.box(3, 5, 0.1, 0, 0, 7.02, 0x5a3a2a); palm(k, -14, 4, 9); palm(k, 13, 6, 10, -0.2); return k.done(); }
function monastery() { const k = new K(); const W = 0xf0ebe0, R = 0x8a2a24;
  k.box(20, 8, 10, 0, 0, 0, W); k.box(20.4, 1.4, 10.4, 0, 8, 0, R); k.box(10, 5, 8, 0, 9.4, -1, W); k.box(10.4, 1, 8.4, 0, 14.4, -1, R); k.cone(1, 3, 0, 15.4, -1, GOLD, 8);
  for (let i = 0; i < 7; i++) k.box(1.2, 1.6, 0.1, -7.5 + i * 2.5, 3, 5.02, 0x2a2a3a);
  flagRow(k, -16, 0, 10, 10, 12); flagRow(k, 0, 16, 10, 10, 12); k.cyl(0.12, 0.12, 10, -16, 0, 10, WOOD, 4); k.cyl(0.12, 0.12, 10, 16, 0, 10, WOOD, 4); k.cyl(0.12, 0.12, 10, 0, 0, 10, WOOD, 4);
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
function operaHouse() { const k = new K(); const W = 0xf4f2ee;
  k.box(56, 4, 26, 0, 0, 0, 0xc8a88a);
  const shell = (x, z, s, ry) => k.put(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI, 0, Math.PI / 2).rotateY(Math.PI / 2), W, { r: 0.4, s: 1 }, x, 4, z, -0.25, ry, 0, s * 0.7, s * 1.25, s);
  [[-18, 0, 12], [-8, 0, 14], [3, 0, 12], [14, -6, 8], [20, -4, 6]].forEach(([x, z, s]) => shell(x, z, s, Math.PI / 2));
  return k.done(); }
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
function lakeChurch() { const k = new K(); const S = 0x9a9080;
  k.box(8, 5, 12, 0, 0, 0, S); k.roof(8.6, 4, 12.6, 0, 5, 0, 0x4a4a52); k.box(3, 10, 3, 0, 0, 6, S); k.cone(2.2, 4, 0, 10, 6, 0x4a4a52, 4); k.box(0.2, 1.6, 0.2, 0, 14, 6, WHITE);
  k.box(4, 2.6, 0.1, 0, 1.6, 7.52, 0xa8d8f0, { e: 0x305060 }); k.box(50, 0.2, 30, 0, 0.05, 26, 0x3aa8c8, { r: 0.12 }); for (let i = 0; i < 6; i++) k.sph(0.5, -8 + i * 1.2, 0.4, 9, 0xb86aff, undefined, 0.6, 2, 0.6, 6);
  return k.done(); }

// ---------- Islande ----------
function basaltColumns() { const k = new K();
  for (let i = 0; i < 40; i++) { const x = (i % 10) * 2.1 - 10 + ((i / 10 | 0) % 2) * 1.05, z = -(i / 10 | 0) * 1.8, h = 6 + Math.sin(i * 1.7) * 3 + (i / 10 | 0) * 3; k.cyl(1.1, 1.1, h, x, 0, z, [0x2a2a2e, 0x34343a, 0x222226][i % 3], 6); }
  k.box(30, 0.1, 10, 0, 0.05, 8, 0x1a1a1e); return k.done(); }
function icelandChurch() { const k = new K();
  k.box(6, 4, 10, 0, 0, 0, WHITE); k.roof(6.6, 3, 10.6, 0, 4, 0, 0xc8322a); k.box(2.4, 8, 2.4, 0, 0, 5.4, WHITE); k.cone(1.8, 3.6, 0, 8, 5.4, 0xc8322a, 4);
  for (const x of [-12, -7]) { k.box(4, 2.4, 6, x, 0, 2, 0x8a6a4a); k.roof(4.6, 2.4, 6.6, x, 2.4, 2, 0x5c8a3a); k.box(4.2, 2.4, 0.2, x, 0, 5.05, WHITE); }
  return k.done(); }
function bigGeyser() { const k = new K(); k.cyl(4, 5, 0.6, 0, 0, 0, 0x9a948a, 16); k.cyl(2.4, 2.4, 0.2, 0, 0.6, 0, 0x6fd3e8, 16, { e: 0x1a6a80 });
  for (let i = 0; i < 8; i++) k.sph(1.6 + i * 0.7, Math.sin(i) * 0.6, 2 + i * 3.2, Math.cos(i) * 0.6, 0xf4f6fa, { op: 0.7 }, 1, 1.3, 1, 8); return k.done(); }

// ---------- États-Unis ----------
function diner() { const k = new K();
  k.box(16, 4, 7, 0, 0, 0, 0xd8dce0, { m: 0.7, r: 0.3 }); k.box(16.2, 0.8, 7.2, 0, 2.2, 0, 0xd8382a); for (let i = 0; i < 6; i++) k.box(1.8, 1.4, 0.1, -6 + i * 2.4, 2.4, 3.56, 0xffe8a0, { e: 0x806020 });
  k.cyl(0.25, 0.25, 12, 11, 0, 2, 0x9a9aa4, 6); k.box(6, 3, 0.6, 11, 12, 2, 0x2fd0ff, { e: 0x1890c0 }); k.box(6.4, 0.4, 0.8, 11, 15, 2, 0xff3c8a, { e: 0xc01870 });
  k.box(3, 0.8, 0.8, -12, 0, 6, 0x9a9aa4); k.box(0.6, 3, 0.6, -12, 0.8, 6, 0xd8382a); return k.done(); }
function goldenBridge() { const k = new K(); const R = 0xc0462a, L = 120;
  k.box(L, 1.4, 12, 0, 18, 0, R);
  for (const x of [-34, 34]) { for (const z of [-5, 5]) k.box(3, 60, 3, x, 0, z, R); for (const y of [24, 38, 52]) k.box(3, 2.4, 13, x, y, 0, R); }
  for (const z of [-5.5, 5.5]) { const pts = []; for (let i = 0; i <= 24; i++) { const x = -L / 2 + i * L / 24, d = Math.abs(x) <= 34 ? 60 - 38 * (1 - (x / 34) ** 2) : 60 - (Math.abs(x) - 34) * 1.2; pts.push([x, d]); }
    for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; k.beam(Math.hypot(x1 - x0, y1 - y0), 0.5, 0.5, (x0 + x1) / 2, (y0 + y1) / 2, z, R, 0, 0, Math.atan2(y1 - y0, x1 - x0)); if (i % 2 === 0 && y0 > 20) k.beam(0.12, y0 - 19, 0.12, x0, (y0 + 19) / 2, z, R); } }
  for (const x of [-34, 34]) k.box(8, 18, 16, x, 0, 0, 0x8a8078);
  return k.done(); }
function spireTower() { const k = new K(); const S = 0xc8c2b4;
  k.box(30, 30, 24, 0, 0, 0, S); k.box(22, 50, 18, 0, 30, 0, S); k.box(14, 40, 12, 0, 80, 0, S); k.box(9, 12, 8, 0, 120, 0, S); k.cyl(1.6, 3, 16, 0, 132, 0, 0xd8d8de, 8); k.cyl(0.3, 0.6, 14, 0, 148, 0, 0xd8d8de, 6);
  for (let f = 0; f < 10; f++) k.box(22.2, 0.6, 18.2, 0, 34 + f * 4.5, 0, 0xffe0a0, { e: 0x7a5a20 });
  return k.done(); }
const usStand = () => { const k = new K(); grandstand(k, 56, WHITE, [0x2f4fa8, WHITE, 0xd8382a]); return k.done(); };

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
