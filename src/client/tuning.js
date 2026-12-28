// Tuning de carrosserie (garage, onglet Tuning) : pièces générées en code, ajustées à la forme de CHAQUE voiture.
// On « scanne » la carrosserie une fois par modèle (profil bas, largeur, ligne de toit, contour avant/arrière),
// puis on construit les pièces le long de ces mesures : elles épousent n'importe quelle voiture (Meshy, Sketchfab…).
// Aucune texture : peinture couleur carrosserie, carbone ou noir mat, et néons en dégradé additif partagé.
import * as THREE from 'three';
import { ecoKey } from './eco.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Mesure de la carrosserie ----------
const scanCache = new Map();
const NZ = 72, NX = 28, HZ = 110, HX = 44;
/** Mesures de la carrosserie dans le repère de la voiture (m.root). Mises en cache par modèle. */
export function scanBody(m) {
  const key = (m.geoKey || '') + '|' + (m.model?.userData?.rfLift || 0).toFixed(3);
  if (scanCache.has(key)) return scanCache.get(key);
  const o = m.model; if (!o) return null;
  m.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const isWheel = (n) => { for (let p = n; p && p !== o; p = p.parent) if (/wheel|roue|tire|tyre|rim/i.test(p.name)) return true; return false; };
  const pts = [], gpts = [];
  o.traverse((n) => {
    if (!n.isMesh || isWheel(n)) return;
    const glass = n.material?.name === 'rf-vitre', into = glass ? gpts : pts; // vitres : seulement pour la carte des hauteurs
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
        into.push(a.x * fv + b.x * fu + c.x * fw, a.y * fv + b.y * fu + c.y * fw, a.z * fv + b.z * fu + c.z * fw);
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
  // carte des hauteurs du dessus (vitres comprises) : HZ × HX cases, point le plus haut de chacune
  const hmap = new Float32Array(HZ * HX).fill(-Infinity);
  for (const P of [pts, gpts]) for (let i = 0; i < P.length; i += 3) {
    const a = Math.min(HZ - 1, Math.max(0, Math.floor(((P[i + 2] - z0) / L) * HZ))), b = Math.min(HX - 1, Math.max(0, Math.floor(((P[i] + hw) / (2 * hw)) * HX)));
    if (P[i + 1] > hmap[a * HX + b]) hmap[a * HX + b] = P[i + 1];
  }
  for (let k = 0; k < 4; k++) for (let a = 0; a < HZ; a++) for (let b = 0; b < HX; b++) { // trous : moyenne des voisines
    if (hmap[a * HX + b] > -Infinity) continue; let s = 0, c = 0;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = hmap[(a + da) * HX + b + db]; if (a + da >= 0 && a + da < HZ && b + db >= 0 && b + db < HX && v > -Infinity) { s += v; c++; } }
    if (c >= 2) hmap[a * HX + b] = s / c;
  }
  // dessus « robuste » par tranche : 4e case la plus haute (une antenne fine ou un rétro ne comptent pas)
  const rtop = new Float32Array(HZ);
  for (let a = 0; a < HZ; a++) { const row = Array.from(hmap.subarray(a * HX, a * HX + HX)).filter((v) => v > -Infinity).sort((x, y) => y - x); rtop[a] = row.length ? row[Math.min(row.length - 1, 3)] : y0; }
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
    rtop, rt: (z) => { const f = ((z - z0) / L) * HZ - 0.5, i = Math.max(0, Math.min(HZ - 2, Math.floor(f))), t = Math.min(1, Math.max(0, f - i)); return rtop[i] * (1 - t) + rtop[i + 1] * t; },
    hmap, // hauteur du dessus en (x, z), interpolée ; -Infinity hors de la voiture
    hAt: (x, z) => { const fa = ((z - z0) / L) * HZ - 0.5, fb = ((x + hw) / (2 * hw)) * HX - 0.5;
      const a = Math.max(0, Math.min(HZ - 2, Math.floor(fa))), b = Math.max(0, Math.min(HX - 2, Math.floor(fb))), ta = Math.min(1, Math.max(0, fa - a)), tb = Math.min(1, Math.max(0, fb - b));
      const v = (i, j) => hmap[i * HX + j], q = [v(a, b), v(a, b + 1), v(a + 1, b), v(a + 1, b + 1)]; if (q.some((y) => y === -Infinity)) return Math.max(...q);
      return (q[0] * (1 - tb) + q[1] * tb) * (1 - ta) + (q[2] * (1 - tb) + q[3] * tb) * ta; },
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
  if (hatch && style >= 4) style = style === 4 ? 1 : 3; // hayon (col de cygne, drift → grand) : queue de canard → becquet de toit, double étage → grand
  if (!hatch && style === 4) return ducktail(S);
  if (!hatch && style === 5) return doubleWing(S, zDeck, yDeck, yEdge, zEdge);
  if (!hatch && style === 6) return swanWing(S, zDeck, yDeck, yEdge, zEdge, Math.min(2 * S.hw * 0.9, 1.8));
  if (!hatch && style === 7) return driftWing(S, zDeck, yDeck, yEdge, zEdge, Math.min(2 * S.hw * 0.98, 2.0));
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
  if (style === 4) return blower(S, yc, zc, slope);
  if (style === 5) return bulge(S, zA, zB);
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

// ---------- Pièces ajoutées le 15/12 au soir (« plein de tuning », planche 2) ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cyl = (r0, r1, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg).toNonIndexed(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); g.deleteAttribute('uv'); return g; };
/** Toit pour les pièces du 15/12 au soir : sur le dessus robuste (antennes ignorées) ; zr0 = arrière, zr1 = avant. */
function roofZone(S) {
  // hauteur lissée (médiane sur 50 cm) : un lumineux de taxi, une écope ou une barre courte ne font pas « le toit »
  const med = (z) => { const v = []; for (let d = -0.25; d <= 0.25; d += 0.05) v.push(S.rt(z + d)); v.sort((a, b) => a - b); return v[v.length >> 1]; };
  let yT = -Infinity, zT = 0; for (let z = S.z0 + 0.3; z < S.z1 - 0.3; z += 0.02) { const y = med(z); if (y > yT) { yT = y; zT = z; } }
  let zr0 = zT, zr1 = zT; const lim = yT - S.H * 0.07;
  while (zr0 > S.z0 + 0.05 && med(zr0 - 0.02) > lim) zr0 -= 0.02;
  while (zr1 < S.z1 - 0.05 && med(zr1 + 0.02) > lim) zr1 += 0.02;
  return zr1 - zr0 < 0.3 ? null : { zr0, zr1, y: yT };
}
/** Demi-largeur du toit en z : là où le dessus reste à moins de 5 cm du point le plus haut de la tranche. */
function roofHalf(S, z) { const yt = S.rt(z); let w = 0.2; for (let x = 0.2; x < S.hw; x += 0.02) { if (S.hAt(x, z) > yt - 0.05 && S.hAt(-x, z) > yt - 0.05) w = x; else break; } return w; }
/** Toit : 1 barres de toit, 2 galerie + roue de secours, 3 rampe à LED, 4 coffre de toit. */
function roofRack(S, style) {
  const r = P(); r.glow = []; const roof = roofZone(S); if (!roof || roof.zr1 - roof.zr0 < 0.45) return r;
  const za = roof.zr0 + 0.06, zb = roof.zr1 - 0.04, len = zb - za, zm = (za + zb) / 2, w = roofHalf(S, zm) * 0.86;
  const yAt = (z) => S.rt(z);
  // rails longitudinaux sur le toit (toutes les versions)
  for (const sx of [1, -1]) {
    const path = [0, 0.25, 0.5, 0.75, 1].map((t) => V3(sx * w, yAt(za + t * len) + 0.025, za + t * len));
    r.dark.push(sweep(path, round([[-0.018, -0.02], [0.018, -0.02], [0.018, 0.02], [-0.018, 0.02]]), () => V3(1, 0, 0)));
  }
  const bar = (z, h, span = w) => { const y = yAt(z) + h; r.dark.push(sweep([V3(-span, y, z), V3(span, y, z)], round([[-0.04, -0.012], [0.04, -0.012], [0.05, 0.0], [0.035, 0.014], [-0.04, 0.012]].map(([a, b]) => [-a, b]).reverse()), () => V3(0, 0, 1)));
    for (const sx of [1, -1]) r.dark.push(box(0.04, h, 0.06, sx * span * 0.98, yAt(z) + h / 2 + 0.02, z)); return y; };
  if (style === 1 || style === 4) { bar(za + len * 0.18, 0.07); bar(zb - len * 0.18, 0.07); }
  if (style === 4) { // coffre de toit fuselé, noir brillant
    const L2 = Math.min(1.5, len * 0.82), z0 = zm - L2 / 2, y = Math.max(yAt(za + len * 0.18), yAt(zb - len * 0.18)) + 0.085;
    const path = []; for (let i = 0; i <= 10; i++) path.push(V3(0, y, z0 + (L2 * i) / 10));
    r.dark.push(sweep(path, round([[-0.36, 0], [-0.33, 0.16], [0.33, 0.16], [0.36, 0]], 0.3), () => V3(1, 0, 0), { taper: 0.22 }));
  }
  if (style === 2) { // galerie tubulaire + roue de secours couchée
    const h = 0.11, ys = (z) => yAt(z) + h;
    for (const sx of [1, -1]) r.dark.push(sweep([0, 0.5, 1].map((t) => V3(sx * w, ys(za + t * len), za + t * len)), [[-0.015, -0.015], [0.015, -0.015], [0.015, 0.015], [-0.015, 0.015]], () => V3(1, 0, 0)));
    const nb = Math.max(4, Math.round(len / 0.16));
    for (let i = 0; i <= nb; i++) { const z = za + (len * i) / nb; r.dark.push(box(2 * w, i === 0 || i === nb ? 0.03 : 0.012, i === 0 || i === nb ? 0.03 : 0.04, 0, ys(z) - (i === 0 || i === nb ? 0 : 0.03), z)); }
    for (const t of [0, 0.5, 1]) for (const sx of [1, -1]) r.dark.push(box(0.025, h, 0.025, sx * w, yAt(za + t * len) + h / 2, za + t * len));
    const tr = Math.min(0.3, w * 0.55), tz = za + len * 0.3, tg = new THREE.TorusGeometry(tr, 0.085, 10, 28); tg.rotateX(Math.PI / 2); tg.translate(0, ys(tz) + 0.05, tz); r.dark.push(strip(tg));
    r.chrome = [cyl(tr * 0.62, tr * 0.62, 0.12, 20, 0, ys(tz) + 0.05, tz)];
  }
  if (style === 3) { // rampe à LED au bord avant du toit
    const z = zb - 0.06, y = bar(z, 0.1, w * 1.02);
    r.dark.push(box(2 * w * 0.92, 0.075, 0.07, 0, y + 0.03, z + 0.03));
    r.glow.push(box(2 * w * 0.88, 0.045, 0.01, 0, y + 0.03, z + 0.068));
    for (let k = 1; k < 8; k++) r.dark.push(box(0.008, 0.05, 0.012, -w * 0.88 + (2 * w * 0.88 * k) / 8, y + 0.03, z + 0.07));
  }
  return r;
}
/** Phares additionnels : 1 quatre longues-portées sur barre (rallye), 2 antibrouillards jaunes ronds. */
function extraLights(S, style) {
  const r = P(); r.glow = []; r.amber = []; r.chrome = [];
  if (style === 1) {
    const wx = Math.min(S.hw * 0.62, 0.62), xs = [-1, -1 / 3, 1 / 3, 1].map((t) => t * wx), y = S.y0 + Math.min(0.42, S.H * 0.32);
    let zf = -Infinity; for (const x of xs) zf = Math.max(zf, S.front[S.xi(x)]);
    const z = zf + 0.07;
    r.dark.push(sweep([V3(-wx - 0.1, y - 0.1, z - 0.05), V3(wx + 0.1, y - 0.1, z - 0.05)], round([[-0.02, -0.02], [0.02, -0.02], [0.02, 0.02], [-0.02, 0.02]]), () => V3(0, 0, 1)));
    for (const sx of [1, -1]) r.dark.push(box(0.03, 0.03, Math.max(0.04, z - 0.05 - S.front[S.xi(sx * wx)] + 0.04), sx * (wx + 0.06), y - 0.1, (z - 0.05 + S.front[S.xi(sx * wx)]) / 2));
    for (const x of xs) {
      r.dark.push(cyl(0.085, 0.07, 0.08, 20, x, y, z, Math.PI / 2));
      r.dark.push(box(0.025, 0.08, 0.03, x, y - 0.06, z - 0.03));
      r.chrome.push(cyl(0.088, 0.088, 0.012, 20, x, y, z + 0.04, Math.PI / 2));
      r.glow.push(cyl(0.074, 0.074, 0.008, 20, x, y, z + 0.046, Math.PI / 2));
    }
  } else {
    for (const sx of [1, -1]) {
      const x = sx * Math.min(S.hw * 0.66, 0.66), y = S.y0 + 0.13, z = S.front[S.xi(x)] - 0.005;
      r.dark.push(cyl(0.07, 0.06, 0.07, 20, x, y, z, Math.PI / 2));
      r.chrome.push(cyl(0.072, 0.072, 0.01, 20, x, y, z + 0.035, Math.PI / 2));
      r.amber.push(cyl(0.06, 0.06, 0.008, 20, x, y, z + 0.04, Math.PI / 2));
    }
  }
  return r;
}
/** Bavettes derrière chaque roue (rallye), couleur au choix. */
function mudFlaps(S, color) {
  const r = P(); r.col = [];
  for (const W of S.wheels) {
    const z = W.z - W.r * 1.1, sx = Math.sign(W.x) || 1; if (z < S.z0 + 0.04) continue;
    const top = Math.min(W.y + W.r * 0.15, S.at(S.sill, z) + 0.06), bot = Math.max(0.06, W.y - W.r + 0.07), h = top - bot; if (h < 0.1) continue;
    const wd = Math.min(0.3, Math.max(0.18, W.r * 0.75)), x = sx * (Math.abs(W.x) + 0.01);
    r.col.push([color, box(wd, h, 0.01, x, bot + h / 2, z, 0.06)]);
    r.dark.push(box(wd * 0.9, 0.025, 0.014, x, bot + 0.03, z - 0.003, 0.06));
  }
  return r;
}
/** Crochets de remorquage : boucle colorée à l'avant (côté droit) et à l'arrière (côté gauche). */
function towHooks(S, color) {
  const r = P(); r.col = [];
  for (const [front, sx] of [[true, 1], [false, -1]]) {
    const x = sx * S.hw * 0.42, y = S.y0 + Math.min(0.3, S.H * 0.2), z = front ? S.front[S.xi(x)] : S.rear[S.xi(x)], dir = front ? 1 : -1;
    const tg = new THREE.TorusGeometry(0.05, 0.013, 8, 20); tg.rotateY(Math.PI / 2); tg.translate(x, y, z + dir * 0.035); r.col.push([color, strip(tg)]);
    r.col.push([color, box(0.04, 0.03, 0.05, x, y - 0.045, z + dir * 0.005)]);
  }
  return r;
}
/** Antenne : 1 aileron de requin sur l'arrière du toit, 2 antenne fouet avec fanion. */
function antenna(S, style) {
  const r = P(); r.col = [];
  if (style === 1) {
    const roof = roofZone(S); if (!roof) return r;
    const z = roof.zr0 + 0.28, y = S.rt(z + 0.08) - 0.005;
    const sh = new THREE.Shape(); sh.moveTo(0.2, 0); sh.quadraticCurveTo(0.06, 0.01, -0.02, 0.075); sh.lineTo(-0.035, 0.07); sh.quadraticCurveTo(-0.03, 0.03, -0.04, 0); sh.lineTo(0.2, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -0.025); g.rotateY(-Math.PI / 2); g.translate(0, y, z); r.paint.push(strip(g));
  } else {
    const z = S.z0 + 0.22, x = -(S.at(S.side, z) - 0.16), y = S.hAt(x, z) - 0.01, H = 1.15, tilt = 0.12;
    const pole = new THREE.CylinderGeometry(0.004, 0.008, H, 6); pole.translate(0, H / 2, 0); pole.rotateX(-tilt); pole.translate(x, y, z); r.dark.push(strip(pole));
    r.dark.push(cyl(0.02, 0.025, 0.04, 10, x, y + 0.01, z));
    const ty = y + H * Math.cos(tilt), tz = z - H * Math.sin(tilt);
    const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(-0.3, -0.06); fl.lineTo(0, -0.14); fl.lineTo(0, 0);
    const fg = new THREE.ShapeGeometry(fl); fg.rotateY(Math.PI / 2); fg.rotateX(-tilt); fg.translate(x, ty - 0.01, tz); r.col.push([0xff6a1a, strip(fg)]);
  }
  return r;
}
/** Dérive arrière (type prototype d'endurance) : lame verticale dans l'axe, du toit jusqu'au bord du coffre. */
function sharkFin(S) {
  const r = P(), roof = roofZone(S); if (!roof) return r;
  const za = roof.zr0 + 0.05, zb = S.z0 + 0.12; if (za - zb < 0.5 || S.rt(zb + 0.1) > roof.y - 0.3) return r; // hayon : pas de dérive
  const N = 14, pts = [], top = [];
  for (let i = 0; i <= N; i++) { const z = za + ((zb - za) * i) / N, t = i / N; pts.push([z, S.hAt(0, z) - 0.02]); top.push([z, Math.max(S.hAt(0, z) + 0.02, roof.y - 0.02 + (S.rt(zb) + 0.24 - roof.y + 0.02) * t)]); } // arête droite, du toit au bord arrière
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) sh.lineTo(p[0], p[1]);
  for (const p of top.slice().reverse()) sh.lineTo(p[0], p[1]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2); g.translate(0.009, 0, 0); r.paint.push(strip(g));
  return r;
}
/** Bandeau de pare-brise (« sun strip ») : bande collée en haut du pare-brise avec le lettrage RETROFURY. */
function sunStrip(S, look) {
  const r = P(); r.strip = null; const roof = roofZone(S); if (!roof) return r;
  const yR = S.rt(roof.zr1), za = roof.zr1 - 0.02;
  let zb = za; for (let z = za; z < S.z1; z += 0.01) { if (S.hAt(0, z) < yR - 0.13) break; zb = z; }
  if (zb - za < 0.06) return r;
  const w = roofHalf(S, za) * 0.97, NXs = 24, NZs = 6, pos = [], uv = [], idx = [];
  for (let j = 0; j <= NZs; j++) for (let i = 0; i <= NXs; i++) {
    const x = -w + (2 * w * i) / NXs, z = za + ((zb - za) * j) / NZs;
    pos.push(x, S.hAt(x, z) + 0.008, z); uv.push(i / NXs, 1 - j / NZs);
  }
  for (let j = 0; j < NZs; j++) for (let i = 0; i < NXs; i++) { const a = j * (NXs + 1) + i, b = a + 1, c = a + NXs + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  r.strip = [look, g];
  return r;
}
const STRIP_MATS = new Map();
function stripTex(look) {
  if (STRIP_MATS.has(look.id)) return STRIP_MATS.get(look.id);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = look.bg; g.fillRect(0, 0, 1024, 128);
  g.font = 'italic 900 86px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (look.glow) { g.shadowColor = look.fg; g.shadowBlur = 18; }
  g.fillStyle = look.fg; g.fillText('RETROFURY', 512, 68);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, emissive: look.glow ? 0xffffff : 0x000000, emissiveMap: look.glow ? tex : null, emissiveIntensity: look.glow ? 0.6 : 0 });
  m.userData.shared = true; tex.userData.shared = true; STRIP_MATS.set(look.id, m); return m;
}
/** Compresseur apparent (« blower ») : carter chromé qui traverse le capot, deux cornets et un papillon noir. */
function blower(S, yc, zc, slope) {
  const r = P(); r.chrome = [];
  r.chrome.push(box(0.34, 0.14, 0.42, 0, yc + 0.05, zc, -slope));
  for (let k = 0; k < 6; k++) r.dark.push(box(0.36, 0.012, 0.02, 0, yc + 0.02 + k * 0.02, zc - 0.22 + 0.0, -slope));
  r.chrome.push(box(0.3, 0.05, 0.3, 0, yc + 0.145, zc, -slope));
  for (const dz of [-0.08, 0.08]) { r.chrome.push(cyl(0.07, 0.085, 0.11, 18, 0, yc + 0.225, zc + dz)); r.dark.push(cyl(0.06, 0.06, 0.112, 18, 0, yc + 0.226, zc + dz)); }
  r.dark.push(box(0.26, 0.06, 0.34, 0, yc + 0.31, zc + 0.02, -0.08)); r.dark.push(box(0.24, 0.07, 0.015, 0, yc + 0.32, zc + 0.19));
  return r;
}
/** Bossage de capot (« power bulge ») : longue bosse couleur caisse. */
function bulge(S, zA, zB) {
  const r = P(), L2 = Math.min(0.9, zB - zA - 0.05), z0 = zA + 0.02, path = [];
  for (let i = 0; i <= 10; i++) { const z = z0 + (L2 * i) / 10; path.push(V3(0, S.hAt(0, z) - 0.015, z)); }
  r.paint.push(sweep(path, round([[-0.32, 0], [-0.22, 0.06], [0.22, 0.06], [0.32, 0]], 0.35), () => V3(1, 0, 0), { taper: 0.18 }));
  return r;
}
/** Aileron col de cygne : le plan est tenu PAR LE DESSUS par deux pieds recourbés. */
function swanWing(S, zDeck, yDeck, yEdge, zEdge, span) {
  const r = P(), chord = 0.32, zc = Math.max(zEdge + chord * 0.4, zDeck - 0.04), y = Math.max(yDeck, yEdge) + 0.2;
  const foil = [[0.0, 0.0], [0.05, 0.03], [0.14, 0.04], [0.26, 0.02], [0.34, 0.06], [0.36, 0.05], [0.25, 0.0], [0.12, -0.008], [0.03, -0.01]].map(([a, b]) => [a * chord / 0.34, b]);
  r.dark.push(sweep([-1, 1].map((t) => V3(t * span / 2, y, zc + chord * 0.5)), foil.map(([a, b]) => [-a, b]).reverse(), () => V3(0, 0, 1)));
  for (const sx of [1, -1]) {
    const x = sx * span * 0.24, yb = S.at(S.top, zc + 0.12), path = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * Math.PI; path.push(V3(x, yb + (y + 0.07 - yb) * Math.sin(Math.min(Math.PI / 2, a)) + (t > 0.5 ? -(y + 0.07 - (y + 0.03)) * Math.sin((t - 0.5) * Math.PI) : 0), zc + 0.12 - 0.18 * (1 - Math.cos(a)) / 2)); }
    r.dark.push(sweep(path, [[-0.012, -0.03], [0.012, -0.03], [0.012, 0.03], [-0.012, 0.03]], () => V3(1, 0, 0), { up: (i) => { const p = path[Math.max(0, i - 1)], q = path[Math.min(12, i + 1)], d = q.clone().sub(p).normalize(); return V3(0, -d.z, d.y); } }));
    r.paint.push(box(0.012, 0.16, chord * 1.2, sx * (span / 2 + 0.006), y + 0.02, zc + chord * 0.45));
  }
  return r;
}
/** Grand aileron de drift : très haut, grand plan, flancs immenses, pieds inclinés. */
function driftWing(S, zDeck, yDeck, yEdge, zEdge, span) {
  const r = P(), chord = 0.4, zc = Math.max(zEdge + 0.1, zDeck - 0.06), y = Math.max(yDeck, yEdge) + 0.42;
  const foil = [[0.0, 0.0], [0.05, 0.03], [0.14, 0.04], [0.26, 0.02], [0.34, 0.07], [0.36, 0.06], [0.25, 0.0], [0.12, -0.008], [0.03, -0.01]].map(([a, b]) => [a * chord / 0.34, b]);
  r.dark.push(sweep([-1, 1].map((t) => V3(t * span / 2, y, zc + chord * 0.3)), foil.map(([a, b]) => [-a, b]).reverse(), () => V3(0, 0, 1)));
  for (const sx of [1, -1]) {
    const x = sx * span * 0.3, yb = S.at(S.top, zc);
    const h = y - yb; r.dark.push(box(0.03, h / Math.cos(0.25), 0.1, x, (y + yb) / 2, zc - 0.03, -0.25));
    r.paint.push(box(0.014, 0.26, chord * 1.2, sx * (span / 2 + 0.007), y + 0.03, zc - 0.03 + chord * 0.15));
  }
  return r;
}
/** Pare-buffle tubulaire (tout-terrain) devant la calandre. */
function bullBar(S) {
  const r = P(); r.chrome = [];
  const wx = Math.min(S.hw * 0.62, 0.66), yb = S.y0 + 0.1, yt = S.y0 + Math.min(0.62, S.H * 0.48);
  let zf = -Infinity; for (let x = -wx; x <= wx; x += 0.05) zf = Math.max(zf, S.front[S.xi(x)]);
  const z = zf + 0.1, tube = (pts) => r.dark.push(sweep(pts, [...Array(10)].map((_, i) => [Math.cos((i / 10) * Math.PI * 2) * 0.025, Math.sin((i / 10) * Math.PI * 2) * 0.025]), (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(); return Math.abs(d.y) > 0.7 ? V3(1, 0, 0) : V3(0, 0, 1); }, { up: (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(); return Math.abs(d.y) > 0.7 ? V3(0, 0, 1) : V3(0, 1, 0); } }));
  // arceau en U inversé
  const arc = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16), x = -Math.cos(a) * wx * 0.55; arc.push(V3(x, yb + (yt - yb) * (i === 0 || i === 16 ? 0 : 0.75 + 0.25 * Math.sin(a)), z + 0.03)); }
  arc[0].y = yb; arc[16].y = yb;
  const L = []; for (let i = 0; i <= 8; i++) L.push(V3(-wx * 0.55, yb + ((yt - yb) * 0.75 * i) / 8, z + 0.03)); for (let i = 1; i <= 12; i++) { const a = Math.PI * (i / 12); L.push(V3(-Math.cos(a) * wx * 0.55, yb + (yt - yb) * (0.75 + 0.25 * Math.sin(a)), z + 0.03)); } for (let i = 7; i >= 0; i--) L.push(V3(wx * 0.55, yb + ((yt - yb) * 0.75 * i) / 8, z + 0.03));
  tube(L);
  tube([V3(-wx, yb + 0.12, z - 0.04), V3(-wx * 0.55, yb + 0.14, z + 0.03), V3(wx * 0.55, yb + 0.14, z + 0.03), V3(wx, yb + 0.12, z - 0.04)]);
  tube([V3(-wx * 0.55, yb + (yt - yb) * 0.45, z + 0.03), V3(wx * 0.55, yb + (yt - yb) * 0.45, z + 0.03)]);
  r.dark.push(box(wx * 1.3, 0.04, 0.06, 0, yb + 0.03, z - 0.01));
  return r;
}
/** Échappement arrière : 2 grosse double sortie centrale, 3 quatre sorties. */
function rearPipes(S, style) {
  const r = P(); r.chrome = [];
  const y = S.y0 + 0.11, xs = style === 2 ? [-0.09, 0.09] : [-0.5, -0.36, 0.36, 0.5].map((t) => t * Math.min(1, S.hw / 0.95)), rr = style === 2 ? 0.065 : 0.045;
  for (const x of xs) {
    const z = S.rear[S.xi(x)] + 0.02;
    r.chrome.push(cyl(rr, rr, 0.2, 20, x, y, z, Math.PI / 2));
    r.dark.push(cyl(rr * 0.8, rr * 0.8, 0.202, 16, x, y, z, Math.PI / 2));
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
  grp.userData.mats = [mat, tm]; grp.userData.base = new THREE.Color(color);
  const za = S.zr + S.R * 1.1, zb = S.zf - S.R * 1.1;
  for (const sx of [1, -1]) {
    const cg = new THREE.CylinderGeometry(0.014, 0.014, Math.max(0.3, zb - za), 6); cg.userData.own = true;
    const t = new THREE.Mesh(cg, tm);
    t.rotation.x = Math.PI / 2; t.position.set(sx * (S.at(S.side, (za + zb) / 2) - 0.12), S.at(S.sill, (za + zb) / 2) - 0.015, (za + zb) / 2); grp.add(t);
  }
  return grp;
}


// ---------- Lumières, vitres teintées, étriers, néons animés (15/12 soir) ----------
const GLOW_MATS = new Map();
function glowMat(c) { if (!GLOW_MATS.has(c)) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), toneMapped: false }); m.userData.shared = true; GLOW_MATS.set(c, m); } return GLOW_MATS.get(c); }
// Teintes : verre partagé par teinte (les vitres d'origine sont remises au retrait du tuning)
export const TINTS = { fume: { color: 0x020305, opacity: 0.8, metalness: 0.2 }, limo: { color: 0x000000, opacity: 0.94, metalness: 0.3 },
  bleu: { color: 0x0f2a8a, opacity: 0.88, metalness: 0.9, roughness: 0.04 }, or: { color: 0x8a5a0c, opacity: 0.9, metalness: 0.95, roughness: 0.05 }, rose: { color: 0x7a1060, opacity: 0.86, metalness: 0.85, roughness: 0.05 } };
const TINT_MATS = new Map();
function tintMat(k) {
  if (!TINT_MATS.has(k)) { const d = TINTS[k] || TINTS.fume; const m = new THREE.MeshStandardMaterial({ name: 'rf-vitre', color: d.color, roughness: d.roughness ?? 0.03, metalness: d.metalness, envMapIntensity: 2.6, transparent: true, opacity: d.opacity, depthWrite: false }); m.userData.shared = true; TINT_MATS.set(k, m); }
  return TINT_MATS.get(k);
}
const isGlassMat = (mt) => mt?.name === 'rf-vitre'; // vitres d'habitacle reconnues au chargement (pas les verres de phares)
/** Vitres teintées : seulement les voitures qui ont de vraies vitres (verre séparé) ; les autres n'ont rien à teinter. */
export function hasWindows(m) { let ok = false; m.model?.traverse((n) => { if (n.isMesh && (Array.isArray(n.material) ? n.material : [n.material]).some(isGlassMat)) ok = true; }); return ok; }
function tintWindows(m, k, S) {
  const tm = tintMat(k); m.tintSave = [];
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert(), belt = S.y0 + S.H * 0.45;
  m.model.traverse((n) => {
    if (!n.isMesh) return;
    if (boxIn(n, inv).getCenter(_p).y < belt) return; // verres de phares classés « vitre » : sous la ceinture de caisse
    if (Array.isArray(n.material)) { if (n.material.some(isGlassMat)) { m.tintSave.push([n, n.material]); n.material = n.material.map((x) => (isGlassMat(x) ? tm : x)); } }
    else if (isGlassMat(n.material)) { m.tintSave.push([n, n.material]); n.material = tm; }
  });
}
/** Étriers de frein colorés : dans chaque roue, derrière les rayons, fixes (ne tournent pas avec la roue mais braquent). */
const CALIPER = new Map();
function caliperGeo(R) {
  const k = R.toFixed(3); if (CALIPER.has(k)) return CALIPER.get(k);
  // arc de ~60° entre 0,5 et 0,8 R, dans le plan (y, z) de la roue, épaisseur selon x
  const sh = new THREE.Shape(), a0 = Math.PI * 0.64, a1 = Math.PI * 0.88, r0 = 0.56 * R, r1 = 0.76 * R;
  sh.absarc(0, 0, r1, a0, a1, false); sh.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); sh.absarc(0, 0, r0, a1, a0, true); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -0.025); g.rotateY(Math.PI / 2); g.deleteAttribute('uv'); // forme (y, z) : z de la forme → x
  // forme : x de la forme = z (avant), y = haut ; l'arc est donc vers l'arrière et le haut de la roue
  g.userData.shared = true; CALIPER.set(k, g); return g;
}
function brakeCalipers(m, S, color) {
  m.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert();
  m.calipers = [];
  for (const w of m.wheels) {
    if (!w.parent) continue;
    const b = boxIn(w, inv), c = b.getCenter(new THREE.Vector3()), side = c.x >= 0 ? 1 : -1, R = (b.max.y - b.min.y) / 2, hw = (b.max.x - b.min.x) / 2;
    const o = new THREE.Vector3(1, 0, 0).applyMatrix4(w.matrixWorld).applyMatrix4(inv), o0 = new THREE.Vector3().applyMatrix4(w.matrixWorld).applyMatrix4(inv);
    const outward = Math.sign(o.x - o0.x) === side ? 1 : -1;
    const P = wheelProfile(w, outward); let rr = P ? rimEdge(P) : null; if (!rr || rr < 0.5 * R || rr > 0.9 * R) rr = 0.72 * R;
    // face des rayons : la surface la plus enfoncée vue de côté vers 0,6 de la jante ; l'étrier se cache juste derrière
    const mesh = new THREE.Mesh(caliperGeo(rr), stripeMat(color)); mesh.name = 'rf-etrier';
    const xIn = c.x - side * hw * 0.15; // derrière le voile de la jante
    // repère du parent de la roue (pivot de braquage ou nœud du modèle)
    const pinv = new THREE.Matrix4().copy(w.parent.matrixWorld).invert().multiply(m.root.matrixWorld);
    const p = new THREE.Vector3(xIn, c.y, c.z).applyMatrix4(pinv);
    const q = new THREE.Quaternion().setFromRotationMatrix(pinv);
    mesh.position.copy(p); mesh.quaternion.copy(q);
    const sc = new THREE.Vector3(); pinv.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); mesh.scale.copy(sc);
    if (side < 0) mesh.scale.x *= -1;
    w.parent.add(mesh); m.calipers.push(mesh);
  }
}
/** Effets animés du tuning (néons qui pulsent, arc-en-ciel, gyrophare) : appelé à chaque image (course et garage). */
const _hsl = new THREE.Color();
export function tuneFx(m, time) {
  const fx = m.tune?.neonfx; if (!fx || !m.neon) return;
  const mats = m.neon.userData.mats, base = m.neon.userData.base; if (!mats) return;
  let k = 1, col = base;
  if (fx === 1) k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 4.2));
  else if (fx === 2) col = _hsl.setHSL((time * 0.18) % 1, 1, 0.55);
  else if (fx === 3) { const ph = Math.floor(time * 6) % 4; col = _hsl.set(ph < 2 ? 0xff1a2a : 0x2a5aff); k = ph % 2 ? 0.35 : 1; }
  mats[0].color.copy(col).multiplyScalar(k); mats[1].color.copy(col).multiplyScalar(2.2 * k);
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
  CARBON.customProgramCacheKey = () => 'rf-carbon' + ecoKey(); CARBON.userData.shared = true;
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
  const drop = [0, 0.025, 0.05, -0.07][t.drop] || 0; // 3 = surélevée (tout-terrain)
  m.model.position.y -= drop; m.model.userData.rfDrop = drop;
  const S = scanBody(m); if (!S) return;
  const parts = [skirts(S, t.skirt), t.front === 4 ? bullBar(S) : t.front ? lip(S, t.front, false) : null,
    t.roof ? roofRack(S, t.roof) : null, t.lights ? extraLights(S, t.lights) : null, t.flaps != null ? mudFlaps(S, t.flaps) : null, t.hook != null ? towHooks(S, t.hook) : null,
    t.antenna ? antenna(S, t.antenna) : null, t.fin ? sharkFin(S) : null, t.sun ? sunStrip(S, t.sun) : null, t.pipes >= 2 ? rearPipes(S, t.pipes) : null, t.rear ? lip(S, t.rear, true) : null,
    t.wing ? wing(S, t.wing) : null, t.hood ? hood(S, t.hood) : null, t.flare ? flares(S, t.flare) : null,
    t.louvre ? louvres(S) : null, t.scoop ? roofScoop(S) : null, t.canard ? canards(S) : null, t.pipes === 1 ? sidePipes(S) : null].filter(Boolean);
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
  // pièces lumineuses, colorées et bandeau de pare-brise
  const gl = merge(parts.flatMap((p) => p.glow || [])), am = merge(parts.flatMap((p) => p.amber || []));
  if (gl) { gl.userData.own = true; grp.add(new THREE.Mesh(gl, glowMat(0xfff4d8))); }
  if (am) { am.userData.own = true; grp.add(new THREE.Mesh(am, glowMat(0xffb81a))); }
  const byCol = new Map(); for (const p of parts) for (const [c, g] of p.col || []) (byCol.get(c) || byCol.set(c, []).get(c)).push(g);
  for (const [c, l] of byCol) { const g = merge(l); g.userData.own = true; const me = new THREE.Mesh(g, stripeMat(c)); me.castShadow = true; grp.add(me); }
  for (const p of parts) if (p.strip) { p.strip[1].userData.own = true; grp.add(new THREE.Mesh(p.strip[1], stripTex(p.strip[0]))); }
  m.body.add(grp); m.tuning = grp;
  if (t.tint) tintWindows(m, t.tint, S);
  if (t.brake != null) brakeCalipers(m, S, t.brake);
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
  for (const [n, mt] of m.tintSave || []) n.material = mt; m.tintSave = null;
  for (const c of m.calipers || []) c.parent?.remove(c); m.calipers = null;
  if (m.model?.userData.rfDrop) { m.model.position.y += m.model.userData.rfDrop; m.model.userData.rfDrop = 0; }
}
