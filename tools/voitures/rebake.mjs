// node rebake.mjs in.glb outHd.glb outRace.glb [--keep=+|-] [--sym=0.035] [--noglass] [--nosymtex]
// Textures rendues symétriques (le côté gardé est recopié sur l'autre via la surface 3D) + vitres repeintes en verre teinté lisse.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [inF, outHd, outRace, ...opt] = process.argv.slice(2);
const O = Object.fromEntries(opt.map((s) => { const [k, v] = s.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const KEEP = O.keep === '-' ? -1 : 1;
const doc = await io.read(inF); await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], mat = prim.getMaterial();
const pos = prim.getAttribute('POSITION').getArray(), uv = prim.getAttribute('TEXCOORD_0').getArray(), idx = prim.getIndices().getArray();
const nv = pos.length / 3, nt = idx.length / 3;
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i * 3 + k]); mx[k] = Math.max(mx[k], pos[i * 3 + k]); }
const size = mx.map((v, k) => v - mn[k]), LAT = size[0] < size[2] ? 0 : 2, C = (mn[LAT] + mx[LAT]) / 2, THR = +(O.sym ?? 0.035) * size[LAT];
const side = (z) => KEEP * (z - C);
// normales de faces
const fn = new Float32Array(nt * 3);
for (let t = 0; t < nt; t++) { const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; const e1 = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), e2 = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]); const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...f) || 1; for (let k = 0; k < 3; k++) fn[t * 3 + k] = f[k] / l; }
// grille des triangles du côté gardé (boîte élargie de THR)
const cell = THR, TG = new Map(), key = (a, b, c) => a + ',' + b + ',' + c;
for (let t = 0; t < nt; t++) {
  const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
  if (Math.max(...v.map((i) => side(pos[i * 3 + LAT]))) < 0) continue;
  const lo = [0, 1, 2].map((k) => Math.floor((Math.min(...v.map((i) => pos[i * 3 + k])) - THR) / cell)), hi = [0, 1, 2].map((k) => Math.floor((Math.max(...v.map((i) => pos[i * 3 + k])) + THR) / cell));
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); (TG.get(k) || TG.set(k, []).get(k)).push(t); }
}
const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function closestBary(p, a, b, c) { // renvoie [u,v,w] barycentriques du point le plus proche
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [1 - v - w, v, w];
}
const at = (t, bc, arr, n) => { const r = new Array(n).fill(0); for (let j = 0; j < 3; j++) { const i = idx[t * 3 + j]; for (let k = 0; k < n; k++) r[k] += bc[j] * arr[i * n + k]; } return r; };
// Pixellise les triangles dans l'espace UV : pour chaque texel, triangle + barycentriques
function raster(W, H) {
  const tri = new Int32Array(W * H).fill(-1), bary = new Float32Array(W * H * 3);
  for (let t = 0; t < nt; t++) {
    const q = [0, 1, 2].map((j) => { const i = idx[t * 3 + j]; return [uv[i * 2] * W - 0.5, uv[i * 2 + 1] * H - 0.5]; });
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
    const den = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(den) < 1e-12) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const a = ((q[1][1] - q[2][1]) * (x - q[2][0]) + (q[2][0] - q[1][0]) * (y - q[2][1])) / den, b = ((q[2][1] - q[0][1]) * (x - q[2][0]) + (q[0][0] - q[2][0]) * (y - q[2][1])) / den, c = 1 - a - b;
      if (a < -0.02 || b < -0.02 || c < -0.02) continue;
      const p = y * W + x; tri[p] = t; bary[p * 3] = a; bary[p * 3 + 1] = b; bary[p * 3 + 2] = c;
    }
  }
  return { tri, bary };
}
async function load(tex) { const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, W: info.width, H: info.height }; }
function sample(img, u, v) { // bilinéaire, RGBA
  const x = u * img.W - 0.5, y = v * img.H - 0.5, x0 = Math.max(0, Math.min(img.W - 1, Math.floor(x))), y0 = Math.max(0, Math.min(img.H - 1, Math.floor(y)));
  const x1 = Math.min(img.W - 1, x0 + 1), y1 = Math.min(img.H - 1, y0 + 1), fx = Math.min(1, Math.max(0, x - x0)), fy = Math.min(1, Math.max(0, y - y0)), r = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) r[k] = (img.data[(y0 * img.W + x0) * 4 + k] * (1 - fx) + img.data[(y0 * img.W + x1) * 4 + k] * fx) * (1 - fy) + (img.data[(y1 * img.W + x0) * 4 + k] * (1 - fx) + img.data[(y1 * img.W + x1) * 4 + k] * fx) * fy;
  return r;
}
// pour chaque texel du côté recopié : uv source (sur le côté gardé) ou null
function mirrorMap(W, H, R) {
  const src = new Float32Array(W * H * 2).fill(-1); let n = 0;
  for (let p = 0; p < W * H; p++) {
    const t = R.tri[p]; if (t < 0) continue;
    const bc = [R.bary[p * 3], R.bary[p * 3 + 1], R.bary[p * 3 + 2]], q = at(t, bc, pos, 3);
    if (side(q[LAT]) > -THR * 0.05) continue;
    q[LAT] = 2 * C - q[LAT];
    const cands = TG.get(key(...q.map((v) => Math.floor(v / cell)))); if (!cands) continue;
    let best = THR * THR, bt = -1, bb = null;
    for (const t2 of cands) { if (fn[t2 * 3 + LAT] * fn[t * 3 + LAT] > 0.3 && Math.abs(fn[t * 3 + LAT]) > 0.3) continue; // même orientation latérale : pas l'image miroir
      const b = closestBary(q, P(idx[t2 * 3]), P(idx[t2 * 3 + 1]), P(idx[t2 * 3 + 2])), r = at(t2, b, pos, 3), d = dot(sub(r, q), sub(r, q)); if (d < best) { best = d; bt = t2; bb = b; } }
    if (bt < 0) continue;
    const u = at(bt, bb, uv, 2); src[p * 2] = u[0]; src[p * 2 + 1] = u[1]; n++;
  }
  return { src, n };
}
const base = mat.getBaseColorTexture(), mrT = mat.getMetallicRoughnessTexture();
const B = await load(base), M = mrT ? await load(mrT) : null;
const RB = raster(B.W, B.H);
const outB = Buffer.from(B.data), outM = M ? Buffer.from(M.data) : null;
if (!O.nosymtex) {
  const mm = mirrorMap(B.W, B.H, RB); console.log('texels recopiés (couleur)', mm.n, '/', B.W * B.H);
  for (let p = 0; p < B.W * B.H; p++) if (mm.src[p * 2] >= 0) { const c = sample(B, mm.src[p * 2], mm.src[p * 2 + 1]); for (let k = 0; k < 4; k++) outB[p * 4 + k] = c[k]; }
  if (M) { const RM = raster(M.W, M.H), m2 = mirrorMap(M.W, M.H, RM); for (let p = 0; p < M.W * M.H; p++) if (m2.src[p * 2] >= 0) { const c = sample(M, m2.src[p * 2], m2.src[p * 2 + 1]); for (let k = 0; k < 4; k++) outM[p * 4 + k] = c[k]; } }
}
// ---- vitres : texels sombres et peu colorés dans le haut de la caisse, surfaces pas horizontales ----
let glassN = 0;
const UP = 1; // axe vertical (y)
if (!O.noglass) {
  const g0 = +(O.glassH ?? 0.52), GL = +(O.glum ?? 0.5), W = B.W, H = B.H;
  // 1. classement par triangle (couleur moyenne, hauteur, orientation), dans l'espace 3D (l'atlas UV de Meshy est en miettes)
  const col = (t) => { let r = 0, g = 0, b = 0; const S = [[1/3,1/3,1/3],[0.7,0.15,0.15],[0.15,0.7,0.15],[0.15,0.15,0.7],[0.45,0.45,0.1],[0.1,0.45,0.45],[0.45,0.1,0.45]]; for (const bc of S) { const u = at(t, bc, uv, 2), x = Math.min(W - 1, Math.floor(u[0] * W)), y = Math.min(H - 1, Math.floor(u[1] * H)), p = (y * W + x) * 4; r += outB[p]; g += outB[p + 1]; b += outB[p + 2]; } return [r / 1785, g / 1785, b / 1785]; };
  const band = new Uint8Array(nt), lab = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const c = at(t, [1/3, 1/3, 1/3], pos, 3), hf = (c[UP] - mn[UP]) / size[UP];
    if (hf < g0 || Math.abs(fn[t * 3 + UP]) > 0.93) continue; band[t] = 1;
    const [r, g, b] = col(t), mxc = Math.max(r, g, b), mnc = Math.min(r, g, b), lum = 0.299 * r + 0.587 * g + 0.114 * b, sat = (mxc - mnc) / Math.max(mxc, 1e-3);
    if (lum < GL && (sat < 0.4 || lum < 0.15)) lab[t] = 1;
  }
  // 2. voisinage par arête (sommets soudés par position)
  const gid = new Int32Array(nv), gm = new Map(); for (let i = 0; i < nv; i++) { const k = P(i).map((v) => Math.round(v * 1e4)).join(','); if (!gm.has(k)) gm.set(k, gm.size); gid[i] = gm.get(k); }
  const em = new Map(), nbr = Array.from({ length: nt }, () => []);
  for (let t = 0; t < nt; t++) for (let j = 0; j < 3; j++) { const a = gid[idx[t * 3 + j]], b = gid[idx[t * 3 + (j + 1) % 3]], k = a < b ? a + '_' + b : b + '_' + a; const o = em.get(k); if (o != null) { nbr[t].push(o); nbr[o].push(t); } else em.set(k, t); }
  // voisinage élargi (2 anneaux) pour des décisions plus stables
  const ring = (t) => { const s = new Set(nbr[t]); for (const u of nbr[t]) for (const w of nbr[u]) s.add(w); s.delete(t); return s; };
  for (let it = 0; it < 4; it++) { const nl = lab.slice(); for (let t = 0; t < nt; t++) { if (!band[t]) continue; const R = ring(t); if (!R.size) continue; let g = 0; for (const u of R) g += lab[u]; const f = g / R.size; if (!lab[t] && f > 0.55) nl[t] = 1; else if (lab[t] && f < 0.25) nl[t] = 0; } lab.set(nl); }
  // composantes trop petites retirées (taches sombres isolées)
  { const seen = new Uint8Array(nt); for (let t = 0; t < nt; t++) if (lab[t] && !seen[t]) { const st = [t], comp = []; seen[t] = 1; while (st.length) { const u = st.pop(); comp.push(u); for (const w of nbr[u]) if (lab[w] && !seen[w]) { seen[w] = 1; st.push(w); } } let A = 0; for (const u of comp) { const a = P(idx[u * 3]), b = P(idx[u * 3 + 1]), c = P(idx[u * 3 + 2]), e1 = sub(b, a), e2 = sub(c, a); A += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2; } if (A < +(O.minA ?? 0.004) * size[0] * size[1]) for (const u of comp) lab[u] = 0; } }
  const near = new Uint8Array(nt); for (let t = 0; t < nt; t++) if (lab[t]) for (const u of nbr[t]) near[u] = 1;
  // 3. masque par texel
  const m2 = new Float32Array(W * H);
  // texel « peinture » au sens du jeu (paintMaterial teinte les texels clairs et peu colorés) : jamais du verre (montants, encadrements)
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let p = 0; p < W * H; p++) { const t = RB.tri[p]; if (t < 0) continue; const r = outB[p * 4] / 255, g = outB[p * 4 + 1] / 255, b = outB[p * 4 + 2] / 255, l = 0.299 * r + 0.587 * g + 0.114 * b, mxc = Math.max(r, g, b), sat = (mxc - Math.min(r, g, b)) / Math.max(mxc, 1e-3);
    const paintK = ss(0.28, 0.5, l) * (1 - ss(0.12, 0.3, sat)), notPaint = Math.min(1, Math.max(0, (0.45 - paintK) / 0.25));
    if (lab[t]) m2[p] = notPaint * (l < 0.62 ? 1 : l < 0.75 ? (0.75 - l) / 0.13 : 0); else if (near[t] && band[t]) m2[p] = l < 0.3 ? notPaint : 0; }
  const glass = [12, 16, 22]; // verre fumé légèrement bleuté
  for (let p = 0; p < W * H; p++) { const k = m2[p]; if (k <= 0) continue; glassN++;
    const l = (outB[p * 4] + outB[p * 4 + 1] + outB[p * 4 + 2]) / 3, det = 0.12 * (l - 40); // un peu du dessin d'origine (reflets, joints)
    for (let c = 0; c < 3; c++) outB[p * 4 + c] = Math.round(outB[p * 4 + c] * (1 - k) + Math.max(4, glass[c] + det) * k); }
  if (M) for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) { // rugosité basse, non métallique
    const u = (x + 0.5) / M.W, v = (y + 0.5) / M.H, k = m2[Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))]; if (k <= 0) continue;
    const p = (y * M.W + x) * 4; outM[p + 1] = Math.round(outM[p + 1] * (1 - k) + 10 * k); outM[p + 2] = Math.round(outM[p + 2] * (1 - k) + 0 * k); }
  console.log('texels de vitre', glassN);
  if (O.dbg) { const d = Buffer.from(B.data); for (let p = 0; p < W * H; p++) if (m2[p] > 0) { d[p * 4] = 255; d[p * 4 + 1] = 0; d[p * 4 + 2] = 255; } await sharp(d, { raw: { width: W, height: H, channels: 4 } }).resize(1024).jpeg().toFile(O.dbg); }
}
async function setTex(tex, img, buf, w) { const pipe = sharp(buf, { raw: { width: img.W, height: img.H, channels: 4 } }); const out = await (w && w !== img.W ? pipe.resize(w, w, { kernel: 'lanczos3' }) : pipe).webp({ quality: 90 }).toBuffer(); tex.setImage(new Uint8Array(out)).setMimeType('image/webp'); }
mat.setNormalTexture(null); // relief d'origine retiré : il portait les bosses ; les normales lisses de la géométrie suffisent
await setTex(base, B, outB); if (M) await setTex(mrT, M, outM);
await doc.transform(quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(outHd, doc);
await setTex(base, B, outB, 1024); if (M) await setTex(mrT, M, outM, Math.min(1024, M.W));
await io.write(outRace, doc);
console.log('ok', outHd, outRace);
