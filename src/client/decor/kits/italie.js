// Kits d'Italie (2e passe) : ruines romaines, scooters garés, lido à parasols rayés, ponts en arc sur le canal,
// bottes de foin rondes, pins parasols. Formes simples en aplats, instanciées (peu d'appels de dessin).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { instanced, indicesIn, mat, clearCorridor } from '../kit.js';

const L = (k, c, o = {}) => mat(k, () => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o }));
const ground = (ims) => { ims.forEach((im) => { im.userData.ground = true; }); return ims; };
const sides = (z, ctx, i) => (z.side === 'mer' ? [ctx.outward(i)] : z.side === 'terre' ? [-ctx.outward(i)] : typeof z.side === 'number' ? [z.side] : [-1, 1]);
function spots(ctx, z, every, lat, spread, r) {
  const T = ctx.T, out = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(every / T.ds)))) for (const sd of sides(z, ctx, i)) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + lat + ctx.rand() * spread); if (ctx.clear(x, zz, r)) out.push([x, zz, h, ctx.rand(), sd]);
  }
  return out;
}

/** Ruines romaines : colonnes (certaines brisées), architraves, arcs en brique, blocs tombés. */
export function ruines(ctx, z, o = {}) {
  clearCorridor(ctx.root, ctx.T, z.from, z.to, ctx.T.limit + 45, ctx.T.limit + 6); // place libre (quartiers de ville)
  const cols = [], beams = [], arches = [], blocks = [];
  for (const [x, zz, h, k] of spots(ctx, z, o.every || 70, 12, 14, 9)) {
    const ca = Math.cos(h), sa = Math.sin(h), n = 4 + Math.floor(k * 3);
    for (let j = 0; j < n; j++) { const t = (j - (n - 1) / 2) * 3.2; const broken = (j * 7 + Math.floor(k * 10)) % 3 === 0; cols.push([x + sa * t, zz + ca * t, broken ? 2 + k * 2.5 : 7]); }
    if (k > 0.35) beams.push([x, zz, h, (n - 1) * 3.2 + 1.6]);
    if (k < 0.5) arches.push([x - ca * 9, zz + sa * 9, h]);
    for (let j = 0; j < 3; j++) blocks.push([x + ca * (3 + j * 1.7), zz - sa * (3 + j * 1.7), k * 6 + j]);
  }
  const marbre = L('marbreR', 0xeee4d2), brique = L('briqueR', 0xc27450);
  ground(instanced(ctx.root, new THREE.CylinderGeometry(0.55, 0.62, 1, 10).translate(0, 0.5, 0), marbre, cols, (d, [x, zz, hh]) => { d.position.set(x, 0, zz); d.scale.y = hh; }));
  instanced(ctx.root, new THREE.BoxGeometry(1, 0.9, 1.6).translate(0, 7.45, 0), marbre, beams, (d, [x, zz, h, w]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.z = w / 1.6; });
  const arch = (() => { const s = new THREE.Shape(); s.moveTo(-4, 0); s.lineTo(-4, 9); s.lineTo(4, 9); s.lineTo(4, 0); s.lineTo(2.2, 0); s.lineTo(2.2, 4.5); s.absarc(0, 4.5, 2.2, 0, Math.PI, false); s.lineTo(-2.2, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false }).translate(0, 0, -1.2); })();
  ground(instanced(ctx.root, arch, brique, arches, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; }));
  ground(instanced(ctx.root, new THREE.BoxGeometry(1.4, 0.8, 1.1).translate(0, 0.4, 0), marbre, blocks, (d, [x, zz, k]) => { d.position.set(x, 0, zz); d.rotation.y = k; }, { shadow: false }));
}

/** Scooters garés en épi le long du trottoir (couleurs vives). */
export function scooters(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = [0x8ad0c0, 0xe8402a, 0xffd23f, 0xf2eee6, 0x2f6fd6, 0x7fc8a9];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 7) / T.ds)))) for (const sd of sides(z, ctx, i)) {
    if (ctx.rand() < 0.35) continue; const [x, zz, h] = ctx.side(i, sd, T.limit + 2.2); if (ctx.clear(x, zz, 1)) pts.push([x, zz, h + sd * 0.9]);
  }
  const at = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(c, i); }, { shadow: false });
  at(new THREE.BoxGeometry(0.55, 0.55, 1.3).translate(0, 0.62, 0), L('scootC', 0xffffff), (c, i) => c.setHex(C[i % C.length]));
  at(new THREE.BoxGeometry(0.5, 0.9, 0.25).translate(0, 0.85, 0.62), L('scootC', 0xffffff), (c, i) => c.setHex(C[i % C.length]));
  at(new THREE.TorusGeometry(0.26, 0.08, 4, 10).rotateY(Math.PI / 2).translate(0, 0.28, 0.55), L('pneuS', 0x1a1a20));
  at(new THREE.TorusGeometry(0.26, 0.08, 4, 10).rotateY(Math.PI / 2).translate(0, 0.28, -0.5), L('pneuS', 0x1a1a20));
  at(new THREE.BoxGeometry(0.7, 0.08, 0.08).translate(0, 1.32, 0.7), L('guidon', 0x2a2a30));
}

/** Lido : rangées de parasols rayés et transats sur le sable, côté mer. */
export function lido(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 6, 7, 16, 1.6), C = o.colors || [0xe8402a, 0x2f6fd6, 0x2a9d8f, 0xffd23f];
  instanced(ctx.root, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4).translate(0, 1.2, 0), L('mat', 0xf2eee6), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
  instanced(ctx.root, new THREE.ConeGeometry(1.5, 0.55, 8).translate(0, 2.45, 0), L('parasol', 0xffffff), pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; c.setHex(C[Math.floor(i / 3) % C.length]); });
  instanced(ctx.root, new THREE.BoxGeometry(0.6, 0.25, 1.7).translate(0.9, 0.3, 0), L('transat', 0xf2eee6), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false });
}

/** Ponts en arc qui enjambent le canal (Venise) : passerelle de pierre blanche à rambardes. o = { side, w } */
export function pontsCanal(ctx, z, o = {}) {
  const T = ctx.T, sd = o.side || 1, w = o.w || 11.5, pts = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 90) / T.ds)))) { const [x, zz, h] = ctx.side(i, sd, T.limit + 1.2 + w / 2); pts.push([x, zz, h]); }
  const len = w + 3, arcG = (() => { const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.quadraticCurveTo(0, 4.2, len / 2, 0); s.lineTo(len / 2, 0.9); s.quadraticCurveTo(0, 5, -len / 2, 0.9); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false }).translate(0, 0, -1.6); })();
  instanced(ctx.root, arcG, L('pierreB', 0xf0e8dc), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; });
  const rail = (() => { const s = new THREE.Shape(); s.moveTo(-len / 2, 0.9); s.quadraticCurveTo(0, 5, len / 2, 0.9); s.lineTo(len / 2, 1.9); s.quadraticCurveTo(0, 6, -len / 2, 1.9); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }); })();
  for (const off of [-1.6, 1.35]) instanced(ctx.root, rail.clone().translate(0, 0, off), L('pierreB', 0xf0e8dc), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false });
}

/** Bottes de foin rondes dans les champs moissonnés. */
export function bottesFoin(ctx, z, o = {}) {
  ground(instanced(ctx.root, new THREE.CylinderGeometry(1.1, 1.1, 1.6, 10).rotateZ(Math.PI / 2).translate(0, 1.1, 0), L('foin', 0xe0b860), spots(ctx, z, o.every || 12, 10, 40, 2), (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + k * 3; c.setHex(i % 3 ? 0xe0b860 : 0xd0a850); }));
}

// ---------- Royaume-Uni (2e passe) ----------
/** Bus à impériale rouges et taxis noirs garés le long du trottoir. */
export function busLondres(ctx, z, o = {}) {
  const T = ctx.T, bus = [], cabs = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 26) / T.ds)))) for (const sd of sides(z, ctx, i)) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + 3.2); if (!ctx.clear(x, zz, 2)) continue; (ctx.rand() < 0.45 ? bus : cabs).push([x, zz, h]);
  }
  const put = (list, geo, m, fn = () => {}) => instanced(ctx.root, geo, m, list, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; fn(c, i); });
  put(bus, new THREE.BoxGeometry(2.4, 4.2, 10).translate(0, 2.4, 0), L('busR', 0xc8102e));
  put(bus, new THREE.BoxGeometry(2.46, 0.7, 9.2).translate(0, 3.5, 0), L('vitreB', 0x2a2a3a, { emissive: 0x6a5a30 }));
  put(bus, new THREE.BoxGeometry(2.46, 0.6, 8.4).translate(0, 1.6, 0.4), L('vitreB', 0x2a2a3a, { emissive: 0x6a5a30 }));
  put(cabs, new THREE.BoxGeometry(1.8, 1.1, 4.4).translate(0, 0.85, 0), L('cab', 0x16161c));
  put(cabs, new THREE.BoxGeometry(1.6, 0.75, 2.4).translate(0, 1.75, -0.2), L('cab', 0x16161c));
  put(cabs, new THREE.BoxGeometry(0.5, 0.2, 0.25).translate(0, 2.2, 0.6), L('taxiL', 0xffb040, { emissive: 0xc07010 }));
  for (const zz0 of [3.6, -3.6]) put(bus, new THREE.CylinderGeometry(0.55, 0.55, 2.5, 10).rotateZ(Math.PI / 2).translate(0, 0.55, zz0), L('pneuS', 0x1a1a20));
}

/** Tours de château écossais en ruine (pierre grise) sur la lande. */
export function chateauRuine(ctx, z, o = {}) {
  const towers = [], walls = [];
  for (const [x, zz, h] of spots(ctx, z, o.every || 260, 30, 20, 14)) {
    const ca = Math.cos(h), sa = Math.sin(h);
    for (const [u, v, s] of [[-7, -5, 1], [7, -5, 0.8], [-7, 6, 0.65], [7, 6, 1.15]]) towers.push([x + ca * u + sa * v, zz - sa * u + ca * v, s]);
    walls.push([x + sa * -5, zz + ca * -5, h, 14], [x + ca * -7, zz - sa * -7, h + Math.PI / 2, 11], [x + ca * 7, zz - sa * 7, h + Math.PI / 2, 8]);
  }
  const pierre = L('pierreE', 0x8a8478);
  ground(instanced(ctx.root, new THREE.CylinderGeometry(2.6, 3, 1, 8).translate(0, 0.5, 0), pierre, towers, (d, [x, zz, s]) => { d.position.set(x, 0, zz); d.scale.set(1, 9 + s * 9, 1); }));
  instanced(ctx.root, new THREE.CylinderGeometry(3.1, 2.7, 1.4, 8, 1, true), L('creneau', 0x7a7468, { side: THREE.DoubleSide }), towers, (d, [x, zz, s]) => { d.position.set(x, 9 + s * 9 + 0.6, zz); }, { shadow: false });
  ground(instanced(ctx.root, new THREE.BoxGeometry(1.6, 7, 1).translate(0, 3.5, 0), pierre, walls, (d, [x, zz, h, w]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; d.scale.z = w; }));
}

/** Lande de bruyère : touffes violettes éparses, rochers gris. */
export function lande(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 5, 5, 45, 1.5);
  ground(instanced(ctx.root, new THREE.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), L('bruyere', 0xffffff), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, -0.1, zz); d.scale.set(1 + k * 1.6, 0.5 + k * 0.4, 1 + k * 1.2); c.setHex(i % 5 === 0 ? 0x8a8a80 : i % 2 ? 0x8a4a8a : 0x9a5a96); }, { shadow: false }));
}

// ---------- Allemagne (2e passe) ----------
/** Chapiteaux de fête de la bière : longue tente blanche, toit à rayures bleu et blanc, tonneaux devant. */
export function bierzelt(ctx, z, o = {}) {
  const tents = [], barrels = [];
  for (const [x, zz, h, k, sd] of spots(ctx, z, o.every || 90, 18, 8, 13)) {
    tents.push([x, zz, h]);
    const ca = Math.cos(h), sa = Math.sin(h);
    // tonneaux alignés le long de la façade côté route (local x = le long de la route, z vers la route)
    for (let j = 0; j < 4; j++) { const t = (j - 1.5) * 3, v = -sd * 7.6; barrels.push([x + ca * t + sa * v, zz - sa * t + ca * v, k + j]); }
  }
  const put = (list, geo, m, fn = () => {}) => instanced(ctx.root, geo, m, list, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(c, i); }, { cell: 240 });
  ground(put(tents, new THREE.BoxGeometry(22, 5, 12).translate(0, 2.5, 0), L('zelt', 0xf6f2ea)));
  // toit à deux pans (prisme) blanc, rayé de bandes bleues ; fanions au faîte
  const prism = (len, r) => new THREE.CylinderGeometry(r, r, len, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.45, 1);
  put(tents, prism(22.4, 7.2).translate(0, 5 + 7.2 * 0.225, 0), L('zeltT', 0xf6f2ea));
  put(tents, mergeGeometries([-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4].map((u) => prism(1.4, 7.3).translate(u, 5 + 7.2 * 0.225, 0)).concat([new THREE.BoxGeometry(22.2, 0.8, 12.2).translate(0, 4.6, 0)])), L('zeltS', 0x2f6fd6));
  put(tents, mergeGeometries([-9, -3, 3, 9].flatMap((u) => [new THREE.CylinderGeometry(0.07, 0.07, 2, 4).translate(u, 10.6, 0), new THREE.ConeGeometry(0.5, 1.4, 3).rotateZ(Math.PI / 2).scale(1, 1, 0.25).translate(u + 0.7, 11.2, 0)])), L('fanion', 0xffd23f, { emissive: 0x403010 }));
  ground(instanced(ctx.root, new THREE.CylinderGeometry(0.55, 0.55, 1.2, 8).translate(0, 0.6, 0), L('tonneau', 0x9a6234), barrels, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false, cell: 240 }));
}

/** Piles de bûches de la Forêt-Noire (rondins couchés en tas) et scierie au toit sombre. */
export function boisEmpile(ctx, z, o = {}) {
  const logs = [];
  for (const [x, zz, h] of spots(ctx, z, o.every || 26, 8, 18, 4)) {
    const ca = Math.cos(h), sa = Math.sin(h);
    for (const [u, y] of [[-0.9, 0.4], [0, 0.4], [0.9, 0.4], [-0.45, 1.15], [0.45, 1.15], [0, 1.9]]) logs.push([x + ca * u, y, zz - sa * u, h]);
  }
  instanced(ctx.root, new THREE.CylinderGeometry(0.42, 0.42, 4, 7).rotateX(Math.PI / 2), L('rondin', 0x8a5a34), logs, (d, [x, y, zz, h], i, c) => { d.position.set(x, y, zz); d.rotation.y = h; c.setHex(i % 3 ? 0x8a5a34 : 0xa8764a); }, { shadow: false });
}

/** Pans du mur de Berlin couverts de graffitis néon (panneaux de couleur alternée). */
export function murBerlin(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = [0xff3c8a, 0x3cf0ff, 0xffd23f, 0x9d5cff, 0x7fe07f, 0xff8a3c];
  const sd = o.side || 1;
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(3.6 / T.ds)))) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + 7); if (ctx.clear(x, zz, 3)) pts.push([x, zz, h]);
  }
  ground(instanced(ctx.root, new THREE.BoxGeometry(3.5, 3.6, 0.45).translate(0, 1.8, 0), L('mur', 0xd8d4cc), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 }));
  instanced(ctx.root, new THREE.BoxGeometry(3.2, 2.2, 0.5).translate(0, 1.5, 0), L('graff', 0xffffff, { emissive: 0x303030 }), pts.filter((_, i) => i % 4 !== 3), (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; c.setHex(C[(i * 7) % C.length]); }, { shadow: false, cell: 240 });
  instanced(ctx.root, new THREE.CylinderGeometry(0.4, 0.4, 3.6, 8).rotateZ(Math.PI / 2).translate(0, 3.6, 0), L('murT', 0xe4e0d8), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.y = 0.98; }, { shadow: false, cell: 240 });
}

// ---------- Norvège (2e passe) ----------
/** Séchoirs à morue : grands chevalets de bois en A, rangées de poissons suspendus. */
export function sechoirs(ctx, z, o = {}) {
  const racks = [];
  for (const [x, zz, h] of spots(ctx, z, o.every || 34, 9, 14, 7)) racks.push([x, zz, h]);
  const put = (geo, m) => instanced(ctx.root, geo, m, racks, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false, cell: 240 });
  const legs = [];
  for (const u of [-4, 0, 4]) for (const s of [-1, 1]) legs.push(new THREE.BoxGeometry(0.18, 4.6, 0.18).rotateX(s * 0.32).translate(u, 2.2, s * 0.7));
  legs.push(new THREE.BoxGeometry(8.6, 0.16, 0.16).translate(0, 4.2, 0), new THREE.BoxGeometry(8.6, 0.14, 0.14).translate(0, 2.8, 0.45), new THREE.BoxGeometry(8.6, 0.14, 0.14).translate(0, 2.8, -0.45));
  ground(put(mergeGeometries(legs), L('bois', 0x8a6a48)));
  const fish = [];
  for (let u = -3.8; u <= 3.8; u += 0.55) for (const s of [-1, 1]) fish.push(new THREE.BoxGeometry(0.22, 1.2, 0.08).translate(u, s > 0 ? 3.55 : 2.15, s * 0.3));
  put(mergeGeometries(fish), L('morue', 0xc8b890));
}

/** Greniers sur pilotis (stabbur) rouge et ocre au toit d'herbe. */
export function stabbur(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 60, 10, 16, 6), C = [0xa8322a, 0xc88a2a, 0x8a2a24, 0xe0d4b8];
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + 0.3; fn(c, i); }, { cell: 240 });
  ground(put(mergeGeometries([[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]].map(([u, v]) => new THREE.BoxGeometry(0.4, 1, 0.4).translate(u, 0.5, v)).concat([new THREE.BoxGeometry(4.6, 2.6, 3.6).translate(0, 2.3, 0)])), L('stabbur', 0xffffff), (c, i) => c.setHex(C[i % C.length])));
  put(new THREE.CylinderGeometry(3, 3, 5.4, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.4, 1.02).translate(0, 4.2, 0), L('herbeT', 0x5a8a3a));
}

/** Trolls de pierre : gros rocher arrondi avec un long nez et des oreilles, posé en bord de forêt. */
export function trolls(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 120, 10, 14, 4);
  const g = mergeGeometries([
    new THREE.SphereGeometry(1.6, 7, 5).scale(1, 1.25, 0.9).translate(0, 1.8, 0),
    new THREE.SphereGeometry(1, 6, 4).translate(0, 3.9, 0.1),
    new THREE.ConeGeometry(0.32, 1.6, 5).rotateX(Math.PI / 2).translate(0, 3.8, 1.5),
    new THREE.ConeGeometry(0.3, 0.8, 4).rotateZ(1.2).translate(-1, 4.2, 0), new THREE.ConeGeometry(0.3, 0.8, 4).rotateZ(-1.2).translate(1, 4.2, 0),
  ].map((x) => x.toNonIndexed()));
  ground(instanced(ctx.root, g, L('troll', 0x7a7a6a), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, -0.2, zz); d.rotation.y = h + Math.PI + (k - 0.5); d.scale.setScalar(0.8 + k * 0.6); c.setHex(i % 2 ? 0x7a7a6a : 0x6a7468); }, { cell: 240 }));
}

// ---------- Égypte (2e passe) ----------
/** Obélisques de granite rose à pointe dorée, sur un socle. */
export function obelisques(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 150, 12, 10, 4);
  const g = mergeGeometries([
    new THREE.BoxGeometry(2.6, 1, 2.6).translate(0, 0.5, 0),
    new THREE.CylinderGeometry(0.62, 1.0, 14, 4, 1).rotateY(Math.PI / 4).translate(0, 8, 0),
  ].map((x) => x.toNonIndexed()));
  ground(instanced(ctx.root, g, L('granit', 0xc88a7a), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.setScalar(0.85 + k * 0.4); }, { cell: 240 }));
  instanced(ctx.root, new THREE.ConeGeometry(0.88, 1.3, 4).rotateY(Math.PI / 4).translate(0, 15.65, 0), L('orE', 0xe8b840, { emissive: 0x5a3a08 }), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.setScalar(0.85 + k * 0.4); }, { shadow: false, cell: 240 });
}

/** Colonnades de temple : grosses colonnes papyriformes en grès, linteau peint de bandes bleues. */
export function temple(ctx, z, o = {}) {
  clearCorridor(ctx.root, ctx.T, z.from, z.to, ctx.T.limit + 40, ctx.T.limit + 6);
  const sets = spots(ctx, z, o.every || 110, 14, 10, 12);
  const n = 5, gap = 3.6, cols = [];
  for (let j = 0; j < n; j++) {
    const u = (j - (n - 1) / 2) * gap;
    cols.push(new THREE.CylinderGeometry(1.05, 1.2, 8, 10).translate(u, 4, 0), new THREE.CylinderGeometry(1.5, 1.05, 1.2, 10).translate(u, 8.6, 0));
  }
  const put = (geo, m) => instanced(ctx.root, geo, m, sets, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  ground(put(mergeGeometries(cols.map((x) => x.toNonIndexed())), L('gres', 0xe0c08a)));
  put(new THREE.BoxGeometry(n * gap + 1.6, 1.4, 3).translate(0, 9.9, 0), L('linteau', 0xd8b47e));
  put(new THREE.BoxGeometry(n * gap + 1.7, 0.35, 3.1).translate(0, 9.7, 0), L('bandeB', 0x2f6fd6, { emissive: 0x0a1a40 }));
}

/** Jarres de terre cuite groupées (bord des villages et du souk). */
export function jarres(ctx, z, o = {}) {
  const pts = [];
  for (const [x, zz, h, k] of spots(ctx, z, o.every || 22, 6, 10, 2)) for (let j = 0; j < 3; j++) pts.push([x + Math.cos(h + j * 2.1) * 0.9, zz + Math.sin(h + j * 2.1) * 0.9, k + j * 0.2]);
  const g = new THREE.LatheGeometry([[0, 0], [0.42, 0.05], [0.62, 0.55], [0.5, 1.05], [0.26, 1.25], [0.3, 1.4]].map(([a, b]) => new THREE.Vector2(a, b)), 8);
  ground(instanced(ctx.root, g, L('jarre', 0xffffff), pts, (d, [x, zz, k], i, c) => { d.position.set(x, 0, zz); d.scale.setScalar(0.8 + (k % 1) * 0.5); c.setHex(i % 3 ? 0xb8643a : 0xd08a50); }, { shadow: false, cell: 240 }));
}

// ---------- Madagascar (2e passe) ----------
/** Pirogues à balancier tirées sur le sable, côté mer (coque, balancier, bras). */
export function pirogues(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 10, 5, 10, 3);
  const g = mergeGeometries([
    new THREE.CylinderGeometry(0.45, 0.45, 6, 6, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 0.45, 0),
    new THREE.CylinderGeometry(0.15, 0.15, 4, 5).rotateX(Math.PI / 2).translate(2.2, 0.15, 0),
    new THREE.BoxGeometry(2.4, 0.08, 0.1).translate(1.1, 0.5, 1.2), new THREE.BoxGeometry(2.4, 0.08, 0.1).translate(1.1, 0.5, -1.2),
  ].map((x) => x.toNonIndexed()));
  ground(instanced(ctx.root, g, L('pirogue', 0xffffff, { side: THREE.DoubleSide }), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2 + (k - 0.5) * 0.6; c.setHex([0x8a5a34, 0x2f8a6a, 0xe8402a, 0x2f6fd6][i % 4]); }, { shadow: false, cell: 240 }));
}

/** Taxis-brousse : minibus colorés garés, bagages ficelés sur le toit. */
export function taxiBrousse(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = [0xf2eee6, 0xffd23f, 0x7fc8a9, 0xe8862a];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 40) / T.ds)))) for (const sd of sides(z, ctx, i)) {
    if (ctx.rand() < 0.5) continue; const [x, zz, h] = ctx.side(i, sd, T.limit + 3.4); if (ctx.clear(x, zz, 2)) pts.push([x, zz, h]);
  }
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; fn(c, i); }, { shadow: false, cell: 240 });
  put(new THREE.BoxGeometry(2, 2, 5).translate(0, 1.4, 0), L('taxiB', 0xffffff), (c, i) => c.setHex(C[i % C.length]));
  put(new THREE.BoxGeometry(2.04, 0.55, 3.6).translate(0, 1.85, -0.3), L('vitreB', 0x2a2a3a, { emissive: 0x6a5a30 }));
  put(mergeGeometries([new THREE.BoxGeometry(1.2, 0.5, 1.4).translate(-0.2, 2.65, 0.8), new THREE.BoxGeometry(0.9, 0.7, 1).translate(0.35, 2.75, -0.8), new THREE.CylinderGeometry(0.3, 0.3, 1.4, 6).rotateZ(Math.PI / 2).translate(0, 2.7, -1.9)].map((x) => x.toNonIndexed())), L('bagage', 0xffffff), (c, i) => c.setHex([0x8a5a34, 0xc8643c, 0x2f8a6a][i % 3]));
  put(mergeGeometries([1.6, -1.6].map((v) => new THREE.BoxGeometry(2.1, 0.7, 0.7).translate(0, 0.35, v))), L('pneuS', 0x1a1a20));
}

// ---------- Afrique du Sud (2e passe) ----------
/** Rondavels : cases rondes aux murs peints de bandes géométriques (style ndébélé), toit de chaume conique. */
export function rondavels(ctx, z, o = {}) {
  const pts = [];
  for (const [x, zz, h, k] of spots(ctx, z, o.every || 50, 12, 14, 9)) for (let j = 0; j < 3; j++) { const a = h + j * 2.1 + k; pts.push([x + Math.cos(a) * 5.5, zz + Math.sin(a) * 5.5, k + j]); }
  const C = [0xf2eee6, 0xffd23f, 0x7fc8a9, 0xe8862a];
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = k; fn(c, i); }, { cell: 240 });
  ground(put(new THREE.CylinderGeometry(2.4, 2.4, 2.6, 12).translate(0, 1.3, 0), L('rondM', 0xffffff), (c, i) => c.setHex(C[i % C.length])));
  put(mergeGeometries([new THREE.CylinderGeometry(2.43, 2.43, 0.35, 12, 1, true).translate(0, 0.6, 0), new THREE.CylinderGeometry(2.43, 2.43, 0.35, 12, 1, true).translate(0, 1.8, 0)]), L('bandeN', 0xffffff, { side: THREE.DoubleSide }), (c, i) => c.setHex([0x2f6fd6, 0xc8102e, 0x1a1a20, 0x2f8a6a][i % 4]));
  put(new THREE.ConeGeometry(3.1, 2.6, 12).translate(0, 3.9, 0), L('chaume', 0xb8925e));
}

/** Jeeps de safari vertes, ouvertes, arceaux de toit. */
export function jeepSafari(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 200, 9, 10, 3);
  const tint = (g, hex) => { g = g.toNonIndexed(); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const parts = [tint(new THREE.BoxGeometry(2, 1, 4.6).translate(0, 1, 0), 0x4a6a3a), tint(new THREE.BoxGeometry(1.9, 0.6, 1.4).translate(0, 1.8, 1.2), 0x4a6a3a)];
  for (const [u, v] of [[-0.9, -1.8], [0.9, -1.8], [-0.9, 0.4], [0.9, 0.4]]) parts.push(tint(new THREE.BoxGeometry(0.1, 1.4, 0.1).translate(u, 2.2, v), 0x2a2a30));
  parts.push(tint(new THREE.BoxGeometry(1.9, 0.1, 2.4).translate(0, 2.9, -0.7), 0x2a2a30));
  for (const v of [1.5, -1.5]) parts.push(tint(new THREE.BoxGeometry(2.2, 0.8, 0.8).translate(0, 0.4, v), 0x1a1a20));
  instanced(ctx.root, mergeGeometries(parts), L('jeepV', 0xffffff, { vertexColors: true }), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2 + (k - 0.5) * 0.8; }, { shadow: false, cell: 240 });
}

/** Cabines de plage en bois aux couleurs vives, alignées côté mer. */
export function cabinesPlage(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = [0xe8402a, 0xffd23f, 0x2f6fd6, 0x2f8a6a, 0xff7ac8, 0xe8862a];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(3.4 / T.ds)))) { const [x, zz, h] = ctx.side(i, ctx.outward(i), T.limit + 9); if (ctx.clear(x, zz, 3)) pts.push([x, zz, h]); }
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(c, i); }, { cell: 240 });
  ground(put(new THREE.BoxGeometry(2.6, 2.6, 2.4).translate(0, 1.3, 0), L('cabine', 0xffffff), (c, i) => c.setHex(C[i % C.length])));
  put(new THREE.CylinderGeometry(1.9, 1.9, 2.5, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.5, 1).translate(0, 3.05, 0), L('toitCab', 0xf2eee6));
}

// ---------- Argentine (2e passe) ----------
/** Clôtures d'estancia : poteaux de bois et trois lisses, parallèles à la route, quelques portails. */
export function clotures(ctx, z, o = {}) {
  const T = ctx.T, pts = [], step = 6;
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(step / T.ds)))) for (const sd of sides(z, ctx, i)) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + (o.lat || 14)); if (ctx.clear(x, zz, 2)) pts.push([x, zz, h]);
  }
  const g = mergeGeometries([new THREE.BoxGeometry(0.22, 1.6, 0.22).translate(0, 0.8, 0), ...[0.5, 0.95, 1.4].map((y) => new THREE.BoxGeometry(step + 0.3, 0.1, 0.08).translate(0, y, 0))]);
  ground(instanced(ctx.root, g, L('cloture', 0x8a6a48), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false, cell: 240 }));
}

/** Éoliennes de ferme à pales métalliques (molinos), sur pylône en treillis, avec citerne. */
export function molinos(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 160, 16, 20, 5);
  const metal = L('molino', 0x9a9aa2);
  const legs = [];
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) legs.push(new THREE.CylinderGeometry(0.08, 0.08, 9.4, 4).rotateX(-v * 0.1).rotateZ(u * 0.1).translate(u * 0.5, 4.6, v * 0.5));
  for (const y of [2.5, 5, 7.5]) legs.push(new THREE.BoxGeometry(2 - y * 0.12, 0.08, 0.08).translate(0, y, -0.9 + y * 0.06), new THREE.BoxGeometry(2 - y * 0.12, 0.08, 0.08).translate(0, y, 0.9 - y * 0.06));
  const blades = [];
  for (let k = 0; k < 14; k++) blades.push(new THREE.BoxGeometry(0.35, 1.9, 0.04).translate(0, 1.15, 0).rotateZ((k / 14) * Math.PI * 2));
  blades.push(new THREE.BoxGeometry(0.1, 0.1, 2.6).translate(0, 0, -1.2), new THREE.BoxGeometry(0.05, 1.2, 1).translate(0, 0, -2.4));
  const all = [...legs, mergeGeometries(blades).translate(0, 9.6, 0.4), new THREE.CylinderGeometry(2.2, 2.2, 1.1, 12).translate(3.5, 0.55, 0)].map((g) => g.toNonIndexed());
  ground(instanced(ctx.root, mergeGeometries(all), metal, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false, cell: 240 }));
}

// ---------- Mexique (2e passe) ----------
/** Champs d'agave bleu : rosettes de feuilles pointues gris-bleu en rangées. */
export function agaves(ctx, z, o = {}) {
  const T = ctx.T, pts = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(4 / T.ds)))) for (const sd of sides(z, ctx, i)) for (let r = 0; r < (o.rows || 4); r++) {
    const [x, zz] = ctx.side(i, sd, T.limit + 9 + r * 3.2); if (ctx.clear(x, zz, 1.5)) pts.push([x, zz, ctx.rand()]);
  }
  const leaves = [];
  for (let k = 0; k < 9; k++) leaves.push(new THREE.ConeGeometry(0.16, 1.5, 3).translate(0, 0.75, 0).rotateX(0.75 + (k % 2) * 0.35).rotateY((k / 9) * Math.PI * 2));
  leaves.push(new THREE.ConeGeometry(0.15, 1.3, 3).translate(0, 0.65, 0));
  instanced(ctx.root, mergeGeometries(leaves.map((g) => g.toNonIndexed())), L('agave', 0x6a9a9a), pts, (d, [x, zz, k]) => { d.position.set(x, 0, zz); d.rotation.y = k * 6; d.scale.setScalar(0.85 + k * 0.4); }, { shadow: false, cell: 240 });
}

/** Massifs de cempasúchil (œillets d'Inde orange vif) et petites croix de bois fleuries. */
export function cempasuchil(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 6, 4, 10, 1.2);
  ground(instanced(ctx.root, new THREE.SphereGeometry(0.7, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), L('cempa', 0xffffff), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, -0.05, zz); d.scale.set(1 + k, 0.7 + k * 0.4, 1 + k * 0.8); c.setHex(i % 3 ? 0xff8a1a : 0xffb020); }, { shadow: false, cell: 240 }));
}

/** Barques colorées à toit en arche (style canaux fleuris) amarrées côté eau. */
export function trajineras(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 14, 6, 10, 3), C = [0xe8402a, 0xffd23f, 0x2f8a6a, 0x2f6fd6, 0xff7ac8];
  const hull = mergeGeometries([new THREE.BoxGeometry(2, 0.7, 7).translate(0, 0.35, 0), ...[[-0.9, -2.8], [0.9, -2.8], [-0.9, 2.8], [0.9, 2.8]].map(([u, v]) => new THREE.BoxGeometry(0.12, 1.6, 0.12).translate(u, 1.5, v))].map((g) => g.toNonIndexed()));
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(hull, L('trajH', 0x2f6fd6)));
  put(new THREE.CylinderGeometry(1.25, 1.25, 6, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, 2.3, 0), L('trajT', 0xffffff, { side: THREE.DoubleSide }), (c, i) => c.setHex(C[i % C.length]));
}

// ---------- Canada (2e passe) ----------
/** Cabanes en rondins (murs de troncs empilés, toit à deux pans sombre, cheminée de pierre). */
export function cabanesRondins(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 70, 12, 16, 7);
  const logs = [];
  for (let y = 0; y < 7; y++) for (const [w, d, u, v] of [[6.4, 0.5, 0, 2.2], [6.4, 0.5, 0, -2.2], [0.5, 4.9, 3, 0], [0.5, 4.9, -3, 0]]) logs.push(new THREE.CylinderGeometry(0.26, 0.26, Math.max(w, d), 6).rotateZ(w > d ? Math.PI / 2 : 0).rotateX(w > d ? 0 : Math.PI / 2).translate(u, 0.26 + y * 0.46, v));
  logs.push(new THREE.BoxGeometry(5.6, 3.2, 4).translate(0, 1.6, 0));
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  ground(put(mergeGeometries(logs.map((g) => g.toNonIndexed())), L('rondins', 0x8a5a34)));
  put(new THREE.CylinderGeometry(3.8, 3.8, 7.2, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.42, 1.0).translate(0, 3.3 + 3.8 * 0.21, 0), L('toitR', 0x3a3a44));
  ground(put(new THREE.BoxGeometry(0.9, 6.2, 0.9).translate(2.6, 3.1, 0.8), L('pierreC', 0x8a8478)));
}

/** Canoës rouges et verts retournés sur un chevalet ou tirés sur la rive. */
export function canots(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 30, 7, 8, 2.5);
  const g = mergeGeometries([new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.45, 0.35, 2.6).translate(0, 0.38, 0), ...[-1.2, 1.2].map((v) => new THREE.BoxGeometry(1.2, 0.1, 0.1).translate(0, 0.05, v))].map((x) => x.toNonIndexed()));
  ground(instanced(ctx.root, g, L('canot', 0xffffff, { side: THREE.DoubleSide }), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2 + k; c.setHex([0xc8102e, 0x2f8a6a, 0xe8862a][i % 3]); }, { shadow: false, cell: 240 }));
}

// ---------- Mexique : cactus variés (demande d'Adrien) ----------
/** Cactus mélangés en style maison : cierges en orgue, figuiers de Barbarie (raquettes), cactus-boules, petits saguaros. */
export function cactus(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 16, 7, o.spread || 40, 4);
  const kinds = [[], []];
  pts.forEach((p, i) => kinds[i % 2].push(p));
  const vert = L('cactusV', 0xffffff), C = [0x4a8a4a, 0x5a9a52, 0x3e7a48, 0x6a9a5a];
  const orgue = mergeGeometries([[0, 0, 4.2], [0.7, 0.3, 3.2], [-0.6, 0.4, 3.6], [0.2, -0.7, 2.6], [-0.3, -0.5, 2.2]].map(([u, v, hh]) => new THREE.CylinderGeometry(0.28, 0.32, hh, 7).translate(u, hh / 2, v).toNonIndexed()));
  const nopal = mergeGeometries([[0, 0.7, 0, 0], [0.55, 1.5, 0, 0.5], [-0.5, 1.4, 0.1, -0.4], [0.2, 2.1, 0, 0.2]].map(([u, y, v, r]) => new THREE.SphereGeometry(0.55, 7, 5).scale(1, 1.25, 0.25).rotateZ(r).translate(u, y, v).toNonIndexed()));
  const boule = mergeGeometries([new THREE.SphereGeometry(0.6, 9, 6).scale(1, 0.85, 1).translate(0, 0.45, 0), new THREE.SphereGeometry(0.35, 7, 5).translate(0.8, 0.28, 0.3)].map((g) => g.toNonIndexed()));
  const saguaro = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.48, 5.5, 8).translate(0, 2.75, 0), new THREE.CylinderGeometry(0.26, 0.28, 1.4, 6).rotateZ(Math.PI / 2).translate(0.75, 2.2, 0), new THREE.CylinderGeometry(0.26, 0.26, 1.8, 6).translate(1.35, 3, 0), new THREE.CylinderGeometry(0.24, 0.26, 1.1, 6).rotateZ(Math.PI / 2).translate(-0.65, 2.9, 0), new THREE.CylinderGeometry(0.24, 0.24, 1.3, 6).translate(-1.1, 3.5, 0)].map((g) => g.toNonIndexed()));
  const at = (g, x, z) => g.clone().translate(x, 0, z);
  const bosquets = [mergeGeometries([orgue, at(nopal, 2.2, 0.8), at(boule, -1.6, 1.4), at(boule, 1.2, -1.8)]), mergeGeometries([saguaro, at(nopal, -2, -0.6), at(boule, 1.6, 1.6), at(orgue, -0.6, 3.2)])];
  bosquets.forEach((g, t) => ground(instanced(ctx.root, g, vert, kinds[t], (d, [x, zz, h, k], i, c) => { d.position.set(x, -0.05, zz); d.rotation.y = k * 6.3; d.scale.setScalar(0.65 + k * 0.23); c.setHex(C[(i + t) % C.length]); }, { cell: 240 })));
}

// ---------- Japon (2e passe) ----------
/** Enseignes verticales lumineuses sur mât (bandes de « caractères » néon), le long des rues. */
export function enseignesNeon(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = o.colors || [0xff3c8a, 0x3cf0ff, 0xffd23f, 0x9d5cff, 0x7fe07f, 0xff8a3c];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 16) / T.ds)))) for (const sd of sides(z, ctx, i)) {
    if (ctx.rand() < 0.3) continue; const [x, zz, h] = ctx.side(i, sd, T.limit + 3.2); if (ctx.clear(x, zz, 1.5)) pts.push([x, zz, h, ctx.rand()]);
  }
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.y = 0.85 + k * 0.3; fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(0.25, 4, 0.25).translate(0, 2, 0), new THREE.BoxGeometry(2, 7.6, 0.4).translate(0, 7.8, 0)].map((g) => g.toNonIndexed())), L('enseigneF', 0x1a1426)));
  put(mergeGeometries([4.7, 6.1, 7.5, 8.9, 10.3].map((y, j) => new THREE.BoxGeometry(j % 2 ? 1.1 : 1.5, 0.85, 0.5).translate(0, y, 0))), mat('enseigneN', () => new THREE.MeshBasicMaterial({ color: 0xffffff })), (c, i) => c.setHex(C[i % C.length]));
}

/** Jardins zen : cercle de gravier ratissé (anneaux), trois rochers, pin taillé en nuages. */
export function jardinZen(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 60, 12, 10, 8);
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(d); }, { shadow: false, cell: 240 });
  put(mergeGeometries([new THREE.CircleGeometry(5.5, 24).rotateX(-Math.PI / 2).translate(0, 0.04, 0), ...[2, 3.3, 4.6].map((r) => new THREE.RingGeometry(r, r + 0.18, 24).rotateX(-Math.PI / 2).translate(0, 0.07, 0))].map((g) => g.toNonIndexed())), L('gravier', 0xe8e2d4));
  ground(put(mergeGeometries([[1.2, 0.5, 0.6, 0.9], [-1.4, -0.8, 0.45, 0.6], [0.2, -1.8, 0.35, 0.45]].map(([u, v, s, hh]) => new THREE.DodecahedronGeometry(s * 2, 0).scale(1, hh, 1).translate(u, s * hh, v).toNonIndexed())), L('rocheZ', 0x6a6a72)));
  const pin = mergeGeometries([new THREE.CylinderGeometry(0.2, 0.3, 3.2, 6).rotateZ(0.25).translate(6.5, 1.6, 2), new THREE.SphereGeometry(1.1, 7, 4).scale(1.4, 0.5, 1.2).translate(6.1, 3.3, 2), new THREE.SphereGeometry(0.8, 7, 4).scale(1.4, 0.5, 1.2).translate(7.4, 2.4, 2.2), new THREE.SphereGeometry(0.7, 7, 4).scale(1.4, 0.5, 1.2).translate(5.6, 2.1, 1.6)].map((g) => g.toNonIndexed()));
  ground(put(pin, L('pinZ', 0x2f5a3a)));
}

/** Koinobori : carpes en tissu colorées flottant au vent sur de hauts mâts (villages). */
export function koinobori(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 45, 9, 10, 2);
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + k; fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(new THREE.CylinderGeometry(0.1, 0.12, 9, 6).translate(0, 4.5, 0), L('matK', 0xf2eee6)));
  const carpe = (y, len) => new THREE.ConeGeometry(0.45 * len / 2.6, len, 8).rotateZ(-Math.PI / 2).translate(len / 2 + 0.1, y, 0);
  put(mergeGeometries([carpe(8.2, 2.8), carpe(6.9, 2.3), carpe(5.7, 1.9)].map((g) => g.toNonIndexed())), L('koi', 0xffffff), (c, i) => c.setHex([0xc8102e, 0x2f6fd6, 0xff7ac8, 0x1a1a20][i % 4]));
}

// ---------- Chine (2e passe) ----------
/** Pavillons de jardin : colonnes rouges, toit vert sombre aux coins relevés, socle de pierre. */
export function pavillons(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 90, 12, 12, 7);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 4; }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.CylinderGeometry(3.4, 3.6, 0.6, 6).translate(0, 0.3, 0), ...[0, 1, 2, 3, 4, 5].map((k) => new THREE.CylinderGeometry(0.2, 0.2, 3.4, 6).translate(Math.cos(k * Math.PI / 3) * 2.6, 2.3, Math.sin(k * Math.PI / 3) * 2.6))].map((g) => g.toNonIndexed())), L('pavR', 0xb8202a)));
  const roof = new THREE.ConeGeometry(4.4, 2.4, 6, 2).translate(0, 5.1, 0), p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 4.3) p.setY(i, y + 0.55); }
  put(mergeGeometries([roof.toNonIndexed(), new THREE.SphereGeometry(0.3, 6, 4).translate(0, 6.4, 0).toNonIndexed()]), L('pavT', 0x2f5a4a));
}

/** Dragon de fête : long corps segmenté rouge et or porté par des perches, tête et queue. */
export function dragonFete(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 220, 10, 6, 14);
  const segs = [];
  for (let j = 0; j < 9; j++) { const u = (j - 4) * 1.5, y = 2.6 + Math.sin(j * 0.9) * 0.6; segs.push(new THREE.SphereGeometry(0.75, 8, 5).scale(1.2, 0.9, 0.9).translate(u, y, 0), new THREE.CylinderGeometry(0.05, 0.05, y, 4).translate(u, y / 2, 0)); }
  segs.push(new THREE.BoxGeometry(1.6, 1.1, 1.1).translate(7.1, 3, 0), new THREE.ConeGeometry(0.25, 0.9, 4).translate(7.1, 3.9, 0.35), new THREE.ConeGeometry(0.25, 0.9, 4).translate(7.1, 3.9, -0.35), new THREE.ConeGeometry(0.5, 1.6, 4).rotateZ(Math.PI / 2).translate(-7.3, 2.7, 0));
  instanced(ctx.root, mergeGeometries(segs.map((g) => g.toNonIndexed())), L('dragon', 0xc8102e, { emissive: 0x401008 }), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  const scales = [];
  for (let j = 0; j < 9; j++) scales.push(new THREE.ConeGeometry(0.3, 0.6, 4).translate((j - 4) * 1.5, 3.4 + Math.sin(j * 0.9) * 0.6, 0));
  instanced(ctx.root, mergeGeometries(scales.map((g) => g.toNonIndexed())), L('dragonO', 0xffd23f, { emissive: 0x5a4000 }), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false, cell: 240 });
}

/** Radeaux de bambou à toit de toile sur la rivière (côté eau), comme sur la Li. */
export function radeaux(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 24, 8, 12, 3);
  const g = mergeGeometries([...[-0.8, -0.4, 0, 0.4, 0.8].map((u) => new THREE.CylinderGeometry(0.18, 0.18, 8, 6).rotateX(Math.PI / 2).translate(u, 0.2, 0)), ...[[-0.8, -1], [0.8, -1], [-0.8, 1], [0.8, 1]].map(([u, v]) => new THREE.BoxGeometry(0.08, 1.5, 0.08).translate(u, 1, v))].map((x) => x.toNonIndexed()));
  ground(instanced(ctx.root, g, L('bambouR', 0xb8a050), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; }, { shadow: false, cell: 240 }));
  instanced(ctx.root, new THREE.CylinderGeometry(1.1, 1.1, 2.4, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(0, 1.75, 0), L('toile', 0x2f6fd6, { side: THREE.DoubleSide }), pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; }, { shadow: false, cell: 240 });
}

// ---------- Inde (2e passe) ----------
/** Temples à shikhara : socle à gradins, sanctuaire, tour courbe ocre surmontée d'un amalaka et d'un fanion. */
export function templesShikhara(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 110, 14, 12, 8);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.setScalar(0.85 + k * 0.3); }, { cell: 240 });
  const base = [new THREE.BoxGeometry(9, 0.8, 9).translate(0, 0.4, 0), new THREE.BoxGeometry(7.4, 0.8, 7.4).translate(0, 1.2, 0), new THREE.BoxGeometry(5.4, 3.2, 5.4).translate(0, 3.2, 0), new THREE.BoxGeometry(3.6, 2.6, 2).translate(0, 2.9, 3.4)];
  ground(put(mergeGeometries(base.map((g) => g.toNonIndexed())), L('templeS', 0xe0b47a)));
  const tower = new THREE.CylinderGeometry(0.6, 2.9, 7.5, 8, 6).translate(0, 8.55, 0), p = tower.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = (p.getY(i) - 4.8) / 7.5, f = 1 + 0.22 * Math.sin(y * Math.PI); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
  tower.computeVertexNormals();
  put(mergeGeometries([tower.toNonIndexed(), new THREE.CylinderGeometry(1, 1, 0.5, 12).translate(0, 12.5, 0).toNonIndexed(), new THREE.ConeGeometry(0.35, 1.2, 6).translate(0, 13.3, 0).toNonIndexed()]), L('shikhara', 0xd0703a));
  put(mergeGeometries([new THREE.CylinderGeometry(0.04, 0.04, 2.4, 4).translate(0.3, 14.2, 0), new THREE.BoxGeometry(0.02, 0.6, 1).translate(0.3, 15, 0.5)].map((g) => g.toNonIndexed())), L('fanionT', 0xff8a1a, { side: THREE.DoubleSide }));
}

/** Chhatris : petits pavillons de grès à coupole sur quatre piliers, sur une terrasse. */
export function chhatris(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 60, 11, 12, 5);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.setScalar(1.3 + k * 0.5); }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(4.6, 1, 4.6).translate(0, 0.5, 0), ...[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([u, v]) => new THREE.BoxGeometry(0.35, 2.8, 0.35).translate(u, 2.4, v)), new THREE.BoxGeometry(4.2, 0.35, 4.2).translate(0, 3.95, 0)].map((g) => g.toNonIndexed())), L('gres', 0xd89a6a)));
  put(mergeGeometries([new THREE.SphereGeometry(1.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 4.1, 0), new THREE.ConeGeometry(0.2, 0.9, 6).translate(0, 6.6, 0)].map((g) => g.toNonIndexed())), L('coupole', 0xf0e2c8));
}

/** Auto-rickshaws jaune et vert garés au bord du chemin (une seule géométrie à couleurs de sommets). */
export function rickshaws(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 26, 5, 6, 2);
  const parts = [[new THREE.BoxGeometry(1.3, 0.9, 2.4).translate(0, 0.75, -0.1), 0x2f8a3a], [new THREE.BoxGeometry(1.35, 0.15, 2.2).translate(0, 1.85, -0.2), 0xffd23f], [new THREE.BoxGeometry(1.25, 0.7, 0.1).translate(0, 1.5, 0.9), 0xffd23f], [new THREE.BoxGeometry(0.08, 0.7, 0.08).translate(-0.6, 1.5, -1.2), 0x1a1a20], [new THREE.BoxGeometry(0.08, 0.7, 0.08).translate(0.6, 1.5, -1.2), 0x1a1a20], [new THREE.BoxGeometry(1.1, 0.12, 0.8).translate(0, 1.2, 1.1), 0x2f8a3a], ...[[-0.6, -0.9], [0.6, -0.9], [0, 1.1]].map(([u, v]) => [new THREE.CylinderGeometry(0.28, 0.28, 0.2, 8).rotateZ(Math.PI / 2).translate(u, 0.28, v), 0x1a1a20])];
  const geo = mergeGeometries(parts.map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }));
  ground(instanced(ctx.root, geo, L('rickshaw', 0xffffff, { vertexColors: true }), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h + (k > 0.5 ? 0 : Math.PI) + (k - 0.5) * 0.4; d.scale.setScalar(1.4); }, { shadow: false, cell: 240 }));
}

/** Camions peints : cabine bariolée, benne en bois cerclée de bandes de couleur, garés en bord de route. */
export function camionsPeints(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 90, 6, 6, 5), C = [0xe8402a, 0xffd23f, 0x2f6fd6, 0xff7ac8, 0x2f8a6a];
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + (k > 0.5 ? 0 : Math.PI); fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(2.4, 1.1, 7.6).translate(0, 0.95, 0), ...[[-1.15, -2.6], [1.15, -2.6], [-1.15, 1], [1.15, 1], [-1.15, 2.6], [1.15, 2.6]].map(([u, v]) => new THREE.CylinderGeometry(0.5, 0.5, 0.35, 8).rotateZ(Math.PI / 2).translate(u, 0.5, v))].map((g) => g.toNonIndexed())), L('chassisC', 0x2a2a30)));
  put(mergeGeometries([new THREE.BoxGeometry(2.4, 2, 2).translate(0, 2.5, 2.7), new THREE.BoxGeometry(2.5, 0.5, 2.1).translate(0, 3.75, 2.75)].map((g) => g.toNonIndexed())), L('cabineC', 0xffffff), (c, i) => c.setHex(C[i % C.length]));
  put(new THREE.BoxGeometry(2.5, 2.4, 5).translate(0, 2.7, -1.2), L('benneC', 0x9a6a3a));
  put(mergeGeometries([0.9, 1.6, 2.3].map((y) => new THREE.BoxGeometry(2.56, 0.22, 5.06).translate(0, 1.6 + y, -1.2).toNonIndexed())), L('bandesC', 0xffffff), (c, i) => c.setHex(C[(i + 2) % C.length]));
}

// ---------- Australie (2e passe) ----------
/** Road trains : tracteur à pare-buffle et trois remorques, garés sur le bas-côté (une géométrie à couleurs de sommets). */
export function roadTrains(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 260, 11, 3, 11);
  const vc = (g, c) => { g = g.toNonIndexed(); const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const parts = [vc(new THREE.BoxGeometry(2.5, 2.6, 3).translate(0, 2.4, 12.5), 0xe8402a), vc(new THREE.BoxGeometry(2.4, 1.6, 2.2).translate(0, 1.8, 14.6), 0xe8402a), vc(new THREE.BoxGeometry(2.6, 1.2, 0.3).translate(0, 1.2, 15.8), 0xd8d8e0), vc(new THREE.CylinderGeometry(0.15, 0.15, 2.4, 6).translate(1.1, 4.4, 11.2), 0xd8d8e0)];
  for (let t = 0; t < 3; t++) { const zc = 6.5 - t * 8.6; parts.push(vc(new THREE.BoxGeometry(2.5, 2.8, 8).translate(0, 2.6, zc), [0xd8d8e0, 0xc8b89a, 0xd8d8e0][t]), vc(new THREE.BoxGeometry(2.56, 0.3, 8.06).translate(0, 1.4, zc), 0x2f6fd6)); }
  for (let v = 13; v > -20; v -= 4.2) for (const u of [-1.15, 1.15]) parts.push(vc(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 8).rotateZ(Math.PI / 2).translate(u, 0.55, v), 0x1a1a20));
  ground(instanced(ctx.root, mergeGeometries(parts), L('roadTrain', 0xffffff, { vertexColors: true }), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2 + (k > 0.5 ? 0 : Math.PI); }, { cell: 240 }));
}

/** Panneaux jaunes en losange « kangourous », tout près du bord de route. */
export function panneauxKangourou(ctx, z, o = {}) {
  const T = ctx.T, pts = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 140) / T.ds)))) { const sd = ctx.rand() < 0.5 ? -1 : 1; const [x, zz, h] = ctx.side(i, sd, T.limit + 3); if (ctx.clear(x, zz, 1.5)) pts.push([x, zz, h]); }
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; d.scale.setScalar(1.5); }, { shadow: false, cell: 240 });
  ground(put(new THREE.BoxGeometry(0.1, 2.2, 0.1).translate(0, 1.1, 0), L('poteauP', 0xc8c8d0)));
  put(new THREE.BoxGeometry(1.5, 1.5, 0.08).rotateZ(Math.PI / 4).translate(0, 2.9, 0), L('panneauJ', 0xffc81a));
  const sil = mergeGeometries([new THREE.SphereGeometry(0.22, 6, 4).scale(1, 1.3, 0.3).translate(0.05, 2.8, 0.06), new THREE.SphereGeometry(0.1, 6, 4).scale(1.4, 1, 0.3).translate(0.28, 3.15, 0.06), new THREE.BoxGeometry(0.45, 0.06, 0.04).rotateZ(-0.5).translate(-0.3, 2.62, 0.06), new THREE.BoxGeometry(0.06, 0.3, 0.04).translate(0.1, 2.5, 0.06)].map((g) => g.toNonIndexed()));
  put(sil, L('silK', 0x1a1a20));
}

/** Tours de sauveteurs : cabine jaune sur pilotis, drapeaux rouge et jaune, planches posées. */
export function sauveteurs(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 110, 8, 8, 4);
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(d); }, { cell: 240 });
  ground(put(mergeGeometries([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => new THREE.BoxGeometry(0.2, 3, 0.2).translate(u, 1.5, v).toNonIndexed()).concat([new THREE.BoxGeometry(2.8, 2, 2.8).translate(0, 4, 0).toNonIndexed(), new THREE.ConeGeometry(2.4, 1.2, 4).rotateY(Math.PI / 4).translate(0, 5.6, 0).toNonIndexed()])), L('tourSauv', 0xffd23f)));
  const flag = (u, y) => [new THREE.CylinderGeometry(0.05, 0.05, 4.5, 4).translate(u, 2.25, 3), new THREE.BoxGeometry(0.03, 0.5, 0.9).translate(u, 4.1 + y, 3.45), new THREE.BoxGeometry(0.03, 0.5, 0.9).translate(u, 3.6 + y, 3.45)];
  put(mergeGeometries([...flag(-1.4, 0), ...flag(1.4, 0)].map((g, j) => g.toNonIndexed())), L('drapSauv', 0xe8402a, { side: THREE.DoubleSide }));
}

/** Rochers ronds empilés (boules de granite rouge érodé) dans le désert. */
export function rochersBoules(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 45, 9, 18, 6);
  const g = mergeGeometries([[0, 1.5, 0, 1.6], [2.4, 1.1, 0.6, 1.2], [1.1, 3.3, 0.3, 1.0], [-2, 0.9, 1, 0.95], [-0.8, 0.7, -2, 0.8]].map(([u, y, v, r]) => new THREE.IcosahedronGeometry(r, 1).scale(1.1, 0.95, 1).translate(u, y, v).toNonIndexed()));
  ground(instanced(ctx.root, g, L('bouleR', 0xffffff), pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, -0.2, zz); d.rotation.y = k * 6.3; d.scale.setScalar(0.8 + k * 0.4); c.setHex([0xb8603a, 0xc8703e, 0xa8502e][i % 3]); }, { cell: 240 }));
}

// ---------- Nouvelle-Zélande (2e passe) ----------
/** Maisons enterrées dans la colline : butte d'herbe, façade de pierre plate, porte de bois rectangulaire colorée, fenêtres carrées, cheminée. */
export function maisonsColline(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 55, 12, 14, 8), C = [0xffd23f, 0x2f8a6a, 0xe8402a, 0x2f6fd6];
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k, sd], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); d.scale.setScalar(0.9 + k * 0.3); fn(c, i); }, { cell: 240 });
  ground(put(new THREE.SphereGeometry(6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.6, 1).translate(0, -0.3, -2), L('colline', 0x5aa04a)));
  ground(put(mergeGeometries([new THREE.BoxGeometry(6.4, 2.8, 0.6).translate(0, 1.4, 3.2), new THREE.BoxGeometry(6.8, 0.3, 0.9).translate(0, 2.9, 3.3), new THREE.BoxGeometry(0.6, 1.6, 0.6).translate(-2.2, 3.6, 0.5)].map((g) => g.toNonIndexed())), L('pierreN', 0x9a948a)));
  put(new THREE.BoxGeometry(1, 1.9, 0.15).translate(0, 0.95, 3.55), L('porteN', 0xffffff), (c, i) => c.setHex(C[i % C.length]));
  put(mergeGeometries([-1.9, 1.9].map((u) => new THREE.BoxGeometry(0.8, 0.8, 0.12).translate(u, 1.5, 3.55).toNonIndexed())), mat('fenetreN', () => new THREE.MeshBasicMaterial({ color: 0xffd890 })));
}

/** Marae : maison de réunion rouge sombre, pignon aux planches sculptées en V, poteaux et faîte décorés. */
export function marae(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 140, 13, 10, 9);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k, sd]) => { d.position.set(x, 0, zz); d.rotation.y = h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(6, 3, 10).translate(0, 1.5, -1), new THREE.BoxGeometry(0.4, 3.2, 0.4).translate(-2.9, 1.6, 4.2), new THREE.BoxGeometry(0.4, 3.2, 0.4).translate(2.9, 1.6, 4.2), new THREE.BoxGeometry(1.2, 2.2, 0.2).translate(-1.2, 1.1, 4.05)].map((g) => g.toNonIndexed())), L('maraeR', 0x8a2a20)));
  const roof = (s) => new THREE.BoxGeometry(4.3, 0.25, 11.4).translate(2.05 * s, 0, 0).rotateZ(s * -0.62).translate(0, 4.4, -0.3);
  put(mergeGeometries([roof(1), roof(-1)].map((g) => g.toNonIndexed())), L('maraeT', 0x3a2420));
  const board = (s) => new THREE.BoxGeometry(4.6, 0.5, 0.25).translate(2.3 * s, 0, 0).rotateZ(s * -0.62).translate(0, 4.75, 5.05);
  put(mergeGeometries([board(1), board(-1), new THREE.BoxGeometry(0.5, 1.6, 0.3).translate(0, 5.7, 5.05), new THREE.BoxGeometry(0.5, 0.5, 10.6).translate(0, 5.5, -0.3)].map((g) => g.toNonIndexed())), L('maraeB', 0xc8402a));
}

/** Bergeries (hangars de tonte) : bardage rouge en tôle, toit gris, rampe à moutons. */
export function bergeries(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 120, 14, 12, 9);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(12, 3.6, 7).translate(0, 2.2, 0), new THREE.BoxGeometry(12.2, 0.4, 7.2).translate(0, 0.2, 0), new THREE.BoxGeometry(1.4, 0.2, 4).rotateX(0.35).translate(5, 0.9, 5)].map((g) => g.toNonIndexed())), L('bergerieR', 0xb8302a)));
  put(new THREE.CylinderGeometry(4.4, 4.4, 12.6, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.4, 1).translate(0, 4 + 4.4 * 0.2, 0), L('toitTole', 0x9a9aa2));
}

// ---------- Islande (2e passe) ----------
/** Maisons de gazon : trois pignons blancs en bois côte à côte, toits couverts d'herbe jusqu'au sol, murets de tourbe. */
export function maisonsGazon(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 120, 13, 10, 9);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k, sd]) => { d.position.set(x, 0, zz); d.rotation.y = h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); d.scale.setScalar(1.3); }, { cell: 240 });
  const roofs = [], fronts = [];
  for (const u of [-3.4, 0, 3.4]) {
    roofs.push(new THREE.CylinderGeometry(2.2, 2.2, 7, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(0.85, 0.85, 1).translate(u, 1.1, -0.5));
    const s = new THREE.Shape(); s.moveTo(-1.6, 0); s.lineTo(1.6, 0); s.lineTo(1.6, 1.8); s.lineTo(0, 3.2); s.lineTo(-1.6, 1.8); s.closePath();
    fronts.push(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }).translate(u, 0, 3));
  }
  ground(put(mergeGeometries(roofs.map((g) => g.toNonIndexed())), L('gazonT', 0x5a8a44)));
  ground(put(mergeGeometries(fronts.map((g) => g.toNonIndexed())), L('pignonB', 0xf2eee6)));
  put(mergeGeometries([-3.4, 0, 3.4].map((u, j) => new THREE.BoxGeometry(j === 1 ? 0.8 : 0.6, j === 1 ? 1.6 : 0.6, 0.1).translate(u, j === 1 ? 0.8 : 1.6, 3.22).toNonIndexed())), L('porteG', 0xc8302a));
}

/** Petites églises blanches au toit rouge et clocher pointu, posées seules dans la lande. */
export function eglisesBlanches(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 260, 14, 12, 8);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(7, 3.6, 4.4).translate(0, 1.8, 0), new THREE.BoxGeometry(1.8, 5.2, 1.8).translate(4.2, 2.6, 0)].map((g) => g.toNonIndexed())), L('egliseB', 0xf6f4ee)));
  put(mergeGeometries([new THREE.CylinderGeometry(2.9, 2.9, 7.4, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.55, 1).translate(0, 3.6 + 2.9 * 0.27, 0), new THREE.ConeGeometry(1.35, 3.2, 4).rotateY(Math.PI / 4).translate(4.2, 6.8, 0)].map((g) => g.toNonIndexed())), L('toitRouge', 0xc8302a));
}

/** Cairns : petites piles de pierres plates empilées au bord de la route. */
export function cairns(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 50, 5, 5, 2);
  const g = mergeGeometries([[0, 0.3, 0.9], [0.05, 0.75, 0.75], [-0.05, 1.15, 0.6], [0.03, 1.5, 0.45], [0, 1.8, 0.3]].map(([u, y, r]) => new THREE.DodecahedronGeometry(r, 0).scale(1, 0.55, 1).translate(u, y, 0).toNonIndexed()));
  ground(instanced(ctx.root, g, L('cairn', 0x6a6a70), pts, (d, [x, zz, h, k]) => { d.position.set(x, 0, zz); d.rotation.y = k * 6.3; d.scale.setScalar(1.4 + k * 0.6); }, { shadow: false, cell: 240 }));
}

/** Phares orange et blanc sur la côte (bandes, lanterne vitrée lumineuse). */
export function phares(ctx, z, o = {}) {
  const pts = spots(ctx, { ...z, side: z.side || 'mer' }, o.every || 400, 12, 8, 5);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { cell: 240 });
  ground(put(new THREE.CylinderGeometry(1.3, 1.7, 11, 10).translate(0, 5.5, 0), L('phareB', 0xf6f4ee)));
  put(mergeGeometries([2.5, 6.5].map((y) => new THREE.CylinderGeometry(1.5 - y * 0.03 + 0.02, 1.62 - y * 0.03 + 0.02, 1.6, 10).translate(0, y, 0).toNonIndexed()).concat([new THREE.CylinderGeometry(1.6, 1.6, 0.4, 10).translate(0, 11.2, 0).toNonIndexed(), new THREE.ConeGeometry(1.2, 1.4, 10).translate(0, 13.5, 0).toNonIndexed()])), L('phareO', 0xe8642a));
  put(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 10).translate(0, 12.2, 0), mat('lanterne', () => new THREE.MeshBasicMaterial({ color: 0xfff0a0 })));
}

// ---------- USA (2e passe) ----------
/** Diners : wagon chromé aux angles arrondis, bandeau turquoise, toit rouge, enseigne lumineuse sur le toit. */
export function diners(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 220, 12, 8, 9);
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { cell: 240 });
  ground(put(mergeGeometries([new THREE.CylinderGeometry(2.3, 2.3, 12, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1).translate(0, 1.5, 0), new THREE.BoxGeometry(12, 1.5, 4.6).translate(0, 0.75, 0)].map((g) => g.toNonIndexed())), L('chrome', 0xd8dce4)));
  put(new THREE.BoxGeometry(12.1, 0.5, 4.7).translate(0, 1.9, 0), L('turquoise', 0x2ac8c0));
  put(new THREE.BoxGeometry(12.2, 0.3, 3).translate(0, 3.85, 0), L('toitDiner', 0xc8302a));
  put(mergeGeometries([new THREE.BoxGeometry(0.2, 1.4, 0.2).translate(0, 4.6, 0), new THREE.BoxGeometry(5, 1.3, 0.3).translate(0, 5.9, 0)].map((g) => g.toNonIndexed())), mat('neonDiner', () => new THREE.MeshBasicMaterial({ color: 0xff5c9a })));
}

/** Panneaux de motel : haut mât, grand panneau, flèche lumineuse, étoile. */
export function panneauxMotel(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 260, 6, 4, 3), C = [0x3cf0ff, 0xff5c9a, 0xffd23f];
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(mergeGeometries([new THREE.CylinderGeometry(0.2, 0.25, 9, 6).translate(0, 4.5, 0), new THREE.BoxGeometry(4.6, 2.4, 0.3).translate(0, 8.2, 0)].map((g) => g.toNonIndexed())), L('motelP', 0x2f6f8a)));
  const arrow = new THREE.Shape(); arrow.moveTo(-2.6, 0.35); arrow.lineTo(1.4, 0.35); arrow.lineTo(1.4, 0.8); arrow.lineTo(2.6, 0); arrow.lineTo(1.4, -0.8); arrow.lineTo(1.4, -0.35); arrow.lineTo(-2.6, -0.35); arrow.closePath();
  put(mergeGeometries([new THREE.ExtrudeGeometry(arrow, { depth: 0.35, bevelEnabled: false }).translate(0.4, 6.1, -0.17).toNonIndexed(), new THREE.OctahedronGeometry(0.7, 0).translate(0, 10.2, 0).toNonIndexed()]), mat('neonMotel', () => new THREE.MeshBasicMaterial({ color: 0xffffff })), (c, i) => c.setHex(C[i % C.length]));
}

/** Enseignes géantes de casino : pylône lumineux à étoile et bandeaux d'ampoules (en ville, juste derrière la barrière). */
export function enseignesGeantes(ctx, z, o = {}) {
  const T = ctx.T, pts = [], C = [0xff3c8a, 0xffd23f, 0x3cf0ff, 0x9d5cff];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 60) / T.ds)))) for (const sd of sides(z, ctx, i)) {
    if (ctx.rand() < 0.4) continue; const [x, zz, h] = ctx.side(i, sd, T.limit + 3.6); if (ctx.clear(x, zz, 2.5)) pts.push([x, zz, h, ctx.rand()]);
  }
  const put = (geo, m, fn = () => {}) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, k], i, c) => { d.position.set(x, 0, zz); d.rotation.y = h; d.scale.y = 0.85 + k * 0.3; fn(c, i); }, { shadow: false, cell: 240 });
  ground(put(mergeGeometries([new THREE.BoxGeometry(0.5, 6, 0.5).translate(-0.9, 3, 0), new THREE.BoxGeometry(0.5, 6, 0.5).translate(0.9, 3, 0), new THREE.BoxGeometry(3.4, 6.5, 0.5).translate(0, 9.2, 0)].map((g) => g.toNonIndexed())), L('pyloneC', 0x1a1426)));
  put(mergeGeometries([new THREE.OctahedronGeometry(1.3, 0).scale(1, 1, 0.3).translate(0, 13.6, 0), ...[7, 9.2, 11.4].map((y) => new THREE.BoxGeometry(3.6, 0.5, 0.6).translate(0, y, 0))].map((g) => g.toNonIndexed())), mat('neonCasino', () => new THREE.MeshBasicMaterial({ color: 0xffffff })), (c, i) => c.setHex(C[i % C.length]));
}

/** Feux de carrefour new-yorkais : mât à potence jaune foncé, boîtiers jaunes à trois feux. */
export function feuxCarrefour(ctx, z, o = {}) {
  const T = ctx.T, pts = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 70) / T.ds)))) { const sd = ctx.rand() < 0.5 ? -1 : 1; const [x, zz, h] = ctx.side(i, sd, T.limit + 3); if (ctx.clear(x, zz, 1.5)) pts.push([x, zz, h, sd]); }
  const put = (geo, m) => instanced(ctx.root, geo, m, pts, (d, [x, zz, h, sd]) => { d.position.set(x, 0, zz); d.rotation.y = h + (sd > 0 ? Math.PI : 0); }, { shadow: false, cell: 240 });
  ground(put(mergeGeometries([new THREE.CylinderGeometry(0.15, 0.2, 6.5, 6).translate(0, 3.25, 0), new THREE.BoxGeometry(0.15, 0.15, 2.8).translate(0, 6.3, 1.4)].map((g) => g.toNonIndexed())), L('matFeu', 0x5a5a40)));
  put(mergeGeometries([1.2, 2.6].map((v) => new THREE.BoxGeometry(0.5, 1.4, 0.45).translate(0, 5.5, v).toNonIndexed())), L('boitierF', 0xe8c020));
  put(mergeGeometries([1.2, 2.6].flatMap((v) => [[5.95, 0], [5.5, 1], [5.05, 2]].map(([y]) => new THREE.SphereGeometry(0.14, 6, 4).translate(0.25, y, v).toNonIndexed()))), mat('lampeF', () => new THREE.MeshBasicMaterial({ color: 0x7fffa0 })));
}
