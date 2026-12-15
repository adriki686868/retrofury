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
  const hatch = rearTop > S.y0 + S.H * 0.85;
  if (hatch && style >= 4) style = style === 4 ? 1 : 3; // hayon : queue de canard → becquet de toit, double étage → grand
  if (!hatch && style === 4) return ducktail(S);
  if (!hatch && style === 5) return doubleWing(S, zDeck, yDeck, yEdge, zEdge);
  if (hatch) {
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
/** Queue de canard : becquet intégré qui prolonge le coffre et remonte au bord. */
function ducktail(S) {
  const r = P(), zEdge = S.z0 + 0.04, zDeck = zEdge + Math.min(0.42, S.L * 0.09);
  const span = Math.min(2 * S.hw * 0.86, 1.8), y = Math.max(S.at(S.top, zDeck), S.at(S.top, zEdge + 0.08)), z = zEdge + 0.1;
  const path = []; for (let i = 0; i <= 12; i++) { const t = -1 + i / 6; path.push(new THREE.Vector3(t * span / 2, y - 0.01 - t * t * 0.025, z)); }
  const prof = [[0.22, -0.012], [0.22, 0.006], [0.1, 0.02], [0.0, 0.045], [-0.05, 0.075], [-0.065, 0.072], [-0.03, 0.03], [0.06, -0.006]];
  r.paint.push(sweep(path, prof, () => new THREE.Vector3(0, 0, 1)));
  return r;
}
/** Aileron double étage : deux plans superposés, grands flancs, pieds noirs. */
function doubleWing(S, zDeck, yDeck, yEdge, zEdge) {
  const r = P(), zc = Math.max(zEdge + 0.12, zDeck - 0.1), yb = Math.max(yDeck, yEdge), span = Math.min(2 * S.hw * 0.86, 1.7);
  const foil = (ch) => [[0, 0], [0.05, 0.025], [0.14, 0.035], [ch, 0.02], [ch, 0.005], [0.12, -0.008], [0.03, -0.008]];
  for (const [h, ch, dz] of [[0.11, 0.26, 0], [0.21, 0.17, -0.06]])
    r.dark.push(sweep([new THREE.Vector3(-span / 2, yb + h, zc + 0.16 + dz), new THREE.Vector3(span / 2, yb + h, zc + 0.16 + dz)], foil(ch), () => new THREE.Vector3(0, 0, -1)));
  for (const sx of [1, -1]) { r.paint.push(box(0.012, 0.2, 0.34, sx * (span / 2 + 0.006), yb + 0.15, zc + 0.04)); r.dark.push(box(0.025, 0.12, 0.08, sx * span * 0.28, yb + 0.05, zc + 0.08)); }
  return r;
}
/** Toit : zone où le dessus de la caisse est presque au plus haut (avant = zr1, arrière = zr0). */
function roofOf(S) {
  let zr0 = null, zr1 = null;
  for (let z = S.z0 + 0.05; z < S.z1 - 0.05; z += 0.02) if (S.at(S.top, z) > S.y1 - S.H * 0.08) { if (zr0 == null) zr0 = z; zr1 = z; }
  return zr0 == null ? null : { zr0, zr1 };
}
/** Persiennes de lunette arrière : lamelles noires sur la vitre arrière inclinée (coupés, fastbacks). */
function louvres(S) {
  const r = P(), roof = roofOf(S); if (!roof) return r;
  const yR = S.at(S.top, roof.zr0);
  // dessus du coffre = point le plus bas du dessus entre l'arrière et la lunette (un aileron d'origine ne compte pas)
  let yDeck = Infinity; for (let z = S.z0 + 0.06; z < roof.zr0 - 0.25; z += 0.02) yDeck = Math.min(yDeck, S.at(S.top, z));
  if (!isFinite(yDeck) || yR - yDeck < 0.15) return r;
  // lunette : depuis l'arrière du toit, le dessus descend ; elle s'arrête là où il ne descend plus (coffre, aileron d'origine)
  let zD = roof.zr0, yD = yR;
  for (let z = roof.zr0 - 0.02; z > S.z0 + 0.05; z -= 0.02) { const y = S.at(S.top, z); if (y > yD - 0.004 && yR - yD > 0.3 * (yR - yDeck)) break; if (y < yD) { yD = y; zD = z; } }
  const k = (yR - yD) / Math.max(0.01, roof.zr0 - zD);
  if (roof.zr0 - zD < 0.25 || yR - yD < Math.max(0.12, 0.2 * S.H) || k > 1.0 || k < 0.2) return r; // lunette trop droite (hayon, fourgon), trop courte ou à plat : rien
  const a = zD + 0.05, b = roof.zr0 - 0.03, w = Math.min(S.hw * 0.95, 1.05), N = 7;
  // lamelles posées sur la droite de la lunette (pas sur un aileron ou un becquet d'origine)
  const lineY = (z) => yD + ((yR - yD) * (z - zD)) / (roof.zr0 - zD), sl = Math.atan2(yR - yD, roof.zr0 - zD);
  const yOn = (z) => Math.min(Math.max(S.at(S.top, z), lineY(z) - 0.03), lineY(z) + 0.03) + 0.025;
  for (let i = 0; i < N; i++) { const z = a + ((b - a) * (i + 0.5)) / N; r.dark.push(box(w, 0.01, ((b - a) / N) * 0.55, 0, yOn(z), z, -sl + 0.25)); }
  for (const sx of [1, -1]) r.dark.push(sweep([a, (a + b) / 2, b].map((z) => new THREE.Vector3((sx * w) / 2, yOn(z), z)), [[-0.02, -0.015], [0.02, -0.015], [0.02, 0.015], [-0.02, 0.015]], () => new THREE.Vector3(1, 0, 0)));
  return r;
}
/** Écope de toit : prise d'air couleur caisse, bouche noire vers l'avant. */
function roofScoop(S) {
  const r = P(), roof = roofOf(S); if (!roof || roof.zr1 - roof.zr0 < 0.5) return r;
  const zc = roof.zr0 + (roof.zr1 - roof.zr0) * 0.6, L2 = 0.4;
  const path = [0, 1 / 3, 2 / 3, 1].map((t) => new THREE.Vector3(0, S.at(S.top, zc - 0.25 + t * L2) - 0.01, zc - 0.25 + t * L2));
  r.paint.push(sweep(path, [[-0.16, 0], [-0.14, 0.09], [-0.1, 0.11], [0.1, 0.11], [0.14, 0.09], [0.16, 0]], () => new THREE.Vector3(1, 0, 0)));
  r.dark.push(box(0.24, 0.07, 0.02, 0, path[3].y + 0.055, path[3].z + 0.002));
  return r;
}
/** Canards avant : deux ailettes noires de chaque côté, plaquées au coin du pare-chocs et qui débordent sur le côté. */
function canards(S) {
  const r = P();
  for (const sx of [1, -1]) {
    for (const [k, dy] of [[0, 0.15], [1, 0.25]]) {
      const y = S.y0 + dy + 0.04, xf = S.hw * 0.9;
      // juste devant le passage de roue avant (sinon l'aile, plus large, les cache), sur le coin du pare-chocs
      const zc = Math.min(S.zf + S.R * 1.15 + 0.16, S.z1 - 0.14, S.front[S.xi(sx * xf)] - 0.05) + k * 0.04;
      let xs = 0; for (const dz of [-0.08, 0, 0.08]) xs = Math.max(xs, S.at(S.side, zc + dz)); xs -= 0.03; // flanc du pare-chocs
      // ailette vue de dessus : base de 24 cm collée au flanc, pointe qui sort de 9 cm en arrière
      const sh = new THREE.Shape(); sh.moveTo(0, 0.15); sh.lineTo(0.13, -0.08); sh.lineTo(0.13, -0.12); sh.lineTo(0, -0.15);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: false }); // plan (x, y) → on le couche : y devient z
      g.rotateX(Math.PI / 2); if (sx < 0) g.scale(-1, 1, 1);
      g.rotateZ(sx * 0.16); g.translate(sx * xs, y, zc); r.dark.push(strip(g));
    }
  }
  return r;
}
/** Sorties d'échappement latérales : deux pots chromés sous la portière, juste devant la roue arrière. */
function sidePipes(S) {
  const r = P(); r.chrome = [];
  for (const sx of [1, -1]) {
    const z = S.zr + S.R * 1.55, x = sx * (S.at(S.side, z) - 0.02), y = S.at(S.sill, z) + 0.02;
    for (const dz of [0, 0.11]) {
      const c = new THREE.CylinderGeometry(0.042, 0.048, 0.16, 18, 1, false); c.rotateZ(Math.PI / 2); c.translate(x, y, z + dz); r.chrome.push(strip(c));
      const d = new THREE.CylinderGeometry(0.034, 0.034, 0.17, 14, 1, false); d.rotateZ(Math.PI / 2); d.translate(x + sx * 0.001, y, z + dz); r.dark.push(strip(d));
    }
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
let DARK = null, CARBON = null, CHROME = null;
function chromeMat() { if (!CHROME) { CHROME = new THREE.MeshStandardMaterial({ name: 'rf-tun-chrome', color: 0xdfe4ea, roughness: 0.12, metalness: 1, envMapIntensity: 1.5 }); CHROME.userData.shared = true; } return CHROME; }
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
    t.wing ? wing(S, t.wing) : null, t.hood ? hood(S, t.hood) : null, t.flare ? flares(S, t.flare) : null,
    t.louvre ? louvres(S) : null, t.scoop ? roofScoop(S) : null, t.canard ? canards(S) : null, t.pipes ? sidePipes(S) : null].filter(Boolean);
  if (!t.skirt) parts.shift();
  const grp = new THREE.Group(); grp.name = 'rf-tuning';
  grp.position.y = -drop;
  const paintL = parts.flatMap((p) => p.paint), darkL = parts.flatMap((p) => p.dark);
  const bodyMat = t.mat === 'carbon' ? carbonMat() : t.mat === 'dark' ? darkMat() : m.tunPaint || (m.tunPaint = new THREE.MeshStandardMaterial({ name: 'rf-tun-peinture', color: m.color, roughness: 0.22, metalness: 0.3, envMapIntensity: 1.5 }));
  const pg = merge(paintL), dg = merge(darkL);
  for (const g of [pg, dg]) if (g) g.userData.own = true;
  if (pg) { const me = new THREE.Mesh(pg, bodyMat); me.castShadow = true; grp.add(me); }
  if (dg) { const me = new THREE.Mesh(dg, t.mat === 'paint' ? carbonMat() : darkMat()); me.castShadow = true; grp.add(me); }
  const cg = merge(parts.flatMap((p) => p.chrome || []));
  if (cg) { cg.userData.own = true; const me = new THREE.Mesh(cg, chromeMat()); me.castShadow = true; grp.add(me); }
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
    if (t.stripe != null) for (const ring of stripeRing(w, inv, c, side, t.stripe, t.stripeStyle)) (m.stripes || (m.stripes = [])).push(ring);
  });
}
// Liseré : bande peinte qui épouse le flanc du pneu. On relève le profil réel de la roue (dans son repère propre,
// essieu = axe X, celui autour duquel elle tourne) : rayon extérieur du pneu, bord de la jante, bombé du flanc,
// puis on tourne ce profil (tour) pour obtenir une bande collée au caoutchouc, entre jante et bande de roulement.
const PROF = new Map(); // profil mis en cache par roue (même géométrie, même pose, même côté)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3();
// Pixels des textures (réduites) pour lire la couleur du caoutchouc et de la jante, gardés en cache
const TEXPIX = new Map();
function texPixels(tex) {
  const img = tex?.image; if (!img || !img.width) return null;
  if (TEXPIX.has(tex.uuid)) return TEXPIX.get(tex.uuid);
  let out = null;
  try {
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, S, S);
    out = { S, d: g.getImageData(0, 0, S, S).data, flip: tex.flipY };
  } catch { out = null; }
  TEXPIX.set(tex.uuid, out); return out;
}
function lumAt(mat, T, u, v) {
  const c = mat?.color; let r = c ? c.r : 1, g = c ? c.g : 1, b = c ? c.b : 1;
  if (T) {
    u -= Math.floor(u); v -= Math.floor(v); if (T.flip) v = 1 - v;
    const i = (Math.min(T.S - 1, (v * T.S) | 0) * T.S + Math.min(T.S - 1, (u * T.S) | 0)) * 4;
    r *= T.d[i] / 255; g *= T.d[i + 1] / 255; b *= T.d[i + 2] / 255;
  }
  return 0.3 * r + 0.59 * g + 0.11 * b;
}
/** Profil du flanc extérieur d'une roue, dans son repère propre (essieu = X) : pour chaque rayon, la position la plus
 *  à l'extérieur de la surface et la clarté de la matière à cet endroit (caoutchouc sombre, jante plus claire). */
export function wheelProfile(w, outward) {
  w.updateMatrixWorld(true);
  const winv = new THREE.Matrix4().copy(w.matrixWorld).invert();
  const meshes = [];
  let key = outward > 0 ? '+' : '-';
  w.traverse((n) => {
    if (!n.isMesh || !n.geometry?.attributes?.position || n.name === 'rf-liseré' || n.material?.visible === false) return;
    const mw = new THREE.Matrix4().copy(winv).multiply(n.matrixWorld);
    key += n.geometry.uuid + mw.elements.map((v) => v.toFixed(3)).join(','); meshes.push([n, mw]);
  });
  if (PROF.has(key)) return PROF.get(key);
  // centre et rayon : extrêmes des sommets dans le plan de la roue
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [n, mw] of meshes) {
    const pos = n.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { _p.fromBufferAttribute(pos, i).applyMatrix4(mw); if (_p.y < y0) y0 = _p.y; if (_p.y > y1) y1 = _p.y; if (_p.z < z0) z0 = _p.z; if (_p.z > z1) z1 = _p.z; }
  }
  if (!(y1 > y0)) return null;
  const cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, R = Math.max(y1 - y0, z1 - z0) / 2;
  // « tampon de profondeur » vu de côté : pour chaque tranche de rayon et chaque secteur d'angle, le point le plus à
  // l'extérieur et sa clarté (ce qu'on voit vraiment, même si l'enjoliveur ou le pneu ne sont pas réguliers)
  const N = 64, A = 32, bin = (0.7 * R) / N, zb = new Float32Array(N * A).fill(-Infinity), lb = new Float32Array(N * A).fill(-1);
  for (const [n, mw] of meshes) {
    const geo = n.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
    // plusieurs matériaux sur un même maillage (caoutchouc + enjoliveur) : celui de chaque triangle
    const mats = Array.isArray(n.material) ? n.material : [n.material], groups = Array.isArray(n.material) && geo.groups.length ? geo.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    const texs = mats.map((mt) => (uv ? texPixels(mt?.map) : null));
    const tri = (idx ? idx.count : pos.count) / 3, step = Math.max(1, Math.floor(tri / 15000));
    const vi = (k) => (idx ? idx.getX(k) : k);
    let gi = 0; const flip = mw.determinant() < 0 ? -1 : 1; // repère en miroir : l'ordre des sommets s'inverse
    for (let t = 0; t < tri; t += step) {
      while (gi < groups.length - 1 && t * 3 >= groups[gi].start + groups[gi].count) gi++;
      const mat = mats[groups[gi].materialIndex] || mats[0], T = texs[groups[gi].materialIndex] || null, ds = mat?.side === THREE.DoubleSide;
      const i0 = vi(t * 3), i1 = vi(t * 3 + 1), i2 = vi(t * 3 + 2);
      _a.fromBufferAttribute(pos, i0).applyMatrix4(mw); _b.fromBufferAttribute(pos, i1).applyMatrix4(mw); _c.fromBufferAttribute(pos, i2).applyMatrix4(mw);
      // seules comptent les faces tournées vers l'extérieur (celles qu'on voit de côté) : pas l'intérieur du pneu
      // caché derrière un enjoliveur, ni la bande de roulement
      _n.subVectors(_b, _a).cross(_p.subVectors(_c, _a)); const nl = _n.length(); if (!nl) continue;
      if ((ds ? Math.abs(_n.x / nl) : (_n.x / nl) * outward * flip) < 0.25) continue; // matière double face : vue des deux côtés
      // flancs peu maillés (grands triangles) : on échantillonne une grille sur le triangle, assez fine pour chaque tranche de rayon
      const len = Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a)), q = Math.min(12, Math.max(1, Math.ceil(len / bin)));
      for (let i = 0; i <= q; i++) for (let j = 0; i + j <= q; j++) {
        const wb = i / q, wc = j / q, wa = 1 - wb - wc;
        const x = _a.x * wa + _b.x * wb + _c.x * wc, y = _a.y * wa + _b.y * wb + _c.y * wc, z = _a.z * wa + _b.z * wb + _c.z * wc;
        const r = Math.hypot(y - cy, z - cz); if (r < 0.3 * R) continue;
        let L = -1;
        if (uv || !T) L = uv ? lumAt(mat, T, uv.getX(i0) * wa + uv.getX(i1) * wb + uv.getX(i2) * wc, uv.getY(i0) * wa + uv.getY(i1) * wb + uv.getY(i2) * wc) : lumAt(mat, null, 0, 0);
        const k = Math.min(N - 1, Math.floor((r - 0.3 * R) / bin)), xo = x * outward;
        const a = Math.min(A - 1, Math.floor(((Math.atan2(z - cz, y - cy) + Math.PI) / (2 * Math.PI)) * A)), q2 = k * A + a;
        if (xo > zb[q2]) { zb[q2] = xo; lb[q2] = L; }
      }
    }
  }
  // profil = surface vue presque partout (80e centile des secteurs) ; clarté = moyenne de ce qu'on voit
  const prof = new Float32Array(N).fill(-Infinity), lum = new Array(N).fill(-1), col = [];
  for (let k = 0; k < N; k++) {
    col.length = 0; let ls = 0, ln = 0;
    for (let a = 0; a < A; a++) { const v = zb[k * A + a]; if (v > -Infinity) col.push(v); if (lb[k * A + a] >= 0) { ls += lb[k * A + a]; ln++; } }
    if (col.length) { col.sort((x, y) => x - y); prof[k] = col[Math.min(col.length - 1, Math.floor(col.length * 0.8))]; }
    if (ln) lum[k] = ls / ln;
  }
  for (let k = 1; k < N; k++) if (prof[k] === -Infinity) prof[k] = prof[k - 1];
  for (let k = N - 2; k >= 0; k--) if (prof[k] === -Infinity) prof[k] = prof[k + 1];
  const out = { cy, cz, R, prof, lum, N };
  PROF.set(key, out); return out;
}
const rOf = (P, k) => (0.3 + ((k + 0.5) / P.N) * 0.7) * P.R;
const kOf = (P, r) => Math.max(0, Math.min(P.N - 1, Math.floor(((r / P.R - 0.3) / 0.7) * P.N)));
/** Bord de la jante (rayon où le caoutchouc commence), en partant de la bande de roulement vers le centre :
 *  1) la matière s'éclaircit nettement (jante claire, enjoliveur…) ; 2) sinon le profil fait une marche (lèvre de jante,
 *  jante creuse) ; 3) sinon null (proportion moyenne). */
export function rimEdge(P) {
  const { prof, lum, R } = P;
  const tyreL = []; for (let k = kOf(P, 0.86 * R); k <= kOf(P, 0.96 * R); k++) if (lum[k] >= 0) tyreL.push(lum[k]);
  tyreL.sort((x, y) => x - y);
  const t0 = tyreL.length ? tyreL[tyreL.length >> 1] : -1;
  if (t0 >= 0 && t0 < 0.3) { // pneu sombre : on cherche la jante plus claire
    for (let k = kOf(P, 0.86 * R); k >= kOf(P, 0.5 * R); k--) {
      const a = lum[k], b = lum[k - 1] ?? a;
      if (a >= 0 && b >= 0 && a > t0 + 0.12 && b > t0 + 0.12) return rOf(P, k) + 0.5 * (0.7 / P.N) * R;
    }
  }
  const kb = kOf(P, 0.8 * R);
  for (let k = kb; k > kOf(P, 0.5 * R); k--) if (Math.abs(prof[k] - prof[k - 1]) > 0.04 * R) return rOf(P, k) - 0.5 * (0.7 / P.N) * R;
  return null;
}
function stripeRing(w, inv, c, side, color, style) {
  // côté extérieur : l'axe X de la roue pointe-t-il vers l'extérieur de la voiture ?
  const o = new THREE.Vector3(1, 0, 0).applyMatrix4(w.matrixWorld).applyMatrix4(inv), o0 = new THREE.Vector3().applyMatrix4(w.matrixWorld).applyMatrix4(inv);
  const outward = Math.sign(o.x - o0.x) === side ? 1 : -1;
  const P = wheelProfile(w, outward); if (!P) return [];
  const R = P.R;
  let rr = rimEdge(P); if (!rr || rr < 0.5 * R || rr > 0.9 * R) rr = 0.72 * R; // repli : proportion moyenne d'une roue
  // surface du flanc au rayon r (interpolée entre tranches : sur un flanc très bombé, la bande reste collée)
  const at = (r) => { const f = (r / R - 0.3) / 0.7 * P.N - 0.5, k = Math.max(0, Math.min(P.N - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - k)); return P.prof[k] * (1 - t) + P.prof[k + 1] * t; };
  // un peu sous le milieu du flanc ; si le pneu y est très arrondi (ballon), on descend vers la jante, là où le flanc
  // est le plus plat, pour que la bande reste face au regard et ne déborde pas sur l'épaule du pneu
  const h = R - rr, slope = (r) => Math.abs(at(r + 0.02 * R) - at(r - 0.02 * R)) / (0.04 * R);
  let mid = rr + h * 0.45; while (mid > rr + h * 0.18 && slope(mid) > 0.6) mid -= 0.01 * R;
  const half = Math.max(0.018 * R, Math.min(0.035 * R, h * 0.09));
  // bandes : liseré simple, double néon (deux anneaux lumineux) ou lettrage (bande plus large, texte en texture)
  const bands = style === 'neon' ? [[Math.max(rr + 0.15 * h, mid - 0.16 * h), half * 0.8], [Math.min(R - 0.12 * h, mid + 0.16 * h), half * 0.8]]
    : style === 'text' ? [[Math.min(mid + 0.05 * h, R - 0.3 * h), Math.min(h * 0.24, 0.09 * R)]] : [[mid, half]];
  const out = [];
  for (const [mR, hw] of bands) {
    const pts = [], S = 8;
    for (let i = 0; i <= S; i++) { const r = mR - hw + (2 * hw * i) / S; pts.push(new THREE.Vector2(r, at(r) + 0.006 * R)); }
    const g = new THREE.LatheGeometry(pts, style === 'text' ? 96 : 48); g.userData.own = true;
    // le tour tourne autour de Y : Y devient l'essieu X (vers l'extérieur), puis centrage sur la roue
    g.rotateZ(-Math.PI / 2 * outward); g.translate(0, P.cy, P.cz);
    let hand = 1;
    if (style === 'text') { // sens du texte vu de l'extérieur : il doit tourner dans le sens des aiguilles d'une montre (lisible en haut)
      const pa = g.attributes.position, n = pts.length, c0 = new THREE.Vector3(0, P.cy, P.cz).applyMatrix4(w.matrixWorld);
      const v0 = new THREE.Vector3().fromBufferAttribute(pa, 0).applyMatrix4(w.matrixWorld).sub(c0), v1 = new THREE.Vector3().fromBufferAttribute(pa, n).applyMatrix4(w.matrixWorld).sub(c0);
      const outW = new THREE.Vector3(side, 0, 0).transformDirection(m0World(w, inv));
      hand = v0.cross(v1).dot(outW) > 0 ? -1 : 1;
    }
    const ring = new THREE.Mesh(g, style === 'text' ? letterMat(color, hand) : style === 'neon' ? neonStripeMat(color) : stripeMat(color)); ring.name = 'rf-liseré';
    w.add(ring); out.push(ring);
  }
  return out;
}
// matrice monde de la voiture (inv = son inverse)
const m0World = (w, inv) => new THREE.Matrix4().copy(inv).invert();
// Lettrage des pneus : « RETROFURY · RACING » deux fois sur le tour, texture partagée (une par couleur et par côté)
const LETTER_MATS = new Map();
function letterMat(color, hand) {
  const key = color + ':' + hand;
  if (LETTER_MATS.has(key)) return LETTER_MATS.get(key);
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.textBaseline = 'middle'; g.textAlign = 'center';
  for (let i = 0; i < 2; i++) {
    g.font = 'italic 900 50px "Arial Black", Arial, sans-serif'; g.fillText('RETROFURY', 512 + i * 1024 - 140, 34);
    g.font = '700 30px Arial, sans-serif'; g.fillText('· RACING ·', 512 + i * 1024 + 240, 34);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  if (hand < 0) t.repeat.x = -1; // tour dans l'autre sens vu de l'extérieur : texte retourné pour se lire à l'endroit
  t.userData.shared = true;
  const mt = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.6, side: THREE.DoubleSide }); mt.userData.shared = true;
  LETTER_MATS.set(key, mt); return mt;
}
const NEON_STRIPE = new Map();
function neonStripeMat(color) {
  if (!NEON_STRIPE.has(color)) { const mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), toneMapped: false, side: THREE.DoubleSide }); mt.userData.shared = mt.userData.neon = true; NEON_STRIPE.set(color, mt); }
  return NEON_STRIPE.get(color);
}
const STRIPE_MATS = new Map();
function stripeMat(color) {
  if (!STRIPE_MATS.has(color)) { const mt = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide }); mt.userData.shared = true; STRIPE_MATS.set(color, mt); }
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
