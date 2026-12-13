// Brésil : plage de Rio (planches de surf, postes de sauveteurs, foot-volley, promenade en vagues),
// front de mer, village indigène d'Amazonie, fleuve.
import * as THREE from 'three';
import { TREE_MODELS } from '../../../shared/credits.js';
import { instanced, indicesIn, canvasTex, mat, clearCorridor } from '../kit.js';

/** Promenade de Copacabana : pavés noirs et blancs en vagues, côté plage. */
function calcadaoTex() {
  return canvasTex('calcadao', 256, 256, (g, w, h) => {
    g.fillStyle = '#f2eee6'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2630';
    for (let k = -1; k < 5; k++) { g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = k * 64 + 22 * Math.sin(x / w * Math.PI * 2); x ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = w; x >= 0; x -= 4) g.lineTo(x, k * 64 + 26 + 22 * Math.sin(x / w * Math.PI * 2)); g.fill(); }
  });
}

/**
 * Plage de Rio, côté mer, le long d'une partie du tracé : promenade en vagues au bord de la route,
 * puis sur le sable planches de surf plantées, postes de sauveteurs, filets de foot-volley, cocotiers.
 */
export function plageRio(ctx, z) {
  const T = ctx.T, r = ctx.rand, idx = indicesIn(T, z.from, z.to);
  // promenade : ruban de 6 m côté extérieur
  const pos = [], uv = [], ind = []; let v = 0, last = null;
  for (const i of idx) {
    const sd = ctx.outward(i), a = T.limit + 1.5, b = T.limit + 7.5;
    const p1 = ctx.side(i, sd, a), p2 = ctx.side(i, sd, b);
    if (last !== null && last !== sd) { v = 0; }
    const base = pos.length / 3; pos.push(p1[0], 0.1, p1[1], p2[0], 0.1, p2[1]); uv.push(0, v, 1, v); v += T.ds / 6;
    if (last === sd) ind.push(base - 2, base - 1, base, base - 1, base + 1, base);
    last = sd;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
  const t = calcadaoTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const prom = new THREE.Mesh(g, mat('calc', () => new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }))); prom.receiveShadow = true; ctx.root.add(prom);
  // plage de sable : de la promenade jusqu'à la mer (recouvre l'herbe), puis les objets dessus
  // le sable remplace l'herbe côté mer : on retire taches d'herbe et touffes qui dépasseraient
  clearCorridor(ctx.root, T, z.from, z.to, 400, T.limit + 7, (o, q) => Math.sign(q.lat) !== ctx.outward(q.idx) || !/Circle|Cone/.test(o.geometry.type));
  const Ls = new Map();
  { const sp = [], si = []; let lastSd = null;
    for (const i of idx) {
      const sd = ctx.outward(i), [ax, az] = ctx.side(i, sd, T.limit + 7.5);
      let L = T.limit + 7.5; for (; L < T.limit + 160; L += 4) { const [x, z2] = ctx.side(i, sd, L); if (ctx.islandR(x, z2) - Math.hypot(x - ctx.cx, z2 - ctx.cz) < -6) break; }
      Ls.set(i, L); const [bx, bz] = ctx.side(i, sd, L), base = sp.length / 3; sp.push(ax, 0.12, az, bx, 0.12, bz);
      if (lastSd === sd) si.push(base - 2, base - 1, base, base - 1, base + 1, base); lastSd = sd;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
    const sand = new THREE.Mesh(sg, mat('sableRio', () => new THREE.MeshLambertMaterial({ color: 0xf0d8a0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))); sand.receiveShadow = true; ctx.root.add(sand); }
  // sur le sable : entre le bord de l'île et la mer
  const boards = [], posts = [], nets = [], palms = [];
  idx.forEach((i, n) => {
    if (n % (ctx.dense ? 3 : 6)) return;
    const sd = ctx.outward(i), L = Ls.get(i), a = T.limit + 11, span = Math.max(0, L - a - 2);
    if (span < 4) return;
    const on = (f) => ctx.side(i, sd, a + f * span), h = T.heading[i];
    // planches de surf plantées par petits groupes
    if (n % 9 === 0) for (let b = 0; b < 3; b++) { const [x, zz] = on(0.15 + r() * 0.7); boards.push([x + (r() - 0.5) * 2, zz + (r() - 0.5) * 2, r(), n + b]); }
    if (n % 75 === 30) { const [x, zz] = on(0.55); if (ctx.clear(x, zz, 4)) posts.push([x, zz, h + Math.PI / 2 * sd]); }
    if (n % 90 === 60 && span > 14) { const [x, zz] = on(0.4); if (ctx.clear(x, zz, 7)) nets.push([x, zz, h]); }
    if (n % 15 === 6) { const [x, zz] = ctx.side(i, sd, T.limit + 9.5); if (ctx.clear(x, zz, 3)) palms.push([x, zz, r()]); }
  });
  const SURF = [0xff4fa3, 0xffd23f, 0x2fd0ff, 0xff8c1a, 0x3ee08a, 0xffffff, 0x7b61ff];
  const bg = new THREE.CapsuleGeometry(0.34, 1.9, 4, 8); bg.scale(1, 1, 0.25); bg.translate(0, 0.9, 0);
  instanced(ctx.root, bg, mat('surf', () => new THREE.MeshLambertMaterial()), boards, (d, [x, zz, k, n], i, c) => { d.position.set(x, -0.2, zz); d.rotation.set((k - 0.5) * 0.3, k * 6, (k - 0.5) * 0.25); c.setHex(SURF[n % SURF.length]); });
  // poste de sauveteur : cabine sur pilotis + toit + drapeau
  for (const [x, zz, h] of posts) {
    const gp = new THREE.Group(); gp.position.set(x, 0, zz); gp.rotation.y = h;
    const W = mat('posteB', () => new THREE.MeshLambertMaterial({ color: 0xf2eee6 })), B = mat('posteC', () => new THREE.MeshLambertMaterial({ color: 0x2f6fd6 }));
    for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 5).translate(px, 1.5, pz), W); gp.add(l); }
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 3).translate(0, 4.1, 0), B); cab.castShadow = true; gp.add(cab);
    gp.add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 3.6).translate(0, 5.35, 0), W));
    gp.add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8).translate(0.6, 6.6, 0), mat('drapR', () => new THREE.MeshLambertMaterial({ color: 0xe8402a, side: THREE.DoubleSide }))));
    gp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2).translate(0, 6.2, 0), W));
    ctx.root.add(gp);
  }
  // foot-volley : deux poteaux et un filet
  instanced(ctx.root, new THREE.CylinderGeometry(0.08, 0.08, 2.6, 5).translate(0, 1.3, 0), mat('posteB', () => new THREE.MeshLambertMaterial({ color: 0xf2eee6 })), nets.flatMap(([x, zz, h]) => [[x + Math.cos(h) * 4.5, zz - Math.sin(h) * 4.5], [x - Math.cos(h) * 4.5, zz + Math.sin(h) * 4.5]]), (d, [x, zz]) => { d.position.set(x, -0.2, zz); });
  instanced(ctx.root, new THREE.PlaneGeometry(9, 0.9).translate(0, 2, 0), mat('filet', () => new THREE.MeshBasicMaterial({ color: 0x1a1a22, transparent: true, opacity: 0.55, side: THREE.DoubleSide })), nets, (d, [x, zz, h]) => { d.position.set(x, -0.2, zz); d.rotation.y = h + Math.PI / 2; }, { shadow: false });
  palmsKit(ctx, palms);
}

/** Cocotiers : le modèle 3D du pays (cocotier, déjà en jeu) remplace la forme simple dès qu'il est chargé. */
export function palmsKit(ctx, palms, key = 'cocotier') {
  const M = TREE_MODELS[key];
  const ims = instanced(ctx.root, new THREE.CylinderGeometry(0.22, 0.35, M.h, 6).translate(0, M.h / 2, 0), mat('troncP', () => new THREE.MeshLambertMaterial({ color: 0x8a6a4a })), palms, (d, [x, zz, k]) => { d.position.set(x, 0, zz); d.scale.setScalar(0.9 + k * 0.35); d.rotation.y = k * 6; });
  for (const im of ims) { im.userData.prop = { url: M.file, height: M.h, upright: true }; im.userData.ground = true; }
}

/** Front de mer : immeubles d'habitation hauts, côté intérieur, fenêtres éclairées. */
export function frontDeMer(ctx, z) {
  const T = ctx.T, r = ctx.rand, spots = [];
  for (const i of indicesIn(T, z.from, z.to, 10)) {
    if (r() < 0.18) continue; // quelques trouées entre les immeubles
    const sd = -ctx.outward(i), lat = T.limit + 16 + r() * 4, [x, zz, h] = ctx.side(i, sd, lat);
    if (ctx.clear(x, zz, 11)) spots.push([x, zz, T.heading[i], 22 + r() * 30, r()]);
  }
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 40, T.limit + 8);
  const win = canvasTex('immeuble', 64, 128, (g, w, h) => { g.fillStyle = '#e8e0d4'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 12) { g.fillStyle = Math.random() < 0.55 ? '#ffd9a0' : '#2a3446'; g.fillRect(x, y, 8, 5); } g.fillStyle = '#c8bca8'; for (let y = 9; y < h; y += 10) g.fillRect(0, y, w, 1); });
  win.wrapS = win.wrapT = THREE.RepeatWrapping;
  const m = mat('imm', () => new THREE.MeshLambertMaterial({ map: win, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.25 }));
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  instanced(ctx.root, geo, m, spots, (d, [x, zz, h, H, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.set(12, H, 14 + k * 6); c.setHex([0xffffff, 0xffe8d4, 0xd8ecf8, 0xffe0ec, 0xfff4c8, 0xe0f4e4][i % 6]); });
}

/**
 * Village indigène d'Amazonie, d'un côté de la route : grandes malocas rondes à toit de palmes, petites
 * cabanes, foyer, pirogues. o = { side }
 */
export function villageIndigene(ctx, z, o = {}) {
  const T = ctx.T, r = ctx.rand, idx = indicesIn(T, z.from, z.to), mid = idx[Math.floor(idx.length / 2)];
  const sd = o.side || ctx.outward(mid);
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 70, T.limit + 3);
  const big = [], small = [], canoes = [];
  idx.forEach((i, n) => {
    if (n % 14) return;
    const lat = T.limit + 14 + (n % 28 ? 12 : 0) + r() * 6, [x, zz] = ctx.side(i, sd, lat);
    if (!ctx.clear(x, zz, 9)) return;
    (n % 42 === 0 ? big : small).push([x, zz, r()]);
    if (n % 28 === 14) { const [cx2, cz2, h] = ctx.side(i, sd, T.limit + 6); if (ctx.clear(cx2, cz2, 3)) canoes.push([cx2, cz2, T.heading[i] + 0.3 * (r() - 0.5)]); }
  });
  const wood = mat('bois', () => new THREE.MeshLambertMaterial({ color: 0x7a5232 })), thatch = mat('palmes', () => new THREE.MeshLambertMaterial({ color: 0xb8945a, flatShading: true }));
  instanced(ctx.root, new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0), wood, [...big.map((b) => [...b, 9, 2.4]), ...small.map((b) => [...b, 3.2, 2])], (d, [x, zz, k, R, H]) => { d.position.set(x, 0, zz); d.scale.set(R, H, R); });
  instanced(ctx.root, new THREE.ConeGeometry(1, 1, 12).translate(0, 0.5, 0), thatch, [...big.map((b) => [...b, 10.5, 9]), ...small.map((b) => [...b, 3.9, 3.4])], (d, [x, zz, k, R, H], i, c) => { d.position.set(x, R > 5 ? 2.2 : 1.8, zz); d.scale.set(R, H, R); d.rotation.y = k * 3; c.setHex([0xb8945a, 0xa8844e, 0xc4a064][i % 3]); });
  // foyer au centre (lueur) devant chaque maloca
  instanced(ctx.root, new THREE.SphereGeometry(0.7, 8, 5), mat('feu', () => new THREE.MeshBasicMaterial({ color: 0xff8c1a, toneMapped: false })), big.map(([x, zz]) => [x - (x - T.px[mid]) * 0.0, zz]), (d, [x, zz]) => { d.position.set(x + 13, 0.3, zz); d.scale.set(1, 0.6, 1); }, { shadow: false });
  const cg = new THREE.CapsuleGeometry(0.55, 5, 3, 8).rotateX(Math.PI / 2); cg.scale(1, 0.45, 1);
  instanced(ctx.root, cg, mat('pirogue', () => new THREE.MeshLambertMaterial({ color: 0x6a4228 })), canoes, (d, [x, zz, h]) => { d.position.set(x, 0.2, zz); d.rotation.y = h; });
}

/** Le grand fleuve : la mer autour de l'île prend la couleur de l'Amazone (eau limoneuse). */
export function amazone(ctx) {
  ctx.root.traverse((o) => { if (o.userData.seaFollow && o.material?.color) { o.material.color.setHex(0x8a7058); if (o.material.emissive) o.material.emissive.setHex(0x1a140a); } });
}
