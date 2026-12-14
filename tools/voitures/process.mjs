// node process.mjs in.glb out.glb [--keep=+|-] [--iters=N] [--nscale=k] [--nosym]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, quantize, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [inF, outF, ...opt] = process.argv.slice(2);
const O = Object.fromEntries(opt.map((s) => { const [k, v] = s.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const KEEP = O.keep === '-' ? -1 : 1, ITERS = +(O.iters ?? 6), NSCALE = O.nscale != null ? +O.nscale : null;
const doc = await io.read(inF);
await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
let pos = Array.from(P.getArray()), uv = Array.from(U.getArray()), idx = Array.from(I.getArray());
const nv0 = pos.length / 3;
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv0; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i * 3 + k]); mx[k] = Math.max(mx[k], pos[i * 3 + k]); }
const size = mx.map((v, k) => v - mn[k]);
// axe latéral = le plus petit des deux axes horizontaux (x/z)
const LAT = size[0] < size[2] ? 0 : 2;
// plan de symétrie : on cherche le décalage qui minimise l'écart entre la moitié et son miroir (sinon centre de la boîte)
const c0 = (mn[LAT] + mx[LAT]) / 2;
function symErr(c) { // échantillon : distance moyenne au plus proche miroir (grille)
  const cell = size[LAT] / 40, G = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < nv0; i += 3) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; const k = key(...p); (G.get(k) || G.set(k, []).get(k)).push(p); }
  let s = 0, n = 0;
  for (let i = 0; i < nv0; i += 37) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; p[LAT] = 2 * c - p[LAT];
    let best = 1e9; const [a, b, d] = p.map((v) => Math.floor(v / cell));
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const q of G.get(`${a + x},${b + y},${d + z}`) || []) best = Math.min(best, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2);
    s += Math.min(Math.sqrt(best), cell * 1.5); n++;
  }
  return s / n;
}
let C = c0, E = symErr(c0);
for (let d = -0.03; d <= 0.03001; d += 0.005) { const c = c0 + d * size[LAT], e = symErr(c); if (e < E) { E = e; C = c; } }
console.log('axe', LAT, 'plan', (C - c0).toFixed(4), 'écart miroir', (E / size[LAT] * 100).toFixed(2) + ' % largeur', 'err centre', (symErr(c0) / size[LAT] * 100).toFixed(2));
// ---- 1. symétrie douce : chaque point est rapproché de la position miroir de la surface d'en face,
// seulement si l'écart est petit (défaut de modélisation) ; les vrais éléments asymétriques (volant, siège conducteur) restent.
const npos = pos.slice(), nuv = uv.slice(), onPlane = new Uint8Array(nv0), tris = idx.slice();
const SYM = O.nosym ? 0 : +(O.sym ?? 0.035) * size[LAT]; // écart max corrigé
if (SYM > 0) {
  const cell = SYM * 1.2, TG = new Map(), key = (a, b, c) => a + ',' + b + ',' + c;
  const V = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let t = 0; t < idx.length; t += 3) {
    const ps = [V(idx[t]), V(idx[t + 1]), V(idx[t + 2])], lo = [0, 1, 2].map((k) => Math.floor((Math.min(ps[0][k], ps[1][k], ps[2][k]) - 1e-9) / cell)), hi = [0, 1, 2].map((k) => Math.floor(Math.max(ps[0][k], ps[1][k], ps[2][k]) / cell));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); (TG.get(k) || TG.set(k, []).get(k)).push(t); }
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function closest(p, a, b, c) { // Ericson, point le plus proche sur un triangle
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + v * ab[0], a[1] + v * ab[1], a[2] + v * ab[2]]; }
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + w * ac[0], a[1] + w * ac[1], a[2] + w * ac[2]]; }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [b[0] + w * (c[0] - b[0]), b[1] + w * (c[1] - b[1]), b[2] + w * (c[2] - b[2])]; }
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
  }
  let moved = 0, kept = 0, sum = 0;
  for (let i = 0; i < nv0; i++) {
    const p = V(i); p[LAT] = 2 * C - p[LAT];
    const g = p.map((v) => Math.floor(v / cell)); let best = Infinity, bq = null;
    for (const t of TG.get(key(...g)) || []) { const q = closest(p, V(idx[t]), V(idx[t + 1]), V(idx[t + 2])); const d = dot(sub(q, p), sub(q, p)); if (d < best) { best = d; bq = q; } }
    if (!bq || Math.sqrt(best) > SYM) { kept++; continue; }
    const w = Math.sqrt(best) < SYM * 0.6 ? 0.5 : 0.5 * (SYM - Math.sqrt(best)) / (SYM * 0.4); // fondu près de la limite
    const m = [bq[0], bq[1], bq[2]]; m[LAT] = 2 * C - m[LAT];
    for (let k = 0; k < 3; k++) npos[i * 3 + k] = pos[i * 3 + k] + w * (m[k] - pos[i * 3 + k]);
    moved++; sum += Math.sqrt(best);
  }
  console.log('symétrie : corrigés', moved, 'laissés', kept, 'écart moyen corrigé', (sum / moved / size[LAT] * 100).toFixed(2) + ' %');
}
const N = npos.length / 3;
// ---- 2. groupes de même position (coutures UV) pour lisser sans fissures ----
const gk = new Map(), grp = new Int32Array(N);
for (let i = 0; i < N; i++) { const k = npos.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 1e5)).join(','); if (!gk.has(k)) gk.set(k, gk.size); grp[i] = gk.get(k); }
const G = gk.size, gp = new Float64Array(G * 3), gPlane = new Uint8Array(G), gcnt = new Int32Array(G);
for (let i = 0; i < N; i++) { const g = grp[i]; if (!gcnt[g]) for (let k = 0; k < 3; k++) gp[g * 3 + k] = npos[i * 3 + k]; gcnt[g]++; if (onPlane[i]) gPlane[g] = 1; }
const nb = Array.from({ length: G }, () => new Set());
for (let t = 0; t < tris.length; t += 3) { const a = grp[tris[t]], b = grp[tris[t + 1]], c = grp[tris[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
function normals() {
  const n = new Float64Array(G * 3);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [grp[tris[t]], grp[tris[t + 1]], grp[tris[t + 2]]];
    const e1 = [0, 1, 2].map((k) => gp[b * 3 + k] - gp[a * 3 + k]), e2 = [0, 1, 2].map((k) => gp[c * 3 + k] - gp[a * 3 + k]);
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const g of [a, b, c]) for (let k = 0; k < 3; k++) n[g * 3 + k] += f[k];
  }
  for (let g = 0; g < G; g++) { const l = Math.hypot(n[g * 3], n[g * 3 + 1], n[g * 3 + 2]) || 1; for (let k = 0; k < 3; k++) n[g * 3 + k] /= l; }
  return n;
}
// ---- 3. lissage des bosses : on ne déplace chaque point que le long de sa normale (pas de glissement de texture), Taubin (λ/μ) pour ne pas rétrécir ----
const LAM = +(O.lam ?? 0.5);
for (let it = 0; it < ITERS; it++) for (const w of [LAM, -LAM - 0.03]) {
  const n = normals(), d = new Float64Array(G * 3);
  for (let g = 0; g < G; g++) {
    if (!nb[g].size) continue;
    const L = [0, 0, 0]; for (const h of nb[g]) for (let k = 0; k < 3; k++) L[k] += gp[h * 3 + k]; for (let k = 0; k < 3; k++) L[k] = L[k] / nb[g].size - gp[g * 3 + k];
    const dn = L[0] * n[g * 3] + L[1] * n[g * 3 + 1] + L[2] * n[g * 3 + 2];
    for (let k = 0; k < 3; k++) d[g * 3 + k] = w * dn * n[g * 3 + k];
  }
  for (let g = 0; g < G; g++) for (let k = 0; k < 3; k++) { if (gPlane[g] && k === LAT) continue; gp[g * 3 + k] += d[g * 3 + k]; }
}
const gn = normals();
const outP = new Float32Array(N * 3), outN = new Float32Array(N * 3);
for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { outP[i * 3 + k] = gp[grp[i] * 3 + k]; outN[i * 3 + k] = gn[grp[i] * 3 + k]; }
P.setArray(outP); prim.getAttribute('NORMAL').setArray(outN); U.setArray(new Float32Array(nuv));
I.setArray(N > 65535 ? new Uint32Array(tris) : new Uint16Array(tris));
if (NSCALE != null) { const m = prim.getMaterial(); if (m.getNormalTexture()) { if (NSCALE === 0) m.setNormalTexture(null); else m.setNormalScale(NSCALE); } }
await doc.transform(weld(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(outF, doc);
console.log(inF.split('/').pop(), 'sommets', nv0, '→', N, 'triangles', idx.length / 3, '→', tris.length / 3);
