// Tuning de carrosserie (garage, onglet Tuning) : pièces générées en code, ajustées à la forme de CHAQUE voiture.
// On « scanne » la carrosserie une fois par modèle (profil bas, largeur, ligne de toit, contour avant/arrière),
// puis on construit les pièces le long de ces mesures : elles épousent n'importe quelle voiture (Meshy, Sketchfab…).
// Aucune texture : peinture couleur carrosserie, carbone ou noir mat, et néons en dégradé additif partagé.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Mesure de la carrosserie ----------
const scanCache = new Map();
const NZ = 72, NX = 28;
/** Mesures de la carrosserie dans le repère de la voiture (m.root). Mises en cache par modèle. */
export function scanBody(m) {
  const key = (m.geoKey || '') + '|' + (m.model?.userData?.rfLift || 0).toFixed(3);
  if (scanCache.has(key)) return scanCache.get(key);
  const o = m.model; if (!o) return null;
  m.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const isWheel = (n) => { for (let p = n; p && p !== o; p = p.parent) if (/wheel|roue|tire|tyre|rim/i.test(p.name)) return true; return false; };
  const pts = [];
  o.traverse((n) => {
    if (!n.isMesh || isWheel(n) || n.material?.name === 'rf-vitre') return;
    M.multiplyMatrices(inv, n.matrixWorld);
    // échantillonnage des TRIANGLES (pas seulement des sommets) : les modèles légers ont de grands panneaux sans sommet au milieu
    const pos = n.geometry.attributes.position, ix = n.geometry.index, T = ix ? ix.count / 3 : pos.count / 3;
    const step = Math.max(1, Math.floor(T / 80000)), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < T; t += step) {
      const i0 = ix ? ix.getX(3 * t) : 3 * t, i1 = ix ? ix.getX(3 * t + 1) : 3 * t + 1, i2 = ix ? ix.getX(3 * t + 2) : 3 * t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); c.fromBufferAttribute(pos, i2).applyMatrix4(M);
      const e = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), k = Math.min(24, Math.ceil(e / 0.06));
      for (let u = 0; u <= k; u++) for (let w = 0; w <= k - u; w++) {
        const fu = u / k || 0, fw = w / k || 0, fv = 1 - fu - fw;
        pts.push(a.x * fv + b.x * fu + c.x * fw, a.y * fv + b.y * fu + c.y * fw, a.z * fv + b.z * fu + c.z * fw);
      }
    }
  });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]);
  }
  const L = z1 - z0, hw = Math.max(-x0, x1), H = y1 - y0;
  const zi = (z) => Math.min(NZ - 1, Math.max(0, Math.floor(((z - z0) / L) * NZ)));
  const xi = (x) => Math.min(NX - 1, Math.max(0, Math.floor(((x + hw) / (2 * hw)) * NX)));
  const sill = new Float32Array(NZ).fill(Infinity), side = new Float32Array(NZ), top = new Float32Array(NZ).fill(-Infinity);
  const front = new Float32Array(NX).fill(-Infinity), rear = new Float32Array(NX).fill(Infinity);
  const lowBand = y0 + H * 0.42;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i], y = pts[i + 1], z = pts[i + 2], s = zi(z), ax = Math.abs(x);
    if (ax > hw * 0.7 && y < sill[s]) sill[s] = y;
    if (y < lowBand && ax > side[s]) side[s] = ax;
    if (ax < hw * 0.35 && y > top[s]) top[s] = y;
    if (y < lowBand) { const b = xi(x); if (z > front[b]) front[b] = z; if (z < rear[b]) rear[b] = z; }
  }
  // trous (tranches vides) : on reprend la voisine
  const fill = (a, bad) => { for (let k = 0; k < 3; k++) for (let i = 0; i < a.length; i++) if (bad(a[i])) a[i] = !bad(a[i - 1]) && i > 0 ? a[i - 1] : (i < a.length - 1 && !bad(a[i + 1]) ? a[i + 1] : a[i]); };
  fill(sill, (q) => !isFinite(q)); fill(top, (q) => !isFinite(q)); fill(front, (q) => !isFinite(q)); fill(rear, (q) => !isFinite(q)); fill(side, (q) => q <= 0);
  // roues : centres et rayon dans le repère de la voiture
  const wheels = [];
  for (const w of m.wheels) {
    w.updateMatrixWorld(true);
    const b = boxIn(w, inv);
    if (b.isEmpty()) continue;
    const c = b.getCenter(new THREE.Vector3());
    wheels.push({ x: c.x, y: c.y, z: c.z, r: Math.max(0.25, (m.wheelR || (b.max.y - b.min.y) / 2)) });
  }
  const zf = wheels.filter((w) => w.z > 0).reduce((s, w, _, a) => s + w.z / a.length, 0) || z0 + L * 0.78;
  const zr = wheels.filter((w) => w.z <= 0).reduce((s, w, _, a) => s + w.z / a.length, 0) || z0 + L * 0.22;
  const R = wheels.length ? wheels.reduce((s, w) => s + w.r, 0) / wheels.length : 0.34;
  const res = { wheels, x0, x1, y0, y1, z0, z1, L, hw, H, sill, side, top, front, rear, zi, xi, zf, zr, R,
    at: (a, z) => { const f = ((z - z0) / L) * NZ - 0.5, i = Math.max(0, Math.min(NZ - 2, Math.floor(f))), t = Math.min(1, Math.max(0, f - i)); return a[i] * (1 - t) + a[i + 1] * t; } };
  scanCache.set(key, res);
  return res;
}

// ---------- Outils de géométrie ----------
/** Balaye un profil 2D (u = vers l'extérieur, v = vers le haut) le long d'une suite de points 3D.
 *  out(i) = vecteur « extérieur » au point i (unitaire), up = (0,1,0) par défaut. */
function sweep(path, prof, out, { up = () => new THREE.Vector3(0, 1, 0), caps = true, taper = 0 } = {}) {
  const pos = [], idx = [], n = prof.length, N = path.length;
  const ring = (i) => { const p = path[i], o = out(i), u = up(i);
    // taper : la pièce s'affine aux deux bouts (fondue dans la carrosserie)
    const e = taper ? Math.min(1, Math.min(i, N - 1 - i) / (taper * (N - 1))) : 1, k = 0.35 + 0.65 * Math.sin(e * Math.PI / 2);
    return prof.map(([a, b]) => [p.x + (o.x * a + u.x * b) * k, p.y + (o.y * a + u.y * b) * k, p.z + (o.z * a + u.z * b) * k]); };
  for (let i = 0; i < N; i++) for (const v of ring(i)) pos.push(...v);
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < n; k++) {
    const A = i * n + k, B = i * n + ((k + 1) % n), C = A + n, D = B + n; idx.push(A, C, B, B, C, D);
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); g = g.toNonIndexed();
  if (!caps) return g;
  const cp = [];
  for (const [i, f] of [[0, true], [N - 1, false]]) { const r = ring(i); for (let k = 1; k < n - 1; k++) { const a = r[0], b = r[k], c = r[k + 1]; cp.push(...(f ? [a, c, b] : [a, b, c]).flat()); } }
  let cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.computeVertexNormals();
  return mergeGeometries([g, cg]);
}
/** Arrondit un profil fermé (coins coupés) pour des reflets doux. */
const round = (pr, t = 0.28) => pr.flatMap((p, i) => { const a = pr[(i + pr.length - 1) % pr.length], b = pr[(i + 1) % pr.length];
  return [[p[0] + (a[0] - p[0]) * t, p[1] + (a[1] - p[1]) * t], [p[0] + (b[0] - p[0]) * t, p[1] + (b[1] - p[1]) * t]]; });
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); g.deleteAttribute('uv'); return g; };
const strip = (g) => { g.deleteAttribute('uv'); return g; };
const merge = (list) => list.length ? mergeGeometries(list.map((g) => { if (g.index) g = g.toNonIndexed(); if (g.attributes.uv) g.deleteAttribute('uv'); return g; })) : null;
const smooth = (a, r = 2) => a.map((_, i) => { let s = 0, c = 0; for (let k = -r; k <= r; k++) if (a[i + k] != null) { s += a[i + k]; c++; } return s / c; });

// ---------- Pièces ----------
// Chaque fonction rend { paint: [géos couleur carrosserie], dark: [géos noir/carbone], glow: [...] }
const P = () => ({ paint: [], dark: [], trim: [] });

/** Bas de caisse : jupe le long du bas de porte, entre les passages de roue. style 1 = fine, 2 = large à lame, 3 = à marchepied. */
function skirts(S, style) {
  const r = P(), za = S.zr + S.R * 1.18, zb = S.zf - S.R * 1.18; if (zb - za < 0.6) return r;
  const N = 28, zs = [...Array(N + 1)].map((_, i) => za + (zb - za) * (i / N));
  const sides = smooth(zs.map((z) => S.at(S.side, z))), sills = smooth(zs.map((z) => S.at(S.sill, z)));
  const prof = style === 1 ? [[-0.03, 0.09], [0.035, 0.08], [0.045, 0.0], [-0.03, -0.01]]
    : style === 2 ? [[-0.04, 0.13], [0.05, 0.11], [0.07, 0.02], [0.09, -0.01], [0.05, -0.035], [-0.04, -0.02]]
      : [[-0.04, 0.16], [0.06, 0.15], [0.08, 0.06], [0.13, 0.04], [0.13, -0.01], [-0.04, -0.03]];
  for (const sx of [1, -1]) {
    const path = zs.map((z, i) => new THREE.Vector3(sx * (sides[i] - 0.015), sills[i] + 0.01, z));
    const pr = round(sx > 0 ? prof : prof.slice().reverse());
    r.paint.push(sweep(path, pr, () => new THREE.Vector3(sx, 0, 0), { taper: 0.12 }));
    if (style >= 2) r.dark.push(sweep(path.map((p) => p.clone().setY(p.y - 0.025)), (sx > 0 ? [[0.02, 0.0], [0.1, -0.01], [0.1, -0.02], [0.02, -0.02]] : [[0.02, -0.02], [0.1, -0.02], [0.1, -0.01], [0.02, 0.0]]), () => new THREE.Vector3(sx, 0, 0)));
  }
  return r;
}
/** Lame avant (style 1 lèvre, 2 lame à ailettes, 3 grosse lame course) et diffuseur arrière (mêmes niveaux). */
function lip(S, style, rearSide) {
  const r = P(), arr = rearSide ? S.rear : S.front, dir = rearSide ? -1 : 1;
  const xs = [], zs = [];
  for (let b = 1; b < NX - 1; b++) { const x = -S.hw + (b + 0.5) * (2 * S.hw / NX); if (Math.abs(x) > S.hw - 0.08) continue; xs.push(x); zs.push(arr[b]); }
  const zz = smooth(zs, 2), zEnd = rearSide ? S.z0 : S.z1;
  const yb = S.at(S.sill, zEnd - dir * 0.15) + 0.0;
  const path = xs.map((x, i) => new THREE.Vector3(x, yb, zz[i] - dir * 0.04));
  const reach = [0.07, 0.11, 0.17][style - 1] * (rearSide ? 0.45 : 1), th = [0.03, 0.035, 0.04][style - 1];
  const prof = [[-0.05, th], [reach, 0.004], [reach, -0.008], [-0.05, -0.012]];
  const g = sweep(path, rearSide ? prof : prof, (i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = b.clone().sub(a).normalize();
    return new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(dir * Math.sign(t.x || 1)).normalize();
  });
  (rearSide ? r.dark : (style === 1 ? r.paint : r.dark)).push(g);
  if (style >= 2) { // ailettes (avant : canards sur les côtés ; arrière : lames de diffuseur)
    const n = rearSide ? (style === 3 ? 7 : 5) : 2;
    for (let k = 0; k < n; k++) {
      const x = rearSide ? (-0.6 + 1.2 * (k / (n - 1))) * S.hw * 0.85 : (k ? 1 : -1) * (S.hw - 0.14);
      const b = S.xi(x), z = arr[b] - dir * 0.03;
      if (rearSide) r.dark.push(box(0.018, 0.1, 0.24, x, yb + 0.03, z + 0.1));
      else r.dark.push(box(0.03, 0.09, 0.2, x, yb + 0.05, z - dir * 0.05, 0, 0, 0));
    }
  }
  return r;
}
/** Aileron : 1 becquet de malle, 2 aileron GT sur pieds, 3 grand aileron « drag » à flancs. */
function wing(S, style) {
  const r = P(), zEdge = S.z0 + 0.04;
  // dessus de malle : point le plus haut à l'arrière (avant que le toit ne remonte)
  let zDeck = zEdge + Math.min(0.42, S.L * 0.09), yDeck = S.at(S.top, zDeck), yEdge = S.at(S.top, zEdge + 0.08);
  const span = Math.min(2 * S.hw * (style === 1 ? 0.8 : 0.92), 1.9);
  // hayon (compacte, break, SUV, fourgon) : l'arrière monte presque jusqu'au toit → aileron de toit, au bord du pavillon
  let rearTop = -Infinity; for (let z = zEdge; z < S.z0 + S.L * 0.22; z += 0.02) rearTop = Math.max(rearTop, S.at(S.top, z));
  if (rearTop > S.y0 + S.H * 0.85) {
    let zt = zEdge + 0.1;
    for (let z = zEdge + 0.03; z < S.z0 + S.L * 0.5; z += 0.02) if (S.at(S.top, z) > rearTop - 0.05) { zt = z; break; }
    const yt = S.at(S.top, zt + 0.05), ch = style === 1 ? 0.26 : 0.34;
    const prof = [[0, 0.0], [ch * 0.35, 0.04], [ch, 0.02 + (style === 3 ? 0.07 : 0.03)], [ch, 0.0], [ch * 0.4, -0.02], [0.0, -0.02]];
    const path = [-1, -0.5, 0, 0.5, 1].map((t) => new THREE.Vector3(t * Math.min(span, 2 * S.hw * 0.86) / 2, yt + 0.015 - Math.abs(t) * 0.01, zt + 0.24));
    r.paint.push(sweep(path, prof, () => new THREE.Vector3(0, 0, -1)));
    if (style >= 2) for (const sx of [1, -1]) r[style === 3 ? 'paint' : 'dark'].push(box(0.014, 0.1, ch * 0.9, sx * Math.min(span, 2 * S.hw * 0.86) / 2, yt + 0.02, zt - ch * 0.3));
    return r;
  }
  if (style === 1) {
    const prof = [[0, 0], [0.16, 0.055], [0.17, 0.035], [0.0, -0.02]].map(([a, b]) => [a, b]);
    const path = [-1, -0.5, 0, 0.5, 1].map((t) => new THREE.Vector3(t * span / 2, yEdge - 0.01 - Math.abs(t) * 0.02, zEdge + 0.12));
    r.paint.push(sweep(path, prof, () => new THREE.Vector3(0, 0, -1), { up: () => new THREE.Vector3(0, 1, 0) }));
    return r;
  }
  const h = style === 2 ? 0.14 : 0.26, chord = style === 2 ? 0.26 : 0.34, zc = Math.max(zEdge + chord * 0.35, zDeck - 0.04), y = Math.max(yDeck, yEdge) + h;
  // profil d'aile (bord d'attaque arrondi, cambrure, volet relevé)
  const foil = [[0.0, 0.0], [0.05, 0.03], [0.14, 0.04], [0.26, 0.02], [0.34, 0.06], [0.36, 0.05], [0.25, 0.0], [0.12, -0.008], [0.03, -0.01]].map(([a, b]) => [a * chord / 0.34, b]);
  const path = [-1, 1].map((t) => new THREE.Vector3(t * span / 2, y, zc + chord * 0.5));
  r[style === 2 ? 'paint' : 'dark'].push(sweep(path, foil.map(([a, b]) => [-a, b]).reverse(), () => new THREE.Vector3(0, 0, 1), { up: () => new THREE.Vector3(0, 1, 0) }));
  // pieds (col de cygne pour le grand aileron)
  for (const sx of [1, -1]) {
    const x = sx * span * (style === 2 ? 0.3 : 0.26);
    const yb = S.at(S.top, zc);
    r.dark.push(box(0.025, y - yb + 0.02, 0.12, x, (y + yb) / 2, zc));
    // flancs
    r[style === 3 ? 'paint' : 'dark'].push(box(0.012, style === 3 ? 0.2 : 0.1, chord * 1.15, sx * (span / 2 + 0.006), y + 0.01, zc - 0.01 * 0 + chord * 0.0));
  }
  return r;
}
/** Capot : 1 prise d'air centrale, 2 double ouïes, 3 grosse écope (« shaker »). */
function hood(S, style) {
  const r = P(), zA = S.zf - S.R * 0.6, zB = S.z1 - S.L * 0.06; // zone du capot (au-dessus de l'essieu avant)
  if (zB - zA < 0.3) return r;
  const zc = (zA * 0.65 + zB * 0.35), yc = S.at(S.top, zc);
  const slope = Math.atan2(S.at(S.top, zc + 0.2) - S.at(S.top, zc - 0.2), 0.4); // pente du capot
  if (Math.abs(slope) > 0.45 || yc > S.y0 + S.H * 0.7) return r; // pas de vrai capot (fourgon, avant plongeant)
  if (style === 1) {
    const g = sweep([new THREE.Vector3(-0.22, yc, zc - 0.25), new THREE.Vector3(0.22, yc, zc - 0.25)], [[0, -0.01], [0, 0.05], [0.5, 0.0], [0.5, -0.01]], () => new THREE.Vector3(0, 0, 1));
    g.translate(0, 0, -zc + 0.25); g.rotateX(-slope); g.translate(0, 0, zc - 0.25); r.paint.push(g);
    r.dark.push(box(0.4, 0.03, 0.02, 0, yc + 0.035, zc - 0.24, -slope));
  } else if (style === 2) {
    for (const sx of [1, -1]) for (let k = 0; k < 4; k++) {
      const z = zc - 0.12 + k * 0.08, y = S.at(S.top, z) + 0.006;
      r.dark.push(box(0.3, 0.012, 0.035, sx * 0.33, y, z, -slope));
    }
  } else {
    // écope « shaker » : bloc arrondi qui sort du capot, bouche noire vers l'avant
    const y = yc - 0.01, L2 = 0.5, prof = round([[-0.19, 0], [-0.17, 0.15], [0.17, 0.15], [0.19, 0]], 0.3);
    const path = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(0, y + (S.at(S.top, zc - 0.2 + t * L2) - yc), zc - 0.2 + t * L2));
    r.paint.push(sweep(path, prof.map(([a, b]) => [a, b * (1.0 - 0.0)]), () => new THREE.Vector3(1, 0, 0), { taper: 0.0 }));
    r.dark.push(box(0.3, 0.1, 0.03, 0, path[4].y + 0.075, zc - 0.2 + L2 + 0.005));
  }
  return r;
}
/** Élargisseurs d'ailes (kit large) : arc autour de chaque roue. */
function flares(S, style) {
  const r = P(), N = 26, w = [0.07, 0.12][style - 1];
  for (const W of S.wheels) {
    const sx = Math.sign(W.x) || 1, zc = W.z, Ra = W.r * 1.22, yc = W.y;
    // flanc de la caisse autour du passage de roue (au droit de la roue il n'y a que l'intérieur du passage)
    let flank = 0; for (const dz of [-1.6, -1.4, 1.4, 1.6]) { const z = zc + dz * W.r; if (z > S.z0 + 0.1 && z < S.z1 - 0.1) flank = Math.max(flank, S.at(S.side, z)); }
    flank = Math.max(flank, Math.abs(W.x) + 0.08);
    const path = [], outs = [];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (0.08 + 0.84 * (i / N)), z = zc + Math.cos(a) * Ra, y = yc + Math.sin(a) * Ra;
      const xs = flank;
      path.push(new THREE.Vector3(sx * (xs - 0.02 - 0.015 * Math.sin(a)), y, z)); outs.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const prof = [[-0.0, -0.06], [w, -0.02], [w * 0.8, 0.04], [0, 0.05]];
    // u = vers l'extérieur latéral (x), v = vers l'extérieur de l'arc
    r.paint.push(sweep(path, round(sx > 0 ? prof : prof.slice().reverse()), () => new THREE.Vector3(sx, 0, 0), { taper: 0.15, up: (i) => { const o = outs[i]; return new THREE.Vector3(0, o.y, o.x); } }));
  }
  return r;
}

// ---------- Néons sous caisse ----------
let NEON_TEX = null;
function neonTex() {
  if (NEON_TEX) return NEON_TEX;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  const im = g.createImageData(128, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
    const u = Math.abs(x - 63.5) / 64, v = Math.abs(y - 31.5) / 32;
    const d = Math.max(0, Math.pow(Math.max(u, 0.0) ** 4 + v ** 4, 0.25)); // rectangle arrondi
    const a = Math.max(0, 1 - Math.max(0, d - 0.55) / 0.45); im.data[(y * 128 + x) * 4 + 3] = 255; im.data.fill(Math.round(255 * a * a), (y * 128 + x) * 4, (y * 128 + x) * 4 + 3);
  }
  g.putImageData(im, 0, 0); NEON_TEX = new THREE.CanvasTexture(c); NEON_TEX.colorSpace = THREE.SRGBColorSpace; NEON_TEX.userData.shared = true;
  return NEON_TEX;
}
function neons(S, color) {
  const grp = new THREE.Group(); grp.name = 'rf-neon';
  const mat = new THREE.MeshBasicMaterial({ map: neonTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 1 });
  const pg = new THREE.PlaneGeometry(2 * S.hw + 0.9, S.L * 0.9 + 0.6); pg.userData.own = true;
  const pl = new THREE.Mesh(pg, mat);
  pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.035, (S.z0 + S.z1) / 2); pl.renderOrder = 2; grp.add(pl);
  // tubes lumineux sous les bas de caisse (vus de côté)
  const tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false }); mat.userData.neon = tm.userData.neon = true;
  const za = S.zr + S.R * 1.1, zb = S.zf - S.R * 1.1;
  for (const sx of [1, -1]) {
    const cg = new THREE.CylinderGeometry(0.014, 0.014, Math.max(0.3, zb - za), 6); cg.userData.own = true;
    const t = new THREE.Mesh(cg, tm);
    t.rotation.x = Math.PI / 2; t.position.set(sx * (S.at(S.side, (za + zb) / 2) - 0.12), S.at(S.sill, (za + zb) / 2) - 0.015, (za + zb) / 2); grp.add(t);
  }
  return grp;
}

// ---------- Matériaux ----------
let DARK = null, CARBON = null;
function darkMat() { if (!DARK) { DARK = new THREE.MeshStandardMaterial({ name: 'rf-tun-noir', color: 0x141418, roughness: 0.55, metalness: 0.2 }); DARK.userData.shared = true; } return DARK; }
function carbonMat() {
  if (CARBON) return CARBON;
  CARBON = new THREE.MeshStandardMaterial({ name: 'rf-tun-carbone', color: 0x1b1d22, roughness: 0.28, metalness: 0.35, envMapIntensity: 1.4 });
  CARBON.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vRfP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRfP = position;');
    sh.fragmentShader = 'varying vec3 vRfP;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 q = (abs(vRfP.y) > 0.9 ? vRfP.xz : vRfP.zy + vRfP.xy) * 38.0; vec2 c = floor(q); float ch = mod(c.x + c.y, 2.0);
        float w = ch > 0.5 ? fract(q.x) : fract(q.y); diffuseColor.rgb *= 0.55 + 0.6 * smoothstep(0.0, 0.5, w) * (1.0 - smoothstep(0.5, 1.0, w)); }`);
  };
  CARBON.customProgramCacheKey = () => 'rf-carbon'; CARBON.userData.shared = true;
  return CARBON;
}

// ---------- Assemblage ----------
export const TUNING_DEFAULT = { skirt: 0, front: 0, rear: 0, wing: 0, hood: 0, flare: 0, neon: null, mat: 'paint', drop: 0 };
/** Construit (ou reconstruit) les pièces de tuning sur une voiture déjà chargée. t = choix (voir TUNING_DEFAULT). */
export function applyTuning(m, t = {}) {
  t = { ...TUNING_DEFAULT, ...t };
  clearTuning(m);
  if (!m.model) return;
  // rabaissement : la caisse descend, les roues restent au sol
  const drop = [0, 0.025, 0.05][t.drop] || 0;
  m.model.position.y -= drop; m.model.userData.rfDrop = drop;
  const S = scanBody(m); if (!S) return;
  const parts = [skirts(S, t.skirt), t.front ? lip(S, t.front, false) : null, t.rear ? lip(S, t.rear, true) : null,
    t.wing ? wing(S, t.wing) : null, t.hood ? hood(S, t.hood) : null, t.flare ? flares(S, t.flare) : null].filter(Boolean);
  if (!t.skirt) parts.shift();
  const grp = new THREE.Group(); grp.name = 'rf-tuning';
  grp.position.y = -drop;
  const paintL = parts.flatMap((p) => p.paint), darkL = parts.flatMap((p) => p.dark);
  const bodyMat = t.mat === 'carbon' ? carbonMat() : t.mat === 'dark' ? darkMat() : m.tunPaint || (m.tunPaint = new THREE.MeshStandardMaterial({ name: 'rf-tun-peinture', color: m.color, roughness: 0.22, metalness: 0.3, envMapIntensity: 1.5 }));
  const pg = merge(paintL), dg = merge(darkL);
  for (const g of [pg, dg]) if (g) g.userData.own = true;
  if (pg) { const me = new THREE.Mesh(pg, bodyMat); me.castShadow = true; grp.add(me); }
  if (dg) { const me = new THREE.Mesh(dg, t.mat === 'paint' ? carbonMat() : darkMat()); me.castShadow = true; grp.add(me); }
  m.body.add(grp); m.tuning = grp;
  if (t.neon != null) { const n = neons(S, t.neon); n.position.y = 0; m.root.add(n); m.neon = n; }
  wheelsTune(m, S, t);
}
// ---------- Roues : carrossage et liseré des pneus ----------
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3();
// Boîte d'un objet dans le repère de la voiture (et non boîte alignée sur le monde : en course la voiture est tournée,
// la boîte du monde d'une roue y est bien plus large et le liseré partait loin du pneu)
const _bx = new THREE.Box3(), _bm = new THREE.Matrix4();
function boxIn(obj, inv) {
  const out = new THREE.Box3();
  obj.traverse((n) => {
    if (!n.isMesh || !n.geometry) return;
    if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
    _bm.copy(inv).multiply(n.matrixWorld); out.union(_bx.copy(n.geometry.boundingBox).applyMatrix4(_bm));
  });
  return out;
}
function wheelsTune(m, S, t) {
  m.root.updateMatrixWorld(true);
  const rootQ = m.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert();
  const camb = ((t.camber || 0) * Math.PI) / 180;
  m.wheels.forEach((w) => {
    const b = boxIn(w, inv), c = b.getCenter(new THREE.Vector3()), side = c.x >= 0 ? 1 : -1;
    // carrossage : haut de la roue penché vers l'intérieur (rotation autour de l'axe avant-arrière de la voiture)
    if (camb) {
      if (w.userData.q0) { // roue d'origine (Sketchfab) : axe exprimé dans le repère du parent
        w.parent.getWorldQuaternion(_q); _q.premultiply(rootQ).invert();
        _ax.set(0, 0, 1).applyQuaternion(_q);
        w.userData.cq = new THREE.Quaternion().setFromAxisAngle(_ax, side * camb);
        w.quaternion.copy(w.userData.cq).multiply(w.userData.q0).multiply(_q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), w.userData.spin || 0));
      } else if (w.parent && w.parent !== m.root) { w.parent.rotation.z = side * camb; w.parent.userData.rfCamber = true; }
    }
    // liseré coloré sur le flanc extérieur du pneu
    if (t.stripe != null) {
      // tout est calculé dans le repère propre de la roue (sa boîte à elle) : ni l'orientation de la voiture
      // (en course, au garage sur le plateau), ni l'échelle de la voiture ne peuvent décaler le liseré
      w.updateMatrixWorld(true);
      const lb = boxIn(w, new THREE.Matrix4().copy(w.matrixWorld).invert()), lc = lb.getCenter(new THREE.Vector3()), sz = lb.getSize(new THREE.Vector3());
      const ax = sz.x <= sz.y && sz.x <= sz.z ? 'x' : sz.y <= sz.z ? 'y' : 'z'; // axe de la roue = côté le plus mince
      const rr = (ax === 'x' ? Math.min(sz.y, sz.z) : ax === 'y' ? Math.min(sz.x, sz.z) : Math.min(sz.x, sz.y)) / 2;
      // flanc extérieur : le côté de l'axe qui s'éloigne du centre de la voiture
      const o = lc.clone(); o[ax] += 1; o.applyMatrix4(w.matrixWorld).applyMatrix4(inv);
      const dir = Math.sign(o.x - c.x) === side ? 1 : -1;
      const g = new THREE.TorusGeometry(rr * 0.8, rr * 0.035, 6, 40); g.userData.own = true;
      if (ax === 'x') g.rotateY(Math.PI / 2); else if (ax === 'y') g.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(g, stripeMat(t.stripe)); ring.name = 'rf-liseré';
      ring.position.copy(lc); ring.position[ax] += dir * (sz[ax] / 2) * 0.92;
      w.add(ring); (m.stripes || (m.stripes = [])).push(ring);
    }
  });
}
const STRIPE_MATS = new Map();
function stripeMat(color) {
  if (!STRIPE_MATS.has(color)) { const mt = new THREE.MeshStandardMaterial({ color, roughness: 0.6 }); mt.userData.shared = true; STRIPE_MATS.set(color, mt); }
  return STRIPE_MATS.get(color);
}
export function setTuningPaint(m, color) { if (m.tunPaint) m.tunPaint.color.set(color); }
export function clearTuning(m) {
  if (m.tuning) { m.tuning.traverse((n) => { if (n.isMesh) { n.geometry.dispose(); } }); m.tuning.parent?.remove(m.tuning); m.tuning = null; }
  if (m.neon) { m.neon.traverse((n) => { if (n.isMesh) { n.geometry.dispose(); n.material.dispose(); } }); m.neon.parent?.remove(m.neon); m.neon = null; }
  for (const r of m.stripes || []) { r.parent?.remove(r); r.geometry.dispose(); } m.stripes = [];
  for (const w of m.wheels) { delete w.userData.cq; if (w.parent?.userData.rfCamber) { w.parent.rotation.z = 0; w.parent.userData.rfCamber = false; } }
  if (m.model?.userData.rfDrop) { m.model.position.y += m.model.userData.rfDrop; m.model.userData.rfDrop = 0; }
}
