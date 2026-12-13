// Kits réutilisables dans tous les pays : guirlandes au-dessus de la route, banderoles, gradins, forêt dense.
import * as THREE from 'three';
import { TREE_MODELS } from '../../../shared/credits.js';
import { instanced, indicesIn, canvasTex, mat, clearCorridor } from '../kit.js';

/** Banderole texte (2 faces dos à dos, lisible dans les deux sens). */
export function bannerTex(text, bg = '#18b04f', fg = '#ffd23f', stripe = '#2f6fd6') {
  return canvasTex('ban:' + text + bg + fg, 512, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = stripe; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    g.font = 'bold 78px "Russo One", Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeText(text, w / 2, h / 2 + 4); g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4);
  });
}
function banner(ctx, x, z, y, h, text, w = 12, colors) {
  const t = bannerTex(text, ...(colors || []));
  const m = mat('banm:' + text + (colors || []).join(), () => new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }));
  const g = new THREE.PlaneGeometry(w, w / 4);
  for (const r of [0, Math.PI]) { const p = new THREE.Mesh(g, m); p.position.set(x, y, z); p.rotation.y = h + r; ctx.root.add(p); }
}

/**
 * Guirlandes d'ampoules + fanions tendues au-dessus de la route (toujours à plus de 7 m : jamais dans le champ
 * de la voiture), avec une banderole sur une sur deux. o = { n, bulbs, flags, text, textColors, high }
 */
export function guirlandes(ctx, z, o = {}) {
  const T = ctx.T, list = indicesIn(T, z.from, z.to), n = Math.max(2, Math.round((o.n || 8) * (ctx.dense ? 1 : 0.5)));
  const bulbs = [], flags = [], poles = [], y0 = o.high || 10;
  for (let g = 0; g < n; g++) {
    const i = list[Math.floor((g + 0.5) * list.length / n)], W = T.limit + 2.5;
    const L = [T.px[i] - T.rx[i] * W, T.pz[i] - T.rz[i] * W], R = [T.px[i] + T.rx[i] * W, T.pz[i] + T.rz[i] * W];
    poles.push(L, R);
    const k1 = 28;
    for (let k = 0; k <= k1; k++) { const t = k / k1, x = L[0] + (R[0] - L[0]) * t, zz = L[1] + (R[1] - L[1]) * t, y = y0 - 2 * Math.sin(t * Math.PI);
      bulbs.push([x, zz, y, k]); if (k % 2) flags.push([x, zz, y, k, T.heading[i]]); }
    if (o.text && g % 2 === 0) banner(ctx, T.px[i], T.pz[i], y0 - 3.4, T.heading[i], o.text, 12, o.textColors);
  }
  const BUL = o.bulbs || [0xffd23f, 0x2fe07a, 0xff4fa3, 0x4fc3ff], FL = o.flags || [0x18b04f, 0x18b04f, 0xffd23f, 0xffd23f];
  instanced(ctx.root, new THREE.SphereGeometry(0.22, 6, 4), mat('bulb', () => new THREE.MeshBasicMaterial({ toneMapped: false })), bulbs, (d, [x, zz, y, k], i, c) => { d.position.set(x, y - 0.15, zz); c.setHex(BUL[k % BUL.length]); }, { shadow: false });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.45, 0.5, 0, 0.45, 0.5, 0, 0, -0.5, 0], 3)); tri.computeVertexNormals();
  instanced(ctx.root, tri, mat('fanion', () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), flags, (d, [x, zz, y, k, h], i, c) => { d.position.set(x, y - 0.55, zz); d.rotation.y = h; c.setHex(FL[k % FL.length]); }, { shadow: false });
  instanced(ctx.root, new THREE.CylinderGeometry(0.15, 0.2, y0, 6).translate(0, y0 / 2, 0), mat('poteau', () => new THREE.MeshLambertMaterial({ color: 0x2a2436 })), poles, (d, [x, zz]) => { d.position.set(x, 0, zz); });
}

/** Banderoles sur mâts au bord de la route (un côté puis l'autre). o = { text, every (m), colors } */
export function banderoles(ctx, z, o = {}) {
  const T = ctx.T, step = Math.round((o.every || 90) / T.ds); let k = 0;
  for (const i of indicesIn(T, z.from, z.to, step)) {
    const sd = k++ % 2 ? 1 : -1, [x, zz] = ctx.side(i, sd, T.limit + 4);
    if (!ctx.clear(x, zz, 2.5)) continue;
    banner(ctx, x, zz, 5.2, T.heading[i], o.text || 'BRASIL', 7, o.colors);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.5, 6).translate(0, 3.25, 0), mat('poteau', () => new THREE.MeshLambertMaterial({ color: 0x2a2436 })));
    p.position.set(x, 0, zz); ctx.root.add(p);
  }
}

/**
 * Gradins des deux côtés de la route (sambadrome, autodromes, arènes) : rangées en escalier, foule colorée,
 * tours d'éclairage. Retire d'abord les immeubles du quartier. o = { tiers, color, crowd, towers, sides }
 */
export function gradins(ctx, z, o = {}) {
  const T = ctx.T, tiers = o.tiers || 7, sides = o.sides || [-1, 1], step = 3; // un bloc de gradin tous les 6 m
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 14 + tiers * 2.2 + 30);
  const steps = [], crowd = [], towers = [];
  const list = indicesIn(T, z.from, z.to, step);
  for (const sd of sides) list.forEach((i, n) => {
    const j = (i + step) % T.N, len = Math.hypot(T.px[j] - T.px[i], T.pz[j] - T.pz[i]) + 0.6, h = T.heading[(i + 1) % T.N];
    for (let t = 0; t < tiers; t++) {
      const lat = T.limit + 4 + t * 2.2, [x, zz] = ctx.side((i + 1) % T.N, sd, lat);
      steps.push([x, zz, h, len, 1.1 + t * 1.1, t]);
      if (ctx.dense || t % 2 === 0) for (let p = 0; p < 4; p++) { const [px, pz] = ctx.side((i + 1) % T.N, sd, lat); const off = (p - 1.5) * len / 4; crowd.push([px + Math.sin(h) * off, pz + Math.cos(h) * off, 1.1 + t * 1.1 + 0.05, (n * 7 + t * 3 + p) % 9, sd]); }
    }
    if (o.towers !== false && n % 7 === 3) { const [x, zz] = ctx.side(i, sd, T.limit + 6 + tiers * 2.2); towers.push([x, zz, h]); }
  });
  const conc = mat('gradin' + (o.color || 0), () => new THREE.MeshLambertMaterial({ color: o.color || 0xd8d2e0 }));
  for (const c of instanced(ctx.root, new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), conc, steps, (d, [x, zz, h, len, y, t], i, c) => { d.position.set(x, y, zz); d.rotation.y = h; d.scale.set(2.3, y, len); c.setHex(t % 2 ? 0xe6e0ee : 0xc8c0d6); })) c.userData.nearOk = true; // gradins du sambadrome : collés à la piste exprès
  const CROWD = o.crowd || [0xffd23f, 0x18b04f, 0x2f6fd6, 0xffffff, 0xff4fa3, 0xff8c1a, 0x18b04f, 0xffd23f, 0x7b61ff];
  instanced(ctx.root, new THREE.BoxGeometry(0.55, 1.15, 0.5).translate(0, 0.58, 0), mat('foule', () => new THREE.MeshLambertMaterial()), crowd, (d, [x, zz, y, k], i, c) => { d.position.set(x, y, zz); d.scale.y = 0.85 + (i % 5) * 0.08; c.setHex(CROWD[k]); }, { shadow: false });
  // tours d'éclairage : mât + rampe lumineuse tournée vers la piste
  instanced(ctx.root, new THREE.CylinderGeometry(0.35, 0.5, 26, 6).translate(0, 13, 0), mat('mat', () => new THREE.MeshLambertMaterial({ color: 0x3a3448 })), towers, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.BoxGeometry(5, 2, 0.6), mat('rampe', () => new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false })), towers, (d, [x, zz, h]) => { d.position.set(x, 26, zz); d.rotation.y = h; }, { shadow: false });
}

/**
 * Forêt tropicale dense en mur des deux côtés (tunnel végétal) : sous-bois (bananiers), arbres moyens à cimes
 * qui se chevauchent, grands arbres émergents, quelques arbres en fleurs (ipê rose ou jaune).
 * Les trouées (gaps) laissent voir le fond (fleuve, chutes). o = { gaps:[[from,to]], under: modèle du sous-bois }
 */
export function foretDense(ctx, z, o = {}) {
  const T = ctx.T, r = ctx.rand, trunks = [], crowns = [], under = [];
  const gap = (i) => (o.gaps || []).some(([a, b]) => i / T.N >= a && i / T.N <= b);
  const rows = ctx.dense ? 3 : 2, big = { cell: 600 };
  for (const i of indicesIn(T, z.from, z.to, ctx.dense ? 4 : 6)) {
    if (gap(i)) continue;
    for (const sd of [-1, 1]) for (let row = 0; row < rows; row++) {
      const j = i + Math.round((r() - 0.5) * 4), lat = T.limit + 7 + row * 8.5 + r() * 4, [x, zz] = ctx.side(j, sd, lat);
      if (!ctx.clear(x, zz, 6)) continue;
      const emergent = r() < 0.07, h = emergent ? 24 + r() * 8 : 9 + r() * 7, w = emergent ? 9 + r() * 3 : 4.5 + r() * 3.5;
      trunks.push([x, zz, h, emergent ? 1.6 : 1]);
      const bloom = r() < 0.05 ? (r() < 0.5 ? 0xff5fae : 0xffd23f) : 0;
      for (let k = 0; k < (emergent ? 2 : 1); k++) crowns.push([x + (r() - 0.5) * w * 0.8, zz + (r() - 0.5) * w * 0.8, h - k * 1.6 + r(), w * (1 - k * 0.15), r(), bloom]);
      if (row === 0 && r() < 0.4) { const [ux, uz] = ctx.side(i + Math.round((r() - 0.5) * 3), sd, T.limit + 3.5 + r() * 2.5); if (ctx.clear(ux, uz, 3)) under.push([ux, uz, r()]); }
    }
  }
  instanced(ctx.root, new THREE.CylinderGeometry(0.3, 0.55, 1, 6).translate(0, 0.5, 0), mat('tronc', () => new THREE.MeshLambertMaterial({ color: 0x6a4a36 })), trunks, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.scale.set(k, h, k); }, { ...big, shadow: false }).forEach((im) => { im.userData.ground = true; });
  const LEAF = [0x2f8a3a, 0x3a9a3e, 0x27783a, 0x4aa844, 0x1f6e34, 0x5aa83a];
  instanced(ctx.root, new THREE.IcosahedronGeometry(1, 1), mat('cime', () => new THREE.MeshLambertMaterial({ flatShading: true })), crowns, (d, [x, zz, h, w, k, bloom], i, c) => { d.position.set(x, h, zz); d.scale.set(w * 1.15, w * 0.5, w * 1.15); d.rotation.y = k * 6; c.setHex(bloom || LEAF[i % LEAF.length]).offsetHSL(0, 0, (k - 0.5) * 0.06); }, big);
  // sous-bois : le bananier du pays (modèle déjà en jeu), forme simple en attendant le chargement
  const M = TREE_MODELS[o.under || 'bananier'];
  if (M) instanced(ctx.root, new THREE.ConeGeometry(1.8, M.h, 5).translate(0, M.h / 2, 0), mat('sousbois', () => new THREE.MeshLambertMaterial({ color: 0x3a9a3e, flatShading: true })), under, (d, [x, zz, k]) => { d.position.set(x, 0, zz); d.scale.setScalar(0.8 + k * 0.5); d.rotation.y = k * 6; }, { ...big, shadow: false })
    .forEach((im) => { im.userData.prop = { url: M.file, height: M.h, upright: true }; im.userData.ground = true; });
}
