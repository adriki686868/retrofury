// Kits génériques (pensés pour l'Europe, réutilisables ailleurs) : village du pays, port et barques,
// terrasses de café, cultures en rangs, grande roue, animaux, murets, mobilier urbain, remontées
// mécaniques, portiques d'autoroute. Tout en code, instancié.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { instanced, indicesIn, mat, clearCorridor } from '../kit.js';
import { buildHouses } from '../../scene.js';
import { biomeFor } from '../../../shared/biome.js';
import { palmsKit } from './bresil.js';

const L = (k, c, o = {}) => mat(k, () => new THREE.MeshLambertMaterial({ color: c, ...o }));
const box = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const ground = (ims) => { ims.forEach((im) => { im.userData.ground = true; }); return ims; };

/** Points d'un côté (ou des deux) d'un quartier, tous les `every` m, à lat donnée (± jitter). */
function spotsAlong(ctx, z, { every = 20, lat = 10, jitter = 3, sides = [-1, 1], r = 4 } = {}) {
  const T = ctx.T, out = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(every / T.ds)))) for (const sd of (z.side ? [z.side === 'mer' ? ctx.outward(i) : z.side === 'terre' ? -ctx.outward(i) : z.side] : sides)) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + lat + (ctx.rand() - 0.5) * jitter);
    if (ctx.clear(x, zz, r)) out.push([x, zz, h, i, sd]);
  }
  return out;
}

/** Village : maisons du style du pays (ou o.house) en grappes, tournées vers la route. o = { house, rows, every } */
export function village(ctx, z, o = {}) {
  const T = ctx.T, style = o.house || biomeFor(T.def).house || 'med';
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 12 + (o.rows || 2) * 13, T.limit + 6);
  const spots = [];
  for (let row = 0; row < (o.rows || 2); row++) spotsAlong(ctx, z, { every: o.every || 14, lat: 15 + row * 13, jitter: 3, r: 6 }).forEach((s) => spots.push(s));
  const rot = new Map(spots.map((s) => [s[0] + ',' + s[1], s[2]]));
  const adapter = (geo, m, list, fn) => { const ims = instanced(ctx.root, geo, m, list.map((D) => [D.x, D.z, D]), (d, s, i, c) => fn(d, s[2], i, c)); return ims[0] || { userData: {} }; };
  buildHouses(style, spots.map(([x, zz]) => [x, zz]), adapter, (x, zz) => rot.get(x + ',' + zz) ?? 0, ctx.rand);
}

/** Port : quai de pierre côté mer, barques colorées amarrées, bittes d'amarrage. o = { colors } */
function ribbon(ctx, list, a, b, y, m) { // bande au sol le long de la route, côté sd, de lat a à b
  const sp = [], si = []; let prev = false;
  for (const [i, sd] of list) { if (i === null) { prev = false; continue; } const [ax, az] = ctx.side(i, sd, ctx.T.limit + a), [bx, bz] = ctx.side(i, sd, ctx.T.limit + b), k = sp.length / 3; sp.push(ax, y, az, bx, y, bz);
    if (prev) si.push(k - 2, k - 1, k, k - 1, k + 1, k); prev = true; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setIndex(si); g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.receiveShadow = true; ctx.root.add(me); return me; // pas « flat » : le relief déforme la bande comme le sol
}
export function port(ctx, z, o = {}) { // quai de pierre le long de la route + bassin du port avec barques (côté mer)
  const T = ctx.T, list = [], boats = [], bitts = [], lamps = [];
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 46, T.limit + 2);
  let lastSd = null;
  for (const i of indicesIn(T, z.from, z.to, 2)) { const sd = ctx.outward(i); if (lastSd !== null && sd !== lastSd) list.push([null]); list.push([i, sd]); lastSd = sd;
    if (i % 10 === 0) { const [bx, bz] = ctx.side(i, sd, T.limit + 13 + ctx.rand() * 22); boats.push([bx, bz, T.heading[i] + (ctx.rand() - 0.5) * 0.8, ctx.rand()]); }
    if (i % 8 === 0) bitts.push(ctx.side(i, sd, T.limit + 9.4));
    if (i % 24 === 0) lamps.push(ctx.side(i, sd, T.limit + 4)); }
  ribbon(ctx, list, 1.5, 10, 0.35, mat('quaiP', () => new THREE.MeshLambertMaterial({ color: 0xc8baa2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })));
  ribbon(ctx, list, 9.8, 46, 0.08, mat('bassin', () => new THREE.MeshStandardMaterial({ color: 0x2f5fa0, roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
  const COL = o.colors || [0x2f6fd6, 0xe8402a, 0xffd23f, 0x3ab86a, 0xf2eee6];
  const hull = new THREE.CapsuleGeometry(0.9, 3.6, 3, 8).rotateX(Math.PI / 2); hull.scale(1, 0.55, 1);
  instanced(ctx.root, hull, L('coque', 0xffffff), boats, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0.15, zz); d.rotation.set(0, h, (k - 0.5) * 0.1); d.scale.setScalar(1.3); c.setHex(COL[i % COL.length]); });
  instanced(ctx.root, new THREE.CylinderGeometry(0.06, 0.06, 4.5, 4).translate(0, 2.2, 0), L('mat', 0xf2eee6), boats.filter((_, i) => i % 2 === 0), (d, [x, zz]) => { d.position.set(x, 0.3, zz); }, { shadow: false });
  instanced(ctx.root, new THREE.CylinderGeometry(0.25, 0.3, 0.7, 6).translate(0, 0.7, 0), L('bitte', 0x2a2a30), bitts, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.CylinderGeometry(0.08, 0.14, 4, 6).translate(0, 2, 0), L('fonte', 0x2a2a30), lamps, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.BoxGeometry(0.5, 0.6, 0.5).translate(0, 4.2, 0), mat('lanterne', () => new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })), lamps, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
}

/** Terrasses de café : tables rondes, chaises, parasols, au bord de la route. o = { colors } */
export function terrasses(ctx, z, o = {}) {
  const sp = spotsAlong(ctx, z, { every: o.every || 26, lat: 4.5, jitter: 1.5, r: 2.5 }), tables = [], paras = [];
  sp.forEach(([x, zz, h], n) => { for (let k = 0; k < 3; k++) { const ox = Math.sin(h + Math.PI / 2) * (k - 1) * 2.6, oz = Math.cos(h + Math.PI / 2) * (k - 1) * 2.6; tables.push([x + ox, zz + oz]); if (k !== 1) paras.push([x + ox, zz + oz, n + k]); } });
  instanced(ctx.root, new THREE.CylinderGeometry(0.45, 0.45, 0.06, 10).translate(0, 0.75, 0), L('table', 0xf2eee6), tables, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.CylinderGeometry(0.05, 0.08, 0.75, 5).translate(0, 0.37, 0), L('pied', 0x2a2a30), tables, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  const COL = o.colors || [0xc8322a, 0xf2eee6, 0x2f6f4a];
  instanced(ctx.root, new THREE.ConeGeometry(1.5, 0.6, 8).translate(0, 2.5, 0), L('parasol', 0xffffff), paras, (d, [x, zz, k], i, c) => { d.position.set(x, 0, zz); c.setHex(COL[k % COL.length]); });
  instanced(ctx.root, new THREE.CylinderGeometry(0.04, 0.04, 2.3, 4).translate(0, 1.15, 0), L('pied', 0x2a2a30), paras, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
}

/** Cultures en rangs : tournesols, oliviers, orangers, blé, vignes (o.type). Parcelles des deux côtés. */
export function rangees(ctx, z, o = {}) {
  const T = ctx.T, type = o.type || 'tournesol', pts = [];
  const P = { the: { gap: 2.2, h: 1.1, c: [0x2f8a3a, 0x3a9a42, 0x26803a] }, tournesol: { gap: 2.2, h: 1.8, c: [0xffd23f, 0xf2c230, 0xffc61a] }, olivier: { gap: 6, h: 3.2, c: [0x8a9a5a, 0x7a8a52, 0x96a464] }, oranger: { gap: 5, h: 3, c: [0x3a7a34, 0x447f38] }, ble: { gap: 1.6, h: 0.9, c: [0xe8c46a, 0xdcb85a, 0xf0cc78] }, vigne: { gap: 2.4, h: 1.3, c: [0x4f8a32, 0x5c9638] }, cypres: { gap: 4, h: 9, c: [0x2a5a34, 0x2f6038] }, citron: { gap: 5, h: 3, c: [0x3f7f36, 0x4a8a3a] }, riz: { gap: 1.4, h: 0.5, c: [0x7ac84a, 0x8ad45a, 0x6ab840] }, lavande: { gap: 1.8, h: 0.9, c: [0x8a5cc8, 0x9a6ad6, 0x7c50b8] }, pommier: { gap: 5, h: 3, c: [0x4a8a3a, 0x56963e] } }[type];
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 70, T.limit + 6, (oo) => !/Cone|Circle|Dodeca/.test(oo.geometry.type));
  if (type === 'lavande' || type === 'vigne' || type === 'the') { // rangs continus parallèles à la route (vraie lavande de Provence / vignoble)
    const segs = [], step = 2, len = step * T.ds + 0.4, nRow = ctx.dense ? 9 : 6, gap = type === 'lavande' ? 2.4 : type === 'the' ? 2.2 : 2.8;
    for (const i of indicesIn(T, z.from, z.to, step)) for (const sd of [-1, 1]) for (let row = 0; row < nRow; row++) {
      const [x, zz] = ctx.side(i, sd, T.limit + 7 + row * gap); if (ctx.clear(x, zz, 1.5)) segs.push([x, zz, T.heading[i], row]);
    }
    const geo = new THREE.CapsuleGeometry(0.55, 1, 2, 6).rotateX(Math.PI / 2).translate(0, 0.45, 0);
    ground(instanced(ctx.root, geo, L('rang' + type, 0xffffff, { flatShading: true }), segs, (d, [x, zz, h, row], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.set(type === 'vigne' ? 0.8 : 1.1, type === 'vigne' ? 1.4 : type === 'the' ? 1.1 : 0.85, len / 2.1); c.setHex(P.c[row % P.c.length]); }, { cell: 300 }));
    if (type === 'vigne') instanced(ctx.root, new THREE.CylinderGeometry(0.06, 0.06, 1.9, 4).translate(0, 0.95, 0), L('piquet', 0x6a5a4a), segs.filter((_, k) => k % 3 === 0), (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false, cell: 300 });
    return;
  }
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(P.gap * 2 / T.ds)))) for (const sd of [-1, 1]) for (let row = 0; row < (ctx.dense ? 8 : 4); row++) {
    const [x, zz] = ctx.side(i, sd, T.limit + 8 + row * P.gap * 2.2);
    if (ctx.clear(x, zz, 2)) pts.push([x, zz, ctx.rand()]);
  }
  const tree = type === 'olivier' || type === 'oranger' || type === 'pommier' || type === 'citron' || type === 'cypres', geo = type === 'cypres' ? new THREE.ConeGeometry(0.35, 1, 6).translate(0, 0.62, 0) : tree ? new THREE.IcosahedronGeometry(1, 0).translate(0, 1.3, 0) : new THREE.CylinderGeometry(0.5, 0.35, 1, 5).translate(0, 0.5, 0);
  if (tree) ground(instanced(ctx.root, new THREE.CylinderGeometry(0.12, 0.2, 1.6, 5).translate(0, 0.8, 0), L('troncV', 0x6a4a36), pts, (d, [x, zz, k]) => { d.position.set(x, 0, zz); d.scale.set(1, P.h / 3, 1); }, { shadow: false, cell: 300 }));
  const crowns = instanced(ctx.root, geo, L('culture' + type, 0xffffff, { flatShading: true }), pts, (d, [x, zz, k], i, c) => { d.position.set(x, 0, zz); d.scale.set(P.gap * 0.45, P.h * (0.85 + k * 0.3), P.gap * 0.45); d.rotation.y = k * 6; c.setHex(P.c[i % P.c.length]); }, { cell: 300 });
  if (!tree) ground(crowns); else crowns.forEach((c) => { c.userData.nearOk = true; }); // arbres : pas des bâtiments
  if (tree && type !== 'olivier' && type !== 'cypres') instanced(ctx.root, new THREE.SphereGeometry(0.18, 5, 4), L('fruit' + type, type === 'pommier' ? 0xd8302a : type === 'citron' ? 0xffe03a : 0xff8c1a), pts.filter((_, i) => i % 2 === 0), (d, [x, zz, k]) => { d.position.set(x + (k - 0.5) * 1.6, 2.8 + k * 0.6, zz + (0.5 - k) * 1.2); }, { shadow: false, cell: 300 });
}

/** Grande roue (une par quartier, côté o.side ou extérieur). */
export function grandeRoue(ctx, z, o = {}) {
  const T = ctx.T, list = indicesIn(T, z.from, z.to), i = list[Math.floor(list.length / 2)], sd = o.side || -ctx.outward(i);
  const R = o.r || 22, [x, zz] = ctx.side(i, sd, T.limit + R + 12); if (!ctx.clear(x, zz, R * 0.6)) return;
  const g = new THREE.Group(); g.position.set(x, 0, zz); g.rotation.y = T.heading[i]; g.userData.decor = true;
  const steel = L('acier', 0xe8e4f0), cabC = [0xff4fa3, 0x2fd0ff, 0xffd23f, 0x3ee08a];
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.5, 6, 40), mat('roueNeon', () => new THREE.MeshBasicMaterial({ color: 0xff7ad8, toneMapped: false }))); rim.position.y = R + 4; g.add(rim);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, R, 4).translate(0, R / 2, 0), steel); sp.position.y = R + 4; sp.rotation.z = a; g.add(sp);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), L('cab' + (k % 4), cabC[k % 4])); cab.position.set(Math.sin(-a) * R, R + 4 + Math.cos(a) * R - 1.4, 0); g.add(cab); }
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, R + 6, 6).translate(0, (R + 6) / 2, 0), steel); leg.position.set(s * R * 0.35, 0, 0); leg.rotation.z = -s * 0.33; g.add(leg); }
  ctx.root.add(g);
}

/** Animaux de pré (moutons, vaches) en troupeaux. o = { type: 'mouton' | 'vache' | 'highland' } */
export function animaux(ctx, z, o = {}) {
  const T = ctx.T, pts = [], type = o.type || 'mouton', cell = o.cell || 120;
  for (const [x, zz, h] of spotsAlong(ctx, z, { every: 60, lat: 18, jitter: 10, r: 8 })) for (let k = 0; k < 6; k++) { const px = x + (ctx.rand() - 0.5) * 14, pz = zz + (ctx.rand() - 0.5) * 14; if (ctx.clear(px, pz, 3)) pts.push([px, pz, ctx.rand() * 6]); }
  const C = { mouton: [0xf2eee6, 0xe8e2d8, 0x2a2a30], vache: [0xf2eee6, 0x2a2a30, 0x8a5a3a], highland: [0xb8642a, 0xa85a26, 0xc8783a], renne: [0x7a5a42, 0x8a6a4e, 0x6a4a36], dromadaire: [0xc8a06a, 0xd4ac74, 0xb8925e], zebre: [0xf2eee6, 0x2a2a30, 0xf2eee6], girafe: [0xd8a050, 0xc89040], elephant: [0x8a8a92, 0x7a7a84], lemurien: [0x9a9aa2, 0x8a8a90], gnou: [0x5a4a3e, 0x4a3e34], tigre: [0xe8862a, 0xd8761e], taureau: [0x1e1a1e, 0x2a2228], kangourou: [0xb8784a, 0xa86a40, 0xc8885a], bison: [0x4a3426, 0x3a2a20], lama: [0xe8dcc8, 0xb8926a, 0x8a6a4e], cheval: [0x6a4a36, 0x2a2a30, 0xb8926a, 0xe8dcc8], zebu: [0xc8b8a0, 0x8a6a4e, 0xe0d4c0], orignal: [0x4a3426, 0x5a3e2c, 0x3e2c20], ours: [0x5a3a26, 0x4a2e1e, 0x6a4430] }[type];
  const sc = type === 'orignal' ? [2.4, 1.5, 0.9] : type === 'ours' ? [1.9, 1.1, 1.1] : type === 'mouton' ? [1.1, 0.8, 0.7] : type === 'renne' ? [1.6, 1.2, 0.7] : type === 'dromadaire' ? [2.4, 2, 0.9] : type === 'elephant' ? [3.6, 2.6, 2] : type === 'girafe' ? [2, 1.8, 0.8] : type === 'lama' ? [1.3, 1, 0.6] : type === 'tigre' ? [1.9, 0.9, 0.7] : type === 'taureau' || type === 'zebu' ? [2.2, 1.3, 1] : type === 'kangourou' ? [0.9, 1.3, 0.6] : type === 'bison' ? [2.6, 1.8, 1.2] : type === 'cheval' ? [2.1, 1.1, 0.7] : type === 'lemurien' ? [0.6, 0.45, 0.35] : [2, 1.3, 0.9];
  const legH = sc[1] * 0.55, top = legH + sc[1];
  instanced(ctx.root, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), L('bete', 0xffffff, { flatShading: true }), pts, (d, [x, zz, h], i, c) => { d.position.set(x, legH, zz); d.rotation.y = h; d.scale.set(sc[2], sc[1], sc[0]); c.setHex(C[i % C.length]); }, { cell });
  const legs = []; for (const [x, zz, h] of pts) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const fx = a * sc[2] * 0.32, fz = b * sc[0] * 0.38; legs.push([x + fx * Math.cos(h) + fz * Math.sin(h), zz - fx * Math.sin(h) + fz * Math.cos(h)]); }
  const legW = Math.max(0.12, sc[2] * 0.22);
  ground(instanced(ctx.root, new THREE.BoxGeometry(legW, legH + 0.1, legW).translate(0, (legH + 0.1) / 2, 0), L('patte', C[1] === 0x2a2a30 ? 0x2a2a30 : C[0], { flatShading: true }), legs, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false, cell }));
  if (type === 'lama' || type === 'cheval') instanced(ctx.root, new THREE.BoxGeometry(0.35, 1, 0.4).translate(0, 0.5, 0), L('couL', 0xffffff), pts, (d, [x, zz, h], i, c) => { d.position.set(x + Math.sin(h) * sc[0] * 0.45, top - 0.3, zz + Math.cos(h) * sc[0] * 0.45); d.rotation.set(type === 'lama' ? 0.1 : 0.6, h, 0, 'YXZ'); d.scale.y = type === 'lama' ? 1.1 : 0.9; c.setHex(C[i % C.length]); }, { shadow: false, cell });
  if (type === 'taureau' || type === 'zebu') instanced(ctx.root, new THREE.ConeGeometry(0.1, type === 'zebu' ? 0.9 : 0.6, 4).rotateZ(Math.PI / (type === 'zebu' ? 5 : 2.6)), L('corne', 0xf2eee6), pts.flatMap(([x, zz, h]) => [-1, 1].map((sd) => [x + Math.sin(h) * sc[0] * 0.6 + Math.cos(h) * sd * 0.35, zz + Math.cos(h) * sc[0] * 0.6 - Math.sin(h) * sd * 0.35, h, sd])), (d, [x, zz, h, sd]) => { d.position.set(x, top + 0.25, zz); d.rotation.set(0, h, sd * 0.9, 'YXZ'); }, { shadow: false, cell });
  if (type === 'girafe') instanced(ctx.root, new THREE.CylinderGeometry(0.2, 0.3, 3.2, 6).translate(0, 1.6, 0), L('cou', 0xd8a050), pts, (d, [x, zz, h]) => { d.position.set(x + Math.sin(h) * 0.9, top - 0.3, zz + Math.cos(h) * 0.9); d.rotation.set(0.35, h, 0, 'YXZ'); }, { shadow: false, cell });
  if (type === 'lemurien') instanced(ctx.root, new THREE.CylinderGeometry(0.06, 0.06, 1, 5).translate(0, 0.5, 0), L('queueL', 0x2a2a30), pts, (d, [x, zz, h]) => { d.position.set(x - Math.sin(h) * 0.3, top - 0.1, zz - Math.cos(h) * 0.3); d.rotation.set(-0.5, h, 0, 'YXZ'); }, { shadow: false, cell });
  if (type === 'renne') instanced(ctx.root, new THREE.ConeGeometry(0.5, 1.1, 4).translate(0, 0.55, 0), L('bois', 0xd8c8a8), pts, (d, [x, zz, h]) => { d.position.set(x + Math.sin(h) * 1.0, top + 0.2, zz + Math.cos(h) * 1.0); d.rotation.y = h; }, { shadow: false, cell });
  if (type === 'dromadaire') instanced(ctx.root, new THREE.SphereGeometry(0.6, 6, 4), L('bosse', 0xc8a06a), pts, (d, [x, zz]) => { d.position.set(x, top, zz); }, { shadow: false, cell });
  if (type === 'orignal') instanced(ctx.root, mergeGeometries([-1, 1].map((sd) => new THREE.BoxGeometry(1.1, 0.12, 0.6).translate(sd * 0.75, 0, 0).rotateZ(sd * 0.35))), L('panache', 0xc8b088), pts, (d, [x, zz, h]) => { d.position.set(x + Math.sin(h) * sc[0] * 0.6, top + 0.35, zz + Math.cos(h) * sc[0] * 0.6); d.rotation.y = h; }, { shadow: false, cell });
  if (type === 'zebu') instanced(ctx.root, new THREE.SphereGeometry(0.42, 6, 4), L('bosseZ', 0xb8a890), pts, (d, [x, zz, h]) => { d.position.set(x + Math.sin(h) * 0.5, top - 0.05, zz + Math.cos(h) * 0.5); }, { shadow: false, cell });
  instanced(ctx.root, new THREE.BoxGeometry(0.5, 0.5, 0.6), L('tete', 0x2a2a30), pts, (d, [x, zz, h]) => { const g = type === 'girafe', nk = type === 'lama' || type === 'cheval', f = g ? 2 : nk ? sc[0] * (type === 'lama' ? 0.55 : 0.85) : sc[0] * 0.6; d.position.set(x + Math.sin(h) * f, g ? top + 2.6 : nk ? top + (type === 'lama' ? 0.75 : 0.3) : top - 0.1, zz + Math.cos(h) * f); d.rotation.y = h; }, { shadow: false, cell });
}

/** Murets de pierre sèche le long de la route (les deux côtés). */
export function murets(ctx, z, o = {}) {
  const T = ctx.T, segs = [];
  for (const i of indicesIn(T, z.from, z.to, 2)) for (const sd of [-1, 1]) { const [x, zz] = ctx.side(i, sd, T.limit + (o.lat || 3)); if (ctx.clear(x, zz, 1.5)) segs.push([x, zz, T.heading[i]]); }
  instanced(ctx.root, box(), L('muret', o.c || 0x9a8e7e, { flatShading: true }), segs, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.set(0.8, 0.9 + (i % 3) * 0.1, T.ds + 0.3); c.setHex(o.c || 0x9a8e7e).offsetHSL(0, 0, ((i * 7) % 5) / 60 - 0.03); }, { cell: 300 });
}

/**
 * Mobilier urbain au bord de la route, par type : morris (colonne d'affiches), kiosque, cabine (rouge), reverbere,
 * mai (mât de mai bavarois), metro (bouche de métro), fontaine. o = { types: [...], every }
 */
export function mobilier(ctx, z, o = {}) {
  const types = o.types || ['reverbere'], sp = spotsAlong(ctx, z, { every: o.every || 40, lat: 3.2, jitter: 0.6, r: 1.8 });
  const by = {}; sp.forEach((s, n) => { const t = types[n % types.length]; (by[t] ||= []).push(s); });
  const at = (list, geo, m, y = 0, sc = [1, 1, 1]) => instanced(ctx.root, geo, m, list, (d, [x, zz, h]) => { d.position.set(x, y, zz); d.rotation.y = h; d.scale.set(...sc); });
  if (by.morris) { at(by.morris, new THREE.CylinderGeometry(0.75, 0.8, 3.2, 12).translate(0, 1.6, 0), L('morris', 0x2f5a3a)); at(by.morris, new THREE.CylinderGeometry(0.8, 0.82, 2, 12).translate(0, 1.6, 0), L('affiches', 0xf2d8a0, { emissive: 0x3a2a10 })); at(by.morris, new THREE.SphereGeometry(0.8, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3.2, 0), L('morris', 0x2f5a3a)); }
  if (by.kiosque) { at(by.kiosque, new THREE.BoxGeometry(2.4, 2.6, 2.4).translate(0, 1.3, 0), L('kiosque', 0x2f5a3a)); at(by.kiosque, new THREE.ConeGeometry(2.1, 1.2, 6).translate(0, 3.2, 0), L('kiosqueT', 0x3a3a40)); }
  if (by.cabine) { at(by.cabine, new THREE.BoxGeometry(1, 2.5, 1).translate(0, 1.25, 0), L('cabine', 0xd8241e)); at(by.cabine, new THREE.BoxGeometry(1.1, 0.25, 1.1).translate(0, 2.6, 0), L('cabine', 0xd8241e)); }
  if (by.reverbere) { at(by.reverbere, new THREE.CylinderGeometry(0.08, 0.14, 4, 6).translate(0, 2, 0), L('fonte', 0x2a2a30)); at(by.reverbere, new THREE.BoxGeometry(0.5, 0.6, 0.5).translate(0, 4.2, 0), mat('lanterne', () => new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }))); }
  if (by.mai) { at(by.mai, new THREE.CylinderGeometry(0.2, 0.3, 16, 8).translate(0, 8, 0), L('maiB', 0xf2eee6)); for (let k = 0; k < 4; k++) at(by.mai, new THREE.CylinderGeometry(0.22, 0.22, 1.4, 8).translate(0, 3 + k * 3, 0), L('maiC', 0x2f6fd6)); at(by.mai, new THREE.TorusGeometry(1.2, 0.2, 5, 12).rotateX(Math.PI / 2).translate(0, 15, 0), L('maiV', 0x2f7a3a)); }
  if (by.metro) { at(by.metro, new THREE.TorusGeometry(1.3, 0.12, 5, 16, Math.PI).translate(0, 1.6, 0), L('guimard', 0x3a6a4a)); at(by.metro, new THREE.BoxGeometry(1.4, 0.4, 0.1).translate(0, 3, 0), mat('metroS', () => new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }))); }
  if (by.fontaine) { at(by.fontaine, new THREE.CylinderGeometry(2, 2.2, 0.7, 14).translate(0, 0.35, 0), L('pierre', 0xd8ccb4)); at(by.fontaine, new THREE.CylinderGeometry(1.8, 1.8, 0.1, 14).translate(0, 0.66, 0), L('eauF', 0x6fd3e8, { emissive: 0x1a4a5a })); at(by.fontaine, new THREE.CylinderGeometry(0.3, 0.4, 2.2, 8).translate(0, 1.1, 0), L('pierre', 0xd8ccb4)); }
}

/** Remontées mécaniques : pylônes en ligne qui montent loin de la route, câble, sièges. */
export function remontees(ctx, z) {
  const T = ctx.T, list = indicesIn(T, z.from, z.to), i = list[Math.floor(list.length / 2)], sd = -ctx.outward(i);
  const pyl = [], seats = []; let prev = null;
  for (let k = 0; k < 9; k++) { const [x, zz] = ctx.side(i + k * 3, sd, T.limit + 16 + k * 26); if (!ctx.clear(x, zz, 3)) continue; const h = 10 + k * 5; pyl.push([x, zz, h]);
    if (prev) for (let s = 1; s < 4; s++) { const t = s / 4; seats.push([prev[0] + (x - prev[0]) * t, prev[1] + (zz - prev[1]) * t, prev[2] + (h - prev[2]) * t - 2.2]); } prev = [x, zz, h]; }
  instanced(ctx.root, new THREE.CylinderGeometry(0.3, 0.45, 1, 6).translate(0, 0.5, 0), L('pylone', 0x8a8e9a), pyl, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.scale.set(1, h, 1); });
  instanced(ctx.root, new THREE.BoxGeometry(1.6, 0.9, 0.8), L('siege', 0xe8402a), seats, (d, [x, zz, y]) => { d.position.set(x, y, zz); }, { shadow: false });
}

/** Portiques d'autoroute au-dessus de la route (panneaux bleus), tous les o.every m. Hauts de 7 m. */
export function portiques(ctx, z, o = {}) {
  const T = ctx.T, legs = [], boards = [];
  for (const i of indicesIn(T, z.from, z.to, Math.round((o.every || 380) / T.ds))) { for (const sd of [-1, 1]) legs.push(ctx.side(i, sd, T.limit + 1.5)); boards.push([T.px[i], T.pz[i], T.heading[i]]); }
  instanced(ctx.root, new THREE.CylinderGeometry(0.25, 0.3, 8, 6).translate(0, 4, 0), L('acierP', 0x9aa0aa), legs, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.BoxGeometry(T.limit * 2 + 3, 0.5, 0.5).translate(0, 7.6, 0), L('acierP', 0x9aa0aa), boards, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }); // poutre en travers de la route (avant : dans l'axe, vue comme une flèche noire dans le ciel)
  instanced(ctx.root, new THREE.BoxGeometry(7, 2.6, 0.2).translate(0, 9.2, 0), mat('panneauBleu', () => new THREE.MeshLambertMaterial({ color: 0x1f4fb8, emissive: 0x0a1a40 })), boards.flatMap(([x, zz, h]) => [[x - Math.cos(h) * 4.5, zz + Math.sin(h) * 4.5, h], [x + Math.cos(h) * 4.5, zz - Math.sin(h) * 4.5, h]]), (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false });
}

/** Canal (Venise) : bande d'eau entre la route et les façades, d'un côté, gondoles amarrées et poteaux rayés. o = { side } */
export function canal(ctx, z, o = {}) {
  const T = ctx.T, sd0 = o.side || 1, list = [], gond = [], poles = [];
  for (const i of indicesIn(T, z.from, z.to, 2)) { list.push([i, sd0]); if (i % 14 === 0) gond.push([...ctx.side(i, sd0, T.limit + (o.w || 3.2) * 0.65), i]); if (i % 7 === 0) poles.push(ctx.side(i, sd0, T.limit + (o.w || 3.2) + 0.9)); }
  ribbon(ctx, list, 1.2, 1.2 + (o.w || 3.2), 0.25, mat('canalEau2', () => new THREE.MeshLambertMaterial({ color: 0x3fb0c8, emissive: 0x0c4a5a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
  const hull = new THREE.CapsuleGeometry(0.42, 6, 3, 8).rotateX(Math.PI / 2); hull.scale(1, 0.5, 1);
  instanced(ctx.root, hull, L('gondole', 0x16121c), gond, (d, [x, zz, h]) => { d.position.set(x, 0.35, zz); d.rotation.y = h + Math.PI / 2; });
  instanced(ctx.root, new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6).translate(0, 1.6, 0), L('poteauRaye', 0xffffff), poles, (d, [x, zz], i, c) => { d.position.set(x, 0, zz); c.setHex(i % 2 ? 0x2f5fc8 : 0xe8402a); });
}

/** Docks : conteneurs colorés empilés et portiques de levage, côté o.side (sinon extérieur). Toujours à plus de 12 m de la barrière. */
export function conteneurs(ctx, z, o = {}) {
  const T = ctx.T, boxes = [], cranes = [];
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 60, T.limit + 10);
  for (const i of indicesIn(T, z.from, z.to, 4)) { const sd = o.side || ctx.outward(i);
    for (let row = 0; row < 3; row++) { const [x, zz, h] = ctx.side(i, sd, T.limit + 14 + row * 3.2); if (!ctx.clear(x, zz, 4)) continue; const n = 1 + Math.floor(ctx.rand() * 3); for (let k = 0; k < n; k++) boxes.push([x, zz, h, k]); }
    if (i % 60 === 0) { const [x, zz, h] = ctx.side(i, sd, T.limit + 30); if (ctx.clear(x, zz, 8)) cranes.push([x, zz, h]); } }
  const C = [0xd8402a, 0x2f6fd6, 0xf2a922, 0x3a9a5a, 0x8a3ab8, 0xe8e4dc];
  instanced(ctx.root, new THREE.BoxGeometry(2.4, 2.6, 6).translate(0, 1.3, 0), L('conteneur', 0xffffff), boxes, (d, [x, zz, h, k], i, c) => { d.position.set(x, k * 2.6, zz); d.rotation.y = h + Math.PI / 2 + (k % 2) * 0.04; c.setHex(C[(i * 7 + k) % C.length]); }, { cell: 300 });
  const steel = L('grue', 0xf2c230);
  instanced(ctx.root, new THREE.BoxGeometry(1, 34, 1).translate(0, 17, 0), steel, cranes.flatMap(([x, zz, h]) => [[-6, -5], [-6, 5], [6, -5], [6, 5]].map(([a, b]) => [x + Math.cos(h) * a + Math.sin(h) * b, zz - Math.sin(h) * a + Math.cos(h) * b])), (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.BoxGeometry(14, 2.4, 52).translate(0, 35, -8), steel, cranes, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI; });
}

/** Moulins : moulins blancs de la Mancha (o.type 'mancha') ou éoliennes modernes ('eolienne'), en ligne loin de la route. */
export function moulins(ctx, z, o = {}) {
  const T = ctx.T, type = o.type || 'mancha', pts = [];
  for (const i of indicesIn(T, z.from, z.to, Math.round((type === 'eolienne' ? 110 : 60) / T.ds))) { const sd = o.side || -ctx.outward(i), [x, zz, h] = ctx.side(i, sd, T.limit + (type === 'eolienne' ? 70 : 26) + ctx.rand() * 10); if (ctx.clear(x, zz, 8)) pts.push([x, zz, h, ctx.rand()]); }
  if (type === 'eolienne') {
    instanced(ctx.root, new THREE.CylinderGeometry(0.9, 1.6, 60, 8).translate(0, 30, 0), L('eolMat', 0xf2f2f6), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); });
    const blade = new THREE.BoxGeometry(1.4, 24, 0.4).translate(0, 12, 0);
    for (let b = 0; b < 3; b++) instanced(ctx.root, blade, L('eolMat', 0xf2f2f6), pts, (d, [x, zz, h, k]) => { d.position.set(x + Math.sin(h) * 1.8, 60, zz + Math.cos(h) * 1.8); d.rotation.set(0, h, k * 6 + b * Math.PI * 2 / 3); }, { shadow: false });
    return;
  }
  instanced(ctx.root, new THREE.CylinderGeometry(2.6, 3.2, 8, 10).translate(0, 4, 0), L('moulinMur', 0xf6f2ea), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.ConeGeometry(3.3, 3, 10).translate(0, 9.5, 0), L('moulinToit', 0x2a2a34), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  const sail = new THREE.BoxGeometry(1.6, 9, 0.15).translate(0, 4.5, 0);
  for (let b = 0; b < 4; b++) instanced(ctx.root, sail, L('moulinAile', 0xd8c8a8), pts, (d, [x, zz, h, k]) => { d.position.set(x + Math.sin(h) * 3.4, 8.2, zz + Math.cos(h) * 3.4); d.rotation.set(0, h, k * 6 + b * Math.PI / 2); }, { shadow: false });
}

/** Phare rayé rouge et blanc, au bord de l'eau (un seul, au milieu du quartier). */
export function phare(ctx, z) {
  const T = ctx.T, list = indicesIn(T, z.from, z.to), i = list[Math.floor(list.length / 2)], sd = ctx.outward(i);
  let L2 = T.limit + 14; for (; L2 < T.limit + 120; L2 += 4) { const [x, zz] = ctx.side(i, sd, L2); if (ctx.islandR(x, zz) - Math.hypot(x - ctx.cx, zz - ctx.cz) < 4) break; }
  const [x, zz] = ctx.side(i, sd, L2 - 6), g = new THREE.Group(); g.position.set(x, 0, zz); g.userData.decor = true;
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - k * 0.2, 2.8 - k * 0.2, 4, 12), L('phare' + (k % 2), k % 2 ? 0xf2eee6 : 0xd8302a)); m.position.y = 2 + k * 4; g.add(m); }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 10), mat('phareLampe', () => new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false }))); lamp.position.y = 25.2; g.add(lamp);
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.2, 10), L('phareToit', 0x2a2a34)); top.position.y = 27.5; g.add(top);
  ctx.root.add(g);
}

/** Felouques : bande d'eau (fleuve) côté o.side / extérieur, voiliers à grande voile triangulaire. o = { w } */
export function felouques(ctx, z, o = {}) {
  const T = ctx.T, list = [], boats = [], w = o.w || 26;
  clearCorridor(ctx.root, T, z.from, z.to, T.limit + 4 + w, T.limit + 2);
  let lastSd = null;
  for (const i of indicesIn(T, z.from, z.to, 2)) { const sd = o.side || ctx.outward(i); if (lastSd !== null && sd !== lastSd) list.push([null]); list.push([i, sd]); lastSd = sd;
    if (i % 16 === 0) { const [bx, bz] = ctx.side(i, sd, T.limit + 6 + ctx.rand() * (w - 8)); boats.push([bx, bz, T.heading[i] + (ctx.rand() - 0.5) * 0.5]); } }
  ribbon(ctx, list, 3, 3 + w, 0.1, mat('nil', () => new THREE.MeshLambertMaterial({ color: 0x3f8fb0, emissive: 0x0c3040, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
  ribbon(ctx, list, 1.5, 3.2, 0.14, mat('berge', () => new THREE.MeshLambertMaterial({ color: 0xd8c08a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })));
  const hull = new THREE.CapsuleGeometry(0.8, 4, 3, 8).rotateX(Math.PI / 2); hull.scale(1, 0.5, 1);
  instanced(ctx.root, hull, L('felouque', 0xf2eee6), boats, (d, [x, zz, h]) => { d.position.set(x, 0.25, zz); d.rotation.y = h; });
  const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.8, -2, 0, 9, 0.6, 0, 0.8, 2.4], 3)); sail.computeVertexNormals();
  instanced(ctx.root, sail, mat('voile', () => new THREE.MeshLambertMaterial({ color: 0xf6f0e0, side: THREE.DoubleSide })), boats, (d, [x, zz, h]) => { d.position.set(x, 0.25, zz); d.rotation.y = h; }, { shadow: false });
}

/** Souk : étals aux auvents colorés au bord de la route, des deux côtés (moins de 3,5 m de haut). o = { colors } */
export function souk(ctx, z, o = {}) {
  const sp = spotsAlong(ctx, z, { every: o.every || 9, lat: 3.6, jitter: 0.8, r: 2 }), C = o.colors || [0xd8302a, 0xffd23f, 0x2f8a6a, 0x2f5fc8, 0xe87a2a];
  instanced(ctx.root, new THREE.BoxGeometry(3, 1, 1.6).translate(0, 0.5, 0), L('etal', 0x8a6a4a), sp, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; });
  instanced(ctx.root, new THREE.BoxGeometry(3.4, 0.08, 2.2).translate(0, 2.6, 0), L('auvent', 0xffffff), sp, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.set(0.25, h + Math.PI / 2, 0, 'YXZ'); c.setHex(C[i % C.length]); });
  instanced(ctx.root, new THREE.BoxGeometry(0.5, 0.4, 0.5).translate(0, 1.2, 0), L('marchandise', 0xffffff), sp.flatMap(([x, zz, h], n) => [-1, 0, 1].map((k) => [x + Math.cos(h) * k, zz - Math.sin(h) * k, n + k])), (d, [x, zz, n], i, c) => { d.position.set(x, 0, zz); c.setHex(C[(n + 2) % C.length]); }, { shadow: false });
}

/** Palmeraie : palmiers dattiers en bosquets des deux côtés (modèle de palmier du jeu). */
const WIDE = { banian: 18, fougere: 18 }; // arbres à large couronne : plantés plus loin de la route
export function palmeraie(ctx, z, o = {}) {
  const pts = [];
  for (let row = 0; row < (o.rows || 4); row++) spotsAlong(ctx, z, { every: o.every || 16, lat: (o.lat || (WIDE[o.key] || 8)) + row * (WIDE[o.key] ? 14 : 9), jitter: 6, r: 3 }).forEach(([x, zz]) => pts.push([x, zz, ctx.rand()]));
  palmsKit(ctx, pts, o.key || 'cocotier');
}
